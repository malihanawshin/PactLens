import "./style.css";

export const metadata = {
  title: "PactLens • Contract overview",
  description: "Track annual spend and cancellation deadlines.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
