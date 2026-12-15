// Public: Thrive scene videos. No id: which scenes have a video. With ?id=&k=v|p: a short-lived link to the
// video (v) or its poster frame (p). Open to any origin so the public demo can show them too.
import { NextResponse } from "next/server";
import { isSceneId } from "@/lib/thrive";
import { readThrive } from "@/lib/thriveserver";
import { admin, SERVER_LIVE } from "@/lib/server";

const CORS = { "Access-Control-Allow-Origin": "*" };

export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id");
  if (!SERVER_LIVE) return id ? new Response("Not found", { status: 404, headers: CORS }) : NextResponse.json({ ids: [] }, { headers: CORS });
  const db = admin();
  const set = await readThrive(db).catch(() => null);
  const scenes = set?.scenes ?? {};
  if (!id) return NextResponse.json({ ids: Object.keys(scenes) }, { headers: { ...CORS, "Cache-Control": "public, max-age=60, s-maxage=300" } });
  if (!isSceneId(id) || !scenes[id]) return new Response("Not found", { status: 404, headers: CORS });
  const path = u.searchParams.get("k") === "p" ? scenes[id]!.p : scenes[id]!.v;
  if (!path) return new Response("Not found", { status: 404, headers: CORS });
  const { data } = await db.storage.from("client-files").createSignedUrl(path, 6 * 3600);
  if (!data?.signedUrl) return new Response("Not found", { status: 404, headers: CORS });
  return NextResponse.redirect(data.signedUrl, { status: 302, headers: { ...CORS, "Cache-Control": "public, max-age=1800, s-maxage=1800" } });
}
