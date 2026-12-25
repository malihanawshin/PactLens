import { NextResponse } from "next/server";
import { auth } from "./lib/auth";

export default auth?.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: [
    "/demo",
    "/pactlens-sample.pdf",
    "/pdf.worker.min.mjs",
    "/wllama.wasm",
    "/api/cron/reminders",
  ],
}) ?? (() => NextResponse.next());
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
