export type PdfInput = Uint8Array | ArrayBuffer;

export interface PageRange {
  /** 1-based inclusive start page */
  start: number;
  /** 1-based inclusive end page */
  end: number;
}

export interface PrivacyReport {
  pageCount: number;
  byteLength: number;
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  hasAcroForm: boolean;
  hasEmbeddedFiles: boolean;
  /** Heuristic scan for URI/Launch/JavaScript tokens in raw PDF bytes */
  indicators: {
    uriActions: number;
    javascriptTokens: number;
    launchActions: number;
  };
  riskLevel: "low" | "medium" | "high";
}

export interface ScrubOptions {
  clearInfoDictionary?: boolean;
  stripKeywords?: boolean;
}
