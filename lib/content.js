import fs from "node:fs";
import path from "node:path";
import { ReviewError } from "./errors.js";

let cached = null;

const SNIPPET_SOURCES = [
  "card-1",
  "card-2",
  "card-3",
  "card-4",
  "intro",
  "headline",
  "headline_alt",
  "cta",
  "destination_url",
  "review_note",
  "card_note",
];

export function snippetSources() {
  return SNIPPET_SOURCES;
}

export function contentPath() {
  return process.env.CONTENT_PATH
    ? path.resolve(process.env.CONTENT_PATH)
    : path.join(process.cwd(), "content", "portal_content.json");
}

export function loadContent() {
  const file = contentPath();
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    throw new ReviewError(500, "content/portal_content.json is missing.");
  }
  if (cached && cached.file === file && cached.mtime === stat.mtimeMs) return cached.data;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    throw new ReviewError(500, "content/portal_content.json is not valid JSON.");
  }
  const content = validateContent(data);
  cached = { file, mtime: stat.mtimeMs, data: content };
  return content;
}

export function clearContentCache() {
  cached = null;
}

function validateContent(data) {
  if (!data || typeof data !== "object" || !Array.isArray(data.ads) || data.ads.length === 0) {
    throw new ReviewError(500, "portal_content.json needs an ads array.");
  }
  const seen = new Set();
  const ads = data.ads.map((ad) => validateAd(ad, seen));
  const listed = Array.isArray(data.reviewers)
    ? data.reviewers.filter((name) => typeof name === "string" && name.trim()).map((name) => name.trim())
    : [];
  return {
    title: typeof data.title === "string" && data.title.trim() ? data.title.trim() : "deepset LinkedIn short-cut ads: review",
    reviewers: listed,
    ads,
  };
}

function validateAd(ad, seen) {
  const id = requiredText(ad?.id, "ad id");
  if (!/^[A-Za-z0-9._-]+$/.test(id)) {
    throw new ReviewError(500, `Ad id “${id}” must be a plain token.`);
  }
  if (seen.has(id)) throw new ReviewError(500, `Ad id “${id}” is duplicated.`);
  seen.add(id);
  if (!Array.isArray(ad.cards) || ad.cards.length !== 4) {
    throw new ReviewError(500, `Ad “${id}” needs four on-video cards.`);
  }
  const cards = ad.cards.map((card, index) => {
    if (!Array.isArray(card) || card.length === 0 || card.some((line) => typeof line !== "string" || !line.trim())) {
      throw new ReviewError(500, `Ad “${id}” card ${index + 1} needs lines.`);
    }
    return card.map((line) => line.trim());
  });
  const linkedin = validateLinkedin(ad.linkedin, id);
  const runtime = Number(ad.runtime_s ?? 20);
  if (!Number.isFinite(runtime) || runtime <= 0) {
    throw new ReviewError(500, `Ad “${id}” needs runtime_s.`);
  }
  const video = mediaName(ad.video, id);
  const poster = mediaName(ad.poster, id);
  assertMedia(path.join(process.cwd(), "public", "videos", video), id);
  assertMedia(path.join(process.cwd(), "public", "posters", poster), id);
  return {
    id,
    title: requiredText(ad.title, `${id} title`),
    version: requiredText(ad.version, `${id} version`),
    video,
    poster,
    runtime_s: runtime,
    cards,
    linkedin,
    review_note: optionalText(ad.review_note),
    card_note: validateCardNote(ad.card_note, id),
    previous_version: ad.previous_version ? validatePreviousVersion(ad.previous_version, id) : null,
  };
}

function validatePreviousVersion(prev, id) {
  if (!prev || typeof prev !== "object") throw new ReviewError(500, `Ad “${id}” previous_version is invalid.`);
  if (!Array.isArray(prev.cards) || prev.cards.length !== 4) {
    throw new ReviewError(500, `Ad “${id}” previous_version needs four on-video cards.`);
  }
  const cards = prev.cards.map((card, index) => {
    if (!Array.isArray(card) || card.length === 0 || card.some((line) => typeof line !== "string" || !line.trim())) {
      throw new ReviewError(500, `Ad “${id}” previous_version card ${index + 1} needs lines.`);
    }
    return card.map((line) => line.trim());
  });
  const linkedin = validateLinkedin(prev.linkedin, `${id} previous_version`);
  const video = mediaName(prev.video, `${id} previous_version`);
  const poster = mediaName(prev.poster, `${id} previous_version`);
  assertMedia(path.join(process.cwd(), "public", "videos", video), `${id} previous_version`);
  assertMedia(path.join(process.cwd(), "public", "posters", poster), `${id} previous_version`);
  return {
    version: requiredText(prev.version, `${id} previous_version version`),
    video,
    poster,
    cards,
    linkedin,
    review_note: optionalText(prev.review_note),
    card_note: validateCardNote(prev.card_note, `${id} previous_version`),
  };
}

function validateLinkedin(value, id) {
  if (!value || typeof value !== "object") throw new ReviewError(500, `Ad “${id}” needs LinkedIn post copy.`);
  if (value.description != null && String(value.description).trim()) {
    throw new ReviewError(500, `Ad “${id}” must not include a LinkedIn description.`);
  }
  const destination = requiredText(value.destination_url, `${id} destination URL`);
  if (!/^https:\/\/www\.deepset\.ai\/[^\s]+$/.test(destination)) {
    throw new ReviewError(500, `Ad “${id}” destination URL is not a deepset link.`);
  }
  return {
    intro: requiredText(value.intro, `${id} introductory text`),
    headline: requiredText(value.headline, `${id} headline`),
    headline_alt: optionalText(value.headline_alt),
    cta: requiredText(value.cta, `${id} CTA`),
    destination_url: destination,
  };
}

function validateCardNote(value, id) {
  if (value == null) return null;
  if (typeof value !== "object") throw new ReviewError(500, `Ad “${id}” card note is invalid.`);
  const card = Number(value.card);
  if (!Number.isInteger(card) || card < 1 || card > 4) {
    throw new ReviewError(500, `Ad “${id}” card note needs a card number.`);
  }
  if (!Array.isArray(value.options) || value.options.length === 0) {
    throw new ReviewError(500, `Ad “${id}” card note needs options.`);
  }
  return {
    card,
    summary: requiredText(value.summary, `${id} card note`),
    options: value.options.map((option, index) => {
      if (typeof option === "string") return { text: requiredText(option, `${id} option ${index + 1}`), mark: "" };
      return {
        text: requiredText(option?.text, `${id} option ${index + 1}`),
        mark: optionalText(option?.mark),
      };
    }),
  };
}

function assertMedia(file, id) {
  if (!fs.existsSync(file)) throw new ReviewError(500, `Ad “${id}” is missing a media file.`);
}

function requiredText(value, label) {
  if (typeof value !== "string" || !value.trim()) throw new ReviewError(500, `Missing ${label}.`);
  return value.trim();
}

function optionalText(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

function mediaName(value, id) {
  if (typeof value !== "string" || !/^[A-Za-z0-9._-]+$/.test(value)) {
    throw new ReviewError(500, `Ad “${id}” has a media filename that is not a plain file name.`);
  }
  return value;
}

export function adIndex(content) {
  return new Map(content.ads.map((ad) => [ad.id, ad]));
}
