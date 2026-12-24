import { createHash } from "node:crypto";

// The caller supplies only the verified Neon session. Never accept a workspace from a form.
export function workspaceFor(session: { user: { id: string } } | null | undefined) {
  if (!session?.user?.id) throw new Error("Sign in to access your workspace");
  return createHash("sha256")
    .update("pactlens:personal:" + session.user.id)
    .digest("hex");
}
