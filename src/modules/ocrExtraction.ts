import { getString } from "../utils/locale";
import pkg from "../../package.json";

// Type definition for Zotero Fulltext API responses
type FulltextContent = { content: string } | null;

// Configuration constants for PDF indexing
const PDF_INDEXING_MAX_ATTEMPTS = 10;
const PDF_INDEXING_POLL_DELAY_MS = 1000;

// Configuration constants for reference parsing
const MIN_REFERENCE_LENGTH = 20; // Minimum character length to consider a text block as a reference

// User-Agent for API requests
const USER_AGENT = `ZoteroAutomaticReferenceExtraction/${pkg.version}`;

/**
 * OCR-based Reference Extraction
 * Extracts references from PDF attachments using OCR
 */
export class OCRExtractionFactory {
  /**
   * Extract references from PDF attachments using Zotero's fulltext indexing
   */
  static async extractReferencesFromPDF(item: Zotero.Item): Promise<string[]> {
    try {
      ztoolkit.log(`Starting OCR extraction for item ${item.id}`);

      // Get all PDF attachments for the item
      const attachments = await item.getBestAttachments();
      if (!attachments || attachments.length === 0) {
        ztoolkit.log("No attachments found for item");
        return [];
      }

      let allReferences: string[] = [];

      for (const attachment of attachments) {
        if (attachment.attachmentContentType !== "application/pdf") {
          continue;
        }

        try {
          // Use Zotero's fulltext indexing to get text content
          const content = await this.getFullTextContent(attachment);
          if (!content) {
            ztoolkit.log(
              `No fulltext content available for attachment ${attachment.id}`,
            );
            continue;
          }

          // Extract references section from the text
          const references = await this.parseReferencesFromText(content);
          allReferences = allReferences.concat(references);
        } catch (error) {
          ztoolkit.log(`Error processing attachment ${attachment.id}:`, error);
        }
      }

      return allReferences;
    } catch (error) {
      ztoolkit.log("Error in OCR extraction:", error);
      return [];
    }
  }

  /**
   * Get fulltext content from a PDF attachment
   */
  private static async getFullTextContent(
    attachment: Zotero.Item,
  ): Promise<string | null> {
    try {
      // Try to get indexed fulltext first
      const indexedState = await Zotero.Fulltext.getIndexedState(attachment);

      if (indexedState === Zotero.Fulltext.INDEX_STATE_INDEXED) {
        // Use the internal Fulltext API
        // Note: Using type assertion as Zotero.Fulltext.getItemContent is not fully typed
        const content = (await (Zotero.Fulltext as any).getItemContent(
          attachment.libraryID,
          attachment.key,
        )) as FulltextContent;
        if (content && content.content) {
          return content.content;
        }
      }

      // If not indexed, trigger indexing and wait
      ztoolkit.log(
        `Triggering fulltext indexing for attachment ${attachment.id}`,
      );
      await Zotero.Fulltext.indexItems([attachment.id]);

      // Poll for indexing completion
      for (let attempt = 0; attempt < PDF_INDEXING_MAX_ATTEMPTS; attempt++) {
        await Zotero.Promise.delay(PDF_INDEXING_POLL_DELAY_MS);
        const newState = await Zotero.Fulltext.getIndexedState(attachment);
        if (newState === Zotero.Fulltext.INDEX_STATE_INDEXED) {
          break;
        }
      }

      // Try to get content again
      const content = (await (Zotero.Fulltext as any).getItemContent(
        attachment.libraryID,
        attachment.key,
      )) as FulltextContent;
      if (content && content.content) {
        return content.content;
      }

      return null;
    } catch (error) {
      ztoolkit.log("Error getting fulltext content:", error);
      return null;
    }
  }

  /**
   * Parse references from extracted text
   */
  private static async parseReferencesFromText(
    text: string,
  ): Promise<string[]> {
    try {
      // Look for common reference section headers
      const referenceHeaders = [
        /\n\s*REFERENCES\s*\n/i,
        /\n\s*References\s*\n/i,
        /\n\s*Bibliography\s*\n/i,
        /\n\s*BIBLIOGRAPHY\s*\n/i,
        /\n\s*Works Cited\s*\n/i,
        /\n\s*Literature\s*\n/i,
      ];

      let referencesSection = "";
      for (const header of referenceHeaders) {
        const match = text.match(header);
        if (match && match.index !== undefined) {
          // Extract everything after the references header
          referencesSection = text.substring(match.index + match[0].length);
          break;
        }
      }

      if (!referencesSection) {
        ztoolkit.log("Could not find references section in text");
        return [];
      }

      // Split into individual references
      // Most references start with [number] or number. or similar
      const references = this.splitIntoReferences(referencesSection);

      // Extract DOIs from each reference
      const dois: string[] = [];
      for (const ref of references) {
        const doi = this.extractDOIFromReference(ref);
        if (doi) {
          dois.push(doi);
        }
      }

      ztoolkit.log(`Extracted ${dois.length} DOIs from OCR`);
      return dois;
    } catch (error) {
      ztoolkit.log("Error parsing references:", error);
      return [];
    }
  }

