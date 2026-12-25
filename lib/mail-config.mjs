export function gmailCredentials(env) {
  return {
    user: env.GMAIL_USER?.trim() || "",
    pass: env.GMAIL_APP_PASSWORD?.replace(/\s/g, "") || "",
  };
}

// Shared between the build check and runtime. Never include secret values in errors.
export function reminderErrors(env) {
  const errors = [];
  const preview = env.VERCEL_ENV === "preview";
  const mode = env.REMINDER_MODE || "preview";
  if (!["preview", "personal-test", "live", "gmail"].includes(mode))
    errors.push("REMINDER_MODE must be preview, personal-test, live or gmail");
  if (preview && mode !== "preview") errors.push("Live reminders are disabled for Vercel previews");
  if (mode === "gmail") {
    const { user, pass } = gmailCredentials(env);
    if (!/^[a-z0-9.]+@gmail\.com$/i.test(user)) errors.push("GMAIL_USER must be a Gmail address");
    if (!/^[a-zA-Z0-9]{16}$/.test(pass))
      errors.push("GMAIL_APP_PASSWORD must be a 16-character Google App Password");
  }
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
