// Calendar reminders for a Thrive goal or challenge. Built only from Thrive's own definitions plus the days and
// time the person picked. Nothing is stored and nothing about the person is sent.
import { challengeById, challengeIcs, goalById, goalIcs } from "@/lib/thrivegoals";
import { siteUrl } from "@/lib/server";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = (k: string) => String(u.searchParams.get(k) ?? "");
  const start = /^\d{4}-\d{2}-\d{2}$/.test(q("start")) ? q("start") : "";
  const path = /^\/thrive\/[a-z0-9-]{1,80}$/.test(q("p")) ? q("p") : "";
  const back = path ? `${siteUrl(req)}${path}` : undefined;
  const okTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  let body = "";
  let name = "thrive";
  const g = goalById(q("g"));
  const c = challengeById(q("c"));
  if (g && start) {
    const days = q("days").split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
    const t = okTime(q("t")) ? q("t") : g.time;
    const from = Math.max(0, Math.min(400, Number(q("from")) || 0));
    body = goalIcs(g, start, [...new Set(days)], t, back ? `${back}#goal-${g.id}` : undefined, from);
    name = `thrive-${g.id}`;
  } else if (c && start) {
    const r = c.remind?.[Number(q("r")) || 0];
    const times = (q("times") ? q("times").split(",") : r?.times ?? []).filter(okTime).slice(0, 6);
    if (!times.length) return new Response("Pick a time", { status: 400 });
    body = challengeIcs(c, start, times, back ? `${back}#ch-${c.id}` : undefined);
    name = `thrive-${c.id}`;
  } else return new Response("Not found", { status: 404 });
  return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `${q("dl") ? "attachment" : "inline"}; filename="${name}.ics"`, "Cache-Control": "no-store" } });
}
