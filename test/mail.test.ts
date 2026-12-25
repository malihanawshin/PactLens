import test from "node:test";
import assert from "node:assert/strict";
import { createTransport } from "nodemailer";
import { configured, openMailer } from "../lib/mail";
import { configurationErrors } from "../scripts/production.mjs";

const gmail = {
  NODE_ENV: "production" as const,
  VERCEL_ENV: "production",
  REMINDER_MODE: "gmail",
  CRON_SECRET: "a".repeat(32),
  GMAIL_USER: "pactlensdemo@gmail.com",
  GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop",
};
const settings = {
  ...gmail,
  DATABASE_URL: "postgresql://test:fake@example.test/db?sslmode=require",
  NEON_AUTH_BASE_URL: "https://example.test/db/auth",
  NEON_AUTH_COOKIE_SECRET: "b".repeat(32),
};
test("Gmail needs only its own credentials and cannot send on previews", () => {
  assert.deepEqual(configurationErrors(settings), []);
  assert.ok(configured(gmail));
  for (const changes of [
    { GMAIL_USER: "invalid" },
    { GMAIL_APP_PASSWORD: "" },
    { GMAIL_APP_PASSWORD: "short" },
    { VERCEL_ENV: "preview" },
    { CRON_SECRET: "" },
  ]) {
    const bad = { ...settings, ...changes };
    assert.ok(configurationErrors(bad).length);
    assert.throws(() => openMailer(bad), /disabled/);
  }
  assert.equal(configured({ ...gmail, REMINDER_MODE: "preview" }), false);
});
test("Nodemailer generates one private envelope per recipient and closes the transport", async () => {
  const json = createTransport({ jsonTransport: true });
  const messages: string[] = [];
  let closed = false;
  const mailer = openMailer(gmail, ({ user, pass }) => {
    assert.equal(user, gmail.GMAIL_USER);
    assert.equal(pass, "abcdefghijklmnop");
    return {
      async sendMail(message) {
        const info = await json.sendMail(message);
        assert.deepEqual(info.envelope.to, [message.to.address]);
        assert.equal(info.envelope.from, gmail.GMAIL_USER);
        messages.push(info.message.toString());
        return { accepted: [message.to.address], rejected: [] };
      },
      close() {
        closed = true;
        json.close();
      },
    };
  });
  const a = { key: "a", to: "alice@example.test", subject: "Deadline", text: "First contract" };
  await mailer.send(a);
  await mailer.send({ ...a, key: "b", to: "bob@example.test", text: "Second contract" });
  await assert.rejects(mailer.send({ ...a, to: "alice@example.test,other@example.test" }));
  mailer.close();
  assert.equal(messages.length, 2);
  assert.match(messages[0], /First contract/);
  assert.doesNotMatch(messages[0], /bob@|Second contract|abcdefghijklmnop/);
  assert.match(messages[1], /Second contract/);
  assert.doesNotMatch(messages[1], /alice@|First contract/);
  assert.ok(closed);
});
test("SMTP rejection propagates to the reminder monitor", async () => {
  const mailer = openMailer(gmail, () => ({
    async sendMail({ to }) {
      return { accepted: [], rejected: [to.address] };
    },
    close() {},
  }));
  await assert.rejects(
    mailer.send({ key: "x", to: "alice@example.test", subject: "test", text: "test" }),
    /did not accept/,
  );
});
