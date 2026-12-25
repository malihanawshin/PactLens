import { config } from "dotenv";
import { z } from "zod";
import { shift } from "../lib/dates.mjs";
import { digest, schedule } from "../lib/reminders";
import { resend } from "../lib/resend";

async function main() {
  const today = new Date().toISOString().slice(0, 10);
  const items = schedule(
    [
      {
        id: "demo",
        vendor: "Example Cloud (fictional)",
        notice: 30,
        noticeMonths: null,
        end: shift(today, 37),
        renewal: "automatic",
        renewalMonths: 12,
      },
    ],
    [7],
    today,
  );
  const email = digest(items);
  const subject = "[Test] " + email.subject;
  const text = "This is a test. No action is needed.\n\n" + email.text;
  if (process.argv.length !== 3 || process.argv[2] !== "--send") {
    console.log("Preview only. No email sent.\n", subject, "\n", text);
    return;
  }
  // Read only the test file and never fall back to production credentials.
  const values = config({ path: ".env.resend-test", quiet: true, processEnv: {} }).parsed;
  const key = values?.RESEND_API_KEY?.trim();
  const to = z.email().safeParse(values?.RESEND_TEST_TO?.trim());
  if (!key?.startsWith("re_") || !to.success) {
    console.error(
      "Set RESEND_API_KEY and one Resend account email as RESEND_TEST_TO in .env.resend-test.",
    );
    process.exitCode = 1;
    return;
  }
  await resend(
    key,
    "PactLens <onboarding@resend.dev>",
  )({
    key: "pactlens/test/" + today,
    to: to.data,
    subject,
    text,
  });
  console.log("Resend accepted the test request. Check the Resend email log and your inbox.");
}
main().catch(() => {
  console.error(
    "Could not confirm acceptance. Check Resend logs, sending permissions and the account email.",
  );
  process.exitCode = 1;
});
