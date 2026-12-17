import { notFound, redirect } from "next/navigation";
import { ReviewApp } from "../../../components/review-app.jsx";
import { ReviewError } from "../../../lib/errors.js";
import { reviewerNameKey } from "../../../lib/name-key.js";
import { reviewPayload } from "../../../lib/store.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function ReviewPage({ params, searchParams }) {
  const query = await searchParams;
  if (query && Object.hasOwn(query, "admin")) redirect("/admin");
  const { token } = await params;
  let review;
  try {
    review = reviewPayload(token);
  } catch (error) {
    if (!(error instanceof ReviewError)) throw error;
    return (
      <main className="gate">
        <h1>The review content could not be read.</h1>
        <p>{error.message}</p>
      </main>
    );
  }
  if (!review) notFound();
  const nameScript = `try{if(localStorage.getItem(${JSON.stringify(reviewerNameKey(token))}))document.documentElement.dataset.reviewerNamed="1"}catch(e){}`;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: nameScript }} />
      <ReviewApp token={token} initial={review} />
    </>
  );
}
