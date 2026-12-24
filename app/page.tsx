import { redirect } from "next/navigation";
import { auth } from "../lib/auth";
import Dashboard from "./dashboard";
export const dynamic = "force-dynamic";
export default async function Home() {
  if (!process.env.DATABASE_URL) return <Dashboard />;
  if (!auth)
    return (
      <main>
        Configure Neon Auth to open cloud workspaces. <a href="/demo">Explore the demo</a>
      </main>
    );
  const { data, error } = await auth.getSession();
  if (error || !data?.user) redirect("/auth/sign-in");
  return <Dashboard key={data.user.id} account={data.user.email} />;
}
