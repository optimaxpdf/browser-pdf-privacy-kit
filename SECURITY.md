# Security Policy & Threat Model

## Reporting Vulnerabilities

Report suspected security or privacy vulnerabilities privately rather than opening a public issue with exploit payloads:

1. Preferred: Use **GitHub Private Vulnerability Reporting** under the **Security** tab of `optimaxpdf/browser-pdf-privacy-kit`.
2. Alternative: Email `info@optimaxpdf.com` with steps to reproduce and a minimal non-confidential fixture.

## Threat Model & Boundaries

* **Client-side execution is not DRM:** Any user or browser extension running locally can inspect memory or modify client bundles. Client-side processing protects documents from unnecessary server uploads, not from a compromised local device.
* **Metadata scrubbing is not redaction:** Removing Info dictionary entries and XMP streams does not erase text, images, or hidden layers drawn inside page content streams.
* **Digital signatures:** Modifying or rebuilding a signed PDF invalidates cryptographic signatures.
* **Untrusted PDFs:** `inspectPdfPrivacy` inspects parsed indirect objects and raw byte markers for triage. Treat `riskLevel` and `findings` as triage signals, not proof that an untrusted PDF is harmless.
