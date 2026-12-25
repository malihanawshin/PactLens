import assert from "node:assert/strict";

const origin = new URL(process.argv[2] || "http://127.0.0.1:3000").origin;
const checks = [
  ["/demo", 200, /text\/html/],
  ["/auth/sign-in", 200, /text\/html/],
  ["/", 307],
  ["/api/cron/reminders", 401, /application\/json/],
  ["/pactlens-sample.pdf", 200, /application\/pdf/],
  ["/pdf.worker.min.mjs", 200, /javascript/],
  ["/wllama.wasm", 200, /application\/wasm/],
];
for (const [path, status, type] of checks) {
  const response = await fetch(origin + path, {
    method: path.includes(".") ? "HEAD" : "GET",
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, path + " returned " + response.status);
  if (type) assert.match(response.headers.get("content-type") || "", type, path);
  if (path === "/") {
    const target = new URL(response.headers.get("location"), origin);
    assert.equal(target.pathname, "/auth/sign-in");
  }
  if (path === "/demo") {
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.match(response.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
    assert.match(await response.text(), /PactLens/);
  } else await response.body?.cancel();
  console.log(status, path);
}
