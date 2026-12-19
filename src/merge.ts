import { PDFDocument } from "pdf-lib";
import { PdfPrivacyKitError } from "./errors.js";
import { loadPdfSafely } from "./internal.js";
import type { MergeOptions, PdfInput } from "./types.js";

export async function mergePdfs(
  inputs: ReadonlyArray<PdfInput>,
  options: MergeOptions = {}
): Promise<Uint8Array> {
  if (inputs.length === 0) {
    throw new PdfPrivacyKitError(
      "INVALID_INPUT",
      "At least one PDF buffer is required to merge."
    );
  }

  const updateMetadata = options.preserveGeneratorMetadata ?? false;
  const merged = await PDFDocument.create({ updateMetadata });

  for (const input of inputs) {
    const { doc: source } = await loadPdfSafely(input);
    const indices = source.getPageIndices();
    const copiedPages = await merged.copyPages(source, indices);
    for (const page of copiedPages) {
      merged.addPage(page);
    }
  }

  if (options.title) {
    merged.setTitle(options.title);
  }

  return merged.save();
}
