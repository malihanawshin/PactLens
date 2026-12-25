"use server";
import { drizzle } from "drizzle-orm/neon-http";
import { store } from "../db/store";
import { auth } from "../lib/auth";
import { workspaceFor } from "../lib/workspace";

async function repository() {
  const url = process.env.DATABASE_URL;
  if (!url || !auth) throw Error("Workspace unavailable");
  const { data, error } = await auth.getSession();
  if (error) throw Error("Session unavailable");
  return store(drizzle(url), workspaceFor(data));
}
export async function listContracts() {
  return (await repository()).list();
}
export async function createContract(value: unknown) {
  return (await repository()).create(value);
}
export async function removeContract(id: string) {
  return (await repository()).remove(id);
}
export async function updateContract(id: string, value: unknown) {
  return (await repository()).update(id, value);
}

import { preferences } from "../db/reminders";
import { configured, personalWorkspace } from "../lib/resend";
async function reminderAccount() {
  if (!auth || !process.env.DATABASE_URL) throw Error("Sign in required");
  const { data, error } = await auth.getSession();
  if (error || !data?.user) throw Error("Sign in required");
  const scope = personalWorkspace();
  if (scope !== undefined && scope !== workspaceFor(data)) return null;
  return preferences(drizzle(process.env.DATABASE_URL), data.user);
}
export async function loadReminders() {
  if (!configured()) return null;
  const account = await reminderAccount();
  return account ? account.read() : null;
}
export async function saveReminders(value: unknown) {
  if (!configured()) throw Error("Reminders unavailable");
  const account = await reminderAccount();
  if (!account) throw Error("Reminders unavailable");
  await account.save(value);
  return account.read();
}
