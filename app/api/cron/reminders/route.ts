import { timingSafeEqual } from "node:crypto";
import { drizzle } from "drizzle-orm/neon-http";
import { monitor } from "../../../../db/reminders";
import { configured, personalWorkspace, openMailer } from "../../../../lib/mail";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (
    !secret ||
    secret.length < 32 ||
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  )
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const url = process.env.DATABASE_URL;
  const sending = Boolean(process.env.REMINDER_MODE && process.env.REMINDER_MODE !== "preview");
  if (!url || (sending && !configured()))
    return Response.json({ error: "Missing reminder configuration" }, { status: 503 });
  let mailer: ReturnType<typeof openMailer> | undefined;
  try {
    if (sending && new URL(req.url).searchParams.get("preview") !== "1") mailer = openMailer();
    const result = await monitor(drizzle(url), new Date(), mailer?.send, personalWorkspace());
    return Response.json(result, {
      status: result.failed ? 502 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "Reminder check failed" }, { status: 500 });
  } finally {
    mailer?.close();
  }
}
