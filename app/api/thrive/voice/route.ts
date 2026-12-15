// The natural Thrive voice. Reads only Thrive's own lines (session scripts, move steps, quest missions,
// breathing cues), never arbitrary text. Each line is generated once with ElevenLabs, then cached
// (in storage when the Hub has it, and at the edge), so the cost is a one-time few dollars.
// Needs ELEVENLABS_API_KEY in Vercel. ELEVENLABS_VOICE_ID is optional (a soft, calm voice by default).
import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { LIBRARY, libraryFor, Experience } from "@/lib/thrive";
import { MISSIONS } from "@/lib/thrivequest";
import { readThrive } from "@/lib/thriveserver";
import { admin, SERVER_LIVE } from "@/lib/server";

const KEY = () => process.env.ELEVENLABS_API_KEY || "";
const VOICE = () => process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL";
const BREATH: Record<string, string> = { in: "Breathe in.", hold: "Hold.", out: "Breathe out." };
const mem = new Map<string, ArrayBuffer>();

async function lineFor(k: string): Promise<string | null> {
  const [kind, a, b] = k.split(".");
  if (kind === "b") return BREATH[a] ?? null;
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
  if (u.searchParams.get("check")) return NextResponse.json({ ok: !!KEY() }, { headers: { "Cache-Control": "no-store" } });
  if (!KEY()) return NextResponse.json({ ok: false, reason: "not_configured" }, { status: 404 });
  const k = String(u.searchParams.get("k") ?? "").slice(0, 120);
  if (!/^(b|m|ms|c|s|e)\.[a-z0-9-]{1,60}(\.\d{1,3})?$/.test(k)) return NextResponse.json({ ok: false }, { status: 400 });
  const text = await lineFor(k);
  if (!text) return NextResponse.json({ ok: false }, { status: 404 });
  const id = createHash("sha1").update(`${VOICE()}|v2|${text}`).digest("hex");
  const out = (buf: ArrayBuffer) => new NextResponse(buf, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=604800, s-maxage=31536000, immutable" } });

  if (mem.has(id)) return out(mem.get(id)!);
  const path = `thrive/voice/${id}.mp3`;
  if (SERVER_LIVE) {
    const { data } = await admin().storage.from("client-files").download(path).catch(() => ({ data: null }));
    if (data) { const buf = await data.arrayBuffer(); mem.set(id, buf); return out(buf); }
  }
  // the dots in the scripts mean "pause here": turn them into a short break
  const spoken = text.replace(/\.\.\./g, ", ").replace(/\s+/g, " ").trim();
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOICE())}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": KEY(), "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: spoken, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.62, similarity_boost: 0.75, style: 0.12, use_speaker_boost: true, speed: 0.86 } }),
  }).catch(() => null);
  if (!r?.ok) return NextResponse.json({ ok: false, reason: `voice_${r?.status ?? "down"}` }, { status: 502 });
  const buf = await r.arrayBuffer();
  if (mem.size > 400) mem.clear();
  mem.set(id, buf);
  if (SERVER_LIVE) await admin().storage.from("client-files").upload(path, new Uint8Array(buf), { contentType: "audio/mpeg", upsert: true }).catch(() => undefined);
  return out(buf);
}
