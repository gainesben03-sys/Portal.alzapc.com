// Server-only helpers for API routes.
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { holdAllNow, maybeHold } from "./outboxserver";

/** Accepts the project URL in any common form and returns https://<ref>.supabase.co */
export function cleanSupabaseUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim().replace(/^["']|["']$/g, "");
  try {
    const u = new URL(v.startsWith("http") ? v : `https://${v}`);
    // dashboard link: https://supabase.com/dashboard/project/<ref>/...
    const m = u.pathname.match(/\/project\/([a-z0-9]{10,})/i);
    if (/(^|\.)supabase\.com$/i.test(u.hostname) && m) return `https://${m[1]}.supabase.co`;
    return u.origin; // drops /rest/v1/ and anything else after the domain
  } catch {
    return v;
  }
}

const url = cleanSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
const service = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

export const SERVER_LIVE = !!(url && anon);

/** Full-access client for scheduled jobs and checks. Never sent to the browser. */
export function admin(): SupabaseClient {
  if (!url || !service) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface Caller {
  email: string;
  advisor: boolean;
  execOf: string[];
  memberOf: string[];
  name: string;
}

/** Who is calling this route? null when not signed in. */
export async function caller(req: Request): Promise<Caller | null> {
  if (!url || !anon) return null;
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const pub = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await pub.auth.getUser(token);
  if (error || !data.user?.email) return null;
  const email = data.user.email.toLowerCase();
  const db = admin();
  const [{ data: adv }, { data: mem }] = await Promise.all([
    db.from("advisors").select("email, name").ilike("email", email.replace(/[\\%_]/g, "\\$&")).maybeSingle(),
    // match regardless of how the email was capitalized when the person was added
    db.from("members").select("client_id, access, name").ilike("email", email.replace(/[\\%_]/g, "\\$&")),
  ]);
  return {
    email,
    advisor: !!adv,
    execOf: (mem ?? []).filter((m) => m.access === "exec").map((m) => m.client_id),
    memberOf: (mem ?? []).map((m) => m.client_id),
    name: adv?.name ?? mem?.[0]?.name ?? email,
  };
}

/** Cancel an email scheduled with sendEmail({ scheduledAt }). */
export async function cancelEmail(id: string): Promise<boolean> {
  if (id?.startsWith("ob")) {
    // still waiting in the Outbox: skip it there
    const { data } = await admin().from("outbox").select("data").eq("id", id).maybeSingle();
    if (!data) return false;
    await admin().from("outbox").update({ status: "skipped", data: { ...(data.data as object), status: "skipped", doneAt: new Date().toISOString(), doneBy: "Cancelled" } }).eq("id", id);
    return true;
  }
  const key = process.env.RESEND_API_KEY;
  if (!key || !id) return false;
  const r = await fetch(`https://api.resend.com/emails/${encodeURIComponent(id)}/cancel`, { method: "POST", headers: { Authorization: `Bearer ${key}` } }).catch(() => null);
  return !!r?.ok;
}

export const PORTAL_URL = (process.env.PORTAL_URL || "https://portal.alzapc.com").replace(/\/$/, "");

/**
 * The address the person is using right now (e.g. the .vercel.app address before the
 * custom domain is connected), so links in emails always open. Only trusted hosts are used.
 */
export function siteUrl(req: Request): string {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim().toLowerCase();
  let configured = "";
  try {
    configured = new URL(PORTAL_URL).host;
  } catch {}
  const ok = host && (host === configured || /\.vercel\.app$/.test(host) || /(^|\.)alzapc\.com$/.test(host) || /^localhost(:\d+)?$/.test(host));
  if (!ok) return PORTAL_URL;
  return `${/^localhost/.test(host) ? "http" : "https"}://${host}`;
}

export interface MailOpts {
  to: string[];
  cc?: string[];
  subject: string;
  text: string;
  html?: string;
  scheduledAt?: string;
  attachments?: { filename: string; content: string }[];
  replyTo?: string | string[];
  fromName?: string;
  fromBox?: string;
  /** Which company this is for, when the caller knows. Otherwise worked out from links and recipients. */
  clientId?: string;
  /** Leave, write-ups: only HR sees these in the Outbox. */
  sensitive?: boolean;
  /** Always send now (sign-in codes, released Outbox emails). */
  bypassHold?: boolean;
}

/** Send an email, unless the company's Outbox setting says it should wait for approval first. */
export async function sendEmail(opts: MailOpts): Promise<{ ok: boolean; reason?: string; id?: string; held?: boolean }> {
  if (!opts.bypassHold && url && service && process.env.RESEND_API_KEY) {
    try {
      const held = await maybeHold(admin(), opts);
      if (held) return held;
    } catch {
      // if the Outbox can't be checked: hold-everything on means nothing goes out; otherwise send as normal
      if (holdAllNow()) return { ok: false, reason: "held_outbox_unavailable" };
    }
  }
  return deliver(opts);
}

/** The actual send, through Resend. */
export async function deliver(opts: MailOpts): Promise<{ ok: boolean; reason?: string; id?: string }> {
  const key = process.env.RESEND_API_KEY;
  let from = process.env.NOTIFY_FROM;
  if (!key || !from) return { ok: false, reason: "not_configured" };
  // Same sending address, different display name (e.g. "The Main Post")
  const name = (opts.fromName ?? "").replace(/[<>"\r\n,;]/g, "").trim().slice(0, 60);
  const addr = /<([^>]+)>/.exec(from)?.[1] ?? from.trim();
  const box = (opts.fromBox ?? "").toLowerCase().replace(/[^a-z0-9._-]/g, "").replace(/^[._-]+|[._-]+$/g, "").slice(0, 40);
  const finalAddr = box && addr.includes("@") ? `${box}@${addr.split("@")[1]}` : addr;
  if (name || finalAddr !== addr) from = `${name || /^([^<]+)</.exec(from)?.[1]?.trim() || "HR"} <${finalAddr}>`;
  // Emails with an opt-out link (celebrations, nudges) get one-click unsubscribe headers, which Gmail and Yahoo expect on bulk mail
  const unsub = /https?:\/\/[^"'\s<>]+\/api\/celebrate\/optout\?[^"'\s<>]+/.exec(opts.html ?? opts.text)?.[0]?.replace(/&amp;/g, "&");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ headers: unsub ? { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined, from, to: opts.to, cc: opts.cc?.length ? opts.cc : undefined, subject: opts.subject.replace(/[\r\n]+/g, " ").slice(0, 200), text: opts.text, html: opts.html, scheduled_at: opts.scheduledAt, attachments: opts.attachments, reply_to: opts.replyTo }),
  });
  if (r.ok) {
    const j = await r.json().catch(() => ({}));
    return { ok: true, id: typeof j?.id === "string" ? j.id : undefined };
  }
  let msg = "";
  try {
    const j = await r.json();
    msg = String(j?.message ?? j?.error ?? "");
  } catch {}
  return { ok: false, reason: `resend_${r.status}${msg ? `: ${msg.slice(0, 200)}` : ""}` };
}
