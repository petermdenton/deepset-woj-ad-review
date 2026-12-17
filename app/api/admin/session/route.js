import { isAdminRequest } from "../../../../lib/auth.js";
import { respond } from "../../../../lib/respond.js";
import { exportBundle, feedbackCounts, getReview } from "../../../../lib/store.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(req) {
  if (!isAdminRequest(req)) return respond({ status: 401, body: { error: "Sign in to the admin view." } });
  try {
    const review = getReview();
    const bundle = exportBundle();
    return respond({
      status: 200,
      body: {
        ok: true,
        review_path: review ? `/r/${review.share_token}` : null,
        counts: feedbackCounts(),
        comments: bundle.comments,
        signoffs: bundle.signoffs,
      },
    });
  } catch (error) {
    console.error(error);
    return respond({ status: 500, body: { error: "Something went wrong." } });
  }
}
