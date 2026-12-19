import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";
import {
  PdfPrivacyKitError,
  inspectPdfPrivacy,
  mergePdfs,
  parsePageRanges,
  scrubPdfMetadata,
  scrubPdfMetadataWithReport,
  splitPdfByRanges
} from "../src/index.js";

async function makePdf(
  pageCount: number,
  opts?: {
    author?: string;
    creator?: string;
    xmpSecret?: string;
    externalUri?: string;
    addRedactAnnot?: boolean;
    addOverlayAnnot?: boolean;
    addJsAction?: boolean;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  if (opts?.author) doc.setAuthor(opts.author);
  if (opts?.creator) doc.setCreator(opts.creator);

  for (let i = 0; i < pageCount; i++) {
    doc.addPage([612, 792]);
  }

  if (opts?.xmpSecret) {
    const xmpXml = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>${opts.xmpSecret}</dc:creator></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
    const xmpStream = doc.context.stream(new TextEncoder().encode(xmpXml), {
      Type: "Metadata",
      Subtype: "XML"
    });
    doc.catalog.set(PDFName.of("Metadata"), doc.context.register(xmpStream));
  }

  const firstPage = doc.getPage(0);
  const annots = [];

  if (opts?.externalUri) {
    const action = doc.context.obj({
      Type: "Action",
      S: "URI",
      URI: PDFString.of(opts.externalUri)
    });
    const linkAnnot = doc.context.register(
      doc.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [10, 10, 120, 30],
        A: action
      })
    );
    annots.push(linkAnnot);
  }

  if (opts?.addRedactAnnot) {
    const redactAnnot = doc.context.register(
      doc.context.obj({
        Type: "Annot",
        Subtype: "Redact",
        Rect: [20, 40, 200, 60]
      })
    );
    annots.push(redactAnnot);
  }

  if (opts?.addOverlayAnnot) {
    const squareAnnot = doc.context.register(
      doc.context.obj({
        Type: "Annot",
        Subtype: "Square",
        Rect: [20, 80, 200, 100]
      })
    );
    annots.push(squareAnnot);
  }

  if (annots.length > 0) {
    firstPage.node.set(PDFName.of("Annots"), doc.context.obj(annots));
  }

  if (opts?.addJsAction) {
    const jsAction = doc.context.register(
      doc.context.obj({
        Type: "Action",
        S: "JavaScript",
        JS: PDFString.of("app.alert('demo');")
      })
    );
    doc.catalog.set(PDFName.of("OpenAction"), jsAction);
  }

  return doc.save();
}

test("inspectPdfPrivacy flags author and XMP metadata without stamping pdf-lib producer", async () => {
  const pdf = await makePdf(2, {
    author: "Jane Doe",
    creator: "Internal Suite",
    xmpSecret: "XMP-SECRET-MARKER"
  });
  const report = await inspectPdfPrivacy(pdf);

  assert.equal(report.pageCount, 2);
  assert.equal(report.author, "Jane Doe");
  assert.equal(report.creator, "Internal Suite");
  assert.equal(report.producer, undefined);
  assert.equal(report.hasXmpMetadata, true);
  assert.equal(report.riskLevel, "medium");
});

test("scrubPdfMetadata rebuild mode removes Info fields, XMP bytes, and avoids pdf-lib producer", async () => {
  const secret = "UNIQUE_XMP_LEAK_TOKEN_9482";
  const pdf = await makePdf(1, {
    author: "Jane Doe",
    xmpSecret: secret
  });

  const result = await scrubPdfMetadataWithReport(pdf, { mode: "rebuild" });
  const rawAfter = new TextDecoder("latin1").decode(result.bytes);

  assert.equal(result.before.hasXmpMetadata, true);
  assert.equal(result.after.hasXmpMetadata, false);
  assert.equal(result.after.author, undefined);
  assert.equal(result.after.producer, undefined);
  assert.equal(result.after.riskLevel, "low");
  assert.equal(rawAfter.includes(secret), false);
});

