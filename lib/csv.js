export function toCsv(rows, headers) {
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((header) => cell(row[header])).join(","));
  }
  return `${lines.join("\n")}\n`;
}

function cell(value) {
  if (value == null) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export const EXPORT_HEADERS = [
  "record_type",
  "ad_id",
  "ad_title",
  "version",
  "id",
  "parent_id",
  "author",
  "anchor",
  "timestamp_sec",
  "snippet",
  "snippet_source",
  "body",
  "resolved",
  "status",
  "note",
  "at",
];
