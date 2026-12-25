// The natural Thrive voice. Reads only Thrive's own lines (session scripts, move steps, quest missions,
// breathing cues), never arbitrary text. Each line is generated once with ElevenLabs, then cached
// (in storage when the Hub has it, and at the edge), so the cost is a one-time few dollars.
// Needs ELEVENLABS_API_KEY in Vercel. ELEVENLABS_VOICE_ID is optional (a soft, calm voice by default).
import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { BATH_LINES, DEFAULT_VOICE, LIBRARY, libraryFor, Experience } from "@/lib/thrive";
import { MISSIONS } from "@/lib/thrivequest";
import { readThrive } from "@/lib/thriveserver";
import { admin, SERVER_LIVE } from "@/lib/server";

const KEY = () => process.env.ELEVENLABS_API_KEY || "";
let voiceCache: { id: string; at: number } | null = null;
/** The voice HR picked in Console > Thrive, else ELEVENLABS_VOICE_ID, else the default soft voice. */
async function voiceId(): Promise<string> {
  if (voiceCache && Date.now() - voiceCache.at < 60000) return voiceCache.id;
  let id = "";
  if (SERVER_LIVE) { try { id = (await readThrive(admin())).voiceId ?? ""; } catch {} }
  id = id || process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE;
  voiceCache = { id, at: Date.now() };
  return id;
}
async function speak(text: string, voice: string) {
  return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": KEY(), "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.62, similarity_boost: 0.75, style: 0.12, use_speaker_boost: true, speed: 0.86 } }),
  }).catch(() => null);
}
const BREATH: Record<string, string> = { in: "Breathe in.", hold: "Hold.", out: "Breathe out." };
const mem = new Map<string, ArrayBuffer>();

async function lineFor(k: string): Promise<string | null> {
  const [kind, a, b] = k.split(".");
  if (kind === "b") return BREATH[a] ?? null;
  if (kind === "sb") return BATH_LINES[Number(a)] ?? null;
  if (kind === "m" || kind === "ms") {
    const m = MISSIONS.find((x) => x.id === a);
    if (!m) return null;
    return kind === "ms" ? m.seated ?? null : `${m.text}.${m.how ? ` ${m.how}` : ""}`.replace(/\.\./g, ".");
  }
  let list: Experience[] = LIBRARY;
  if (SERVER_LIVE && !LIBRARY.some((e) => e.id === a)) {
    try { list = libraryFor(await readThrive(admin()), null, "9999-12-31").concat(LIBRARY); } catch {}
  }
  const e = list.find((x) => x.id === a);
  const i = Number(b);
  if (!e || !Number.isInteger(i) || i < 0) return null;
  if (kind === "c") return e.cues?.[i] ?? null;
  if (kind === "s") { const st = e.steps?.[i]; return st ? `${st.name}. ${st.how}` : null; }
  if (kind === "e") { const st = e.steps?.[i]; return st?.easier ? `${st.name}. ${st.easier}` : null; }
  return null;
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const check = u.searchParams.get("check");
  if (check === "test") {
    // a quick self-test HR can open in a browser: is the key there, and does ElevenLabs accept it?
    if (!KEY()) return NextResponse.json({ key: false, fix: "Add ELEVENLABS_API_KEY in Vercel for this project, then redeploy." }, { headers: { "Cache-Control": "no-store" } });
    const v = await voiceId();
    const r = await speak("Breathe in.", v);
    const detail = r && !r.ok ? (await r.text().catch(() => "")).slice(0, 300) : "";
    return NextResponse.json({ key: true, keyEndsWith: KEY().slice(-4), voice: v, elevenlabs: r ? r.status : "unreachable", ok: !!r?.ok, detail: detail || undefined }, { headers: { "Cache-Control": "no-store" } });
  }
  if (check) return NextResponse.json({ ok: !!KEY(), voice: KEY() ? await voiceId() : undefined }, { headers: { "Cache-Control": "no-store" } });
  if (!KEY()) return NextResponse.json({ ok: false, reason: "not_configured" }, { status: 404 });
  const k = String(u.searchParams.get("k") ?? "").slice(0, 120);
  if (!/^(b|m|ms|c|s|e|sb)\.[a-z0-9-]{1,60}(\.\d{1,3})?$/.test(k)) return NextResponse.json({ ok: false }, { status: 400 });
  const text = await lineFor(k);
  if (!text) return NextResponse.json({ ok: false }, { status: 404 });
  const voice = await voiceId();
  const id = createHash("sha1").update(`${voice}|v2|${text}`).digest("hex");
  const out = (buf: ArrayBuffer) => new NextResponse(buf, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=604800, s-maxage=31536000, immutable" } });

  if (mem.has(id)) return out(mem.get(id)!);
  const path = `thrive/voice/${id}.mp3`;
  if (SERVER_LIVE) {
    const { data } = await admin().storage.from("client-files").download(path).catch(() => ({ data: null }));
    if (data) { const buf = await data.arrayBuffer(); mem.set(id, buf); return out(buf); }
  }
  // the dots in the scripts mean "pause here": turn them into a short break
  const spoken = text.replace(/\.\.\./g, ", ").replace(/\s+/g, " ").trim();
  const r = await speak(spoken, voice);
  if (!r?.ok) return NextResponse.json({ ok: false, reason: `voice_${r?.status ?? "down"}` }, { status: 502 });
  const buf = await r.arrayBuffer();
  if (mem.size > 400) mem.clear();
  mem.set(id, buf);
  if (SERVER_LIVE) await admin().storage.from("client-files").upload(path, new Uint8Array(buf), { contentType: "audio/mpeg", upsert: true }).catch(() => undefined);
  return out(buf);
}
