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
