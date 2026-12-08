// Alza Thrive, server side: each company's no-sign-in link, the library HR manages, and counts.
// Counts only (opens, starts, finishes per company per experience). Nothing about any person.
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanSettings, EMPTY_SETTINGS, Experience, ThriveSettings } from "./thrive";
import { PORTAL_URL } from "./server";
import type { ClientConfig } from "./modules";

const secret = () => process.env.ONE_CLICK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "alza";
const sig = (clientId: string) => createHmac("sha256", secret()).update(`thrive:${clientId}`).digest("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toLowerCase();

export const thriveToken = (clientId: string) => `${clientId}-${sig(clientId)}`;
export const thriveUrl = (clientId: string, base = PORTAL_URL) => `${base}/thrive/${thriveToken(clientId)}`;

export interface ThriveClient { id: string; name: string; accent: string; logo: string | null; on: boolean; cfg: ClientConfig }

export async function clientByThriveToken(db: SupabaseClient, token: string): Promise<ThriveClient | null> {
  const m = /^([a-z0-9][a-z0-9-]{0,48})-([a-z0-9]{8})$/.exec(String(token || "").toLowerCase());
  if (!m || sig(m[1]) !== m[2]) return null;
  const { data } = await db.from("clients").select("id, name, config").eq("id", m[1]).maybeSingle();
  if (!data) return null;
  const cfg = (data.config ?? {}) as ClientConfig & Record<string, unknown>;
  return { id: data.id, name: data.name, accent: (cfg.accent as string) || "#0d1a2e", logo: (cfg.logoEmail as string) || (cfg.logo as string) || null, on: !!cfg.modules?.thrive, cfg };
}

export async function readThrive(db: SupabaseClient): Promise<ThriveSettings> {
  const { data } = await db.from("app_settings").select("data").eq("key", "thrive").maybeSingle();
  return data?.data ? cleanSettings(data.data) : EMPTY_SETTINGS;
}
export async function writeThrive(db: SupabaseClient, set: ThriveSettings) {
  const clean = cleanSettings(set);
  const { error } = await db.from("app_settings").upsert({ key: "thrive", data: clean });
  return error ? null : clean;
}

/** Short-lived links for any uploaded recordings. */
export async function withAudio(db: SupabaseClient, list: Experience[]): Promise<Experience[]> {
  return Promise.all(list.map(async (e) => {
    if (!e.audio) return e;
    const { data } = await db.storage.from("client-files").createSignedUrl(e.audio, 6 * 3600);
    return { ...e, audioUrl: data?.signedUrl, audio: undefined };
  }));
}

export const THRIVE_EVENTS = ["visit", "start", "complete"] as const;
export type ThriveEvent = (typeof THRIVE_EVENTS)[number];

export async function logThrive(db: SupabaseClient, clientId: string, kind: ThriveEvent, item: string) {
  if (!THRIVE_EVENTS.includes(kind) || !/^[a-z0-9-]{1,50}$/.test(item)) return;
  await db.from("thrive_events").insert({ client_id: clientId, month: new Date().toISOString().slice(0, 7), kind, item });
}

export interface ThriveStat { clientId: string; month: string; visit: number; start: number; complete: number; top: { item: string; n: number }[] }

/** Totals per company per month, plus the most-started experiences. Never who. */
export async function thriveStats(db: SupabaseClient): Promise<{ ready: boolean; rows: ThriveStat[] }> {
  const { data, error } = await db.from("thrive_events").select("client_id, month, kind, item").gte("at", new Date(Date.now() - 400 * 864e5).toISOString()).limit(100000);
  if (error) return { ready: false, rows: [] };
  const m = new Map<string, ThriveStat & { items: Map<string, number> }>();
  for (const r of data ?? []) {
    const k = `${r.client_id}|${r.month}`;
    const row = m.get(k) ?? { clientId: String(r.client_id), month: String(r.month), visit: 0, start: 0, complete: 0, top: [], items: new Map() };
    if (THRIVE_EVENTS.includes(r.kind as ThriveEvent)) row[r.kind as ThriveEvent]++;
    if (r.kind === "start" && r.item !== "home") row.items.set(String(r.item), (row.items.get(String(r.item)) ?? 0) + 1);
    m.set(k, row);
  }
  return {
    ready: true,
    rows: [...m.values()].map(({ items, ...r }) => ({ ...r, top: [...items.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([item, n]) => ({ item, n })) })).sort((a, b) => b.month.localeCompare(a.month)),
  };
}

// ---------- the optional monthly note (only for companies where HR turned it on) ----------
import { esc, frameEmail, type Brand } from "./hires";
import { readableInk } from "./brand";
import type { Theme } from "./thrive";

export function thriveNoteEmail(o: { brand: Brand; theme: Theme; url: string }) {
  const ink = readableInk(o.brand.accent);
  const P = (t: string, extra = "") => `<p style="margin:0 0 14px 0;font-family:Arial,sans-serif;font-size:15px;line-height:24px;color:#1C1A19;${extra}">${t}</p>`;
  const btn = `<a href="${esc(o.url)}" style="display:inline-block;margin:6px 0;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;background:${ink};color:#ffffff">Open Thrive</a>`;
  const subject = `This month in Thrive: ${o.theme.title}`;
  const inner = `<p style="margin:30px 0 12px 0;font-family:Georgia,serif;font-size:26px;line-height:32px;color:#1C1A19">${esc(o.theme.title)}</p>`
    + P(esc(o.theme.line))
    + P(`A few minutes for yourself, whenever you need them: guided breathing, short resets, desk stretches and walks. This month's optional challenge is <b>${esc(o.theme.challenge.title)}</b>: ${esc(o.theme.challenge.goal.toLowerCase())}.`)
    + `<div style="margin:6px 0 10px">${btn}</div>`
    + P("No sign-in. What you use stays private to you.", "font-size:13px;color:#707070")
    + "<!--HERO_END-->";
  return { subject, html: frameEmail({ ...o.brand, bar: o.brand.bar ?? o.brand.accent, accent: ink }, inner), text: `${o.theme.title}\n\n${o.theme.line}\n\nThis month's optional challenge: ${o.theme.challenge.title}. ${o.theme.challenge.goal}.\n\nOpen Thrive: ${o.url}\n\nNo sign-in. What you use stays private to you.` };
}
