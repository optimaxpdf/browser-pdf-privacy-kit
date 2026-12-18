import { PDFDocument } from "pdf-lib";
import type { PdfInput, ScrubOptions } from "./types.js";

export async function scrubPdfMetadata(
  input: PdfInput,
  options: ScrubOptions = {}
): Promise<Uint8Array> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const doc = await PDFDocument.load(bytes);

  const clearInfo = options.clearInfoDictionary ?? true;
  if (clearInfo) {
    doc.setTitle("");
    doc.setAuthor("");
    doc.setSubject("");
    doc.setCreator("");
    doc.setProducer("");
  }

  if (options.stripKeywords) {
    doc.setKeywords([]);
  }

  return doc.save();
}
