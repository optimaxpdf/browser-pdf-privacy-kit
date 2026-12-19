# Browser PDF Privacy Kit

[![CI](https://github.com/optimaxpdf/browser-pdf-privacy-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/optimaxpdf/browser-pdf-privacy-kit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-brightgreen)](https://optimaxpdf.github.io/browser-pdf-privacy-kit/)

Client-side TypeScript PDF library for **local merge, split, XMP-safe metadata scrubbing, and structural privacy and redaction-risk inspection** with zero file uploads.

Runs on raw `Uint8Array` or `ArrayBuffer` bytes inside browsers, Web Workers, and Node.js (`>= 18`).

## Why This Exists

Upload-first cloud PDF services require sending contracts, tax records, manuscripts, and medical forms to third-party servers. Even when developers build client-side utilities with `pdf-lib`, two subtle privacy leaks are easy to overlook:

1. **Silent producer and date injection:** Calling `PDFDocument.load(bytes)` without `{ updateMetadata: false }` overwrites `Producer` with `pdf-lib` and writes a fresh modification timestamp.
2. **Orphaned XMP metadata streams:** Clearing Info dictionary strings or deleting `/Metadata` from the catalog alone still leaves the unreferenced XMP XML stream object serialized in the saved PDF bytes unless the indirect reference is removed from `PDFContext` or the document is rebuilt cleanly.

`browser-pdf-privacy-kit` handles both by default and adds parsed indirect-object inspection for external URIs, embedded files, active scripts, incremental update markers (`%%EOF`), and unapplied `/Redact` or overlay shape annotations.

## Installation

```bash
npm install @optimaxpdf/browser-pdf-privacy-kit pdf-lib
```

## Quick Start

```ts
import {
  inspectPdfPrivacy,
  mergePdfs,
  parsePageRanges,
  scrubPdfMetadataWithReport,
  splitPdfByRanges
} from "@optimaxpdf/browser-pdf-privacy-kit";

const report = await inspectPdfPrivacy(pdfBytes);
console.log(report.riskLevel, report.findings, report.externalUris);

const { bytes: cleaned, after } = await scrubPdfMetadataWithReport(pdfBytes, {
  mode: "rebuild",
  stripPageAnnotations: false
});
console.log("Clean risk level:", after.riskLevel);

const merged = await mergePdfs([cleaned, secondPdfBytes]);
const chunks = await splitPdfByRanges(merged, parsePageRanges("1-2, 3", 3));
```

## Scrubbing Modes Compared

| Mode | Info Dictionary | Catalog & Orphan XMP Stream | Incremental Updates (`%%EOF`) | Outlines & Forms |
| :--- | :--- | :--- | :--- | :--- |
| `"rebuild"` (default) | Removed | Purged completely | Dropped | May be dropped when copying pages |
| `"in-place"` | Removed (`trailerInfo.Info` deleted) | Deleted from catalog & `PDFContext` | Rewritten on save | Preserved |

## Honest Limitations

- **Not true content redaction:** Scrubbing metadata and optionally stripping page annotations does not remove visible text, headers, watermarks, or embedded pixels inside page content streams.
- **Invalidates digital signatures:** Rewriting or scrubbing a signed PDF breaks cryptographic signatures. Check `report.hasDigitalSignatures` and scrub before signing.
- **Browser memory ceiling:** Processing large PDFs (100+ MB or heavy scanned decks) happens in RAM. Run operations inside a Web Worker (`examples/browser-worker/worker.ts`) and test on target devices.
- **Encrypted PDFs:** Password-protected PDFs throw `PdfPrivacyKitError` with `code: "ENCRYPTED_PDF"` until unlocked.
- **Heuristic triage, not formal malware analysis:** Parsed object checks catch common `/JS`, `/Launch`, `/OpenAction`, `/URI`, `/Filespec`, and `/Redact` structures, but do not replace sandboxed security scanning.

## Docs & Live Demo

- Live interactive browser demo: [Try the Zero-Upload PDF Privacy Inspector](https://optimaxpdf.github.io/browser-pdf-privacy-kit/) ([source](./docs/index.html))
- Security policy & threat model: [`SECURITY.md`](./SECURITY.md)
- Performance & sizing guidance: [`BENCHMARKS.md`](./BENCHMARKS.md)
- Contributing guidelines: [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- Release history: [`CHANGELOG.md`](./CHANGELOG.md)

## Hosted Companion

For non-technical teams who want a browser-based interface for merging, splitting, compressing, watermarking, and comparing PDFs locally without writing code, see [Optimax PDF](https://optimaxpdf.com).

## License

MIT. See [`LICENSE`](./LICENSE).
