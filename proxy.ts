import { NextResponse } from "next/server";
import { auth } from "./lib/auth";

export default auth?.middleware({ loginUrl: "/auth/sign-in", publicRoutes: ["/demo"] }) ??
  (() => NextResponse.next());
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
