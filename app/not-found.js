import { Header } from "../components/header.jsx";

export default function NotFound() {
  return (
    <div className="page">
      <Header />
      <main className="gate">
        <h1>This review link is not valid.</h1>
        <p className="lede">Check the link you were sent.</p>
      </main>
    </div>
  );
}
