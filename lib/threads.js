export function threadComments(comments) {
  const list = comments ?? [];
  const top = list.filter((comment) => !comment.parent_id);
  const onCut = top
    .filter((comment) => comment.anchor === "video")
    .sort(
      (a, b) => (a.timestamp_sec ?? 0) - (b.timestamp_sec ?? 0) || a.created_at.localeCompare(b.created_at),
    );
  const onText = top
    .filter((comment) => comment.anchor !== "video")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const replies = new Map();
  for (const comment of list) {
    if (!comment.parent_id) continue;
    const bucket = replies.get(comment.parent_id) ?? [];
    bucket.push(comment);
    replies.set(comment.parent_id, bucket);
  }
  for (const bucket of replies.values()) {
    bucket.sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  return { onCut, onText, replies };
}
