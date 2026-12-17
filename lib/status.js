export function adStatus(ad) {
  const signoffs = ad?.signoffs ?? [];
  const comments = ad?.comments ?? [];
  if (signoffs.some((row) => row.status === "reject")) return { key: "reject", label: "Rejected" };
  if (signoffs.some((row) => row.status === "changes")) return { key: "changes", label: "Needs changes" };
  if (signoffs.some((row) => row.status === "approve")) return { key: "signed", label: "Signed off" };
  if (comments.length === 0) return { key: "empty", label: "No comments" };
  const count = comments.length;
  return { key: "comments", label: count === 1 ? "1 comment" : `${count} comments` };
}

export function statusLabel(status) {
  if (status === "approve") return "Approved";
  if (status === "changes") return "Needs changes";
  if (status === "reject") return "Rejected";
  return "Waiting";
}

function pushName(names, name) {
  if (!name) return;
  if (names.some((existing) => existing.toLowerCase() === String(name).toLowerCase())) return;
  names.push(name);
}

export function signoffRoster(reviewers, signoffs, currentName) {
  const names = [];
  for (const name of reviewers ?? []) pushName(names, name);
  if (currentName) pushName(names, currentName);
  for (const signoff of signoffs ?? []) pushName(names, signoff.reviewer_name);
  return names.map((name) => {
    const row = (signoffs ?? []).find((signoff) => signoff.reviewer_name.toLowerCase() === name.toLowerCase());
    return {
      name,
      status: row?.status ?? "waiting",
      note: row?.note ?? "",
      updated_at: row?.updated_at ?? null,
    };
  });
}
