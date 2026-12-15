// Server side of Thrive team challenges. Every change is checked against the member's private key (stored hashed).
import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanName, cleanTeamName, CODE_RE, nameOk, newCode, newKey, type TeamBoard, type TeamEvent, type TeamKind, type TeamMember } from "./thriveteams";
import { challengeById, goalById, levelsOf } from "./thrivegoals";

type Row = { code: string; client_id: string; kind: TeamKind; ref: string; name: string; ends: string; data: Data };
type Data = { members: (TeamMember & { kh: string })[]; fives: { from: string; to: string; at: string }[]; feed: TeamEvent[] };
const hash = (k: string) => createHash("sha256").update(k).digest("hex");
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const addDays = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ymd = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : "");
const int = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));

/** What the member is doing: a level of the team's goal, or the team's challenge. */
function memberRef(kind: TeamKind, teamRef: string, ref: unknown) {
  if (kind === "ch") return challengeById(teamRef) ? { ref: teamRef, level: undefined, total: challengeById(teamRef)!.days } : null;
  const head = goalById(teamRef);
  const g = goalById(String(ref ?? "")) ?? head;
  if (!head || !g || !levelsOf(head).some((l) => l.id === g.id)) return null;
  return { ref: g.id, level: levelsOf(head).length > 1 ? g.level : undefined, total: g.total ?? g.weeks * g.perWeek };
}
function board(r: Row, mid?: string): TeamBoard {
  const week = addDays(today(), -7);
  return {
    code: r.code, kind: r.kind, ref: r.ref, name: r.name, ends: r.ends,
    members: r.data.members.map(({ kh: _kh, ...m }) => m).sort((a, b) => a.name.localeCompare(b.name)),
    fives: r.data.fives.filter((f) => f.at.slice(0, 10) >= week),
    feed: r.data.feed.slice(-8).reverse(),
    you: mid && r.data.members.some((m) => m.mid === mid) ? mid : undefined,
    closed: today() > addDays(r.ends, 30),
  };
}
async function load(db: SupabaseClient, clientId: string, code: string): Promise<Row | null> {
  if (!CODE_RE.test(code)) return null;
  const { data } = await db.from("thrive_teams").select("code, client_id, kind, ref, name, ends, data").eq("code", code).maybeSingle();
  if (!data || data.client_id !== clientId) return null;
  const r = data as Row;
  if (today() > addDays(r.ends, 30)) { await db.from("thrive_teams").delete().eq("code", code); return null; } // closed: gone
  r.data = { members: r.data?.members ?? [], fives: r.data?.fives ?? [], feed: r.data?.feed ?? [] };
  return r;
}
async function save(db: SupabaseClient, r: Row) {
  r.data.feed = r.data.feed.slice(-30);
  r.data.fives = r.data.fives.filter((f) => f.at.slice(0, 10) >= addDays(today(), -14)).slice(-200);
  const { error } = await db.from("thrive_teams").update({ data: r.data, updated_at: new Date().toISOString() }).eq("code", r.code);
  return !error;
}
const mine = (r: Row, mid: unknown, key: unknown) => r.data.members.find((m) => m.mid === String(mid ?? "") && m.kh === hash(String(key ?? "")));

