import assert from "node:assert/strict";
import { PDFDocument, PDFName } from "pdf-lib";
import {
  inspectPdfPrivacy,
  mergePdfs,
  parsePageRanges,
  scrubPdfMetadataWithReport,
  splitPdfByRanges
} from "../dist/index.js";

const doc = await PDFDocument.create({ updateMetadata: false });
doc.setAuthor("Drafting Team");
doc.setCreator("Internal Report Builder");
doc.addPage([595, 842]);
doc.addPage([595, 842]);

const xmp = doc.context.stream(
  new TextEncoder().encode("<x:xmpmeta><dc:creator>Drafting Team</dc:creator></x:xmpmeta>"),
  { Type: "Metadata", Subtype: "XML" }
);
doc.catalog.set(PDFName.of("Metadata"), doc.context.register(xmp));

const rawBytes = await doc.save();

const scrubbed = await scrubPdfMetadataWithReport(rawBytes, { mode: "rebuild" });
assert.equal(scrubbed.before.hasXmpMetadata, true);
assert.equal(scrubbed.after.hasXmpMetadata, false);
assert.equal(scrubbed.after.author, undefined);
assert.equal(scrubbed.after.riskLevel, "low");

const merged = await mergePdfs([scrubbed.bytes, scrubbed.bytes]);
const mergedReport = await inspectPdfPrivacy(merged);
assert.equal(mergedReport.pageCount, 4);

const chunks = await splitPdfByRanges(
  merged,
  parsePageRanges("1-2, 3-4", mergedReport.pageCount)
);
assert.equal(chunks.length, 2);

console.log("Smoke check passed:", {
  beforeRisk: scrubbed.before.riskLevel,
  afterRisk: scrubbed.after.riskLevel,
  mergedPages: mergedReport.pageCount,
  splitChunks: chunks.length
});
