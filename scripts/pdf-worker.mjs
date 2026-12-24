// Bundle the worker from the same PDF.js install as the viewer, without a CDN.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public", { recursive: true });
copyFileSync(
  new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url),
  "public/pdf.worker.min.mjs",
);
// The inference runtime is self-hosted. Weights are loaded only on explicit request.
copyFileSync(
  new URL("../node_modules/@wllama/wllama/esm/wasm/wllama.wasm", import.meta.url),
  "public/wllama.wasm",
);
