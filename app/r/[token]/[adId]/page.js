import { notFound, redirect } from "next/navigation";
import { ReviewApp } from "../../../../components/review-app.jsx";
import { ReviewError } from "../../../../lib/errors.js";
import { reviewerNameKey } from "../../../../lib/name-key.js";
import { reviewPayload } from "../../../../lib/store.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function generateMetadata({ params }) {
  const { token, adId } = await params;
  try {
    const review = reviewPayload(token);
    const ad = review?.ads.find((item) => item.id === adId);
    if (!ad) return { title: "deepset review", robots: { index: false, follow: false } };
    return {
      title: `${ad.title} ${ad.version} · deepset review`,
      robots: { index: false, follow: false },
    };
  } catch {
    return { title: "deepset review", robots: { index: false, follow: false } };
  }
}

export default async function AdPage({ params, searchParams }) {
  const query = await searchParams;
  if (query && Object.hasOwn(query, "admin")) redirect("/admin");
  const { token, adId } = await params;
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
  if (!review.ads.some((ad) => ad.id === adId)) notFound();
  const nameScript = `try{if(localStorage.getItem(${JSON.stringify(reviewerNameKey(token))}))document.documentElement.dataset.reviewerNamed="1"}catch(e){}`;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: nameScript }} />
      <ReviewApp token={token} initial={review} adId={adId} />
    </>
  );
}
