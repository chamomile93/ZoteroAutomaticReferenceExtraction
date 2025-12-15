import { getString } from "../utils/locale";
import { getPref } from "../utils/prefs";

/**
 * Reference Extraction Factory
 * Handles automatic extraction of references from newly added items
 */
export class ReferenceExtractionFactory {
  /**
   * Register the notifier to listen for new items being added to the library
   */
  static registerReferenceExtractionNotifier() {
    // Register the callback in Zotero as an item observer
    const notifierID = Zotero.Notifier.registerObserver(
      {
        notify: async (
          event: string,
          type: string,
          ids: Array<number | string>,
          extraData: { [key: string]: any },
        ) => {
          if (!addon?.data.alive) {
            this.unregisterNotifier(notifierID);
            return;
          }

          // Only process when new items are added
          if (event === "add" && type === "item") {
            await this.handleNewItems(ids as number[]);
          }
        },
      },
      ["item"],
    );

    Zotero.Plugins.addObserver({
      shutdown: ({ id }) => {
        if (id === addon.data.config.addonID) {
          this.unregisterNotifier(notifierID);
        }
      },
    });

    ztoolkit.log("Reference extraction notifier registered");
  }

  /**
   * Handle newly added items and extract references if enabled
   */
  private static async handleNewItems(ids: number[]) {
    // Check if automatic extraction is enabled
    const isEnabled = getPref("autoExtractEnabled") as boolean;
    if (!isEnabled) {
      ztoolkit.log("Automatic reference extraction is disabled");
      return;
    }

    for (const id of ids) {
      try {
        const item = await Zotero.Items.getAsync(id);

        // Only process regular items (not attachments, notes, etc.)
        if (!item || !item.isRegularItem()) {
          continue;
        }

        // Skip if item is already being processed (avoid duplicate processing)
        if (item.hasTag("ref-extraction-processing")) {
          continue;
        }

        // Skip if references have already been extracted
        if (item.hasTag("ref-extraction-completed")) {
          ztoolkit.log(`Item ${id} already has extracted references`);
          continue;
        }

        ztoolkit.log(`Processing item ${id} for reference extraction`);
        await this.extractReferencesFromItem(item);
      } catch (error) {
        ztoolkit.log(`Error processing item ${id}:`, error);
      }
    }
  }

  /**
   * Extract references from a single item
   */
  private static async extractReferencesFromItem(item: Zotero.Item) {
    try {
      // Add processing tag to prevent duplicate processing
      item.addTag("ref-extraction-processing");
      await item.saveTx();

      // Show progress notification
      const progressWindow = new ztoolkit.ProgressWindow(
        addon.data.config.addonName,
        {
          closeOnClick: false,
          closeTime: -1,
        },
      );

      progressWindow
        .createLine({
          text: getString("extraction-progress-started").replace(
            "{title}",
            item.getField("title") as string,
          ),
          type: "default",
          progress: 0,
        })
        .show();

      // Get DOI from the item
      const doi = item.getField("DOI") as string;

      if (!doi) {
        progressWindow.changeLine({
          text: getString("extraction-no-doi"),
          type: "warning",
          progress: 100,
        });
        progressWindow.startCloseTimer(3000);

        // Remove processing tag
        item.removeTag("ref-extraction-processing");
        await item.saveTx();
        return;
      }

      ztoolkit.log(`Fetching references for DOI: ${doi}`);
      progressWindow.changeLine({
        text: getString("extraction-progress-fetching"),
        progress: 30,
      });

      // Fetch references using multiple API strategies
      const references = await this.fetchReferencesWithFallback(doi);

      if (!references || references.length === 0) {
        progressWindow.changeLine({
          text: getString("extraction-no-references"),
          type: "warning",
          progress: 100,
        });
        progressWindow.startCloseTimer(3000);

        // Mark as completed even if no references found
        item.removeTag("ref-extraction-processing");
        item.addTag("ref-extraction-completed");
        await item.saveTx();
        return;
      }

      progressWindow.changeLine({
        text: getString("extraction-progress-importing").replace(
          "{count}",
          String(references.length),
        ),
        progress: 60,
      });

      // Import references into Zotero
      const importedCount = await this.importReferences(
        references,
        item.libraryID,
      );

      progressWindow.changeLine({
        text: getString("extraction-success").replace(
          "{count}",
          String(importedCount),
        ),
        type: "success",
        progress: 100,
      });
      progressWindow.startCloseTimer(5000);

      // Mark extraction as completed
      item.removeTag("ref-extraction-processing");
      item.addTag("ref-extraction-completed");
      await item.saveTx();

      ztoolkit.log(
        `Successfully extracted ${importedCount} references for item ${item.id}`,
      );
    } catch (error) {
      ztoolkit.log("Error extracting references:", error);

      // Remove processing tag on error
      item.removeTag("ref-extraction-processing");
      await item.saveTx();

      new ztoolkit.ProgressWindow(addon.data.config.addonName)
        .createLine({
          text: getString("extraction-error"),
          type: "error",
          progress: 100,
        })
        .show(-1);
    }
  }

