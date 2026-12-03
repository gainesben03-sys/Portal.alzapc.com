// Get Input: a coworker answers one open question about someone's work. No login: the link is the key.
// Only the manager and HR ever see the answer. It never goes into the review document.
import { NextResponse } from "next/server";
import { first, Lang, Review } from "@/lib/perform";
import { loadCtx, log, putReview } from "@/lib/performserver";
import { admin, SERVER_LIVE } from "@/lib/server";

const H = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const json = (b: object, status = 200) => NextResponse.json(b, { status, headers: H });

async function find(token: string) {
  if (!/^[A-Za-z0-9]{24,64}$/.test(token)) return null;
  const db = admin();
  const { data: row } = await db.from("perform_reviews").select("id, client_id, data").contains("data", { inputs: [{ token }] }).maybeSingle();
  if (!row) return null;
  const r = { ...(row.data as Review), id: row.id as string, clientId: row.client_id as string };
  const i = (r.inputs ?? []).find((q) => q.token === token);
  if (!i || i.cancelled || r.status === "cancelled") return null;
  const x = await loadCtx(db, r.clientId);
  if (!x || !x.cfg.modules?.perform) return null;
  return { db, x, r, i };
}

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!SERVER_LIVE) return json({ ok: false, reason: "demo" }, 404);
  const f = await find((await params).token);
  if (!f) return json({ ok: false, reason: "not_found" }, 404);
  const { x, r, i } = f;
  return json({
    ok: true, company: x.company, accent: x.cfg.accent || "#19283c", logo: x.cfg.logoEmail || x.cfg.logo || null,
    me: first(i.name), first: first(r.name), manager: first(r.managerName), lang: i.lang ?? "en",
    // the link closes once the manager has finished the review
    closed: r.status !== "open", answer: i.answer ?? "", done: !!i.answeredAt,
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!SERVER_LIVE) return json({ ok: false, reason: "demo" }, 404);
  const f = await find((await params).token);
  if (!f) return json({ ok: false, reason: "not_found" }, 404);
  let b: { answer?: string; lang?: string; submit?: boolean };
  try {
    b = await req.json();
  } catch {
    return json({ ok: false, reason: "bad_request" }, 400);
  }
  const { r, i } = f;
  if (r.status !== "open") return json({ ok: false, reason: "closed" }, 409);
  const answer = String(b.answer ?? "").replace(/\r/g, "").trim().slice(0, 4000);
  const lang: Lang = b.lang === "es" ? "es" : "en";
  const at = new Date().toISOString();
  let next: Review = { ...r, inputs: (r.inputs ?? []).map((q) => (q.id === i.id ? { ...q, answer, lang, ...(b.submit && answer ? { answeredAt: q.answeredAt ?? at } : {}) } : q)) };
  if (b.submit && answer && !i.answeredAt) next = log(next, i.name, "Shared their input");
  await putReview(f.db, next);
  return json({ ok: true });
}

