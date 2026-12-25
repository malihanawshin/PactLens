import { reminderErrors } from "../lib/mail-config.mjs";
// Return variable names and requirements only. Build logs must never contain values.
export function configurationErrors(env) {
  const errors = reminderErrors(env);
  const preview = env.VERCEL_ENV === "preview";
  const secrets = ["DATABASE_URL", "NEON_AUTH_BASE_URL", "NEON_AUTH_COOKIE_SECRET"];
  if (preview && !secrets.some((k) => env[k])) return errors;
  const db = URL.parse(env.DATABASE_URL);
  if (
    !db ||
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    !db.hostname ||
    !db.username ||
    !db.password ||
    db.pathname.length < 2 ||
    !["require", "verify-ca", "verify-full"].includes(db.searchParams.get("sslmode"))
  )
    errors.push(
      "DATABASE_URL must be a PostgreSQL connection string with credentials, database and SSL enabled",
    );
  const auth = URL.parse(env.NEON_AUTH_BASE_URL);
  if (
    !auth ||
    auth.protocol !== "https:" ||
    auth.pathname.length < 2 ||
    auth.username ||
    auth.password ||
    auth.search ||
    auth.hash
  )
    errors.push("NEON_AUTH_BASE_URL must be the full HTTPS Neon Auth endpoint with its path");
  if ((env.NEON_AUTH_COOKIE_SECRET?.trim().length ?? 0) < 32)
    errors.push("NEON_AUTH_COOKIE_SECRET needs at least 32 characters");
  if (!preview && (env.CRON_SECRET?.trim().length ?? 0) < 32)
    errors.push("CRON_SECRET needs at least 32 characters");
  if (env.CRON_SECRET && env.CRON_SECRET === env.NEON_AUTH_COOKIE_SECRET)
    errors.push("Use different secrets for authentication and Cron");
  return errors;
}
