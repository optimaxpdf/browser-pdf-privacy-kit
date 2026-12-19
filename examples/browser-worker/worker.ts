import {
  inspectPdfPrivacy,
  mergePdfs,
  scrubPdfMetadata,
  splitPdfByRanges
} from "@optimaxpdf/browser-pdf-privacy-kit";
import type { PageRange, ScrubOptions } from "@optimaxpdf/browser-pdf-privacy-kit";

type WorkerRequest =
  | { id: string; op: "inspect"; buffer: ArrayBuffer }
  | { id: string; op: "scrub"; buffer: ArrayBuffer; options?: ScrubOptions }
  | { id: string; op: "merge"; buffers: ArrayBuffer[] }
  | { id: string; op: "split"; buffer: ArrayBuffer; ranges: PageRange[] };

self.addEventListener("message", async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  try {
    if (msg.op === "inspect") {
      const report = await inspectPdfPrivacy(msg.buffer);
      self.postMessage({ id: msg.id, ok: true, report });
      return;
    }

    if (msg.op === "scrub") {
      const cleaned = await scrubPdfMetadata(msg.buffer, msg.options);
      const copy = new Uint8Array(cleaned);
      self.postMessage({ id: msg.id, ok: true, buffer: copy.buffer }, [copy.buffer]);
      return;
    }

    if (msg.op === "merge") {
      const merged = await mergePdfs(msg.buffers);
      const copy = new Uint8Array(merged);
      self.postMessage({ id: msg.id, ok: true, buffer: copy.buffer }, [copy.buffer]);
      return;
    }

    if (msg.op === "split") {
      const parts = await splitPdfByRanges(msg.buffer, msg.ranges);
      const buffers = parts.map((p) => new Uint8Array(p).buffer);
      self.postMessage({ id: msg.id, ok: true, buffers }, buffers);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({ id: msg.id, ok: false, error: message });
  }
});
