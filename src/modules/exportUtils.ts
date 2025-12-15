/**
 * Export Utilities
 * Handles export functionality for extracted references
 */
export class ExportUtils {
  /**
   * Create BibTeX file from items
   */
  static async createBibTeXFile(
    items: Zotero.Item[],
    outputPath: string,
  ): Promise<boolean> {
    try {
      let bibContent = "";

      for (const item of items) {
        const bibEntry = await this.itemToBibTeX(item);
        if (bibEntry) {
          bibContent += bibEntry + "\n\n";
        }
      }

      // Use Zotero's file writing capabilities
      await Zotero.File.putContentsAsync(outputPath, bibContent);

      ztoolkit.log(`BibTeX file created at: ${outputPath}`);
      return true;
    } catch (error) {
      ztoolkit.log("Error creating BibTeX file:", error);
      return false;
    }
  }

  /**
   * Convert a Zotero item to BibTeX format
   */
  private static async itemToBibTeX(item: Zotero.Item): Promise<string> {
    try {
      // Use Zotero's built-in export functionality
      const translation = new Zotero.Translate.Export();
      translation.setItems([item]);

      // Get BibTeX translator
      const translators = await translation.getTranslators();
      const bibTeXTranslator = translators.find(
        (t: any) =>
          t.label === "BibTeX" ||
          t.translatorID === "9cb70025-a888-4a29-a210-93ec52da40d4",
      );

      if (bibTeXTranslator) {
        translation.setTranslator(bibTeXTranslator);
        const output = await translation.translate();
        return output || "";
      }

      return "";
    } catch (error) {
      ztoolkit.log("Error converting item to BibTeX:", error);
      return "";
    }
  }
}
