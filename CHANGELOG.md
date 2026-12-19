# Changelog

All notable changes to `@optimaxpdf/browser-pdf-privacy-kit` will be documented in this file.

## [0.1.0] - 2026-12-18

### Added
* `inspectPdfPrivacy` for parsed indirect-object and raw-token inspection covering Info metadata, XMP streams, external URI extraction, JavaScript/Launch/OpenAction indicators, embedded files, digital signatures, incremental update (`%%EOF`) counts, and unapplied `/Redact` or overlay annotation checks.
* `scrubPdfMetadata` and `scrubPdfMetadataWithReport` supporting `"rebuild"` and `"in-place"` sanitization modes that purge Info fields and orphaned XMP stream objects without stamping `pdf-lib` producer metadata.
* `mergePdfs`, `splitPdfByRanges`, and `parsePageRanges` with privacy-first defaults and typed `PdfPrivacyKitError` handling.
* Split TypeScript configs (`tsconfig.json` and `tsconfig.test.json`), unit test suite, Node smoke script, Web Worker example, Node 20 and 22 CI matrix, Dependabot config, and interactive GitHub Pages demo (`docs/index.html`).
