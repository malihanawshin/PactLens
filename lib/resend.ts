import type { Delivery } from "../db/reminders";
export function resend(key: string, from: string, request: typeof fetch = fetch) {
  return async function deliver({ key: token, to, subject, text }: Delivery) {
    const payload = JSON.stringify({ from, to: [to], subject, text });
    for (let attempt = 0; attempt < 2; attempt++) {
      let response: Response;
      try {
        response = await request("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
            "Idempotency-Key": token,
          },
          body: payload,
          signal: AbortSignal.timeout(8000),
          redirect: "error",
        });
      } catch {
        if (attempt) throw Error("Resend unavailable");
        continue;
      }
      if (response.ok && (await response.json()).id) return;
      if (response.status !== 429 && response.status < 500) break;
      if (!attempt) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw Error("Resend did not accept the email");
  };
}