test("scrubPdfMetadata in-place mode deletes indirect XMP object from PDFContext", async () => {
  const secret = "INPLACE_XMP_TOKEN_7711";
  const pdf = await makePdf(1, {
    author: "Confidential User",
    xmpSecret: secret
  });

  const scrubbed = await scrubPdfMetadata(pdf, { mode: "in-place" });
  const report = await inspectPdfPrivacy(scrubbed);
  const rawAfter = new TextDecoder("latin1").decode(scrubbed);

  assert.equal(report.hasXmpMetadata, false);
  assert.equal(report.author, undefined);
  assert.equal(report.producer, undefined);
  assert.equal(rawAfter.includes(secret), false);
});

test("inspectPdfPrivacy extracts external URIs and detects unapplied redaction and overlay annotations", async () => {
  const pdf = await makePdf(1, {
    externalUri: "https://tracker.example.org/pixel?id=1",
    addRedactAnnot: true,
    addOverlayAnnot: true
  });

  const report = await inspectPdfPrivacy(pdf);

  assert.equal(report.indicators.uriActions, 1);
  assert.deepEqual(report.externalUris, ["https://tracker.example.org/pixel?id=1"]);
  assert.equal(report.redactionAudit.unappliedRedactionAnnotations, 1);
  assert.equal(report.redactionAudit.overlayAnnotations, 1);
  assert.equal(report.riskLevel, "high");

  const scrubbedWithoutAnnots = await scrubPdfMetadata(pdf, {
    mode: "rebuild",
    stripPageAnnotations: true
  });
  const after = await inspectPdfPrivacy(scrubbedWithoutAnnots);
  assert.equal(after.redactionAudit.totalAnnotations, 0);
});

test("inspectPdfPrivacy flags JavaScript OpenAction as high risk", async () => {
  const pdf = await makePdf(1, { addJsAction: true });
  const report = await inspectPdfPrivacy(pdf);

  assert.ok(report.indicators.javascriptTokens >= 1);
  assert.ok(report.indicators.openOrAdditionalActions >= 1);
  assert.equal(report.riskLevel, "high");
});

test("inspectPdfPrivacy detects multiple %%EOF incremental update markers", async () => {
  const base = await makePdf(1);
  const suffix = new TextEncoder().encode("\n%%EOF\n");
  const combined = new Uint8Array(base.length + suffix.length);
  combined.set(base, 0);
  combined.set(suffix, base.length);

  const report = await inspectPdfPrivacy(combined);
  assert.equal(report.redactionAudit.hasIncrementalUpdates, true);
  assert.ok(report.redactionAudit.eofMarkerCount >= 2);
});

test("mergePdfs and splitPdfByRanges preserve page counts with clean metadata", async () => {
  const a = await makePdf(1, { author: "Alice" });
  const b = await makePdf(2, { author: "Bob" });

  const merged = await mergePdfs([a, b]);
  const mergedReport = await inspectPdfPrivacy(merged);
  assert.equal(mergedReport.pageCount, 3);
  assert.equal(mergedReport.producer, undefined);
  assert.equal(mergedReport.author, undefined);

  const ranges = parsePageRanges("1, 2-3", mergedReport.pageCount);
  const parts = await splitPdfByRanges(merged, ranges);
  assert.equal(parts.length, 2);

  const r1 = await inspectPdfPrivacy(parts[0]!);
  const r2 = await inspectPdfPrivacy(parts[1]!);
  assert.equal(r1.pageCount, 1);
  assert.equal(r2.pageCount, 2);
});

test("parsePageRanges rejects malformed or out-of-bounds ranges with INVALID_RANGE", () => {
  assert.throws(
    () => parsePageRanges("1-5", 3),
    (err: unknown) =>
      err instanceof PdfPrivacyKitError && err.code === "INVALID_RANGE"
  );
  assert.throws(
    () => parsePageRanges("abc", 3),
    (err: unknown) =>
      err instanceof PdfPrivacyKitError && err.code === "INVALID_RANGE"
  );
});

test("inspectPdfPrivacy rejects invalid bytes with INVALID_INPUT", async () => {
  const garbage = new TextEncoder().encode("not a pdf file");
  await assert.rejects(
    () => inspectPdfPrivacy(garbage),
    (err: unknown) =>
      err instanceof PdfPrivacyKitError && err.code === "INVALID_INPUT"
  );
});
