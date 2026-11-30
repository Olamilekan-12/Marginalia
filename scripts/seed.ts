/**
 * Builds the demo notebook: three documents (uploaded, split into passages) and three conversations
 * whose citations are quoted verbatim from those passages. Idempotent: it rebuilds the demo reader's
 * data from scratch each run. Usage: pnpm db:seed
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Database } from "../src/lib/db/schema";
import { sentenceContaining, splitIntoPassages } from "../src/lib/ingest/passages";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const email = process.env.DEMO_EMAIL;
const password = process.env.DEMO_PASSWORD;
if (!url || !secret || !email || !password) throw new Error("Missing env: run via `pnpm db:seed`");

const db = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = <T,>(label: string, r: { data: T; error: { message: string } | null }): NonNullable<T> => {
  if (r.error) throw new Error(`${label}: ${r.error.message}`);
  return r.data as NonNullable<T>;
};

const FIXTURES = [
  { key: "trial", file: "trial-report.txt", title: "Veldrin phase III trial report" },
  { key: "sleep", file: "sleep-memory-review.txt", title: "Sleep and memory consolidation: a review" },
  { key: "heat", file: "urban-heat-brief.txt", title: "Urban heat adaptation: policy brief" },
] as const;
type Key = (typeof FIXTURES)[number]["key"];

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

async function main() {
  // 1. the demo reader
  const listed = ok("listUsers", await db.auth.admin.listUsers({ perPage: 200 }) as never) as unknown as { users: { id: string; email?: string }[] };
  let user = listed.users.find((u) => u.email === email);
  if (!user) {
    const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) throw created.error;
    user = created.data.user;
  } else await db.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  const owner = user.id;

  // 2. start clean: remove stored files, then rows (the cascade takes passages and citations with them)
  const old = ok("old docs", await db.from("documents").select("storage_path").eq("owner_id", owner));
  if (old.length) await db.storage.from("documents").remove(old.map((d) => d.storage_path));
  ok("wipe docs", await db.from("documents").delete().eq("owner_id", owner));
  ok("wipe conversations", await db.from("conversations").delete().eq("owner_id", owner));

  // 3. documents: upload the file, split the text into passages, mark the document ready
  const passagesByDoc = {} as Record<Key, { id: string; page: number | null; body: string }[]>;
  for (const f of FIXTURES) {
    const text = readFileSync(join(__dirname, "fixtures", f.file), "utf8");
    const buf = Buffer.from(text, "utf8");
    const id = randomUUID();
    const path = `${owner}/${id}/${f.file}`;
    const up = await db.storage.from("documents").upload(path, buf, { contentType: "text/plain", upsert: true });
    if (up.error) throw new Error(`upload ${f.file}: ${up.error.message}`);

    ok("document", await db.from("documents").insert({ id, owner_id: owner, title: f.title, filename: f.file, mime: "text/plain", bytes: buf.byteLength, storage_path: path, status: "processing" }));
    const pieces = splitIntoPassages(text);
    passagesByDoc[f.key] = ok("passages", await db.from("passages").insert(pieces.map((p) => ({ document_id: id, owner_id: owner, ordinal: p.ordinal, page: p.page, body: p.body }))).select("id, page, body"));
    ok("ready", await db.from("documents").update({ status: "ready", page_count: Math.max(...pieces.map((p) => p.page)), created_at: hoursAgo(60) }).eq("id", id));
  }

  // 4. conversations: every [n] marker is backed by a quote lifted verbatim from a real passage
  type Turn = { ask: string; answer: string; cites: { doc: Key; find: string }[] };
  const threads: { title: string; pinned?: boolean; startedHoursAgo: number; turns: Turn[] }[] = [
    {
      title: "Did the larger trial change the dosing guidance?",
      startedHoursAgo: 52,
      turns: [
        {
          ask: "Did the phase III trial change the dosing guidance for Veldrin?",
          answer: "No. The trial found no benefit above 40 mg daily [1], and the higher dose brought more adverse events: 58 percent of participants at 60 mg against 44 percent at 40 mg [2]. For that reason the authors recommend keeping the current ceiling until longer follow-up reports [3].",
          cites: [{ doc: "trial", find: "no additional benefit was observed above 40 mg daily" }, { doc: "trial", find: "58 percent" }, { doc: "trial", find: "recommend that the current dosing ceiling" }],
        },
        {
          ask: "What were the main limitations?",
          answer: "The authors name three: follow-up of only twenty-four weeks, participants drawn from specialist centres, and too few people over sixty to say anything firm about older adults [1]. A fifty-two week extension study is planned to report longer safety data [1].",
          cites: [{ doc: "trial", find: "Limitations include" }],
        },
      ],
    },
    {
      title: "How does sleep help memory?",
      startedHoursAgo: 30,
      turns: [
        {
          ask: "Which sleep stage matters most for remembering facts?",
          answer: "Slow-wave sleep is the stage most consistently linked to declarative memory [1]. A causal role is supported by experiments that boost slow oscillations with gentle stimulation and report better recall the next morning [2].",
          cites: [{ doc: "sleep", find: "most consistently linked" }, { doc: "sleep", find: "boost slow oscillations" }],
        },
        {
          ask: "And what about spindles?",
          answer: "Spindles that occur just after the peak of a slow oscillation predict how much of a memory is retained, and that coupling weakens with age [1]. Coupling strength explained more variance in next-day memory than total sleep time, although most of these studies are correlational and use small samples [2].",
          cites: [{ doc: "sleep", find: "just after the peak" }, { doc: "sleep", find: "more variance" }],
        },
      ],
    },
    {
      title: "Heat adaptation: what works fastest?",
      pinned: true,
      startedHoursAgo: 6,
      turns: [
        {
          ask: "Which heat measure protects people fastest, and which lasts longest?",
          answer: "Cooling centres and early warning can both be in place within one season, so they protect vulnerable people fastest [1]. Street trees are the most durable, but a newly planted tree gives little shade for roughly a decade [2]. The brief recommends beginning with early warning and outreach, requiring cool roofs at every re-roofing, and funding trees with a dedicated maintenance budget [3].",
          cites: [{ doc: "heat", find: "within one season" }, { doc: "heat", find: "roughly a decade" }, { doc: "heat", find: "begin with early warning" }],
        },
      ],
    },
  ];

  let citationCount = 0;
  for (const t of threads) {
    const startedAt = hoursAgo(t.startedHoursAgo);
    const conv = ok("conversation", await db.from("conversations").insert({ owner_id: owner, title: t.title, pinned: t.pinned ?? false, created_at: startedAt }).select("id").single());
    let minutes = 0;
    for (const turn of t.turns) {
      const stamp = (m: number) => new Date(Date.parse(startedAt) + m * 60_000).toISOString();
      const asked = ok("user message", await db.from("messages").insert({ conversation_id: conv.id, owner_id: owner, role: "user", content: turn.ask, created_at: stamp(minutes) }).select("id").single());
      const reply = ok("assistant message", await db.from("messages").insert({ conversation_id: conv.id, owner_id: owner, role: "assistant", content: turn.answer, reply_to: asked.id, created_at: stamp(minutes + 1) }).select("id").single());

      // Each [n] in the answer becomes a citation. Same n reused in one answer shares one source.
      const rows = turn.cites.map((c, i) => {
        const hit = passagesByDoc[c.doc].find((p) => p.body.toLowerCase().includes(c.find.toLowerCase()));
        if (!hit) throw new Error(`seed: no passage in ${c.doc} contains "${c.find}"`);
        const quote = sentenceContaining(hit.body, c.find);
        if (!quote) throw new Error(`seed: could not isolate a sentence for "${c.find}"`);
        return { message_id: reply.id, passage_id: hit.id, owner_id: owner, n: i + 1, quote };
      });
      ok("citations", await db.from("citations").insert(rows));
      citationCount += rows.length;
      minutes += 3;
    }
    // The trigger stamps last_message_at with "now"; restore a believable spread for the conversation list.
    ok("recency", await db.from("conversations").update({ last_message_at: new Date(Date.parse(startedAt) + minutes * 60_000).toISOString() }).eq("id", conv.id));
  }

  console.log(`seeded ${FIXTURES.length} documents, ${Object.values(passagesByDoc).flat().length} passages, ${threads.length} conversations, ${citationCount} citations for ${email}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