  /**
   * Fetch references using multiple API strategies with fallback
   */
  private static async fetchReferencesWithFallback(
    doi: string,
  ): Promise<string[]> {
    // Try multiple APIs in order
    const apis = [
      { name: "OpenCitations", fn: this.fetchReferencesFromOpenCitations },
      { name: "Crossref", fn: this.fetchReferencesFromCrossref },
      { name: "Semantic Scholar", fn: this.fetchReferencesFromSemanticScholar },
    ];

    for (const api of apis) {
      try {
        ztoolkit.log(`Trying ${api.name} API for DOI: ${doi}`);
        const references = await api.fn.call(this, doi);
        if (references && references.length > 0) {
          ztoolkit.log(
            `Successfully fetched ${references.length} references from ${api.name}`,
          );
          return references;
        }
        ztoolkit.log(`No references found from ${api.name}, trying next...`);
      } catch (error) {
        ztoolkit.log(`Error with ${api.name}:`, error);
      }
    }

    ztoolkit.log("All APIs failed to fetch references");
    return [];
  }

  /**
   * Fetch references from OpenCitations API
   */
  private static async fetchReferencesFromOpenCitations(
    doi: string,
  ): Promise<string[]> {
    try {
      const encodedDOI = encodeURIComponent(doi);
      const url = `https://opencitations.net/index/coci/api/v1/references/${encodedDOI}`;

      ztoolkit.log(`Fetching from OpenCitations: ${url}`);

      const response = await Zotero.HTTP.request("GET", url, {
        responseType: "json",
      });

      if (response.status !== 200) {
        ztoolkit.log(`OpenCitations API returned status ${response.status}`);
        return [];
      }

      if (!response.responseText) {
        ztoolkit.log("Empty response from OpenCitations");
        return [];
      }

      let data;
      try {
        data = JSON.parse(response.responseText);
      } catch (parseError) {
        ztoolkit.log(
          "Failed to parse JSON response from OpenCitations:",
          parseError,
        );
        return [];
      }

      if (!Array.isArray(data)) {
        ztoolkit.log("Unexpected response format from OpenCitations");
        return [];
      }

      // Extract cited DOIs
      const citedDOIs: string[] = data
        .map((ref: any) => ref.cited)
        .filter((citedDOI: string) => citedDOI && citedDOI.length > 0);

      ztoolkit.log(`Found ${citedDOIs.length} references from OpenCitations`);
      return citedDOIs;
    } catch (error) {
      ztoolkit.log("Error fetching from OpenCitations:", error);
      return [];
    }
  }

  /**
   * Fetch references from Crossref API
   */
  private static async fetchReferencesFromCrossref(
    doi: string,
  ): Promise<string[]> {
    try {
      const encodedDOI = encodeURIComponent(doi);
      const url = `https://api.crossref.org/works/${encodedDOI}`;

      ztoolkit.log(`Fetching from Crossref: ${url}`);

      const response = await Zotero.HTTP.request("GET", url, {
        responseType: "json",
        headers: {
          "User-Agent": "ZoteroAutomaticReferenceExtraction/0.1.0",
        },
      });

      if (response.status !== 200) {
        ztoolkit.log(`Crossref API returned status ${response.status}`);
        return [];
      }

      if (!response.responseText) {
        ztoolkit.log("Empty response from Crossref");
        return [];
      }

      let data;
      try {
        data = JSON.parse(response.responseText);
      } catch (parseError) {
        ztoolkit.log(
          "Failed to parse JSON response from Crossref:",
          parseError,
        );
        return [];
      }

      if (!data.message || !Array.isArray(data.message.reference)) {
        ztoolkit.log("No references found in Crossref response");
        return [];
      }

      // Extract DOIs from references
      const citedDOIs: string[] = data.message.reference
        .map((ref: any) => ref.DOI)
        .filter((doi: string) => doi && doi.length > 0);

      ztoolkit.log(`Found ${citedDOIs.length} references from Crossref`);
      return citedDOIs;
    } catch (error) {
      ztoolkit.log("Error fetching from Crossref:", error);
      return [];
    }
  }

