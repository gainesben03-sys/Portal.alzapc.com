// Signed in. Anyone in a company with Thrive on: get the company's Thrive link (for the Hub).
// HR (advisor): read and save the library, themes and featured schedule; see links and counts.
import { NextResponse } from "next/server";
import { cleanSettings, isSceneId } from "@/lib/thrive";
import { readThrive, thriveStats, thriveUrl, writeThrive } from "@/lib/thriveserver";
import { previewUrl } from "@/lib/thrivetoken";
import { teamTotals } from "@/lib/thriveteamserver";
import { admin, caller, SERVER_LIVE, siteUrl } from "@/lib/server";

export async function POST(req: Request) {
  if (!SERVER_LIVE) return NextResponse.json({ ok: false, reason: "demo" });
  const me = await caller(req);
  if (!me) return NextResponse.json({ ok: false, reason: "signed_out" }, { status: 401 });
  let b: { action?: string; clientId?: string; settings?: unknown };
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 }); }
  const db = admin();
  const base = siteUrl(req);

  if (b.action === "link") {
    const id = String(b.clientId ?? "");
    if (!me.advisor && !me.memberOf.includes(id)) return NextResponse.json({ ok: false, reason: "forbidden" }, { status: 403 });
    return NextResponse.json({ ok: true, url: thriveUrl(id, base) });
  }
  if (b.action === "stats") {
    // one company's totals for the Hub (execs and HR). Counts only; anything under 5 is masked.
    const id = String(b.clientId ?? "");
    if (!me.advisor && !me.execOf.includes(id)) return NextResponse.json({ ok: false, reason: "forbidden" }, { status: 403 });
    const st = await thriveStats(db);
    const since = new Date(); since.setMonth(since.getMonth() - 1, 1); since.setHours(0, 0, 0, 0);
    const { count } = await db.from("shoutouts").select("id", { count: "exact", head: true }).eq("client_id", id).eq("data->>status", "live").gte("created_at", new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString());
    const mask = (n: number) => (n < 5 ? -1 : n);
    const rows = st.rows.filter((r) => r.clientId === id).slice(0, 3).map((r) => ({ month: r.month, visit: mask(r.visit), start: mask(r.start), complete: mask(r.complete), wellhub: mask(r.wellhub), coach: mask(r.coach) }));
    const teams = await teamTotals(db, id).catch(() => null); // until 029 is run, there's no table: no totals
    return NextResponse.json({ ok: true, ready: st.ready, rows, shouts: count ?? 0, teams, url: thriveUrl(id, base) });
  }
  if (!me.advisor) return NextResponse.json({ ok: false, reason: "forbidden" }, { status: 403 });

  if (b.action === "previews") {
    // preview links for every company: their branded Thrive with sample content, to show before going live
    const { data } = await db.from("clients").select("id, name, config").order("name");
    const list = (data ?? []).map((c) => ({ id: c.id as string, name: c.name as string, on: !!(c.config as { modules?: { thrive?: boolean } } | null)?.modules?.thrive, url: previewUrl(c.id as string, base) }));
    return NextResponse.json({ ok: true, list });
  }
  if (b.action === "list") {
    const [settings, stats, cl] = await Promise.all([readThrive(db), thriveStats(db), db.from("clients").select("id, name, config").order("name")]);
    return NextResponse.json({
      ok: true, settings, stats: stats.rows, statsReady: stats.ready,
      clients: (cl.data ?? []).map((c) => ({ id: c.id, name: c.name, on: !!(c.config as { modules?: { thrive?: boolean } } | null)?.modules?.thrive, email: !!(c.config as { thrive?: { email?: boolean } } | null)?.thrive?.email, url: thriveUrl(c.id, base) })),
    });
  }
  if (b.action === "save") {
    // scenes change only through the scene actions below, so a save from an older tab never drops one
    const cur = await readThrive(db);
    const saved = await writeThrive(db, { ...cleanSettings(b.settings), scenes: cur.scenes });
    return NextResponse.json(saved ? { ok: true, settings: saved } : { ok: false, reason: "save_failed" });
  }
  if (b.action === "audio") {
    // a signed upload link for one recording, stored under thrive/
    const name = String((b as { name?: string }).name ?? "audio").replace(/[^\w.-]+/g, "_").slice(0, 80) || "audio.mp3";
    const path = `thrive/${Date.now().toString(36)}/${name}`;
    const { data, error } = await db.storage.from("client-files").createSignedUploadUrl(path);
    return NextResponse.json(error || !data ? { ok: false, reason: "upload_failed" } : { ok: true, path, url: data.signedUrl, token: data.token });
  }
  if (b.action === "sceneUpload") {
    // a signed upload link for a scene video or its poster frame
    const x = b as { id?: string; kind?: string };
    if (!isSceneId(x.id)) return NextResponse.json({ ok: false, reason: "bad_scene" }, { status: 400 });
    const ext = x.kind === "poster" ? "jpg" : "mp4";
    const path = `thrive/scenes/${x.id}-${Date.now().toString(36)}.${ext}`;
    const { data, error } = await db.storage.from("client-files").createSignedUploadUrl(path);
    return NextResponse.json(error || !data ? { ok: false, reason: "upload_failed" } : { ok: true, path, url: data.signedUrl });
  }
  if (b.action === "sceneSave" || b.action === "sceneRemove") {
    const x = b as { id?: string; v?: string; p?: string };
    if (!isSceneId(x.id)) return NextResponse.json({ ok: false, reason: "bad_scene" }, { status: 400 });
    const cur = await readThrive(db);
    const scenes = { ...(cur.scenes ?? {}) };
    const old = scenes[x.id];
    if (b.action === "sceneRemove") delete scenes[x.id];
    else scenes[x.id] = { v: String(x.v ?? ""), p: x.p ? String(x.p) : undefined, at: new Date().toISOString() };
    const saved = await writeThrive(db, { ...cur, scenes });
    if (!saved) return NextResponse.json({ ok: false, reason: "save_failed" });
    if (old && (b.action === "sceneRemove" || old.v !== x.v)) await db.storage.from("client-files").remove([old.v, ...(old.p ? [old.p] : [])]).catch(() => undefined);
    return NextResponse.json({ ok: true, scenes: saved.scenes ?? {} });
  }
  return NextResponse.json({ ok: false, reason: "bad_action" }, { status: 400 });
}
