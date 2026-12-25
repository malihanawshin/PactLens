import type { Delivery } from "../db/reminders";
export function personalWorkspace() {
  return process.env.REMINDER_MODE === "personal-test"
    ? (process.env.REMINDER_WORKSPACE?.trim() ?? "")
    : undefined;
}
export function configured() {
  const scope = personalWorkspace();
  const sender = process.env.REMINDER_FROM?.trim();

  return Boolean(
    process.env.VERCEL_ENV !== "preview" &&
    (scope !== undefined
      ? /^[a-f0-9]{64}$/.test(scope) && sender === "PactLens <onboarding@resend.dev>"
      : process.env.REMINDER_MODE === "live" && !sender?.toLowerCase().includes("@resend.dev")) &&
    process.env.RESEND_API_KEY?.trim() &&
    process.env.REMINDER_FROM?.trim() &&
    process.env.CRON_SECRET?.length &&
    process.env.CRON_SECRET.length >= 32,
  );
}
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