  /**
   * Split references section into individual references
   */
  private static splitIntoReferences(text: string): string[] {
    // Split on common reference numbering patterns
    // e.g., [1], [2] or 1. 2. or (1) (2)
    const patterns = [
      /\n\s*\[\d+\]\s+/g, // [1] pattern
      /\n\s*\d+\.\s+/g, // 1. pattern
      /\n\s*\(\d+\)\s+/g, // (1) pattern
    ];

    let references: string[] = [];
    for (const pattern of patterns) {
      const splits = text.split(pattern);
      if (splits.length > 1) {
        // Remove the first element as it's usually before the first reference
        references = splits.slice(1);
        break;
      }
    }

    if (references.length === 0) {
      // Fallback: split on double newlines
      references = text
        .split(/\n\s*\n/)
        .filter((ref) => ref.trim().length >= MIN_REFERENCE_LENGTH);
    }

    return references;
  }

  /**
   * Extract DOI from a reference string
   */
  private static extractDOIFromReference(reference: string): string | null {
    // Common DOI patterns
    const doiPatterns = [
      /doi:\s*([^\s]+)/i,
      /DOI:\s*([^\s]+)/i,
      /https?:\/\/doi\.org\/([^\s]+)/i,
      /https?:\/\/dx\.doi\.org\/([^\s]+)/i,
      /\b(10\.\d{4,}\/[^\s]+)/i, // Direct DOI pattern
    ];

    for (const pattern of doiPatterns) {
      const match = reference.match(pattern);
      if (match) {
        let doi = match[1] || match[0];
        // Clean up DOI
        doi = doi
          .replace(/^doi:\s*/i, "")
          .replace(/^DOI:\s*/i, "")
          .replace(/[.,;)\]]+$/, "") // Remove trailing punctuation
          .trim();
        return doi;
      }
    }

    return null;
  }

  /**
   * Fetch additional metadata for an item
   */
  static async fetchAdditionalMetadata(item: Zotero.Item): Promise<{
    abstract?: string;
    citationCount?: number;
    references?: number;
  }> {
    const doi = item.getField("DOI") as string;
    if (!doi) {
      return {};
    }

    const metadata: {
      abstract?: string;
      citationCount?: number;
      references?: number;
    } = {};

    // Try to get metadata from Semantic Scholar (best for citation counts)
    try {
      const encodedDOI = encodeURIComponent(doi);
      const url = `https://api.semanticscholar.org/graph/v1/paper/DOI:${encodedDOI}?fields=abstract,citationCount,referenceCount`;

      const response = await Zotero.HTTP.request("GET", url, {
        responseType: "json",
        headers: {
          "User-Agent": USER_AGENT,
        },
      });

      if (response.status === 200 && response.responseText) {
        const data = JSON.parse(response.responseText);
        if (data.abstract) metadata.abstract = data.abstract;
        if (data.citationCount) metadata.citationCount = data.citationCount;
        if (data.referenceCount) metadata.references = data.referenceCount;
      }
    } catch (error) {
      ztoolkit.log("Error fetching metadata from Semantic Scholar:", error);
    }

    // If no abstract yet, try Crossref
    if (!metadata.abstract) {
      try {
        const encodedDOI = encodeURIComponent(doi);
        const url = `https://api.crossref.org/works/${encodedDOI}`;

        const response = await Zotero.HTTP.request("GET", url, {
          responseType: "json",
          headers: {
            "User-Agent": USER_AGENT,
          },
        });

        if (response.status === 200 && response.responseText) {
          const data = JSON.parse(response.responseText);
          if (data.message?.abstract) {
            metadata.abstract = data.message.abstract;
          }
        }
      } catch (error) {
        ztoolkit.log("Error fetching metadata from Crossref:", error);
      }
    }

    return metadata;
  }
}
