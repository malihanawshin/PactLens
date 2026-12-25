import { timingSafeEqual } from "node:crypto";
import { drizzle } from "drizzle-orm/neon-http";
import { monitor } from "../../../../db/reminders";
import { configured, personalWorkspace, resend } from "../../../../lib/resend";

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
  if (
    !url ||
    ((process.env.REMINDER_MODE === "live" || personalWorkspace() !== undefined) && !configured())
  )
    return Response.json({ error: "Missing reminder configuration" }, { status: 503 });
  try {
    const live = configured() && new URL(req.url).searchParams.get("preview") !== "1";
    const deliver = live
      ? resend(process.env.RESEND_API_KEY!, process.env.REMINDER_FROM!)
      : undefined;
    const result = await monitor(drizzle(url), new Date(), deliver, personalWorkspace());
    return Response.json(result, {
      status: result.failed ? 502 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "Reminder check failed" }, { status: 500 });
  }
}
