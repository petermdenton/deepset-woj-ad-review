import { redirect } from "next/navigation";
import { Header } from "../components/header.jsx";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }) {
  const query = await searchParams;
  if (query && Object.hasOwn(query, "admin")) redirect("/admin");
  return (
    <div className="page">
      <Header />
      <main className="gate">
        <p className="eyebrow">Private review</p>
        <h1>This review is locked.</h1>
        <p className="lede">Open the review link you were sent. It looks like <code>/r/…</code>.</p>
        <p className="foot-note">Private review for deepset. This is not an official deepset website.</p>
      </main>
    </div>
  );
}
