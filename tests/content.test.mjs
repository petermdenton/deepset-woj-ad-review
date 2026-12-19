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

function checkCut(label, cut) {
  const rendered = [
    cut.title ?? "",
    cut.review_note ?? "",
    ...cut.cards.map((lines) => lines.join("\n")),
    cut.linkedin.intro,
    cut.linkedin.headline,
    cut.linkedin.headline_alt ?? "",
    cut.linkedin.cta,
    cut.card_note?.summary ?? "",
    ...(cut.card_note?.options ?? []).map((option) => option.text),
  ].join("\n");
  scan(label, rendered);
  assert.match(rendered, /Haystack Enterprise Platform/);
  assert.equal(Object.hasOwn(cut.linkedin, "description"), false);
  assert.equal(/\bDeepset\b/.test(rendered), false);
  assert.equal(fs.existsSync(path.join(root, "public", "videos", cut.video)), true);
  assert.equal(fs.existsSync(path.join(root, "public", "posters", cut.poster)), true);
}

test("portal content has the four V2 ads with V1 history and clean copy", () => {
  const raw = fs.readFileSync(contentFile, "utf8");
  scan("portal_content.json", raw);
  const content = loadContent();
  assert.equal(content.ads.length, 4);
  assert.deepEqual(
    content.ads.map((ad) => ad.id),
    ["manufacturing-v3", "publishing-v2", "pharma-v2", "energy-v2"],
  );
  for (const ad of content.ads) {
    assert.equal(ad.version, "V2");
    checkCut(`${ad.id} V2`, ad);
    assert.ok(ad.previous_version, `${ad.id} should include previous_version`);
    assert.equal(ad.previous_version.version, "V1");
    checkCut(`${ad.id} V1`, ad.previous_version);
  }

  const mfg = content.ads.find((ad) => ad.id === "manufacturing-v3");
  assert.match(mfg.cards[0].join(" "), /900\+ people at Bosch/);

  const pub = content.ads.find((ad) => ad.id === "publishing-v2");
  assert.match(pub.cards[0].join(" "), /launching its AI copilot product to customers/);

  const pharma = content.ads.find((ad) => ad.id === "pharma-v2");
  assert.match(pharma.cards[0].join(" "), /Accelerate regulatory and medical writing/);
  assert.match(pharma.cards[3].join(" "), /Forward Deployed Engineers/);

  const energy = content.ads.find((ad) => ad.id === "energy-v2");
  assert.match(energy.cards[0].join(" "), /Bring sovereign AI to energy and utilities/);
  assert.match(energy.cards[3].join(" "), /Forward Deployed Engineers/);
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
