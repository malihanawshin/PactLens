import { createTransport } from "nodemailer";
import { z } from "zod";
import type { Delivery } from "../db/reminders";
import { gmailCredentials, reminderErrors } from "./mail-config.mjs";
import { resend } from "./resend";

export function personalWorkspace() {
  return process.env.REMINDER_MODE === "personal-test"
    ? (process.env.REMINDER_WORKSPACE?.trim() ?? "")
    : undefined;
}

export function configured(env: NodeJS.ProcessEnv = process.env) {
  return Boolean(
    env.REMINDER_MODE &&
    env.REMINDER_MODE !== "preview" &&
    env.CRON_SECRET &&
    env.CRON_SECRET.trim().length >= 32 &&
    reminderErrors(env).length === 0,
  );
}

function smtp(auth: { user: string; pass: string }) {
  return createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth,
    pool: true,
    maxConnections: 1,
    maxRequeues: 0,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

type Message = {
  from: { name: string; address: string };
  to: { address: string; name: string };
  subject: string;
  text: string;
};
type Connect = (auth: { user: string; pass: string }) => {
  sendMail(message: Message): Promise<{ accepted: string[]; rejected: string[] }>;
  close(): void;
};

export function openMailer(env: NodeJS.ProcessEnv = process.env, connect: Connect = smtp) {
  if (!configured(env)) throw Error("Reminder delivery disabled");
  if (env.REMINDER_MODE !== "gmail") {
    return { send: resend(env.RESEND_API_KEY!, env.REMINDER_FROM!), close: () => {} };
  }
  const auth = gmailCredentials(env);
  const transport = connect(auth);
  return {
    async send({ to, subject, text }: Delivery) {
      // Only a single verified account mailbox may appear in the SMTP envelope.
      const address = z.email().parse(to);
      const result = await transport.sendMail({
        from: { name: "PactLens", address: auth.user },
        to: { name: "", address },
        subject,
        text,
      });
      if (result.rejected.length || result.accepted.length !== 1)
        throw Error("Gmail did not accept the reminder");
    },
    close: () => transport.close(),
  };
}
