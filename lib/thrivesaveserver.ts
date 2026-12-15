// Thrive "keep your progress" by email. Server only.
// We never store the email: a keyed fingerprint of it identifies the saved progress. Links and sessions are signed,
// so there's no password and nothing to reset. The sign-in email goes straight out (it's useless if it waits for
// approval) and is logged in the Outbox with the address masked and the link removed, visible to HR only.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deliver } from "./server";

const secret = () => process.env.ONE_CLICK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "alza";
const mac = (s: string) => createHmac("sha256", secret()).update(s).digest("base64url").slice(0, 32);
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const emailOk = (e: string) => /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,24}$/i.test(e);
const fp = (email: string) => mac(`thrive-email:${email.trim().toLowerCase()}`).slice(0, 24);
const rowId = (clientId: string, f: string) => `${clientId}:${f}`;
const LINK_MIN = 30;
const MAX_BYTES = 120_000;

/** A sign-in link token: company, email fingerprint, expiry. */
function linkToken(clientId: string, f: string) {
  const exp = Math.floor(Date.now() / 1000) + LINK_MIN * 60;
  const body = Buffer.from(JSON.stringify({ c: clientId, f, x: exp })).toString("base64url");
  return `${body}.${mac(`thrive-link:${body}`)}`;
}
/** A device session: company, fingerprint, when issued (a delete after that ends it). */
function sessionToken(clientId: string, f: string) {
  const body = Buffer.from(JSON.stringify({ c: clientId, f, i: Date.now() })).toString("base64url");
  return `${body}.${mac(`thrive-session:${body}`)}`;
}
function read<T>(tok: unknown, kind: "link" | "session"): T | null {
  const [body, sig] = String(tok ?? "").split(".");
  if (!body || !sig || !same(sig, mac(`thrive-${kind}:${body}`))) return null;
  try { return JSON.parse(Buffer.from(body, "base64url").toString()) as T; } catch { return null; }
}
const mask = (e: string) => { const [u, d] = e.split("@"); return `${u.slice(0, 1)}•••@${d}`; };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function linkEmail(brand: string, link: string) {
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#F4F1EC">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F1EC"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:480px;background:#FFFFFF;border-radius:12px">
<tr><td style="padding:30px 32px 6px 32px;font-family:Georgia,serif;font-size:22px;color:#19283C">${esc(brand)} <i style="color:#B07A35">Thrive</i></td></tr>
<tr><td style="padding:8px 32px 0 32px;font-family:Arial,sans-serif;font-size:15px;line-height:22px;color:#1C1A19">Tap below to keep your progress. Open this email on any phone or computer and your goals, challenges and favorites come with you.</td></tr>
<tr><td style="padding:22px 32px 0 32px"><a href="${esc(link)}" style="display:inline-block;background:#19283C;color:#FFFFFF;text-decoration:none;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;padding:13px 22px;border-radius:999px">Keep my progress</a></td></tr>
<tr><td style="padding:22px 32px 30px 32px;font-family:Arial,sans-serif;font-size:12px;line-height:18px;color:#6B645E">This link works for ${LINK_MIN} minutes. Didn't ask for it? Ignore this email and nothing changes. Your employer never sees your email or what you do in Thrive.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `Tap to keep your ${brand} Thrive progress: ${link}\n\nThis link works for ${LINK_MIN} minutes. Didn't ask for it? Ignore this email. Your employer never sees your email or what you do in Thrive.`;
  return { subject: `Your ${brand} Thrive link`, html, text };
}

type Row = { id: string; client_id: string; data: Record<string, unknown> | null; sent_at: string | null; deleted_at: string | null; updated_at: string };

export async function saveAction(db: SupabaseClient, c: { id: string; brand: string }, pageUrl: string, b: Record<string, unknown>): Promise<Record<string, unknown>> {
  const act = String(b.action ?? "");
  if (act === "send") {
    const email = String(b.email ?? "").trim().toLowerCase();
    if (!emailOk(email)) return { ok: false, reason: "bad_email" };
    const f = fp(email), id = rowId(c.id, f);
    const { data: row } = await db.from("thrive_saves").select("sent_at").eq("id", id).maybeSingle();
    if (row?.sent_at && Date.now() - new Date(row.sent_at).getTime() < 60_000) return { ok: true, wait: true }; // one email a minute
    await db.from("thrive_saves").upsert({ id, client_id: c.id, sent_at: new Date().toISOString() }, { onConflict: "id", ignoreDuplicates: false });
    const link = `${pageUrl}#signin-${linkToken(c.id, f)}`;
    const m = linkEmail(c.brand, link);
    const r = await deliver({ to: [email], subject: m.subject, text: m.text, html: m.html, fromName: `${c.brand} Thrive`, clientId: c.id, bypassHold: true });
    // the Outbox log: HR only, address masked, link removed
    const now = new Date().toISOString();
    await db.from("outbox").insert({ id: `ob${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, client_id: null, status: r.ok ? "sent" : "failed", data: { to: [mask(email)], subject: m.subject, text: "Thrive sign-in link (link removed from the log).", auto: false, audience: "employee", sensitive: true, status: r.ok ? "sent" : "failed", createdAt: now, doneAt: now, doneBy: "Thrive sign-in (sends right away)", error: r.ok ? undefined : r.reason } }).then(() => undefined, () => undefined);
    return r.ok ? { ok: true } : { ok: false, reason: "send_failed" };
  }
  if (act === "redeem") {
    const t = read<{ c: string; f: string; x: number }>(b.t, "link");
    if (!t || t.c !== c.id) return { ok: false, reason: "bad_link" };
    if (t.x < Date.now() / 1000) return { ok: false, reason: "expired" };
    const id = rowId(c.id, t.f);
    const { data } = await db.from("thrive_saves").select("data, deleted_at, updated_at").eq("id", id).maybeSingle();
    if (data?.deleted_at) await db.from("thrive_saves").update({ deleted_at: null }).eq("id", id); // a new link after a delete starts fresh
    return { ok: true, session: sessionToken(c.id, t.f), data: data?.deleted_at ? null : data?.data ?? null, updatedAt: data?.updated_at ?? null };
  }
  const s = read<{ c: string; f: string; i: number }>(b.session, "session");
  if (!s || s.c !== c.id) return { ok: false, reason: "signed_out" };
  const id = rowId(c.id, s.f);
  const { data: row } = await db.from("thrive_saves").select("id, client_id, data, sent_at, deleted_at, updated_at").eq("id", id).maybeSingle() as { data: Row | null };
  if (row?.deleted_at && new Date(row.deleted_at).getTime() > s.i) return { ok: false, reason: "signed_out" }; // deleted after this phone signed in
  if (act === "pull") return { ok: true, data: row?.data ?? null, updatedAt: row?.updated_at ?? null };
  if (act === "push") {
    const json = JSON.stringify(b.data ?? {});
    if (json.length > MAX_BYTES || typeof b.data !== "object" || Array.isArray(b.data)) return { ok: false, reason: "too_big" };
    const now = new Date().toISOString();
    const { error } = await db.from("thrive_saves").upsert({ id, client_id: c.id, data: b.data, deleted_at: null, updated_at: now }, { onConflict: "id" });
    return error ? { ok: false, reason: "save_failed" } : { ok: true, updatedAt: now };
  }
  if (act === "delete") {
    await db.from("thrive_saves").update({ data: null, deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id);
    return { ok: true };
  }
  return { ok: false, reason: "bad_action" };
}

/** HR totals: how many people keep their progress. */
export async function saveTotals(db: SupabaseClient, clientId: string) {
  const { count } = await db.from("thrive_saves").select("id", { count: "exact", head: true }).eq("client_id", clientId).not("data", "is", null);
  return count ?? 0;
}
