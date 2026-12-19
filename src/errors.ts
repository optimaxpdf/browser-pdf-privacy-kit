export type PdfPrivacyKitErrorCode =
  | "INVALID_INPUT"
  | "INVALID_RANGE"
  | "ENCRYPTED_PDF";

export class PdfPrivacyKitError extends Error {
  public readonly code: PdfPrivacyKitErrorCode;

  constructor(code: PdfPrivacyKitErrorCode, message: string) {
    super(message);
    this.name = "PdfPrivacyKitError";
    this.code = code;
  }
}
