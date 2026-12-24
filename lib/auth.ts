import { createNeonAuth } from "@neon/auth/next/server";

const baseUrl = process.env.NEON_AUTH_BASE_URL;
const secret = process.env.NEON_AUTH_COOKIE_SECRET;
export const auth =
  process.env.DATABASE_URL && baseUrl && secret
    ? createNeonAuth({ baseUrl, cookies: { secret, sessionDataTtl: 30 } })
    : null;
