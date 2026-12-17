import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const port = process.env.SMOKE_PORT || "4327";
const token = "smoke-review-token";
const password = "smoke-admin-pass";
const base = `http://127.0.0.1:${port}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "deepset-smoke-"));

if (!existsSync(path.join(process.cwd(), ".next"))) {
  console.error("Build first: npm run build");
  process.exit(1);
}

const child = spawn("npm", ["run", "start"], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: port,
    HOSTNAME: "0.0.0.0",
    DATA_DIR: dataDir,
    REVIEW_TOKEN: token,
    ADMIN_PASSWORD: password,
    SESSION_SECRET: "smoke-session-secret-value",
    COOKIE_SECURE: "0",
    NODE_ENV: "production",
  },
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
});

let logs = "";
child.stdout.on("data", (chunk) => {
  logs += chunk;
});
child.stderr.on("data", (chunk) => {
  logs += chunk;
});

async function get(url, options) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
}

async function ready() {
  const started = Date.now();
  while (Date.now() - started < 30000) {
    if (child.exitCode != null) throw new Error(`Server exited early.\n${logs}`);
    try {
      const response = await get(`${base}/api/health`);
      if (response.ok) return;
    } catch {
      /* still booting */
    }
    await delay(300);
  }
  throw new Error(`Health check did not pass.\n${logs}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const videos = [
  "deepset-manufacturing-short-restyle-v3.mp4",
  "deepset-publishing-short-restyle-v2.mp4",
  "deepset-pharma-short-restyle-v2.mp4",
  "deepset-energy-short-restyle-v2.mp4",
];

try {
  await ready();

  const health = await get(`${base}/api/health`);
  const healthBody = await health.json();
  assert(health.status === 200 && healthBody.ok === true, `health ${health.status}`);

  const missing = await get(`${base}/r/wrong-token`);
  assert(missing.status === 404, `bad link ${missing.status}`);

  const page = await get(`${base}/r/${token}`);
  const html = await page.text();
  assert(page.status === 200, `review page ${page.status}`);
  for (const title of ["Manufacturing", "Publishing", "Pharma", "Energy"]) {
    assert(html.includes(title), `missing ${title}`);
  }
  assert(html.includes("Haystack Enterprise Platform"), "platform name");
  assert(html.includes("AI for technicians on infrastructure you run"), "energy headline");
  assert(html.includes("Your grid data stays on infrastructure you run."), "energy intro");
  assert(!/air[-\s]?gapped/i.test(html), "banned deployment term");
  assert(!/airbus/i.test(html), "banned name");
  assert(!html.includes(">Description<") && !html.includes("Description"), "no description field");

  const home = await get(`${base}/`);
  const homeHtml = await home.text();
  assert(home.status === 200, "home");
  assert(homeHtml.includes("This review is locked."), "locked home");
  assert(!homeHtml.includes("Bosch") && !homeHtml.includes("MANZ"), "home hides ad copy");

  for (const file of videos) {
    const video = await get(`${base}/videos/${file}`, { headers: { range: "bytes=0-1023" } });
    assert(video.status === 206, `${file} ${video.status}`);
    assert((video.headers.get("content-type") || "").includes("video/mp4"), `${file} type ${video.headers.get("content-type")}`);
    assert((video.headers.get("content-range") || "").startsWith("bytes 0-1023/"), `${file} range`);
    await video.arrayBuffer();
  }

  const comment = await get(`${base}/api/review/${token}/comments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      variant_id: "energy-v2",
      author_name: "Wojciech",
      body: "Smoke: card 2 reads clearly.",
      anchor: "video",
      timestamp_sec: 4.5,
    }),
  });
  const commentBody = await comment.json();
  assert(comment.status === 201, `comment ${comment.status}`);

  const reply = await get(`${base}/api/review/${token}/comments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      variant_id: "energy-v2",
      author_name: "Alex",
      body: "Smoke: reply under that note.",
      parent_id: commentBody.comment.id,
    }),
  });
  assert(reply.status === 201, `reply ${reply.status}`);

  const resolved = await get(`${base}/api/review/${token}/comments/${commentBody.comment.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ resolved: true }),
  });
  const resolvedBody = await resolved.json();
  assert(resolved.status === 200 && resolvedBody.comment.resolved === true, "resolve");

  const signoff = await get(`${base}/api/review/${token}/signoffs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      variant_id: "energy-v2",
      author_name: "Wojciech",
      status: "approve",
      note: "Smoke approval",
    }),
  });
  assert(signoff.status === 200, `signoff ${signoff.status}`);

  const denied = await get(`${base}/api/admin/export?format=json`);
  assert(denied.status === 401, "export locked");
  const session = await get(`${base}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password }),
  });
  assert(session.status === 200, "admin login");
  const cookie = session.headers.get("set-cookie").split(";")[0];
  const csv = await get(`${base}/api/admin/export?format=csv`, { headers: { cookie } });
  const csvText = await csv.text();
  assert(csv.status === 200, "csv");
  assert(csvText.includes("Smoke: card 2 reads clearly."), "csv comment");
  assert(csvText.includes("Smoke: reply under that note."), "csv reply");
  assert(csvText.includes("signoff") && csvText.includes("Smoke approval"), "csv sign-off");
  const json = await get(`${base}/api/admin/export?format=json`, { headers: { cookie } });
  const jsonBody = await json.json();
  assert(jsonBody.comments.find((row) => row.id === commentBody.comment.id).resolved === true, "json resolved");
  assert(jsonBody.signoffs[0].status === "approve", "json sign-off");

  console.log("Smoke test passed.");
} catch (error) {
  console.error(error);
  console.error(logs);
  process.exitCode = 1;
} finally {
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }
  await delay(400);
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    /* already stopped */
  }
  rmSync(dataDir, { recursive: true, force: true });
}
