export class PdfPrivacyKitError extends Error {
  public readonly code: "INVALID_INPUT" | "INVALID_RANGE" | "ENCRYPTED_PDF";

  constructor(code: "INVALID_INPUT" | "INVALID_RANGE" | "ENCRYPTED_PDF", message: string) {
    super(message);
    this.name = "PdfPrivacyKitError";
    this.code = code;
  }
}