  /**
   * Fetch references from Semantic Scholar API
   */
  private static async fetchReferencesFromSemanticScholar(
    doi: string,
  ): Promise<string[]> {
    try {
      const encodedDOI = encodeURIComponent(doi);
      const url = `https://api.semanticscholar.org/graph/v1/paper/DOI:${encodedDOI}?fields=references.externalIds`;

      ztoolkit.log(`Fetching from Semantic Scholar: ${url}`);

      const response = await Zotero.HTTP.request("GET", url, {
        responseType: "json",
      });

      if (response.status !== 200) {
        ztoolkit.log(`Semantic Scholar API returned status ${response.status}`);
        return [];
      }

      if (!response.responseText) {
        ztoolkit.log("Empty response from Semantic Scholar");
        return [];
      }

      let data;
      try {
        data = JSON.parse(response.responseText);
      } catch (parseError) {
        ztoolkit.log(
          "Failed to parse JSON response from Semantic Scholar:",
          parseError,
        );
        return [];
      }

      if (!data.references || !Array.isArray(data.references)) {
        ztoolkit.log("No references found in Semantic Scholar response");
        return [];
      }

      // Extract DOIs from references
      const citedDOIs: string[] = data.references
        .map((ref: any) => ref.externalIds?.DOI)
        .filter((doi: string) => doi && doi.length > 0);

      ztoolkit.log(
        `Found ${citedDOIs.length} references from Semantic Scholar`,
      );
      return citedDOIs;
    } catch (error) {
      ztoolkit.log("Error fetching from Semantic Scholar:", error);
      return [];
    }
  }

  /**
   * Import references into Zotero library
   */
  private static async importReferences(
    dois: string[],
    libraryID: number,
  ): Promise<number> {
    let importedCount = 0;

    for (const doi of dois) {
      try {
        // Check if item with this DOI already exists
        const existingItems = await Zotero.Items.getByDOI(doi);
        if (existingItems && existingItems.length > 0) {
          ztoolkit.log(`Item with DOI ${doi} already exists, skipping`);
          continue;
        }

        // Use Zotero's built-in DOI translator to import the item
        ztoolkit.log(`Importing DOI: ${doi}`);

        const translate = new Zotero.Translate.Search();
        translate.setIdentifier({ DOI: doi });

        const translators = await translate.getTranslators();
        if (translators && translators.length > 0) {
          translate.setTranslator(translators[0]);

          const items = await translate.translate({
            libraryID: libraryID,
            collections: undefined,
            saveAttachments: false,
          });

          if (items && items.length > 0) {
            // Add tag to mark this as an auto-extracted reference
            for (const item of items) {
              item.addTag("auto-extracted-reference");
              await item.saveTx();
            }
            importedCount++;
            ztoolkit.log(`Successfully imported DOI: ${doi}`);
          }
        }

        // Add a small delay to avoid overwhelming the API
        // Use a shorter delay for better performance in batch operations
        await Zotero.Promise.delay(300);
      } catch (error) {
        ztoolkit.log(`Error importing DOI ${doi}:`, error);
      }
    }

    return importedCount;
  }

  /**
   * Unregister the notifier
   */
  private static unregisterNotifier(notifierID: string) {
    Zotero.Notifier.unregisterObserver(notifierID);
    ztoolkit.log("Reference extraction notifier unregistered");
  }

  /**
   * Manual extraction for selected items
   */
  static async extractReferencesManually() {
    let selectedItems;
    try {
      const zoteroPane = ztoolkit.getGlobal("ZoteroPane");
      if (!zoteroPane) {
        ztoolkit.log("ZoteroPane is not available");
        return;
      }

      selectedItems = zoteroPane.getSelectedItems();

      if (!selectedItems || selectedItems.length === 0) {
        new ztoolkit.ProgressWindow(addon.data.config.addonName)
          .createLine({
            text: getString("extraction-no-selection"),
            type: "warning",
            progress: 100,
          })
          .show();
        return;
      }
    } catch (error) {
      ztoolkit.log("Error getting selected items:", error);
      new ztoolkit.ProgressWindow(addon.data.config.addonName)
        .createLine({
          text: getString("extraction-error"),
          type: "error",
          progress: 100,
        })
        .show();
      return;
    }

    for (const item of selectedItems) {
      if (item.isRegularItem()) {
        // Remove any existing tags to force re-extraction
        item.removeTag("ref-extraction-completed");
        await item.saveTx();

        await this.extractReferencesFromItem(item);
      }
    }
  }
}
