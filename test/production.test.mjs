import test from "node:test";
import assert from "node:assert/strict";
import { configurationErrors } from "../scripts/production.mjs";

const settings = {
  VERCEL_ENV: "production",
  DATABASE_URL: "postgresql://test:fake@example.test/db?sslmode=require",
  NEON_AUTH_BASE_URL: "https://example.test/db/auth",
  NEON_AUTH_COOKIE_SECRET: "a".repeat(32),
  CRON_SECRET: "b".repeat(32),
};

test("production requires cloud auth and Cron, with delivery off by default", () => {
  assert.deepEqual(configurationErrors(settings), []);
  for (const key of Object.keys(settings).filter((k) => k !== "VERCEL_ENV")) {
    assert.ok(configurationErrors({ ...settings, [key]: undefined }).some((e) => e.includes(key)));
  }
});
test("reject insecure connections and reused secrets without printing their values", () => {
  const errors = configurationErrors({
    ...settings,
    DATABASE_URL: "postgres://test:private@example.test/db",
    NEON_AUTH_BASE_URL: "http://example.test/auth",
    CRON_SECRET: settings.NEON_AUTH_COOKIE_SECRET,
  });
  assert.equal(errors.length, 3);
  assert.doesNotMatch(errors.join(" "), /private|example.test|a{32}/);
});
test("live delivery requires sender and key and cannot be enabled on previews", () => {
  const live = { ...settings, REMINDER_MODE: "live" };
  assert.equal(configurationErrors(live).length, 2);
  const ready = {
    ...live,
    RESEND_API_KEY: "fake",
    REMINDER_FROM: "PactLens <alerts@example.test>",
  };
  assert.deepEqual(configurationErrors(ready), []);
  assert.ok(configurationErrors({ ...ready, VERCEL_ENV: "preview" }).length);
  assert.deepEqual(configurationErrors({ VERCEL_ENV: "preview" }), []);
  assert.ok(configurationErrors({ ...settings, REMINDER_MODE: "send" }).length);
});
test("Resend's test sender requires an explicit personal workspace and never runs on previews", () => {
  const config = {
    ...settings,
    REMINDER_MODE: "personal-test",
    REMINDER_FROM: "PactLens <onboarding@resend.dev>",
    RESEND_API_KEY: "fake",
  };
  assert.ok(configurationErrors(config).length);
  const scoped = { ...config, REMINDER_WORKSPACE: "c".repeat(64) };
  assert.deepEqual(configurationErrors(scoped), []);
  assert.ok(configurationErrors({ ...scoped, VERCEL_ENV: "preview" }).length);
  assert.ok(configurationErrors({ ...scoped, REMINDER_MODE: "live" }).length);
});
