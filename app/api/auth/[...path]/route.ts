import { auth } from "../../../../lib/auth";
const unavailable = async () =>
  Response.json({ error: "Authentication unavailable" }, { status: 503 });
export const { GET, POST, PUT, DELETE, PATCH } = auth?.handler() ?? {
  GET: unavailable,
  POST: unavailable,
  PUT: unavailable,
  DELETE: unavailable,
  PATCH: unavailable,
};
