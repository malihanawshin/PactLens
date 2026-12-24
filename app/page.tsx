import Dashboard from "./dashboard";
export const dynamic = "force-dynamic";
export default function Home() {
  return <Dashboard cloud={Boolean(process.env.DATABASE_URL)} />;
}
