import { statSync } from "node:fs";
import { configurationErrors } from "./production.mjs";

const errors = configurationErrors(process.env);
for (const name of ["pdf.worker.min.mjs", "wllama.wasm", "pactlens-sample.pdf"]) {
  if (!statSync("public/" + name, { throwIfNoEntry: false })?.size)
    errors.push("Missing public/" + name + ". Run npm ci.");
}
if (errors.length) {
  for (const message of errors) console.error(message);
  process.exitCode = 1;
} else {
  console.log(
    "Configuration and static files passed local checks. External services were not contacted.",
  );
}
