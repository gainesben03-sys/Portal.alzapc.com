// Public: Alza Thrive for one company. No sign-in. Only works while the company has Thrive turned on.
// GET: company, today's library, this month's theme.   POST { event: "visit" | "start" | "complete", item }: counts only.
import { NextResponse } from "next/server";
import { cleanCompany, DEFAULT_RUN_COACH, libraryFor, themeFor, thriveBrand } from "@/lib/thrive";
import { clientByThriveToken, extrasFor, logThrive, readThrive, ThriveEvent, withAudio } from "@/lib/thriveserver";
import { admin, SERVER_LIVE, siteUrl } from "@/lib/server";

const H = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const json = (b: object, status = 200) => NextResponse.json(b, { status, headers: H });
const todayLA = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!SERVER_LIVE) return json({ ok: false, reason: "demo" }, 404);
  const { token } = await params;
  const db = admin();
  const c = await clientByThriveToken(db, token);
  if (!c) return json({ ok: false, reason: "not_found" }, 404);
  if (!c.on && !c.preview) return json({ ok: false, reason: "off" }, 404);
  const set = await readThrive(db);
  if (c.preview) {
    // sample content under the company's own name: no real shoutouts, people or counts
    const today = todayLA();
    return json({ ok: true, preview: true, company: { name: c.name, brand: thriveBrand(c.name, cleanCompany(c.cfg.thrive)), accent: c.accent, logo: c.logo }, today, list: await withAudio(db, libraryFor(set, c.id, today)), featured: set.featured, theme: themeFor(set, Number(today.slice(5, 7))), runCoach: set.runCoach?.tips.length ? set.runCoach : DEFAULT_RUN_COACH });
  }
  const today = todayLA();
  const [list, extras] = await Promise.all([withAudio(db, libraryFor(set, c.id, today)), extrasFor(db, c, siteUrl(req))]);
  return json({ ok: true, company: { name: c.name, brand: thriveBrand(c.name, cleanCompany(c.cfg.thrive)), accent: c.accent, logo: c.logo }, today, list, featured: set.featured, theme: themeFor(set, Number(today.slice(5, 7))), extras, runCoach: set.runCoach?.tips.length ? set.runCoach : DEFAULT_RUN_COACH });
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!SERVER_LIVE) return json({ ok: false, reason: "demo" }, 404);
  const { token } = await params;
  let b: { event?: string; item?: string };
  try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  const db = admin();
  const c = await clientByThriveToken(db, token);
  if (c?.preview) return json({ ok: true }); // previews are never counted
  if (!c || !c.on) return json({ ok: false }, 404);
  await logThrive(db, c.id, b.event as ThriveEvent, String(b.item ?? "home")).catch(() => {});
  return json({ ok: true });
}
