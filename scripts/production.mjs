// Return variable names and requirements only. Build logs must never contain values.
export function configurationErrors(env) {
  const errors = [];
  const preview = env.VERCEL_ENV === "preview";
  const mode = env.REMINDER_MODE || "preview";
  if (!["preview", "personal-test", "live"].includes(mode))
    errors.push("REMINDER_MODE must be preview, personal-test or live");
  if (preview && mode !== "preview") errors.push("Live reminders are disabled for Vercel previews");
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
  if (mode === "personal-test") {
    if (!/^[a-f0-9]{64}$/.test(env.REMINDER_WORKSPACE?.trim() || ""))
      errors.push("Set one REMINDER_WORKSPACE hash for personal testing");
    if (env.REMINDER_FROM?.trim() !== "PactLens <onboarding@resend.dev>")
      errors.push("Use the Resend test sender for personal testing");
  }
  if (mode === "live" && env.REMINDER_FROM?.toLowerCase().includes("@resend.dev"))
    errors.push("Use a verified domain for live delivery");
  if (mode === "live" || mode === "personal-test") {
    if (!env.RESEND_API_KEY?.trim()) errors.push("RESEND_API_KEY is required for live delivery");
    if (
      !/^(?:[^<>\r\n]+<[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+>|[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+)$/.test(
        env.REMINDER_FROM || "",
      )
    )
      errors.push("REMINDER_FROM must contain a sender email address");
  }
  return errors;
}
