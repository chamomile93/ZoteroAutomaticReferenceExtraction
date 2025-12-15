import { config } from "../../package.json";
import { getString, getPref } from "../utils/prefs";
import { ReferenceItem } from "../utils/referenceItem";

async function extractReferences(item: Zotero.Item) {
  const attachment = await Zotero.Items.getAsync(item.getAttachments());
  if (attachment.length === 0) {
    ztoolkit.log("No attachment found");
    return;
  }

  const pdfAttachment = attachment.find(
    (att) => att.attachmentContentType === "application/pdf",
  );
  if (!pdfAttachment) {
    ztoolkit.log("No PDF attachment found");
    return;
  }

  await addon.hooks.onExtractReferences(pdfAttachment);
}

async function extractReferencesFromPDF(item: Zotero.Item) {
  ztoolkit.log("Extracting references from PDF");
  const itemID = item.id;

  let references = await extractReferencesFromPDFPages(item);

  if ((!references || references.length === 0) && getPref("ocrEnabled")) {
    ztoolkit.log("No references found, trying OCR");
    references = await extractReferencesFromPDFPagesOCR(item);
  }

  if (!references || references.length === 0) {
    ztoolkit.log("No references found");
    new ztoolkit.ProgressWindow(config.addonName, {
      closeTime: 3000,
    })
      .createLine({
        text: getString("info-no-references-found"),
        type: "default",
      })
      .show();
    return;
  }

  const referenceItems: ReferenceItem[] = [];
  for (const reference of references) {
    ztoolkit.log(reference);
    const referenceItem = new ReferenceItem(reference);
    await referenceItem.retrieveCitation();
    referenceItems.push(referenceItem);
  }

  addon.data.referenceExtraction.referenceItems[itemID] = referenceItems;
  addon.hooks.onOpenReferencePanel(itemID);
}

async function extractReferencesFromPDFPages(item: Zotero.Item) {
  const lastPage = getPref("lastPage") as number;
  const startFromEnd = getPref("startFromEnd") as boolean;

  let pages: number[] = [];
  if (startFromEnd) {
    const numPages = await item.numPages();
    if (numPages === false) {
      ztoolkit.log("Failed to get number of pages");
      return;
    }
    const startPage = Math.max(numPages - lastPage, 0);
    pages = Array.from({ length: lastPage }, (_, i) => startPage + i);
  } else {
    pages = Array.from({ length: lastPage }, (_, i) => i);
  }

  const prompt = getPref("referenceExtractionPrompt") as string;
  const PDFText = (await item.attachmentText) as string;

  const PDFPages: string[] = [];
  for (const pageIndex of pages) {
    const pageText = await item.getPageText(pageIndex);
    if (typeof pageText !== "string" || pageText.trim().length === 0) {
      ztoolkit.log(`Page ${pageIndex} is empty or not a string`);
      continue;
    }
    PDFPages.push(pageText);
  }

  const references = await addon.hooks.onLLMInference(
    prompt,
    PDFPages.join("\n\n"),
  );

  return references;
}

async function extractReferencesFromPDFPagesOCR(item: Zotero.Item) {
  const lastPage = getPref("lastPage") as number;
  const startFromEnd = getPref("startFromEnd") as boolean;

  let pages: number[] = [];
  if (startFromEnd) {
    const numPages = await item.numPages();
    if (numPages === false) {
      ztoolkit.log("Failed to get number of pages");
      return;
    }
    const startPage = Math.max(numPages - lastPage, 0);
    pages = Array.from({ length: lastPage }, (_, i) => startPage + i);
  } else {
    pages = Array.from({ length: lastPage }, (_, i) => i);
  }

  const prompt = getPref("referenceExtractionPrompt") as string;

  const ocrPages: string[] = [];
  for (const pageIndex of pages) {
    ztoolkit.log(`OCR Page ${pageIndex}`);
    const pageImageDataURL = await item.getImageDataURL(
      pageIndex,
      1000,
      1000,
      false,
    );
    if (typeof pageImageDataURL !== "string") {
      ztoolkit.log(`Page ${pageIndex} is not an image`);
      continue;
    }
    const pageOCRText = await addon.hooks.onOCRInference(pageImageDataURL);
    ztoolkit.log(`OCR Text: ${pageOCRText}`);
    ocrPages.push(pageOCRText);
  }

  const references = await addon.hooks.onLLMInference(
    prompt,
    ocrPages.join("\n\n"),
  );

  return references;
}

export { extractReferences, extractReferencesFromPDF };
