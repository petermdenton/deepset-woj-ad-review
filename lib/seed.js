export const SEED_COMMENTS = [
  {
    id: "1e0538de-94c4-4e6b-894c-5c49daecb136",
    variant_id: "manufacturing-v3",
    parent_id: null,
    author_name: "Jay",
    body: "As of last LI post, 900+ users, 20% efficiency gaine; finalist for Open Bosch Award https://lnkd.in/p/gJFrph8X",
    anchor: "text",
    timestamp_sec: null,
    snippet: null,
    snippet_source: null,
    resolved: 0,
    created_at: "2026-12-18T19:54:19.892Z",
  },
  {
    id: "a1b2c3d4-1001-4a00-8000-000000000001",
    variant_id: "manufacturing-v3",
    parent_id: "1e0538de-94c4-4e6b-894c-5c49daecb136",
    author_name: "Peter",
    body: "Updated in V2: Card 1 now says 900+ people at Bosch. Kept the Bosch control and no-lock-in cards intact so the 20s cut stays tight — happy to swap in the 20% efficiency gain or Open Bosch Award finalist beat if you'd rather highlight those.",
    anchor: null,
    timestamp_sec: null,
    snippet: null,
    snippet_source: null,
    resolved: 0,
    created_at: "2026-12-19T00:25:00.000Z",
  },
  {
    id: "056fb4ee-23f7-4f90-999f-cddd620b8afc",
    variant_id: "publishing-v2",
    parent_id: null,
    author_name: "Jay",
    body: "launching it's AI copilot product to customers.  [its not clear right now and copilots are often considered internal].",
    anchor: "video",
    timestamp_sec: 1.143,
    snippet: null,
    snippet_source: null,
    resolved: 0,
    created_at: "2026-12-18T19:58:34.763Z",
  },
  {
    id: "a1b2c3d4-1002-4a00-8000-000000000002",
    variant_id: "publishing-v2",
    parent_id: "056fb4ee-23f7-4f90-999f-cddd620b8afc",
    author_name: "Peter",
    body: "Updated in V2: Card 1 now reads \"launching its AI copilot product to customers\" so it's clear MANZ's copilot is customer-facing.",
    anchor: null,
    timestamp_sec: null,
    snippet: null,
    snippet_source: null,
    resolved: 0,
    created_at: "2026-12-19T00:25:10.000Z",
  },
  {
    id: "a1b2c3d4-1003-4a00-8000-000000000003",
    variant_id: "pharma-v2",
    parent_id: null,
    author_name: "Peter",
    body: "Updated in V2 to address Jay's V1 note: Card 1 now leads with accelerating regulatory and medical writing grounded in your own scientific evidence, Card 2 keeps R&D data and IP under your control, Card 3 covers model and infrastructure choice with no lock-in, and Card 4 features Forward Deployed Engineers from deepset.",
    anchor: "text",
    timestamp_sec: null,
    snippet: "Lead with outcomes vs. we work in enterprise and pub orgs.",
    snippet_source: "card-1",
    resolved: 0,
    created_at: "2026-12-19T00:25:20.000Z",
  },
  {
    id: "a1b2c3d4-1004-4a00-8000-000000000004",
    variant_id: "energy-v2",
    parent_id: null,
    author_name: "Peter",
    body: "Updated in V2 to address Jay's V1 note: Card 1 now leads with sovereign AI for energy and utilities, Card 2 highlights AI agents accelerating research, regulatory reporting and field operations, Card 3 keeps control of data, models and infrastructure without vendor lock-in, and Card 4 features Forward Deployed Engineers from deepset.",
    anchor: "text",
    timestamp_sec: null,
    snippet: "Emphasize sovereignty, then hit outcomes.",
    snippet_source: "card-1",
    resolved: 0,
    created_at: "2026-12-19T00:25:30.000Z",
  },
];

export const SEED_SIGNOFFS = [
  {
    id: "08dd95af-db85-4b25-b7ef-08b24aef7bd3",
    variant_id: "manufacturing-v3",
    reviewer_name: "Jay",
    status: "approve",
    note: "My notes can update on next rev",
    updated_at: "2026-12-18T19:54:41.029Z",
  },
  {
    id: "f270d181-66db-4560-b9cb-b40fcbef2fbb",
    variant_id: "publishing-v2",
    reviewer_name: "Jay",
    status: "approve",
    note: "",
    updated_at: "2026-12-18T19:59:31.421Z",
  },
  {
    id: "01973ad2-0cb4-4834-bc9a-9e4b1cc50d73",
    variant_id: "pharma-v2",
    reviewer_name: "Jay",
    status: "changes",
    note: "I don't find the opening compelling.  Lead with outcomes vs. we work in enterprise and pub orgs.  Accelerate regulatory and medical writing with AI grounded in your own scientific evidence. Keep your R&D data and IP under your control, with the models and infrastructure you choose. deepset’s Forward Deployed Engineers build alongside your team.",
    updated_at: "2026-12-18T20:04:18.708Z",
  },
  {
    id: "12b9ccd3-2f60-4969-9e99-d556a7580b78",
    variant_id: "energy-v2",
    reviewer_name: "Jay",
    status: "changes",
    note: "Emphasize sovereignty, then hit outcomes.  Bring sovereign AI to energy and utilities. With the Haystack Enterprise Platform, build and operate AI agents that accelerate research, regulatory reporting and field operations. Retain control of your data, models and infrastructure, without vendor lock-in. deepset’s Forward Deployed Engineers build alongside your team.",
    updated_at: "2026-12-18T20:08:13.321Z",
  },
];

export function seedFeedback(database) {
  if (process.env.SKIP_SEED === "1") return;
  const insertComment = database.prepare(
    `INSERT OR IGNORE INTO comments
     (id, variant_id, parent_id, author_name, body, anchor, timestamp_sec, snippet, snippet_source, resolved, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const c of SEED_COMMENTS) {
    insertComment.run(
      c.id,
      c.variant_id,
      c.parent_id,
      c.author_name,
      c.body,
      c.anchor,
      c.timestamp_sec,
      c.snippet,
      c.snippet_source,
      c.resolved,
      c.created_at,
    );
  }
  const insertSignoff = database.prepare(
    `INSERT OR IGNORE INTO signoffs (id, variant_id, reviewer_name, status, note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const s of SEED_SIGNOFFS) {
    insertSignoff.run(s.id, s.variant_id, s.reviewer_name, s.status, s.note, s.updated_at);
  }
}
