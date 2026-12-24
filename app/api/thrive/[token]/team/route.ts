// Public (company Thrive link): team challenges. See lib/thriveteamserver.ts.
import { NextResponse } from "next/server";
import { clientByThriveToken } from "@/lib/thriveserver";
import { teamAction } from "@/lib/thriveteamserver";
import { admin, SERVER_LIVE } from "@/lib/server";

const H = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!SERVER_LIVE) return NextResponse.json({ ok: false, reason: "demo" }, { status: 404, headers: H });
  const { token } = await params;
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false }, { status: 400, headers: H }); }
  const db = admin();
  const c = await clientByThriveToken(db, token);
  if (!c || !c.on || c.preview) return NextResponse.json({ ok: false, reason: c?.preview ? "demo" : "not_found" }, { status: 404, headers: H });
  const r = await teamAction(db, c.id, b).catch(() => ({ ok: false, reason: "error" }));
  return NextResponse.json(r, { headers: H });
}
