import { redirect } from "next/navigation";
import { auth } from "../../../lib/auth";
import { Login } from "../../identity";
export const dynamic = "force-dynamic";
export default async function SignIn() {
  if (!auth || (await auth.getSession()).data?.user) redirect("/");
  return <Login />;
}
