// Alza Thrive, server side: each company's no-sign-in link, the library HR manages, and counts.
// Counts only (opens, starts, finishes per company per experience). Nothing about any person.
import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanSettings, EMPTY_SETTINGS, Experience, ThriveSettings } from "./thrive";
import type { ClientConfig } from "./modules";

import { previewSig, thriveSig as sig, thriveToken, thriveUrl } from "./thrivetoken";
export { thriveToken, thriveUrl };

export interface ThriveClient { id: string; name: string; accent: string; logo: string | null; on: boolean; cfg: ClientConfig; preview?: boolean }

export async function clientByThriveToken(db: SupabaseClient, token: string): Promise<ThriveClient | null> {
  const t = String(token || "").toLowerCase();
  const p = /^preview-([a-z0-9][a-z0-9-]{0,48})-([a-z0-9]{10})$/.exec(t);
  if (p) {
    // a preview link: the company's own branding over sample content, even before Thrive is on
    if (previewSig(p[1]) !== p[2]) return null;
    const { data } = await db.from("clients").select("id, name, config").eq("id", p[1]).maybeSingle();
    if (!data) return null;
    const cfg = (data.config ?? {}) as ClientConfig & Record<string, unknown>;
    return { id: data.id, name: data.name, accent: (cfg.accent as string) || "#0d1a2e", logo: (cfg.logoEmail as string) || (cfg.logo as string) || null, on: false, cfg, preview: true };
  }
  const m = /^([a-z0-9][a-z0-9-]{0,48})-([a-z0-9]{8})$/.exec(t);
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

export interface ThriveStat { clientId: string; month: string; visit: number; start: number; complete: number; wellhub: number; coach: number; top: { item: string; n: number }[] }
/** Taps on links (not sessions): counted separately. */
export const TAPS = ["wellhub", "coach", "benefits", "shout", "help"];

/** Totals per company per month, plus the most-started experiences. Never who. */
export async function thriveStats(db: SupabaseClient): Promise<{ ready: boolean; rows: ThriveStat[] }> {
  const { data, error } = await db.from("thrive_events").select("client_id, month, kind, item").gte("at", new Date(Date.now() - 400 * 864e5).toISOString()).limit(100000);
  if (error) return { ready: false, rows: [] };
  const m = new Map<string, ThriveStat & { items: Map<string, number> }>();
  for (const r of data ?? []) {
    const k = `${r.client_id}|${r.month}`;
    const row = m.get(k) ?? { clientId: String(r.client_id), month: String(r.month), visit: 0, start: 0, complete: 0, wellhub: 0, coach: 0, top: [], items: new Map() };
    if (TAPS.includes(String(r.item))) { if (r.item === "wellhub" || r.item === "coach") row[r.item as "wellhub" | "coach"]++; m.set(k, row); continue; }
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

export function thriveNoteEmail(o: { name?: string; brand: Brand; theme: Theme; url: string; pause?: { title: string }; shout?: { from: string; to: string; message: string } }) {
  const ink = readableInk(o.brand.accent);
  const P = (t: string, extra = "") => `<p style="margin:0 0 14px 0;font-family:Arial,sans-serif;font-size:15px;line-height:24px;color:#1C1A19;${extra}">${t}</p>`;
  const blk = (k: string, v: string) => `<div style="margin:0 0 14px 0;padding-left:12px;border-left:3px solid ${esc(o.brand.accent)}"><p style="margin:0 0 2px 0;font-family:Arial,sans-serif;font-size:13px;font-weight:bold;color:#1C1A19">${esc(k)}</p><p style="margin:0;font-family:Arial,sans-serif;font-size:15px;line-height:22px;color:#1C1A19">${v}</p></div>`;
  const btn = `<a href="${esc(o.url)}" style="display:inline-block;margin:6px 0;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;background:${ink};color:#ffffff">Open ${esc(o.name || "Thrive")}</a>`;
  const thrive = o.name || "Thrive";
  const subject = `This month in ${thrive}: ${o.theme.title}`;
  const shoutLine = o.shout ? `&ldquo;${esc(o.shout.message.length > 160 ? `${o.shout.message.slice(0, 157)}...` : o.shout.message)}&rdquo; ${esc(o.shout.from)} to ${esc(o.shout.to)}` : "";
  const inner = `<p style="margin:30px 0 12px 0;font-family:Georgia,serif;font-size:26px;line-height:32px;color:#1C1A19">${esc(o.theme.title)}</p>`
    + P(`${esc(o.theme.line)} Here's what's in ${esc(thrive)} this month.`)
    + (o.pause ? blk("The Pause", esc(o.pause.title)) : "")
    + blk("This month's challenge", `${esc(o.theme.challenge.title)}: ${esc(o.theme.challenge.goal.toLowerCase())}. Optional, and only you see your progress.`)
    + (shoutLine ? blk("From the wall", shoutLine) : "")
    + `<div style="margin:6px 0 10px">${btn}</div>`
    + P("No sign-in. What you use stays private to you.", "font-size:13px;color:#707070")
    + "<!--HERO_END-->";
  const text = [o.theme.title, "", `${o.theme.line} Here's what's in ${thrive} this month.`, "", ...(o.pause ? [`The Pause: ${o.pause.title}`] : []), `This month's challenge: ${o.theme.challenge.title}. ${o.theme.challenge.goal}. Optional, and only you see your progress.`, ...(o.shout ? [`From the wall: "${o.shout.message}" ${o.shout.from} to ${o.shout.to}`] : []), "", `Open ${thrive}: ${o.url}`, "", "No sign-in. What you use stays private to you."].join("\n");
  return { subject, html: frameEmail({ ...o.brand, bar: o.brand.bar ?? o.brand.accent, accent: ink }, inner), text };
}

// ---------- the company's own parts: Pause, coach, Together ----------
import { cleanCompany, ThriveExtras, TogetherData } from "./thrive";
import { celebrations, shortName, type Shoutout } from "./recognition";
import { published } from "./pause";
import { pauseUrl, readPause } from "./pauseserver";
import { localToday, rosterFor } from "./shoutserver";

export async function recentShouts(db: SupabaseClient, clientId: string, n = 6): Promise<TogetherData["wall"]> {
  const { data } = await db.from("shoutouts").select("data").eq("client_id", clientId).eq("data->>status", "live").order("created_at", { ascending: false }).limit(n);
  return (data ?? []).map((r) => r.data as Shoutout).map((s) => ({ to: shortName(s.to.name), from: shortName(s.from.name), message: s.message.slice(0, 280), value: s.value, at: s.at }));
}

export async function extrasFor(db: SupabaseClient, c: ThriveClient, base: string): Promise<ThriveExtras> {
  const co = cleanCompany(c.cfg.thrive);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const pz = await readPause(db).catch(() => null);
  const ritual = pz ? published(pz.rituals, today)[0] : undefined;
  const out: ThriveExtras = { co };
  if (ritual) out.pause = { title: ritual.title, theme: ritual.theme, url: pauseUrl(c.id, base) };
  if (co.coach !== false && pz?.partner) out.coach = { name: pz.partner.name, firm: pz.partner.firm, url: pz.partner.url, youtube: pz.partner.youtube, videos: pz.partner.videos };
  const rec = c.cfg.recognition;
  if (c.cfg.modules?.recognition && rec?.token) {
    const roster = await rosterFor(db, c.id);
    out.together = {
      shoutUrl: `${base}/shout/${rec.token}`,
      celebrate: rec.celebrate === false ? [] : celebrations(roster, localToday(), 7).slice(0, 8).map((x) => ({ name: x.name, kind: x.kind, when: x.when, days: x.days, years: x.years })),
      wall: rec.showWall === false ? [] : await recentShouts(db, c.id, 6),
    };
  }
  return out;
}