export async function teamAction(db: SupabaseClient, clientId: string, b: Record<string, unknown>): Promise<Record<string, unknown>> {
  const now = new Date().toISOString();
  const act = String(b.action ?? "");
  if (act === "create") {
    const kind: TeamKind = b.kind === "ch" ? "ch" : "goal";
    const head = kind === "goal" ? (goalById(String(b.ref ?? ""))?.variantOf ?? String(b.ref ?? "")) : String(b.ref ?? "");
    const ref = memberRef(kind, head, b.ref);
    const name = cleanTeamName(b.name), who = cleanName(b.display);
    if (!ref || !name || !nameOk(who)) return { ok: false, reason: "bad_request" };
    const ends = ymd(b.ends) && ymd(b.ends) <= addDays(today(), 400) ? ymd(b.ends) : addDays(today(), kind === "ch" ? challengeById(head)!.days : 90);
    const mid = newKey().slice(0, 10), key = newKey();
    const member = { mid, kh: hash(key), name: who, ref: ref.ref, level: ref.level, done: int(b.done, ref.total), total: ref.total, joined: now };
    for (let i = 0; i < 4; i++) {
      const code = newCode();
      const { error } = await db.from("thrive_teams").insert({ code, client_id: clientId, kind, ref: head, name, ends, data: { members: [member], fives: [], feed: [{ at: now, t: "join", who }] } });
      if (!error) { const r = await load(db, clientId, code); return r ? { ok: true, mid, key, board: board(r, mid) } : { ok: false }; }
      if (!/duplicate|unique/i.test(error.message)) return { ok: false, reason: "save_failed" };
    }
    return { ok: false, reason: "save_failed" };
  }
  const r = await load(db, clientId, String(b.code ?? ""));
  if (!r) return { ok: false, reason: "not_found" };
  if (act === "get") return { ok: true, board: board(r, mine(r, b.mid, b.key)?.mid) };
  if (act === "join") {
    if (r.data.members.length >= 50) return { ok: false, reason: "full" };
    const ref = memberRef(r.kind, r.ref, b.ref);
    const who = cleanName(b.display);
    if (!ref || !nameOk(who)) return { ok: false, reason: "bad_request" };
    const mid = newKey().slice(0, 10), key = newKey();
    r.data.members.push({ mid, kh: hash(key), name: who, ref: ref.ref, level: ref.level, done: int(b.done, ref.total), total: ref.total, joined: now });
    r.data.feed.push({ at: now, t: "join", who });
    return (await save(db, r)) ? { ok: true, mid, key, board: board(r, mid) } : { ok: false, reason: "save_failed" };
  }
  const me = mine(r, b.mid, b.key);
  if (!me) return { ok: false, reason: "not_member" };
  if (act === "progress") {
    const ref = memberRef(r.kind, r.ref, b.ref ?? me.ref);
    if (!ref) return { ok: false, reason: "bad_request" };
    const before = me.done / Math.max(1, me.total);
    Object.assign(me, { ref: ref.ref, level: ref.level, total: ref.total, done: int(b.done, ref.total) });
    const after = me.done / Math.max(1, me.total);
    if (after >= 1 && before < 1) r.data.feed.push({ at: now, t: "done", who: me.name });
    else if (after >= 0.5 && before < 0.5) r.data.feed.push({ at: now, t: "half", who: me.name });
    return (await save(db, r)) ? { ok: true, board: board(r, me.mid) } : { ok: false, reason: "save_failed" };
  }
  if (act === "five") {
    const to = r.data.members.find((m) => m.mid === String(b.to ?? ""));
    if (!to || to.mid === me.mid) return { ok: false, reason: "bad_request" };
    const week = addDays(today(), -7);
    const had = r.data.fives.some((f) => f.from === me.mid && f.to === to.mid && f.at.slice(0, 10) >= week);
    if (!had) { r.data.fives.push({ from: me.mid, to: to.mid, at: now }); r.data.feed.push({ at: now, t: "five", who: me.name, to: to.name }); }
    return (await save(db, r)) ? { ok: true, board: board(r, me.mid) } : { ok: false, reason: "save_failed" };
  }
  if (act === "leave") {
    r.data.members = r.data.members.filter((m) => m.mid !== me.mid);
    r.data.fives = r.data.fives.filter((f) => f.from !== me.mid && f.to !== me.mid);
    r.data.feed = r.data.feed.filter((e) => e.who !== me.name && e.to !== me.name);
    if (!r.data.members.length) { await db.from("thrive_teams").delete().eq("code", r.code); return { ok: true }; }
    return (await save(db, r)) ? { ok: true } : { ok: false, reason: "save_failed" };
  }
  return { ok: false, reason: "bad_action" };
}

/** HR totals for one company: how many team challenges are running and how many people are in them. */
export async function teamTotals(db: SupabaseClient, clientId: string) {
  const { data } = await db.from("thrive_teams").select("ends, data").eq("client_id", clientId).gte("ends", addDays(today(), -30));
  const rows = (data ?? []) as { ends: string; data: Data }[];
  return { teams: rows.length, people: rows.reduce((a, r) => a + (r.data?.members?.length ?? 0), 0) };
}
