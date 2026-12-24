import { evidencePrompt, type Source } from "./retrieval";
import type { Wllama } from "@wllama/wllama";
const url =
  "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf";
export async function loadModel(signal: AbortSignal, progress: (percent: number) => void) {
  const { Wllama } = await import("@wllama/wllama");
  const model = new Wllama(
    { default: location.origin + "/wllama.wasm" },
    { suppressNativeLog: true, allowOffline: true },
  );
  try {
    await model.loadModelFromUrl(url, {
      signal,
      n_ctx: 2048,
      n_threads: 1,
      n_gpu_layers: 0,
      connections: 1,
      progressCallback: ({ loaded, total }) =>
        progress(total ? Math.min(100, Math.floor((loaded * 100) / total)) : 0),
    });
    return model;
  } catch (e) {
    await model.exit().catch(() => {});
    throw e;
  }
}
export async function generate(model: Wllama, question: string, sources: Source[]) {
  const result = await model.createChatCompletion({
    messages: evidencePrompt(question, sources),
    max_tokens: 110,
    temperature: 0,
    stream: false,
  });
  return result.choices[0]?.message.content?.trim() ?? "";
}
