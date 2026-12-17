import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { loadContent } from "../lib/content.js";

const root = process.cwd();
const contentFile = path.join(root, "content", "portal_content.json");

const banned = [
  /air[-\s]?gapped/i,
  /\bairbus\b/i,
  /on-prem(?:ises)?/i,
  /\bVPC\b/,
  /private cloud/i,
  /managed cloud/i,
  /\bprototype\b/i,
  /\bopenai\b/i,
  /\bchatgpt\b/i,
  /\bclaude\b/i,
  /\banthropic\b/i,
  /\bmidjourney\b/i,
  /\bpictory\b/i,
  /\belevenlabs\b/i,
  /\bheygen\b/i,
  /\bsynthesia\b/i,
];

function scan(label, text) {
  for (const pattern of banned) {
    assert.equal(pattern.test(text), false, `${label} matches ${pattern}`);
  }
  const collapsed = text.replace(/\s+/g, " ");
  assert.equal(/Haystack Enterprise(?! Platform)/.test(collapsed), false, `${label} splits Haystack Enterprise from Platform`);
  assert.equal(/Enterprise\s*\n\s*Platform/.test(text), false, `${label} breaks Enterprise and Platform across lines`);
}

test("portal content has the four ads and clean copy", () => {
  const raw = fs.readFileSync(contentFile, "utf8");
  scan("portal_content.json", raw);
  const content = loadContent();
  assert.equal(content.ads.length, 4);
  assert.deepEqual(
    content.ads.map((ad) => ad.id),
    ["manufacturing-v3", "publishing-v2", "pharma-v2", "energy-v2"],
  );
  for (const ad of content.ads) {
    const rendered = [
      ad.title,
      ad.review_note,
      ...ad.cards.map((lines) => lines.join("\n")),
      ad.linkedin.intro,
      ad.linkedin.headline,
      ad.linkedin.headline_alt,
      ad.linkedin.cta,
      ad.card_note?.summary ?? "",
      ...(ad.card_note?.options ?? []).map((option) => option.text),
    ].join("\n");
    scan(ad.id, rendered);
    assert.match(rendered, /Haystack Enterprise Platform/);
    assert.equal(Object.hasOwn(ad.linkedin, "description"), false);
    assert.equal(/\bDeepset\b/.test(rendered), false);
    assert.equal(fs.existsSync(path.join(root, "public", "videos", ad.video)), true);
    assert.equal(fs.existsSync(path.join(root, "public", "posters", ad.poster)), true);
  }

  const energy = content.ads.find((ad) => ad.id === "energy-v2");
  assert.equal(energy.linkedin.headline, "AI for technicians on infrastructure you run");
  assert.match(energy.linkedin.intro, /Your grid data stays on infrastructure you run\./);
  assert.deepEqual(energy.cards[1], ["Your grid data stays", "on infrastructure you run."]);

  const publishing = content.ads.find((ad) => ad.id === "publishing-v2");
  assert.equal(publishing.card_note.options.length, 3);
  assert.equal(publishing.card_note.options[0].mark, "Recommended");
  assert.match(publishing.cards[1].join(" "), /Haystack Enterprise Platform/);
});

test("client source does not carry blocked terms", () => {
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx|css|json|svg)$/.test(entry.name)) files.push(full);
    }
  }
  for (const dir of ["app", "components", "lib", "content"]) walk(path.join(root, dir));
  const blob = files.map((file) => fs.readFileSync(file, "utf8")).join("\n");
  scan("client source", blob);
});
