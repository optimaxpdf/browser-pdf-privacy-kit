import { PDFDocument } from "pdf-lib";
import { PdfPrivacyKitError } from "./errors.js";
import { loadPdfSafely } from "./internal.js";
import type { PageRange, PdfInput, SplitOptions } from "./types.js";

export function parsePageRanges(spec: string, totalPages: number): PageRange[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    throw new PdfPrivacyKitError(
      "INVALID_RANGE",
      `totalPages must be a positive integer (received ${totalPages}).`
    );
  }

  const parts = spec
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (parts.length === 0) {
    throw new PdfPrivacyKitError(
      "INVALID_RANGE",
      "Page range specification cannot be empty."
    );
  }

  const ranges: PageRange[] = [];

  for (const part of parts) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!match) {
      throw new PdfPrivacyKitError(
        "INVALID_RANGE",
        `Invalid page range token "${part}". Expected format like "1-3" or "5".`
      );
    }

    const start = Number(match[1]);
    const end = match[2] !== undefined ? Number(match[2]) : start;

    if (start < 1 || end > totalPages || start > end) {
      throw new PdfPrivacyKitError(
        "INVALID_RANGE",
        `Page range ${start}-${end} is out of bounds for document with ${totalPages} pages.`
      );
    }

    ranges.push({ start, end });
  }

  return ranges;
}

export async function splitPdfByRanges(
  input: PdfInput,
  ranges: ReadonlyArray<PageRange>,
  options: SplitOptions = {}
): Promise<Uint8Array[]> {
  if (ranges.length === 0) {
    throw new PdfPrivacyKitError(
      "INVALID_RANGE",
      "At least one page range is required."
    );
  }

  const { doc: source } = await loadPdfSafely(input);
  const totalPages = source.getPageCount();
  const updateMetadata = options.preserveGeneratorMetadata ?? false;
  const outputs: Uint8Array[] = [];

  for (const range of ranges) {
    if (
      !Number.isInteger(range.start) ||
      !Number.isInteger(range.end) ||
      range.start < 1 ||
      range.end > totalPages ||
      range.start > range.end
    ) {
      throw new PdfPrivacyKitError(
        "INVALID_RANGE",
        `Invalid page range ${range.start}-${range.end} for document with ${totalPages} pages.`
      );
    }

    const doc = await PDFDocument.create({ updateMetadata });
    const indices: number[] = [];
    for (let p = range.start - 1; p <= range.end - 1; p++) {
      indices.push(p);
    }
    const pages = await doc.copyPages(source, indices);
    for (const page of pages) {
      doc.addPage(page);
    }
    outputs.push(await doc.save());
  }

  return outputs;
}
