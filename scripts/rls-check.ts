/**
 * Attacks the live database and storage as real people: the demo reader (A), a stranger (B), and nobody.
 * A denial only counts if it is the SPECIFIC denial expected. Any other error could be a bug that
 * happens to look like protection. Usage: pnpm db:test-rls (after pnpm db:seed)
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { Database } from "../src/lib/db/schema";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, opts);

let failed = 0;
let passed = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `  ${detail}`}`);
  if (ok) passed++;
  else failed++;
}
const RLS_OR_GRANT = "42501"; // permission denied / row-level security violation
const FK = "23503"; // foreign key violation
const code = (e: { code?: string } | null | undefined) => e?.code;

async function signIn(email: string, password: string) {
  const c = createClient<Database>(url, pub, opts);
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign in ${email}: ${error.message}`);
  return c;
}

async function main() {
  const stamp = Date.now();
  const strangerEmail = `stranger+${stamp}@marginalia.test`;
  const pw = `Test-${Math.random().toString(36).slice(2)}-9`;
  const made = await admin.auth.admin.createUser({ email: strangerEmail, password: pw, email_confirm: true });
  if (made.error) throw made.error;
  const bId = made.data.user.id;

  try {
    const a = await signIn(process.env.DEMO_EMAIL!, process.env.DEMO_PASSWORD!);
    const b = await signIn(strangerEmail, pw);
    const nobody = createClient<Database>(url, pub, opts);
    const aId = (await a.auth.getUser()).data.user!.id;

    // Fixtures for the stranger, so cross-owner attacks have something real to aim at.
    const bDoc = randomUUID();
    await admin.from("documents").insert({ id: bDoc, owner_id: bId, title: "Stranger notes", filename: "n.txt", mime: "text/plain", bytes: 10, storage_path: `${bId}/${bDoc}/n.txt`, status: "ready" });
    const { data: bPassage } = await admin.from("passages").insert({ document_id: bDoc, owner_id: bId, ordinal: 0, page: 1, body: "A private passage about quasar telemetry." }).select("id").single();

    const { data: aConvs } = await a.from("conversations").select("id, title, pinned");
    const aConv = aConvs![0];

    // ── nobody
    for (const t of ["conversations", "messages", "documents", "passages", "citations"] as const) {
      const r = await nobody.from(t).select("*").limit(1);
      check(`anonymous reads nothing from ${t}`, !!r.error || (r.data ?? []).length === 0, JSON.stringify(r.data));
    }

    // ── isolation between readers
    check("A sees their three seeded conversations", (aConvs?.length ?? 0) >= 3);
    for (const t of ["conversations", "messages", "documents", "passages", "citations"] as const) {
      const r = await b.from(t).select("owner_id");
      // B may see B's own rows (the stranger fixtures). What must never appear is a row owned by A.
      check(`B reads none of A's rows from ${t}`, !r.error && (r.data ?? []).every((row) => row.owner_id === bId), JSON.stringify(r.data?.filter((row) => row.owner_id !== bId).slice(0, 1)));
    }

    // ── ownership is structural: composite keys refuse a mismatched parent
    const intrude = await b.from("messages").insert({ conversation_id: aConv.id, content: "hello", role: "user" });
    check("B cannot post into A's conversation (composite FK, 23503)", code(intrude.error) === FK, JSON.stringify(intrude.error));
    const spoofOwner = await a.from("messages").insert({ conversation_id: aConv.id, content: "x", role: "user", owner_id: bId } as never);
    check("A cannot set owner_id themselves (no column grant)", code(spoofOwner.error) === RLS_OR_GRANT, JSON.stringify(spoofOwner.error));
    const { data: aMsg } = await admin.from("messages").select("id").eq("owner_id", aId).eq("role", "assistant").limit(1).single();
    const crossCite = await admin.from("citations").insert({ message_id: aMsg!.id, passage_id: bPassage!.id, owner_id: aId, n: 50, quote: "x" });
    check("even the service role cannot cite another reader's passage (composite FK)", code(crossCite.error) === FK, JSON.stringify(crossCite.error));

    // ── model output is machine-written
    const forged = await a.from("messages").insert({ conversation_id: aConv.id, content: "Totally sourced answer [1]", role: "assistant" });
    check("A cannot forge an assistant message", code(forged.error) === RLS_OR_GRANT, JSON.stringify(forged.error));
    const forgedCite = await a.from("citations").insert({ message_id: aMsg!.id, passage_id: bPassage!.id, owner_id: aId, n: 60, quote: "x" } as never);
    check("A cannot write citations", code(forgedCite.error) === RLS_OR_GRANT, JSON.stringify(forgedCite.error));
    const forgedPassage = await a.from("passages").insert({ document_id: bDoc, owner_id: aId, ordinal: 9, body: "x" } as never);
    check("A cannot write passages", code(forgedPassage.error) === RLS_OR_GRANT, JSON.stringify(forgedPassage.error));

    // ── messages are immutable once written
    const edit = await a.from("messages").update({ content: "I rewrote history" } as never).eq("id", aMsg!.id).select("id");
    check("A cannot edit a message's content (column grant)", code(edit.error) === RLS_OR_GRANT, JSON.stringify(edit.error));
    const keep = await a.from("messages").update({ kept: false }).eq("id", aMsg!.id).select("kept");
    check("A can still mark a reply as not kept", keep.data?.[0]?.kept === false, JSON.stringify(keep.error));
    await a.from("messages").update({ kept: true }).eq("id", aMsg!.id);

    // ── compare mode: choosing and discarding belong to the person whose answers they are
    const pair = await admin.from("messages").insert([
      { conversation_id: aConv.id, owner_id: aId, role: "assistant", content: "Brief", status: "complete", variant: "concise", kept: false, reply_to: aMsg!.id },
      { conversation_id: aConv.id, owner_id: aId, role: "assistant", content: "Detailed", status: "complete", variant: "thorough", kept: false, reply_to: aMsg!.id },
    ]).select("id, variant");
    const brief = pair.data!.find((m) => m.variant === "concise")!.id;
    const detailed = pair.data!.find((m) => m.variant === "thorough")!.id;
    const bKeeps = await b.from("messages").update({ kept: true }).eq("id", brief).select("id");
    check("B cannot keep A's compared answer", (bKeeps.data ?? []).length === 0, JSON.stringify(bKeeps));
    const bDrops = await b.from("messages").delete().eq("id", detailed).select("id");
    const stillThere = await admin.from("messages").select("id").eq("id", detailed);
    check("B cannot discard A's compared answer", (bDrops.data ?? []).length === 0 && (stillThere.data ?? []).length === 1, JSON.stringify(bDrops));
    const aKeeps = await a.from("messages").update({ kept: true }).eq("id", brief).select("kept");
    check("A can keep one of their compared answers", aKeeps.data?.[0]?.kept === true, JSON.stringify(aKeeps.error));
    const aDrops = await a.from("messages").delete().eq("reply_to", aMsg!.id).eq("kept", false).neq("id", brief).select("id");
    check("A can discard the one they did not choose", (aDrops.data ?? []).length === 1 && aDrops.data![0].id === detailed, JSON.stringify(aDrops));
    const forgedVariant = await a.from("messages").update({ variant: "thorough" } as never).eq("id", brief).select("id");
    check("A cannot relabel an answer's variant (column grant)", code(forgedVariant.error) === RLS_OR_GRANT, JSON.stringify(forgedVariant.error));
    await admin.from("messages").delete().eq("id", brief);

    // ── reports: snapshots that belong to one reader
    const goodBody = { version: 1, summary: { questions: 0, sources: 0, documents: 0, findings: [], omitted: 0 }, sections: [], sources: [] };
    const mkConv = await a.from("conversations").insert({ title: "report source" }).select("id").single();
    const mkReport = await a.from("reports").insert({ conversation_id: mkConv.data!.id, title: "Mine", body: goodBody } as never).select("id, owner_id").single();
    check("A can save a report of their own conversation", !!mkReport.data?.id && mkReport.data.owner_id === aId, JSON.stringify(mkReport.error));
    const reportId = mkReport.data!.id;

    const bReads = await b.from("reports").select("id").eq("id", reportId);
    check("B cannot read A's report", (bReads.data ?? []).length === 0, JSON.stringify(bReads.data));
    const bRenames = await b.from("reports").update({ title: "Hijacked" }).eq("id", reportId).select("id");
    check("B cannot rename A's report", (bRenames.data ?? []).length === 0, JSON.stringify(bRenames));
    const bDeletes = await b.from("reports").delete().eq("id", reportId).select("id");
    const survives = await admin.from("reports").select("id").eq("id", reportId);
    check("B cannot delete A's report", (bDeletes.data ?? []).length === 0 && (survives.data ?? []).length === 1, JSON.stringify(bDeletes));
    const bPointsAtA = await b.from("reports").insert({ conversation_id: aConv.id, title: "Spy", body: goodBody } as never);
    check("B cannot make a report pointing at A's conversation (composite key)", code(bPointsAtA.error) === "23503", JSON.stringify(bPointsAtA.error));
    const bForgesOwner = await b.from("reports").insert({ owner_id: aId, title: "Forged", body: goodBody } as never);
    check("B cannot save a report in A's name", code(bForgesOwner.error) === RLS_OR_GRANT, JSON.stringify(bForgesOwner.error));

    const rename = await a.from("reports").update({ title: "Renamed" }).eq("id", reportId).select("title").single();
    check("A can rename their report", rename.data?.title === "Renamed", JSON.stringify(rename.error));
    const rewrite = await a.from("reports").update({ body: { ...goodBody, sections: [{ question: "x", answer: "forged", status: "complete" }] } } as never).eq("id", reportId).select("id");
    check("A cannot rewrite a saved report's content (column grant)", code(rewrite.error) === RLS_OR_GRANT, JSON.stringify(rewrite.error));
    const notObject = await a.from("reports").insert({ title: "Array", body: [] } as never);
    check("a report body must be a JSON object", code(notObject.error) === "23514", JSON.stringify(notObject.error));
    const noTitle = await a.from("reports").insert({ title: "", body: goodBody } as never);
    check("a report needs a title", code(noTitle.error) === "23514", JSON.stringify(noTitle.error));
    const hugeReport = await a.from("reports").insert({ title: "Huge", body: { ...goodBody, pad: "x".repeat(1_200_000) } } as never);
    check("an oversized report body is refused", code(hugeReport.error) === "23514" || !!hugeReport.error, JSON.stringify(hugeReport.error)?.slice(0, 120));

    await a.from("conversations").delete().eq("id", mkConv.data!.id);
    const orphan = await a.from("reports").select("id, conversation_id, owner_id").eq("id", reportId).single();
    check("deleting the conversation keeps the report, with the link cleared", orphan.data?.conversation_id === null && orphan.data.owner_id === aId, JSON.stringify(orphan));
    await a.from("reports").delete().eq("id", reportId);
    const gone = await admin.from("reports").select("id").eq("id", reportId);
    check("A can delete their report", (gone.data ?? []).length === 0);
    const touch = await a.from("conversations").update({ last_message_at: new Date().toISOString() } as never).eq("id", aConv.id).select("id");
    check("A cannot set last_message_at (only the trigger may)", code(touch.error) === RLS_OR_GRANT, JSON.stringify(touch.error));

    // ── conversations: create, rename, pin, delete cascades, trigger bumps recency
    const created = await a.from("conversations").insert({ title: "attack test" }).select("id, last_message_at").single();
    check("A can create a conversation", !!created.data?.id, JSON.stringify(created.error));
    const cid = created.data!.id;
    const renamed = await a.from("conversations").update({ title: "renamed", pinned: true }).eq("id", cid).select("title, pinned").single();
    check("A can rename and pin", renamed.data?.title === "renamed" && renamed.data.pinned === true, JSON.stringify(renamed.error));
    const bRename = await b.from("conversations").update({ title: "hijacked" }).eq("id", cid).select("id");
    check("B's update of A's conversation affects 0 rows", (bRename.data ?? []).length === 0 && !bRename.error);
    const before = created.data!.last_message_at;
    await new Promise((r) => setTimeout(r, 1100));
    const msg = await a.from("messages").insert({ conversation_id: cid, content: "a question", role: "user" }).select("id").single();
    check("A can post a prompt", !!msg.data?.id, JSON.stringify(msg.error));
    const after = (await a.from("conversations").select("last_message_at").eq("id", cid).single()).data!.last_message_at;
    check("posting a message bumps the conversation's recency (trigger)", new Date(after).getTime() > new Date(before).getTime());
    const bDelete = await b.from("conversations").delete().eq("id", cid).select("id");
    check("B cannot delete A's conversation", (bDelete.data ?? []).length === 0);
    await a.from("conversations").delete().eq("id", cid);
    const orphans = await admin.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", cid);
    check("deleting a conversation removes its messages (cascade)", orphans.count === 0, `left=${orphans.count}`);

    // ── documents: status belongs to the ingest job
    const docId = randomUUID();
    const registerOk = await a.from("documents").insert({ id: docId, title: "Mine", filename: "m.txt", mime: "text/plain", bytes: 5, storage_path: `${aId}/${docId}/m.txt` } as never).select("status").single();
    check("A can register a document, and it starts as 'uploaded'", registerOk.data?.status === "uploaded", JSON.stringify(registerOk.error));
    const selfReady = await a.from("documents").insert({ title: "Fake", filename: "f.txt", mime: "text/plain", bytes: 5, storage_path: `${aId}/${randomUUID()}/f.txt`, status: "ready" } as never);
    check("A cannot register a document as already 'ready'", code(selfReady.error) === RLS_OR_GRANT, JSON.stringify(selfReady.error));
    const selfPromote = await a.from("documents").update({ status: "ready" } as never).eq("id", docId).select("id");
    check("A cannot change a document's status", code(selfPromote.error) === RLS_OR_GRANT, JSON.stringify(selfPromote.error));
    const selfLock = await a.from("documents").update({ processing_since: new Date().toISOString() } as never).eq("id", docId).select("id");
    check("A cannot forge the ingest lock on a document", code(selfLock.error) === RLS_OR_GRANT, JSON.stringify(selfLock.error));
    const lockOnInsert = await a.from("documents").insert({ title: "Locked", filename: "l.txt", mime: "text/plain", bytes: 5, storage_path: `${aId}/${randomUUID()}/l.txt`, processing_since: new Date().toISOString() } as never);
    check("A cannot set the ingest lock when registering a document", code(lockOnInsert.error) === RLS_OR_GRANT, JSON.stringify(lockOnInsert.error));
    const retitle = await a.from("documents").update({ title: "Better title" }).eq("id", docId).select("title").single();
    check("A can rename a document", retitle.data?.title === "Better title", JSON.stringify(retitle.error));
    const intoB = await a.from("documents").insert({ title: "x", filename: "x.txt", mime: "text/plain", bytes: 5, storage_path: `${bId}/${randomUUID()}/x.txt` } as never);
    check("A cannot register a document pointing into B's folder (path check, 23514)", code(intoB.error) === "23514", JSON.stringify(intoB.error));
    const wrongId = await a.from("documents").insert({ id: randomUUID(), title: "x", filename: "x.txt", mime: "text/plain", bytes: 5, storage_path: `${aId}/${randomUUID()}/x.txt` } as never);
    check("a document's path must contain its own id (23514)", code(wrongId.error) === "23514", JSON.stringify(wrongId.error));
    const badMime = await a.from("documents").insert({ title: "x", filename: "x.exe", mime: "application/x-msdownload", bytes: 5, storage_path: `${aId}/${randomUUID()}/x.exe` } as never);
    check("database rejects a disallowed file type (23514)", code(badMime.error) === "23514", JSON.stringify(badMime.error));
    const tooBig = await a.from("documents").insert({ title: "x", filename: "x.txt", mime: "text/plain", bytes: 11_000_000, storage_path: `${aId}/${randomUUID()}/x.txt` } as never);
    check("database rejects a file over 10 MB (23514)", code(tooBig.error) === "23514", JSON.stringify(tooBig.error));
    await a.from("documents").delete().eq("id", docId);

    // ── retrieval respects ownership
    const mine = await a.rpc("search_passages", { p_query: "dosing ceiling" });
    check("A's search finds A's passages, with a highlighted snippet", (mine.data?.length ?? 0) > 0 && mine.data!.every((r) => r.snippet.includes("<<")), JSON.stringify(mine.error));
    const ranked = (mine.data ?? []).map((r) => r.rank);
    check("results come back best first", ranked.every((r, i) => i === 0 || ranked[i - 1] >= r));
    const theirs = await b.rpc("search_passages", { p_query: "dosing ceiling" });
    check("B's search of the same words finds nothing of A's", (theirs.data ?? []).length === 0, JSON.stringify(theirs.data?.slice(0, 1)));
    const bOwn = await b.rpc("search_passages", { p_query: "quasar telemetry" });
    check("B can search B's own passages", (bOwn.data?.length ?? 0) === 1);
    const anonSearch = await nobody.rpc("search_passages", { p_query: "dosing" });
    check("anonymous cannot call search_passages", code(anonSearch.error) === RLS_OR_GRANT, JSON.stringify(anonSearch.error));
    const hostile = await a.rpc("search_passages", { p_query: `'); drop table passages; -- & | ! ( )` });
    check("hostile search text is just text (no error, no effect)", !hostile.error, JSON.stringify(hostile.error));

    // ── citations are honest
    const { data: cites } = await admin.from("citations").select("quote, owner_id, passages(body, owner_id)").eq("owner_id", aId);
    const honest = (cites ?? []).every((c) => {
      const p = c.passages as unknown as { body: string; owner_id: string } | null;
      return !!p && p.owner_id === c.owner_id && p.body.includes(c.quote);
    });
    check(`every one of the ${cites?.length} seeded citations quotes its passage verbatim`, honest && (cites?.length ?? 0) > 0);

    // ── storage: private bucket, per-reader folders, enforced limits
    const { data: aDoc } = await a.from("documents").select("storage_path").limit(1).single();
    const own = await a.storage.from("documents").download(aDoc!.storage_path);
    check("A can download their own file", !own.error && !!own.data, JSON.stringify(own.error));
    const steal = await b.storage.from("documents").download(aDoc!.storage_path);
    check("B cannot download A's file", !!steal.error && !steal.data);
    const anonFile = await nobody.storage.from("documents").download(aDoc!.storage_path);
    check("anonymous cannot download A's file", !!anonFile.error);
    const publicUrl = await fetch(`${url}/storage/v1/object/public/documents/${aDoc!.storage_path}`);
    check("the bucket is not publicly readable", publicUrl.status >= 400, `status ${publicUrl.status}`);
    const plant = await b.storage.from("documents").upload(`${aId}/${randomUUID()}/evil.txt`, new Blob(["x"], { type: "text/plain" }));
    check("B cannot upload into A's folder", !!plant.error);
    const listing = await b.storage.from("documents").list(aId);
    check("B cannot list A's folder", (listing.data ?? []).length === 0);
    const png = await a.storage.from("documents").upload(`${aId}/${randomUUID()}/pic.png`, new Blob([new Uint8Array(16)], { type: "image/png" }));
    check("the bucket refuses a PNG (type allow-list)", !!png.error, JSON.stringify(png.data));
    const huge = await a.storage.from("documents").upload(`${aId}/${randomUUID()}/big.txt`, new Blob([new Uint8Array(11 * 1024 * 1024)], { type: "text/plain" }));
    check("the bucket refuses an 11 MB file (size limit)", !!huge.error, JSON.stringify(huge.data));
    const okPath = `${aId}/${randomUUID()}/ok.txt`;
    const okUp = await a.storage.from("documents").upload(okPath, new Blob(["fine"], { type: "text/plain" }));
    check("A can upload a small text file into their own folder", !okUp.error, JSON.stringify(okUp.error));
    await a.storage.from("documents").remove([okPath]);

    // ── deleting a document takes its passages and citations with it
    const victim = randomUUID();
    await admin.from("documents").insert({ id: victim, owner_id: aId, title: "Temp", filename: "t.txt", mime: "text/plain", bytes: 9, storage_path: `${aId}/${victim}/t.txt`, status: "ready" });
    const { data: vp } = await admin.from("passages").insert({ document_id: victim, owner_id: aId, ordinal: 0, page: 1, body: "Temporary passage for cascade." }).select("id").single();
    await admin.from("citations").insert({ message_id: aMsg!.id, passage_id: vp!.id, owner_id: aId, n: 90, quote: "Temporary passage for cascade." });
    await a.from("documents").delete().eq("id", victim);
    const leftP = await admin.from("passages").select("id", { count: "exact", head: true }).eq("document_id", victim);
    const leftC = await admin.from("citations").select("message_id", { count: "exact", head: true }).eq("passage_id", vp!.id);
    check("deleting a document cascades to its passages and citations", leftP.count === 0 && leftC.count === 0, `passages=${leftP.count} citations=${leftC.count}`);
  } finally {
    await admin.from("documents").delete().eq("owner_id", bId);
    await admin.auth.admin.deleteUser(bId);
  }

  console.log(failed ? `\n${failed} of ${passed + failed} checks FAILED` : `\nAll ${passed} checks passed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
