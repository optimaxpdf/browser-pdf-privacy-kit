import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";
import { inspectPdfPrivacy } from "./inspect.js";
import { loadPdfSafely } from "./internal.js";
import type { PdfInput, ScrubOptions, ScrubWithReportResult } from "./types.js";

function removePageAnnotations(doc: PDFDocument): void {
  for (const page of doc.getPages()) {
    const annotsEntry = page.node.get(PDFName.of("Annots"));
    const annotsArray = page.node.lookup(PDFName.of("Annots"));

    if (annotsArray instanceof PDFArray) {
      for (let i = 0; i < annotsArray.size(); i++) {
        const item = annotsArray.get(i);
        if (item instanceof PDFRef) {
          const annotObj = doc.context.lookup(item);
          if (annotObj instanceof PDFDict) {
            const actionRef = annotObj.get(PDFName.of("A"));
            if (actionRef instanceof PDFRef) {
              doc.context.delete(actionRef);
            }
          }
          doc.context.delete(item);
        }
      }
    }

    page.node.delete(PDFName.of("Annots"));
    if (annotsEntry instanceof PDFRef) {
      doc.context.delete(annotsEntry);
    }
  }
}

export async function scrubPdfMetadata(
  input: PdfInput,
  options: ScrubOptions = {}
): Promise<Uint8Array> {
  const { doc: source } = await loadPdfSafely(input);

  const mode = options.mode ?? "rebuild";
  const clearInfo = options.clearInfoDictionary ?? true;
  const stripKeywords = options.stripKeywords ?? true;
  const removeXmp = options.removeXmpMetadata ?? true;
  const stripAnnots = options.stripPageAnnotations ?? false;

  if (mode === "rebuild") {
    if (stripAnnots) {
      // Remove /Annots before copyPages so indirect annotation objects and their
      // action dictionaries are never cloned into the rebuilt PDFContext.
      for (const page of source.getPages()) {
        page.node.delete(PDFName.of("Annots"));
      }
    }

    const clean = await PDFDocument.create({ updateMetadata: false });
    const indices = source.getPageIndices();
    if (indices.length > 0) {
      const copiedPages = await clean.copyPages(source, indices);
      for (const page of copiedPages) {
        clean.addPage(page);
      }
    }

    if (!clearInfo) {
      const title = source.getTitle();
      const author = source.getAuthor();
      const subject = source.getSubject();
      const creator = source.getCreator();
      const producer = source.getProducer();
      if (title) clean.setTitle(title);
      if (author) clean.setAuthor(author);
      if (subject) clean.setSubject(subject);
      if (creator) clean.setCreator(creator);
      if (producer) clean.setProducer(producer);
    }

    if (!stripKeywords) {
      const kw = source.getKeywords();
      if (kw) {
        clean.setKeywords(
          kw
            .split(/[,;\s]+/)
            .map((k) => k.trim())
            .filter(Boolean)
        );
      }
    }

    return clean.save();
  }

  if (clearInfo) {
    source.setTitle("");
    source.setAuthor("");
    source.setSubject("");
    source.setCreator("");
    source.setProducer("");
    const infoRef = source.context.trailerInfo.Info;
    if (infoRef instanceof PDFRef) {
      source.context.delete(infoRef);
    }
    delete source.context.trailerInfo.Info;
  } else if (stripKeywords) {
    source.setKeywords([]);
  }

  if (removeXmp) {
    const metadataEntry = source.catalog.get(PDFName.of("Metadata"));
    source.catalog.delete(PDFName.of("Metadata"));
    if (metadataEntry instanceof PDFRef) {
      source.context.delete(metadataEntry);
    }
  }

  if (stripAnnots) {
    removePageAnnotations(source);
  }

  return source.save();
}

export async function scrubPdfMetadataWithReport(
  input: PdfInput,
  options: ScrubOptions = {}
): Promise<ScrubWithReportResult> {
  const before = await inspectPdfPrivacy(input);
  const bytes = await scrubPdfMetadata(input, options);
  const after = await inspectPdfPrivacy(bytes);
  return {
    bytes,
    before,
    after,
    bytesDelta: bytes.byteLength - before.byteLength
  };
}
