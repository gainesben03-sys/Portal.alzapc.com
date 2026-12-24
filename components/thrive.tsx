"use client";

// Alza Thrive: Move + Reset. The employee page. No sign-in.
// Favorites, recently played and challenge check-ins live on this device only. Nobody else sees them,
// including the employer. The server only counts opens, starts and finishes for the company.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BREATHS, BreathId, BreathPattern, CAT_LABEL, MUSIC, NATURE, CAT_LINE, Challenge, dailyPick, DROPS, EMPTY_SETTINGS, Experience, isQuick,
  LIBRARY, libraryFor, Look, MOVE_CATS, MoveCat, Need, NEEDS, NOTE, RESET_CATS, ResetCat, SoundId, SOUNDS, Theme, themeFor,
} from "@/lib/thrive";
import { DEMO_ACCENT, DEMO_COMPANY, DEMO_SITE } from "@/lib/state";
import { BATH_LINES, COACH_NOTE, DEFAULT_RUN_COACH, PILLAR, RunCoach, SCENES, SceneId, ThriveCompanySettings, ThriveExtras } from "@/lib/thrive";
import { cleanPartner, DEFAULT_PARTNER, PausePartner, PAUSE_SEED, published } from "@/lib/pause";
import { DEMO_CELEBRATE, DEMO_SHOUTS } from "@/lib/shoutdemo";
import { shortName } from "@/lib/recognition";
import { cleanName, nameOk, newCode, newKey, type MyTeam, type TeamBoard, type TeamKind } from "@/lib/thriveteams";
import { BADGES, dealQuest, LEN_LABEL, Mission, missionLine, Quest, QuestLen, QuestLog, streakOf, swapMission, Where } from "@/lib/thrivequest";
import { LIVE } from "@/lib/supabase";
import { sound, voice } from "./thrivesound";
import { CHALLENGES, ChallengeDef, challengeById, challengeForRead, challengeGoogle, GoalDef, goalById, goalGoogle, levelsOf, MAIN_GOALS, planDates, sessionAt, sessionsOf } from "@/lib/thrivegoals";

type Company = { name: string; brand?: string; accent: string; logo: string | null };
type Data = { company: Company; list: Experience[]; today: string; theme: Theme; featured: { from: string; id: string }[]; extras: ThriveExtras; runCoach?: RunCoach; preview?: boolean };
type Route =
  | { v: "home" } | { v: "move" } | { v: "reset" } | { v: "saved" } | { v: "sounds" } | { v: "challenge" } | { v: "money" } | { v: "together" } | { v: "quest" } | { v: "letgo" } | { v: "ripple" } | { v: "bath" }
  | { v: "need"; need: Need } | { v: "x"; id: string } | { v: "breathe"; pattern?: BreathId; min?: number } | { v: "goal"; id: string } | { v: "ch"; id: string } | { v: "team"; code: string } | { v: "progress"; welcome?: boolean };

const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} if (!quiet) dispatchEvent(new CustomEvent("thrive-store", { detail: k })); },
};
let quiet = false; // true while writing synced progress back, so it doesn't echo

const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
const mins = (n: number) => `${n} min`;

function parseHash(h: string): Route {
  const x = h.replace(/^#/, "");
  if (x === "soundbath") return { v: "bath" };
  if (x === "move" || x === "reset" || x === "saved" || x === "sounds" || x === "challenge" || x === "money" || x === "together" || x === "quest" || x === "letgo" || x === "ripple") return { v: x };
  if (x === "mind") return { v: "reset" };
  if (x === "breathe") return { v: "breathe" };
  let m = /^breathe-(box|slow|relax|even|before)(?:-(\d))?$/.exec(x);
  if (m) return { v: "breathe", pattern: m[1] as BreathId, min: m[2] ? Number(m[2]) : undefined };
  m = /^need-(relax|energy|focus|stressed|move|break)$/.exec(x);
  if (m) return { v: "need", need: m[1] as Need };
  if (x === "progress") return { v: "progress" };
  m = /^team-([A-HJ-NP-Z2-9]{6})$/.exec(x);
  if (m) return { v: "team", code: m[1] };
  m = /^(goal|ch)-([a-z0-9-]+)$/.exec(x);
  if (m) return { v: m[1] as "goal" | "ch", id: m[2] };
  m = /^x-([a-z0-9-]+)$/.exec(x);
  if (m) return { v: "x", id: m[1] };
  return { v: "home" };
}
const hashOf = (r: Route) => r.v === "home" ? "" : r.v === "bath" ? "soundbath" : r.v === "need" ? `need-${r.need}` : r.v === "x" ? `x-${r.id}` : r.v === "goal" || r.v === "ch" ? `${r.v}-${r.id}` : r.v === "team" ? `team-${r.code}` : r.v === "progress" ? "progress" : r.v === "breathe" ? (r.pattern ? `breathe-${r.pattern}${r.min ? `-${r.min}` : ""}` : "breathe") : r.v;

// ---------------- scenes: original, drawn in CSS and SVG ----------------

const SKY: Record<Look, [string, string, string]> = {
  dawn: ["#fbd7ae", "#f2a488", "#8a8fbf"],
  sky: ["#d6ecf6", "#97c2e2", "#5f80b0"],
  sea: ["#bfe6e0", "#5aa2b0", "#24516d"],
  dusk: ["#f6c39a", "#bd7590", "#3f3a6e"],
  forest: ["#dbe8c2", "#79a27b", "#2e4c40"],
  night: ["#46578c", "#212c52", "#0c1228"],
  sand: ["#f6e8cc", "#e0bd8f", "#a07a59"],
};

export function Scene({ look, className = "", children }: { look: Look; className?: string; children?: React.ReactNode }) {
  const [a, b, c] = SKY[look];
  const sun = look === "night" ? "#f4efe0" : look === "dusk" || look === "dawn" ? "#fff1d6" : "#ffffff";
  return (
    <div className={`tv-scene ${className}`} style={{ background: `linear-gradient(170deg, ${a} 0%, ${b} 55%, ${c} 100%)` }}>
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="tv-scene-art">
        {look === "night" && [30, 85, 140, 210, 260, 320, 370, 60, 180, 300].map((x, i) => <circle key={i} cx={x} cy={20 + ((i * 37) % 90)} r={i % 3 ? 1 : 1.6} fill="#fff" opacity={0.7} />)}
        <circle cx={look === "sea" || look === "sky" ? 300 : 110} cy={look === "night" ? 60 : 95} r={look === "night" ? 18 : 34} fill={sun} opacity={look === "night" ? 0.9 : 0.55} />
        {look === "sea" || look === "sky" ? (
          <>
            <path d="M0 170 Q50 158 100 170 T200 170 T300 170 T400 170 V240 H0Z" fill="#fff" opacity="0.22" />
            <path d="M0 192 Q50 180 100 192 T200 192 T300 192 T400 192 V240 H0Z" fill="#fff" opacity="0.2" />
            <path d="M0 214 Q50 204 100 214 T200 214 T300 214 T400 214 V240 H0Z" fill="#fff" opacity="0.18" />
          </>
        ) : look === "sand" ? (
          <>
            <path d="M0 175 C90 150 160 190 250 168 S360 150 400 165 V240 H0Z" fill="#fff" opacity="0.25" />
            <path d="M0 205 C100 185 200 222 300 198 S380 192 400 200 V240 H0Z" fill="#fff" opacity="0.22" />
          </>
        ) : (
          <>
            <path d="M0 160 C70 120 130 150 190 135 S320 100 400 140 V240 H0Z" fill="#000" opacity="0.10" />
            <path d="M0 190 C80 160 160 195 240 172 S350 160 400 178 V240 H0Z" fill="#000" opacity="0.14" />
            <path d="M0 215 C90 200 170 225 260 205 S360 200 400 210 V240 H0Z" fill="#000" opacity="0.18" />
          </>
        )}
      </svg>
      {children}
    </div>
  );
}

// ---------------- icons ----------------
const I = {
  heart: (on: boolean) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>,
  play: <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>,
  pause: <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>,
  back15: <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><text x="12" y="15.5" fontSize="7" textAnchor="middle" fill="currentColor" fontWeight="700">15</text></svg>,
  fwd15: <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><text x="12" y="15.5" fontSize="7" textAnchor="middle" fill="currentColor" fontWeight="700">15</text></svg>,
  restart: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  close: <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  voice: (on: boolean) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />{on ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /> : <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}</svg>,
  wave: <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>,
  next: <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 5.5v13l9-6.5zM16.5 5.5h2v13h-2z" fill="currentColor" /></svg>,
  prev: <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M18 5.5v13l-9-6.5zM5.5 5.5h2v13h-2z" fill="currentColor" /></svg>,
  leaf: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l8-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  ripple: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="2.5" fill="currentColor" /><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" opacity=".7" /><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.4" opacity=".4" /></svg>,
  check: <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};

// ---------------- the page ----------------

export function ThriveView({ token }: { token: string }) {
  const preview = token.startsWith("preview-"); // a company's own branding over sample content, nothing saved
  const demo = !LIVE || token === "demo" || preview;
  const [data, setData] = useState<Data | null>(null);
  const [missing, setMissing] = useState<"" | "off" | "bad">("");
  const [route, setRouteState] = useState<Route>({ v: "home" });
  const [playing, setPlaying] = useState<Experience | null>(null);
  const k = (x: string) => `thrive:${token}:${x}`;
  const [favs, setFavs] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);

  const team = useCallback(async (body: Record<string, unknown>): Promise<TeamRes> => {
    if (demo) return demoTeam(body);
    try { const r = await fetch(`/api/thrive/${encodeURIComponent(token)}/team`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return (await r.json()) as TeamRes; } catch { return { ok: false }; }
  }, [demo, token]);
  const save = useCallback(async (body: Record<string, unknown>): Promise<SaveRes> => {
    if (demo) return demoSave(body);
    try { const r = await fetch(`/api/thrive/${encodeURIComponent(token)}/save`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return (await r.json()) as SaveRes; } catch { return { ok: false }; }
  }, [demo, token]);
  const ping = useCallback((event: "visit" | "start" | "complete", item = "home") => {
    if (demo) return;
    fetch(`/api/thrive/${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, item }), keepalive: true }).catch(() => {});
  }, [demo, token]);

  useEffect(() => {
    setFavs(store.get(k("fav"), [] as string[]));
    setRecent(store.get(k("recent"), [] as string[]));
    const today = localToday();
    if (demo && !(preview && LIVE)) {
      setData({ company: { name: DEMO_COMPANY, accent: DEMO_ACCENT, logo: null }, list: libraryFor(EMPTY_SETTINGS, null, today), today, theme: themeFor(EMPTY_SETTINGS, Number(today.slice(5, 7))), featured: [], extras: (() => { const x = demoExtras(); return preview && x.together ? { ...x, together: { ...x.together, shoutUrl: `/shout/${encodeURIComponent(token)}` } } : x; })(), runCoach: DEFAULT_RUN_COACH, preview });
    } else {
      fetch(`/api/thrive/${encodeURIComponent(token)}`)
        .then((r) => r.json())
        .then((j) => {
          if (!j.ok) return setMissing(j.reason === "off" ? "off" : "bad");
          // a preview gets the sample people, shoutouts and coach, with its own shoutout page
          const extras: ThriveExtras = j.preview ? (() => { const x = demoExtras(); return { ...x, together: x.together ? { ...x.together, shoutUrl: `/shout/${encodeURIComponent(token)}` } : undefined }; })() : j.extras ?? { co: {} };
          setData({ company: j.company, list: j.list, today: j.today, theme: j.theme, featured: j.featured ?? [], extras, runCoach: j.runCoach, preview: !!j.preview });
        })
        .catch(() => setMissing("bad"));
      ping("visit");
    }
    const sync = () => setRouteState(parseHash(location.hash));
    sync();
    addEventListener("hashchange", sync);
    return () => removeEventListener("hashchange", sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const go = useCallback((r: Route) => {
    const h = hashOf(r);
    if (h) location.hash = h; else history.pushState(null, "", location.pathname + location.search);
    setRouteState(r);
    window.scrollTo({ top: 0 });
  }, []);

  const toggleFav = (id: string) => setFavs((f) => { const n = f.includes(id) ? f.filter((x) => x !== id) : [id, ...f]; store.set(k("fav"), n); return n; });
  const touch = (id: string) => setRecent((r) => { const n = [id, ...r.filter((x) => x !== id)].slice(0, 12); store.set(k("recent"), n); return n; });

  const start = (e: Experience) => {
    sound.unlock();
    touch(e.id);
    ping("start", e.id);
    if (e.breath && !e.audioUrl) return go({ v: "breathe", pattern: e.breath, min: Math.min(5, e.minutes) });
    setPlaying(e);
  };

  if (missing) return <Shell><div className="tv-empty">{missing === "off" ? "Thrive isn't turned on for your company right now. Ask HR." : "This link isn't working. Ask HR for a new one."}</div></Shell>;
  if (!data) return <Shell><div style={{ minHeight: 500 }} /></Shell>;

  const byId = (id: string) => data.list.find((e) => e.id === id);
  const ctx: Ctx = { data, go, start, favs, toggleFav, recent, byId, k, ping, team, save, demo };
  const r = route;
  return (
    <Shell company={data.company} route={r} go={go} preview={data.preview}>
      {r.v === "home" && <Home c={ctx} />}
      {r.v === "reset" && <Mind c={ctx} side="reset" />}
      {r.v === "move" && <Mind c={ctx} side="move" />}
      {r.v === "money" && <Money c={ctx} />}
      {r.v === "together" && <Together c={ctx} />}
      {r.v === "quest" && <QuestView c={ctx} />}
      {r.v === "bath" && <SoundBath c={ctx} onClose={() => (history.length > 1 ? history.back() : go({ v: "reset" }))} />}
      {r.v === "letgo" && <LetGo onClose={() => (history.length > 1 ? history.back() : go({ v: "reset" }))} />}
      {r.v === "ripple" && <Ripple onClose={() => (history.length > 1 ? history.back() : go({ v: "reset" }))} />}
      {r.v === "need" && <NeedPage c={ctx} need={r.need} />}
      {r.v === "x" && challengeForRead(r.id) && <ChPage c={ctx} id={challengeForRead(r.id)!.id} />}
      {r.v === "x" && !challengeForRead(r.id) && (byId(r.id) ? <Detail c={ctx} e={byId(r.id)!} /> : <div className="tv-empty">That one isn&apos;t available anymore. <button className="tv-link" onClick={() => go({ v: "home" })}>Back to Thrive</button></div>)}
      {r.v === "saved" && <Saved c={ctx} />}
      {r.v === "goal" && <GoalPage key={r.id} c={ctx} id={r.id} />}
      {r.v === "ch" && <ChPage key={r.id} c={ctx} id={r.id} />}
      {r.v === "team" && <TeamPage key={r.code} c={ctx} code={r.code} />}
      {r.v === "progress" && <ProgressPage c={ctx} welcome={!!r.welcome} />}
      <SyncEngine c={ctx} />
      {r.v === "sounds" && <Sounds />}
      {r.v === "challenge" && <ChallengePage c={ctx} />}
      {r.v === "breathe" && <Breathe key={`${r.pattern}-${r.min}`} initial={r.pattern} initialMin={r.min} onDone={() => r.pattern && ping("complete", byPattern(data.list, r.pattern))} onClose={() => history.length > 1 ? history.back() : go({ v: "reset" })} />}
      {playing && (playing.steps ? (
        <MovePlayer e={playing} onClose={() => setPlaying(null)} onDone={() => ping("complete", playing.id)} fav={favs.includes(playing.id)} toggleFav={() => toggleFav(playing.id)} />
      ) : (
        <Player e={playing} k={k} onClose={() => setPlaying(null)} onDone={() => ping("complete", playing.id)} fav={favs.includes(playing.id)} toggleFav={() => toggleFav(playing.id)} />
      ))}
      <MiniSound go={go} />
    </Shell>
  );
}
const byPattern = (list: Experience[], p: BreathId) => list.find((e) => e.breath === p)?.id ?? `breath-${p}`;

type Ctx = {
  data: Data; go: (r: Route) => void; start: (e: Experience) => void; favs: string[]; toggleFav: (id: string) => void; recent: string[];
  byId: (id: string) => Experience | undefined; k: (x: string) => string; ping: (e: "visit" | "start" | "complete", item?: string) => void;
  team: (body: Record<string, unknown>) => Promise<TeamRes>;
  save: (body: Record<string, unknown>) => Promise<SaveRes>;
  demo: boolean;
};

function Shell({ company, route, go, children, preview }: { company?: Company; route?: Route; go?: (r: Route) => void; children: React.ReactNode; preview?: boolean }) {
  const tabs: { r: Route; label: string; full: string }[] = [
    { r: { v: "home" }, label: "Home", full: "Home" },
    { r: { v: "reset" }, label: PILLAR.mind.short, full: PILLAR.mind.name },
    { r: { v: "money" }, label: PILLAR.money.short, full: PILLAR.money.name },
    { r: { v: "together" }, label: PILLAR.together.short, full: PILLAR.together.name },
  ];
  const on = (t: Route) => route?.v === t.v || (t.v === "reset" && (route?.v === "move" || route?.v === "breathe" || route?.v === "sounds" || route?.v === "quest" || route?.v === "letgo" || route?.v === "ripple" || route?.v === "bath" || route?.v === "goal" || route?.v === "ch" || route?.v === "team")) || (t.v === "home" && (route?.v === "need" || route?.v === "challenge" || route?.v === "saved"));
  return (
    <div className="tv" style={company ? { ["--th-co" as string]: company.accent } : undefined}>
      {preview && <div className="tv-preview" role="note"><b>Preview for {company?.name}.</b> Sample people and content. Try anything: nothing is saved or shared.</div>}
      <header className="tv-top">
        <button className="tv-brand" onClick={() => go?.({ v: "home" })} aria-label="Thrive home">
          {company?.logo ? <img className="tv-mark-logo" src={company.logo} alt={company.name} /> : company ? <span className="tv-mark-co">{company.brand || company.name}</span> : null}
          <span className="tv-mark-th">Thrive</span>
        </button>
        {go && <button className={`tv-saved-btn ${route?.v === "saved" ? "on" : ""}`} onClick={() => go({ v: "saved" })} aria-label="Saved">{I.heart(route?.v === "saved")}</button>}
        {go && (
          <nav className="tv-tabs" aria-label="Thrive">
            {tabs.map((t) => <button key={t.label} className={on(t.r) ? "on" : ""} aria-current={on(t.r) ? "page" : undefined} aria-label={t.full} title={t.full} onClick={() => go(t.r)}>{t.label}</button>)}
          </nav>
        )}
      </header>
      <main className="tv-main">{children}</main>
      <footer className="tv-foot">Private to you. Your favorites and history stay on this device, and your employer never sees what you use.{go && <button className="tv-foot-link" onClick={() => go({ v: "progress" })}>Keep my progress across devices</button>}{company ? <span>{company.brand || company.name} Thrive</span> : null}</footer>
    </div>
  );
}

// ---------------- cards ----------------

function Card({ e, c, wide }: { e: Experience; c: Ctx; wide?: boolean }) {
  return (
    <article className={`tv-card ${wide ? "wide" : ""}`}>
      <button className="tv-card-hit" onClick={() => { const ch = e.read ? challengeForRead(e.id) : undefined; c.go(ch ? { v: "ch", id: ch.id } : { v: "x", id: e.id }); }} aria-label={`${e.title}, ${mins(e.minutes)}`}>
        <Scene look={e.look} className="tv-card-art"><span className="tv-pill">{mins(e.minutes)}</span></Scene>
        <span className="tv-card-body">
          <span className="tv-card-k">{CAT_LABEL[e.cat]}</span>
          <b>{e.title}</b>
          <span className="tv-card-s">{e.short}</span>
        </span>
      </button>
      <button className={`tv-heart ${c.favs.includes(e.id) ? "on" : ""}`} onClick={() => c.toggleFav(e.id)} aria-pressed={c.favs.includes(e.id)} aria-label={c.favs.includes(e.id) ? `Remove ${e.title} from saved` : `Save ${e.title}`}>{I.heart(c.favs.includes(e.id))}</button>
    </article>
  );
}

function Row({ title, line, list, c, more }: { title: string; line?: string; list: Experience[]; c: Ctx; more?: React.ReactNode }) {
  if (!list.length) return null;
  return (
    <section className="tv-row">
      <div className="tv-row-h"><div><h2>{title}</h2>{line && <p>{line}</p>}</div>{more}</div>
      <div className="tv-rail">{list.map((e) => <Card key={e.id} e={e} c={c} />)}</div>
    </section>
  );
}

// ---------------- home ----------------

function Home({ c }: { c: Ctx }) {
  const { data } = c;
  const today = useMemo(() => localToday(), []);
  const pick = dailyPick(data.list, { ...EMPTY_SETTINGS, featured: data.featured }, today);
  const drop = useMemo(() => {
    const h = new Date().getHours();
    const when = h < 11 ? "am" : h >= 16 ? "pm" : "mid";
    const pool = DROPS.filter((d) => (d.when === when || d.when === "any") && c.byId(d.id));
    return pool[new Date().getDate() % Math.max(1, pool.length)];
  }, [c]);
  const favs = c.favs.map(c.byId).filter(Boolean) as Experience[];
  const recent = c.recent.map(c.byId).filter(Boolean) as Experience[];
  const resetN = data.list.filter((e) => e.side === "reset").length;
  const [tip, setTip] = useState(false);
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (!standalone && !data.preview && !store.get(c.k("tip"), false)) setTip(true);
  }, [c]);
  const moveN = data.list.filter((e) => e.side === "move").length;
  const t = data.theme;
  return (
    <>
      {tip && (
        <div className="tv-tip" role="note">
          <span><b>Keep Thrive one tap away.</b> {/iPhone|iPad/.test(typeof navigator !== "undefined" ? navigator.userAgent : "") ? "Tap Share, then Add to Home Screen." : "Open your browser menu, then Add to Home screen."}</span>
          <button className="tv-link" onClick={() => { setTip(false); store.set(c.k("tip"), true); }}>Got it</button>
        </div>
      )}
      <section className="tv-hello">
        <h1>Small things that make life better.</h1>
        <p>Your space to move, recharge and take care of yourself. Find a few minutes for you, whenever you need them.</p>
      </section>

      <GoalsBlock c={c} home />
      <KeepCard c={c} />

      {pick && (
        <section className="tv-feature" aria-label="Your Daily Reset">
          <Scene look={pick.look} className="tv-feature-art">
            <div className="tv-feature-in">
              <span className="tv-eyebrow">Your Daily Reset</span>
              <h2>{pick.title}</h2>
              <p>{pick.desc ?? pick.short}</p>
              <div className="tv-feature-meta"><span>{mins(pick.minutes)}</span><span>{CAT_LABEL[pick.cat]}</span></div>
              <div className="tv-feature-act">
                <button className="tv-btn big" onClick={() => c.start(pick)}>{I.play}<span>Start now</span></button>
                <button className={`tv-heart solo ${c.favs.includes(pick.id) ? "on" : ""}`} onClick={() => c.toggleFav(pick.id)} aria-pressed={c.favs.includes(pick.id)} aria-label="Save">{I.heart(c.favs.includes(pick.id))}</button>
              </div>
            </div>
          </Scene>
        </section>
      )}

      {drop && (
        <button className="tv-drop" onClick={() => c.go({ v: "x", id: drop.id })}>
          <span>{drop.text}</span><b>{c.byId(drop.id)?.title} →</b>
        </button>
      )}

      <section className="tv-needs" aria-labelledby="tv-need-h">
        <h2 id="tv-need-h">What do you need right now?</h2>
        <div className="tv-need-grid">
          {NEEDS.map((n) => (
            <button key={n.id} className="tv-need" onClick={() => c.go({ v: "need", need: n.id })}>
              <Scene look={n.look} className="tv-need-art" />
              <span className="tv-need-t"><b>{n.label}</b><span>{n.line}</span></span>
            </button>
          ))}
        </div>
      </section>

      <section className="tv-pillars" aria-labelledby="tv-pil-h">
        <h2 id="tv-pil-h">Three ways to thrive</h2>
        <div className="tv-pil-grid">
          <button className="tv-pil" style={{ ["--pc" as string]: PILLAR.mind.color }} onClick={() => c.go({ v: "reset" })}>
            <Scene look="sea" className="tv-pil-art" />
            <span className="tv-pil-in"><b>{PILLAR.mind.name}</b><span>Guided resets, breathing, stretches and walks. {resetN + moveN} to choose from{c.data.extras.co.wellhub ? ", plus Wellhub" : ""}.</span></span>
          </button>
          <button className="tv-pil" style={{ ["--pc" as string]: PILLAR.money.color }} onClick={() => c.go({ v: "money" })}>
            <Scene look="sand" className="tv-pil-art" />
            <span className="tv-pil-in"><b>{PILLAR.money.name}</b><span>{c.data.extras.coach ? "Free, private 1:1 coaching and workshops." : "Money basics and your benefits."}</span></span>
          </button>
          <button className="tv-pil" style={{ ["--pc" as string]: PILLAR.together.color }} onClick={() => c.go({ v: "together" })}>
            <Scene look="dusk" className="tv-pil-art" />
            <span className="tv-pil-in"><b>{PILLAR.together.name}</b><span>{c.data.extras.together ? "Shoutouts, birthdays and work anniversaries." : "The Pause and team moments."}</span></span>
          </button>
        </div>
      </section>

      {c.data.extras.co.helpPhone && <HelpCard co={c.data.extras.co} ping={c.ping} />}

      {favs.length > 0 && <Row title="My favorites" list={favs.slice(0, 10)} c={c} more={<button className="tv-link" onClick={() => c.go({ v: "saved" })}>See all</button>} />}
      {recent.length > 0 && <Row title="Recently played" list={recent.slice(0, 10)} c={c} />}
      {!favs.length && !recent.length && <Row title="Quick resets" line="One to three minutes." list={data.list.filter((e) => e.side === "reset" && isQuick(e)).slice(0, 8)} c={c} />}

      <section className="tv-month">
        <div className="tv-month-k">This month at Thrive</div>
        <div className="tv-month-grid">
          <div className="tv-month-theme">
            <h2>{t.title}</h2>
            <p>{t.line}</p>
          </div>
          <button className="tv-month-ch" onClick={() => c.go({ v: "challenge" })}>
            <span className="tv-eyebrow dark">This month&apos;s challenge</span>
            <b>{t.challenge.title}</b>
            <span>{t.challenge.goal}. Optional, and only you see your progress.</span>
            <span className="tv-link">See the challenge →</span>
          </button>
        </div>
      </section>
    </>
  );
}

// ---------------- Reset / Move homes ----------------

function Mind({ c, side }: { c: Ctx; side: "reset" | "move" }) {
  const co = c.data.extras.co;
  return (
    <>
      <Scene look="sea" className="tv-hero pillar">
        <div className="tv-hero-in">
          <span className="tv-eyebrow">Pillar one</span>
          <h1>{PILLAR.mind.name}</h1>
          <p>{side === "reset" ? "Pause, recharge, refocus. Guided sessions, breathing and calm sounds." : "Move your body and feel better. No gym, and every activity has an easier or seated option."}</p>
        </div>
      </Scene>
      <div className="tv-switch2" role="tablist" aria-label="Reset or Move">
        <button role="tab" aria-selected={side === "reset"} className={side === "reset" ? "on" : ""} onClick={() => c.go({ v: "reset" })}><b>Reset</b><span>Mind</span></button>
        <button role="tab" aria-selected={side === "move"} className={side === "move" ? "on" : ""} onClick={() => c.go({ v: "move" })}><b>Move</b><span>Body</span></button>
      </div>
      {side === "reset" ? (
        <section className="tv-tools">
          <button onClick={() => c.go({ v: "breathe" })}><span className="tv-orb-mini" aria-hidden="true" /><b>Breathing</b><span>A guided breath you can follow</span></button>
          <button onClick={() => c.go({ v: "sounds" })}><span className="tv-tool-i" aria-hidden="true">{I.wave}</span><b>Calm music &amp; sounds</b><span>Spa, singing bowls, rain, ocean</span></button>
          <button onClick={() => c.go({ v: "bath" })}><span className="tv-tool-i bath" aria-hidden="true"><span className="tv-bath-mini" /></span><b>Sound bath</b><span>Singing bowls and a gong. Lie back, 5 to 20 minutes.</span></button>
          <button onClick={() => c.go({ v: "letgo" })}><span className="tv-tool-i leaf" aria-hidden="true">{I.leaf}</span><b>Let it go</b><span>Write a worry. Watch it float away.</span></button>
          <button onClick={() => c.go({ v: "ripple" })}><span className="tv-tool-i pond" aria-hidden="true">{I.ripple}</span><b>Ripple pond</b><span>Tap the water. Breathe with it.</span></button>
        </section>
      ) : (
        <>
          <button className="tv-quest-cta" onClick={() => c.go({ v: "quest" })}>
            <Scene look="dawn" className="tv-quest-cta-art"><span className="tv-cards big" aria-hidden="true"><i /><i /><i /></span></Scene>
            <span className="tv-quest-cta-in"><span className="tv-eyebrow dark">New · Move Quest</span><b>Get up. Go somewhere.</b><span>Pick 5, 15 or 30 minutes. Thrive deals you a quest: stairs, fresh air, a color hunt, a thank-you.</span><span className="tv-btn">Deal my quest</span></span>
          </button>
          <GoalsBlock c={c} />
          {co.wellhub && <WellhubCard co={co} ping={c.ping} />}
        </>
      )}
      <SideHome c={c} side={side} />
      {side === "reset" && co.wellhub && <WellhubCard co={co} ping={c.ping} />}
      {co.helpPhone && <HelpCard co={co} ping={c.ping} />}
    </>
  );
}

function WellhubCard({ co, ping }: { co: ThriveCompanySettings; ping: Ctx["ping"] }) {
  return (
    <div className="tv-co-card">
      <div><b>Wellhub</b><span>{co.wellhubLine || "Gyms, studios and wellbeing apps, with plans from $0."}</span></div>
      {co.wellhubUrl ? <a className="tv-btn" href={co.wellhubUrl} target="_blank" rel="noreferrer" onClick={() => ping("start", "wellhub")}>Get started</a> : <span className="tv-small">Ask HR for your sign-up link.</span>}
    </div>
  );
}

function HelpCard({ co, ping }: { co: ThriveCompanySettings; ping: Ctx["ping"] }) {
  const tel = (co.helpPhone ?? "").replace(/[^\d+]/g, "");
  return (
    <div className="tv-help">
      <div><b>Need to talk to someone?</b><span>{co.helpLine || "Free, confidential counseling, any time, for you and your family. Your employer never knows who calls."}</span></div>
      <a href={`tel:${tel}`} onClick={() => ping("start", "help")}>{co.helpPhone}</a>
    </div>
  );
}

function SideHome({ c, side }: { c: Ctx; side: "reset" | "move" }) {
  const [time, setTime] = useState<0 | 2 | 5 | 10>(0);
  const all = c.data.list.filter((e) => e.side === side);
  const fit = (e: Experience) => !time || (time === 2 ? e.minutes <= 2 : time === 5 ? e.minutes <= 5 : e.minutes <= 10);
  const cats = (side === "reset" ? RESET_CATS : MOVE_CATS) as (ResetCat | MoveCat)[];
  const quick = all.filter((e) => isQuick(e) && fit(e));
  return (
    <>
      <div className="tv-time" role="group" aria-label="How much time do you have?">
        <span>I have</span>
        {([0, 2, 5, 10] as const).map((t) => <button key={t} className={time === t ? "on" : ""} aria-pressed={time === t} onClick={() => setTime(t)}>{t ? `${t} min` : "Any time"}</button>)}
      </div>
      <Row title={side === "reset" ? "Quick reset" : "Quick movement"} line={side === "reset" ? "One to three minutes. For the busiest days." : "One to five minutes."} list={quick} c={c} />
      {cats.map((cat) => <Row key={cat} title={CAT_LABEL[cat]} line={CAT_LINE[cat]} list={all.filter((e) => e.cat === cat && fit(e))} c={c} />)}
      {!all.some(fit) && <div className="tv-empty">Nothing that short yet. Try another time.</div>}
      {side === "move" && <p className="tv-note">{NOTE}</p>}
    </>
  );
}

function NeedPage({ c, need }: { c: Ctx; need: Need }) {
  const n = NEEDS.find((x) => x.id === need)!;
  const [time, setTime] = useState<0 | 2 | 5 | 10>(0);
  const list = c.data.list.filter((e) => e.needs.includes(need) && (!time || e.minutes <= time)).sort((a, b) => a.minutes - b.minutes);
  const top = list[0];
  return (
    <>
      <Scene look={n.look} className="tv-hero short">
        <div className="tv-hero-in"><span className="tv-eyebrow">For right now</span><h1>{n.label}.</h1><p>{n.line}. Here&apos;s what might help.</p></div>
      </Scene>
      <div className="tv-time" role="group" aria-label="How much time do you have?">
        <span>I have</span>
        {([0, 2, 5, 10] as const).map((t) => <button key={t} className={time === t ? "on" : ""} aria-pressed={time === t} onClick={() => setTime(t)}>{t ? `${t} min` : "Any time"}</button>)}
      </div>
      {top && (
        <div className="tv-suggest">
          <div><span className="tv-eyebrow dark">Try this first</span><b>{top.title}</b><span>{top.short} · {mins(top.minutes)}</span></div>
          <button className="tv-btn" onClick={() => c.start(top)}>{I.play}<span>Start</span></button>
        </div>
      )}
      <div className="tv-grid">{list.map((e) => <Card key={e.id} e={e} c={c} />)}</div>
      {!list.length && <div className="tv-empty">Nothing that short. Try more time.</div>}
    </>
  );
}

function Saved({ c }: { c: Ctx }) {
  const favs = c.favs.map(c.byId).filter(Boolean) as Experience[];
  const recent = c.recent.map(c.byId).filter(Boolean) as Experience[];
  return (
    <>
      <section className="tv-hello"><h1>Your routine</h1><p>Save what you like with the heart. It stays on this device, just for you.</p></section>
      {favs.length ? <div className="tv-grid">{favs.map((e) => <Card key={e.id} e={e} c={c} />)}</div> : <div className="tv-empty soft">Nothing saved yet. Tap the heart on anything you&apos;d like to come back to.</div>}
      <Row title="Recently played" list={recent} c={c} />
      <Row title="Recommended for you" line="Based on what you've saved and played." list={recommend(c)} c={c} />
    </>
  );
}

function recommend(c: Ctx): Experience[] {
  const seen = new Set([...c.favs, ...c.recent]);
  const liked = [...c.favs, ...c.recent].map(c.byId).filter(Boolean) as Experience[];
  const cats = new Set(liked.map((e) => e.cat));
  const pool = c.data.list.filter((e) => !seen.has(e.id));
  const hits = pool.filter((e) => cats.has(e.cat));
  return (hits.length ? hits : pool).slice(0, 8);
}

// ---------------- Thrive Financially ----------------

/** Short videos from the financial coach. Thumbnails only until someone taps, so nothing loads from YouTube on its own. */
function CoachVideos({ c, coach, line, title }: { c: Ctx; coach: NonNullable<ThriveExtras["coach"]>; line?: string; title?: string }) {
  const vids = coach.videos ?? [];
  const [on, setOn] = useState<string | null>(null);
  const who = coach.name || "your coach";
  const open = (id: string) => { sound.stop(); setOn(id); c.ping("start", "coach"); };
  return (
    <section className="tv-row tv-tips">
      <div className="tv-row-h"><div><h2>{title ?? `Tips from ${who}`}</h2><p>{line ?? "A few minutes each. Saving, investing, debt and the questions people actually ask."}</p></div></div>
      {on && (
        <div className="tv-vid-player">
          <iframe src={`https://www.youtube-nocookie.com/embed/${on}?autoplay=1&rel=0&modestbranding=1&playsinline=1`} title={`Tip from ${who}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        </div>
      )}
      <div className="tv-vid-strip">
        {vids.map((id, i) => (
          <button key={id} className={`tv-vid ${on === id ? "on" : ""}`} onClick={() => open(id)} aria-label={`Play tip ${i + 1} from ${who}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy" />
            <span className="tv-vid-play" aria-hidden="true">{on === id ? "Playing" : I.play}</span>
          </button>
        ))}
      </div>
      {coach.youtube && <a className="tv-vid-more" href={coach.youtube} target="_blank" rel="noreferrer">More from {who} on YouTube →</a>}
    </section>
  );
}

function Money({ c }: { c: Ctx }) {
  const { co, coach } = c.data.extras;
  const company = c.data.company.name;
  const work = co.workshops ?? [];
  return (
    <>
      <Scene look="sand" className="tv-hero pillar">
        <div className="tv-hero-in"><span className="tv-eyebrow">Pillar two</span><h1>{PILLAR.money.name}</h1><p>Plan, save and ask anything, privately.</p></div>
      </Scene>
      {coach && (
        <div className="tv-money-coach">
          <div>
            <span className="tv-eyebrow dark">Free and private</span>
            <h2>A 1:1 with a financial coach</h2>
            <p>Debt, saving, a first home, retirement, anything. {coach.name ? `You book directly with ${coach.name}${coach.firm ? ` at ${coach.firm}` : ""}` : "You book directly"}, so {company} never sees who books.</p>
          </div>
          {coach.url ? <a className="tv-btn big" href={coach.url} target="_blank" rel="noreferrer" onClick={() => c.ping("start", "coach")}>Meet with {coach.name || "your coach"}</a> : <span className="tv-small">Booking opens soon.</span>}
        </div>
      )}
      {coach && (coach.videos?.length ? <CoachVideos c={c} coach={coach} /> : coach.youtube ? (
        <a className="tv-yt" href={coach.youtube} target="_blank" rel="noreferrer" onClick={() => c.ping("start", "coach")}>
          <span className="tv-yt-play" aria-hidden="true">{I.play}</span>
          <span><b>Watch {coach.name || "your coach"} on YouTube</b><span>Short videos on saving, investing, debt and the money questions people actually ask.</span></span>
        </a>
      ) : null)}
      <MoneyTools coachName={coach?.name} />
      {work.length > 0 && (
        <section className="tv-row">
          <div className="tv-row-h"><div><h2>Workshops</h2><p>Short, practical, and open to everyone.</p></div></div>
          <div className="tv-list">
            {work.map((w, i) => (
              <div key={i} className="tv-co-card">
                <div><b>{w.title}</b>{w.when && <span>{w.when}</span>}</div>
                {w.url && <a className="tv-btn" href={w.url} target="_blank" rel="noreferrer">Save my seat</a>}
              </div>
            ))}
          </div>
        </section>
      )}
      {(co.retirement || co.benefitsUrl) && (
        <div className="tv-co-card">
          <div><b>Your 401(k) and benefits</b><span>{co.retirement || `Everything ${company} offers, in one place.`}</span></div>
          {co.benefitsUrl && <a className="tv-btn" href={co.benefitsUrl} target="_blank" rel="noreferrer" onClick={() => c.ping("start", "benefits")}>See your benefits</a>}
        </div>
      )}
      <section className="tv-row">
        <div className="tv-row-h"><div><h2>Money basics</h2><p>Five-minute reads on habits that add up.</p></div></div>
        <div className="tv-list">
          {MONEY_TIPS.map((t) => <details key={t.t} className="tv-tipcard"><summary><b>{t.t}</b><span>{t.s}</span></summary>{t.p.map((x, i) => <p key={i}>{x}</p>)}</details>)}
        </div>
      </section>
      {coach && <p className="tv-note">{COACH_NOTE}</p>}
    </>
  );
}

const MONEY_TIPS = [
  { t: "Start an emergency fund", s: "The single best money habit.", p: ["Aim for one month of essentials first, then build toward three.", "Set up an automatic transfer on payday, even a small one. You won't miss what you never see.", "Keep it somewhere separate from everyday spending, so it's there when you need it."] },
  { t: "Get the full 401(k) match", s: "It's part of your pay.", p: ["If your employer matches what you put in, contributing up to the match is the easiest return you'll get.", "Not sure what yours is? Check your benefits site or ask HR.", "Raising your contribution by 1% a year is a painless way to grow it."] },
  { t: "Make a simple spending plan", s: "Not a strict budget.", p: ["List what has to be paid each month. Then decide on a number for everything else.", "Check in once a week for five minutes. That's usually enough.", "If something feels off, the coach is a free, private call away."] },
  { t: "Tackle debt one step at a time", s: "Pick a method and stick with it.", p: ["Pay the minimum on everything, then put extra on one debt at a time.", "Smallest balance first builds momentum. Highest interest first saves the most. Both work.", "A coach can help you pick, and it's free."] },
];

// ---------------- Thrive Together ----------------

function Together({ c }: { c: Ctx }) {
  const { together, pause } = c.data.extras;
  const kindLabel = (k: string, y?: number) => (k === "birthday" ? "Birthday" : k === "anniversary" ? `${y ?? ""} ${y === 1 ? "year" : "years"}`.trim() : "Welcome to the team");
  const dayLabel = (n: number, when: string) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n < 0 ? when : n < 7 ? new Date(Date.now() + n * 864e5).toLocaleDateString("en-US", { weekday: "long" }) : when);
  const ago = (at: string) => { const d = Math.floor((Date.now() - new Date(at).getTime()) / 864e5); return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 7 ? `${d} days ago` : new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
  return (
    <>
      <Scene look="dusk" className="tv-hero pillar">
        <div className="tv-hero-in">
          <span className="tv-eyebrow">Pillar three</span>
          <h1>{PILLAR.together.name}</h1>
          <p>{together ? "Notice someone. Thank a coworker in 20 seconds." : PILLAR.together.line}</p>
          {together?.shoutUrl && <div className="tv-hero-act"><a className="tv-btn big light" href={together.shoutUrl} onClick={() => c.ping("start", "shout")}>Give a shoutout</a></div>}
        </div>
      </Scene>
      {together && together.celebrate.length > 0 && (
        <section className="tv-row">
          <div className="tv-row-h"><div><h2>This week</h2></div></div>
          <div className="tv-cele">
            {together.celebrate.map((x, i) => (
              <div key={i} className={`tv-cel ${x.kind}`}><i aria-hidden="true">{x.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)}</i><div><b>{x.name}</b><span>{kindLabel(x.kind, x.years)} · {dayLabel(x.days, x.when)}</span></div></div>
            ))}
          </div>
        </section>
      )}
      {together && together.wall.length > 0 && (
        <section className="tv-row">
          <div className="tv-row-h"><div><h2>The wall</h2><p>Recent shoutouts from your team.</p></div>{together.shoutUrl && <a className="tv-link" href={together.shoutUrl}>See all</a>}</div>
          <div className="tv-wall">
            {together.wall.map((w, i) => (
              <figure key={i} className="tv-post">
                <blockquote>{w.message}</blockquote>
                <figcaption><b>{w.from}</b> to <b>{w.to}</b>{w.value ? ` · ${w.value}` : ""} · {ago(w.at)}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      {pause && (
        <a className="tv-pause" href={pause.url}>
          <Scene look="dawn" className="tv-pause-art" />
          <span className="tv-pause-in"><span className="tv-eyebrow dark">The Pause{pause.theme ? ` · ${pause.theme}` : ""}</span><b>{pause.title}</b><span>Five minutes, once a month, just for you.</span><span className="tv-link">Take five →</span></span>
        </a>
      )}
      {!together && !pause && <div className="tv-empty soft">Team shoutouts and celebrations will show here once your company turns them on.</div>}
    </>
  );
}

function demoExtras(): ThriveExtras {
  const today = localToday();
  // the demo Console (The Pause) saves the coach in this browser; use its videos here too
  let saved: PausePartner | null = null;
  try { const d = JSON.parse(localStorage.getItem("alza-demo-pause-v1") ?? "null"); if (d?.partner) saved = cleanPartner(d.partner); } catch {}
  const r = published(PAUSE_SEED, today)[0] ?? PAUSE_SEED[0];
  return {
    co: { wellhub: true, wellhubUrl: "https://wellhub.com", helpPhone: "1-800-555-0142", benefitsUrl: "https://example.com/benefits", retirement: "4% match from day one.", workshops: [{ title: "Money basics: a budget that works", when: "Thursday at noon · 30 minutes", url: "https://example.com" }] },
    pause: r ? { title: r.title, theme: r.theme, url: "/pause/demo" } : undefined,
    coach: { ...DEFAULT_PARTNER, url: DEFAULT_PARTNER.url || "https://example.com", youtube: saved?.youtube ?? DEFAULT_PARTNER.youtube, videos: saved?.videos?.length ? saved.videos : DEFAULT_PARTNER.videos },
    together: {
      shoutUrl: "/shout/demo",
      celebrate: DEMO_CELEBRATE.filter((x) => x.days >= -2 && x.days <= 7).map((x) => ({ name: x.name, kind: x.kind, when: x.when, days: x.days, years: x.years })),
      wall: DEMO_SHOUTS.filter((x) => x.status === "live" && !x.challengeId).slice(0, 4).map((x) => ({ to: shortName(x.to.name), from: shortName(x.from.name), message: x.message, value: x.value, at: x.at })),
    },
  };
}

// ---------------- detail ----------------

function Detail({ c, e }: { c: Ctx; e: Experience }) {
  const on = c.favs.includes(e.id);
  const [readDone, setReadDone] = useState(false);
  const pattern = e.breath ? BREATHS.find((b) => b.id === e.breath) : undefined;
  return (
    <>
      <Scene look={e.look} className="tv-hero detail">
        <div className="tv-hero-in">
          <span className="tv-eyebrow">{e.side === "reset" ? "Reset" : "Move"} · {CAT_LABEL[e.cat]}</span>
          <h1>{e.title}</h1>
          <div className="tv-meta">
            <span>{mins(e.minutes)}</span>
            {e.side === "move" && e.level && <span>{e.level}</span>}
            {e.side === "move" && e.cat !== "habits" && <span>Equipment: {e.equipment || "None"}</span>}
            {e.audioUrl && <span>Audio</span>}
          </div>
          <div className="tv-hero-act">
            {!e.read && <button className="tv-btn big light" onClick={() => c.start(e)}>{I.play}<span>Start</span></button>}
            <button className={`tv-heart solo light ${on ? "on" : ""}`} onClick={() => c.toggleFav(e.id)} aria-pressed={on} aria-label={on ? "Remove from saved" : "Save"}>{I.heart(on)}</button>
          </div>
        </div>
      </Scene>
      <div className="tv-detail">
        <p className="tv-lede">{e.desc ?? e.short}</p>
        {pattern && <p className="tv-small">Breathing pattern: {pattern.line}. Holds are optional, and you can stop any time.</p>}
        {e.read && (
          <div className="tv-read">
            {e.read.map((p, i) => <p key={i}>{p}</p>)}
            <button className={`tv-btn ${readDone ? "done" : ""}`} onClick={() => { if (!readDone) { setReadDone(true); c.ping("start", e.id); c.ping("complete", e.id); } }}>{readDone ? <>{I.check}<span>Nice. Saved to your recent.</span></> : "I read it"}</button>
          </div>
        )}
        {e.steps && (
          <>
            <h2 className="tv-h2">What you&apos;ll do</h2>
            <ol className="tv-steps">
              {e.steps.map((s, i) => (
                <li key={i}><b>{s.name}</b> <span className="tv-small">{s.secs >= 60 ? `${Math.round(s.secs / 6) / 10} min` : `${s.secs} sec`}</span><p>{s.how}</p>{s.easier && <p className="tv-easier">Easier: {s.easier}</p>}</li>
              ))}
            </ol>
          </>
        )}
        {e.mods && e.mods.length > 0 && (<><h2 className="tv-h2">Modifications</h2><ul className="tv-mods">{e.mods.map((m, i) => <li key={i}>{m}</li>)}</ul></>)}
        {e.cues && !e.audioUrl && (
          <details className="tv-transcript"><summary>Read the script</summary>{e.cues.map((x, i) => <p key={i}>{x}</p>)}</details>
        )}
        {e.side === "move" && <p className="tv-note">{NOTE}</p>}
        <Row title="You might also like" list={c.data.list.filter((x) => x.id !== e.id && x.cat === e.cat).slice(0, 8)} c={c} />
      </div>
    </>
  );
}

// ---------------- guided player (Reset) ----------------

function useWake(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, [on]);
}

function SoundPicker({ compact }: { compact?: boolean }) {
  const [, setN] = useState(0);
  useEffect(() => sound.on(() => setN((n) => n + 1)), []);
  const cur = sound.now();
  return (
    <div className={`tv-snd ${compact ? "compact" : ""}`}>
      <label className="tv-snd-l"><span>Music</span>
        <select value={cur.music ?? ""} onChange={(e) => (e.target.value ? sound.play(e.target.value as SoundId) : sound.stop("music"))} aria-label="Music">
          <option value="">None</option>
          {MUSIC.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label className="tv-snd-l"><span>Nature</span>
        <select value={cur.nature ?? ""} onChange={(e) => (e.target.value ? sound.play(e.target.value as SoundId) : sound.stop("nature"))} aria-label="Nature sound">
          <option value="">None</option>
          {NATURE.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <input type="range" min={0} max={1} step={0.05} value={sound.volume()} aria-label="Volume" onChange={(e) => sound.setVolume(Number(e.target.value))} />
    </div>
  );
}

function Player({ e, k, onClose, onDone, fav, toggleFav }: { e: Experience; k: (x: string) => string; onClose: () => void; onDone: () => void; fav: boolean; toggleFav: () => void }) {
  const total = e.minutes * 60;
  const cues = e.cues ?? [];
  const audio = useRef<HTMLAudioElement | null>(null);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(total);
  const [run, setRun] = useState(false);
  const [done, setDone] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [talk, setTalk] = useState(() => store.get(k("voice"), true));
  const lastCue = useRef(-1);
  const doneRef = useRef(false);
  const [, setVoiceReady] = useState(false);
  useEffect(() => { void voice.ready().then(() => setVoiceReady(true)); }, []);
  useWake(run);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setRun(false); setDone(true); voice.stop(); sound.chime(); onDone();
  }, [onDone]);

  // timer-driven sessions (no recording): tick
  useEffect(() => {
    if (!run || e.audioUrl) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      setT((x) => Math.min(total, x + ((now - last) / 1000) * speed));
      last = now;
    }, 200);
    return () => clearInterval(id);
  }, [run, e.audioUrl, total, speed]);
  useEffect(() => { if (!e.audioUrl && t >= total && run) finish(); }, [t, total, run, e.audioUrl, finish]);

  const span = (e.audioUrl ? dur : total) / Math.max(1, cues.length);
  const cueIx = cues.length ? Math.min(cues.length - 1, Math.floor(t / span)) : -1;
  useEffect(() => {
    if (!run || cueIx < 0 || cueIx === lastCue.current) return;
    lastCue.current = cueIx;
    if (talk && !e.audioUrl) { voice.say(cues[cueIx], `c.${e.id}.${cueIx}`); voice.prefetch(cueIx + 1 < cues.length ? `c.${e.id}.${cueIx + 1}` : undefined); }
  }, [cueIx, run, talk, e.audioUrl, cues]);

  useEffect(() => () => { voice.stop(); audio.current?.pause(); }, []);

  const toggle = () => {
    sound.unlock();
    if (!run) { sound.startDefault(); voice.prefetch(cues.length ? `c.${e.id}.${Math.max(0, cueIx)}` : undefined); }
    if (done) return restart();
    if (e.audioUrl && audio.current) { if (run) audio.current.pause(); else void audio.current.play(); }
    if (run) voice.stop(); else { lastCue.current = -1; }
    setRun(!run);
  };
  const seek = (d: number) => {
    const nt = Math.max(0, Math.min((e.audioUrl ? dur : total) - 1, t + d));
    if (e.audioUrl && audio.current) audio.current.currentTime = nt;
    setT(nt); lastCue.current = -1; voice.stop();
  };
  const restart = () => {
    doneRef.current = false; setDone(false); setT(0); lastCue.current = -1; voice.stop();
    if (e.audioUrl && audio.current) { audio.current.currentTime = 0; void audio.current.play(); }
    setRun(true);
  };
  const setVoice = (v: boolean) => { setTalk(v); store.set(k("voice"), v); if (!v) voice.stop(); else if (run && cueIx >= 0) voice.say(cues[cueIx], `c.${e.id}.${cueIx}`); };
  const close = () => { voice.stop(); audio.current?.pause(); onClose(); };
  useEffect(() => { if (audio.current) audio.current.playbackRate = speed; }, [speed]);
  useEffect(() => {
    const esc = (ev: KeyboardEvent) => { if (ev.key === "Escape") close(); if (ev.key === " " && (ev.target as HTMLElement)?.tagName !== "SELECT") { ev.preventDefault(); toggle(); } };
    addEventListener("keydown", esc); return () => removeEventListener("keydown", esc);
  });

  const length = e.audioUrl ? dur : total;
  const pct = Math.min(1, t / Math.max(1, length));
  const R = 118, C = 2 * Math.PI * R;
  return (
    <div className="tv-player" role="dialog" aria-modal="true" aria-label={e.title}>
      <SceneBg look={e.look} className="tv-player-bg" />
      <div className="tv-player-in">
        <div className="tv-player-top">
          <button className="tv-icon" onClick={close} aria-label="Close">{I.close}</button>
          <span className="tv-eyebrow">{CAT_LABEL[e.cat]}</span>
          <button className={`tv-icon ${fav ? "on" : ""}`} onClick={toggleFav} aria-pressed={fav} aria-label={fav ? "Remove from saved" : "Save"}>{I.heart(fav)}</button>
        </div>
        {e.audioUrl && <audio ref={audio} src={e.audioUrl} preload="metadata" onLoadedMetadata={(ev) => setDur(ev.currentTarget.duration || total)} onTimeUpdate={(ev) => setT(ev.currentTarget.currentTime)} onEnded={finish} />}
        <h1 className="tv-player-t">{e.title}</h1>
        <div className="tv-ring">
          <svg viewBox="0 0 260 260" aria-hidden="true">
            <circle cx="130" cy="130" r={R} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="5" />
            <circle cx="130" cy="130" r={R} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 130 130)" style={{ transition: "stroke-dashoffset .3s linear" }} />
          </svg>
          <div className={`tv-ring-in ${run ? "breathing" : ""}`}>
            {done ? (
              <div className="tv-done"><b>Nice.</b><span>You took {e.minutes} {e.minutes === 1 ? "minute" : "minutes"} for yourself.</span></div>
            ) : (
              <p className="tv-cue" aria-live="polite">{t === 0 && !run ? (e.audioUrl ? "Press play when you're ready." : "Find a comfortable spot. Press play when you're ready.") : cueIx >= 0 ? cues[cueIx] : ""}</p>
            )}
          </div>
        </div>
        <div className="tv-time-left" aria-live="off">{done ? "Complete" : `${fmt(length - t)} left`}</div>
        <div className="tv-ctrls">
          <button className="tv-icon" onClick={() => seek(-15)} aria-label="Back 15 seconds" disabled={done}>{I.back15}</button>
          <button className="tv-play" onClick={toggle} aria-label={done ? "Play again" : run ? "Pause" : "Play"}>{done ? I.restart : run ? I.pause : I.play}</button>
          <button className="tv-icon" onClick={() => seek(15)} aria-label="Forward 15 seconds" disabled={done}>{I.fwd15}</button>
        </div>
        <div className="tv-player-opts">
          {!e.audioUrl && voice.supported() && <button className={`tv-chip ${talk ? "on" : ""}`} onClick={() => setVoice(!talk)} aria-pressed={talk}>{I.voice(talk)}<span>{talk ? (voice.isNatural() ? "Voice on" : "Voice on (device)") : "Voice off"}</span></button>}
          <button className="tv-chip" onClick={restart}>{I.restart}<span>Restart</span></button>
          <label className="tv-chip"><span>Speed</span><select value={speed} onChange={(ev) => setSpeed(Number(ev.target.value))} aria-label="Playback speed"><option value={0.75}>0.75x</option><option value={1}>1x</option><option value={1.25}>1.25x</option></select></label>
        </div>
        <SoundPicker compact />
        {done && <div className="tv-after"><button className="tv-btn light" onClick={close}>Done</button></div>}
      </div>
    </div>
  );
}

// ---------------- Move player ----------------

function MovePlayer({ e, onClose, onDone, fav, toggleFav }: { e: Experience; onClose: () => void; onDone: () => void; fav: boolean; toggleFav: () => void }) {
  const steps = e.steps ?? [];
  const [ix, setIx] = useState(0);
  const [left, setLeft] = useState(steps[0]?.secs ?? 30);
  const [run, setRun] = useState(false);
  const [done, setDone] = useState(false);
  const [easy, setEasy] = useState(false);
  const [talk, setTalk] = useState(false);
  useWake(run);
  const step = steps[ix];

  const goTo = useCallback((n: number) => {
    if (n >= steps.length) { setRun(false); setDone(true); sound.chime(false); voice.stop(); onDone(); return; }
    const m = Math.max(0, n);
    setIx(m); setLeft(steps[m].secs); sound.chime();
  }, [steps, onDone]);

  useEffect(() => {
    if (!run) return;
    const id = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(id);
  }, [run]);
  useEffect(() => { if (run && left <= 0) goTo(ix + 1); }, [left, run, ix, goTo]);
  useEffect(() => { void voice.ready(); }, []);
  useEffect(() => { if (talk && run && step) { voice.say(`${step.name}. ${easy && step.easier ? step.easier : step.how}`, `${easy && step.easier ? "e" : "s"}.${e.id}.${ix}`); voice.prefetch(ix + 1 < steps.length ? `s.${e.id}.${ix + 1}` : undefined); } }, [ix, talk, run, easy, step, e.id, steps.length]);
  useEffect(() => () => voice.stop(), []);

  const totalLeft = steps.slice(ix + 1).reduce((a, s) => a + s.secs, 0) + Math.max(0, left);
  const pct = step ? 1 - left / step.secs : 1;
  const R = 108, C = 2 * Math.PI * R;
  return (
    <div className="tv-player move" role="dialog" aria-modal="true" aria-label={e.title}>
      <Scene look={e.look} className="tv-player-bg" />
      <div className="tv-player-in">
        <div className="tv-player-top">
          <button className="tv-icon" onClick={() => { voice.stop(); onClose(); }} aria-label="Close">{I.close}</button>
          <span className="tv-eyebrow">{e.title}</span>
          <button className={`tv-icon ${fav ? "on" : ""}`} onClick={toggleFav} aria-pressed={fav} aria-label={fav ? "Remove from saved" : "Save"}>{I.heart(fav)}</button>
        </div>
        {done ? (
          <div className="tv-move-done">
            <div className="tv-check-big">{I.check}</div>
            <h1>Nice work.</h1>
            <p>{e.minutes} minutes of movement. Your body says thanks.</p>
            <div className="tv-after"><button className="tv-btn light" onClick={() => { setDone(false); setIx(0); setLeft(steps[0].secs); setRun(true); }}>Do it again</button><button className="tv-btn ghost" onClick={onClose}>Done</button></div>
          </div>
        ) : (
          <>
            <div className="tv-step-count">Step {ix + 1} of {steps.length}</div>
            <div className="tv-ring small">
              <svg viewBox="0 0 240 240" aria-hidden="true">
                <circle cx="120" cy="120" r={R} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="6" />
                <circle cx="120" cy="120" r={R} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 120 120)" style={{ transition: "stroke-dashoffset 1s linear" }} />
              </svg>
              <div className="tv-ring-in"><b className="tv-big-n">{Math.max(0, left)}</b><span>seconds</span></div>
            </div>
            <h1 className="tv-player-t">{step.name}</h1>
            <p className="tv-how" aria-live="polite">{easy && step.easier ? step.easier : step.how}</p>
            {step.easier && <button className={`tv-chip ${easy ? "on" : ""}`} onClick={() => setEasy(!easy)} aria-pressed={easy}>{easy ? "Showing the easier option" : "Show an easier option"}</button>}
            <div className="tv-ctrls">
              <button className="tv-icon" onClick={() => goTo(ix - 1)} aria-label="Previous step" disabled={ix === 0}>{I.prev}</button>
              <button className="tv-play" onClick={() => { sound.unlock(); setRun(!run); if (run) voice.stop(); }} aria-label={run ? "Pause" : "Start"}>{run ? I.pause : I.play}</button>
              <button className="tv-icon" onClick={() => goTo(ix + 1)} aria-label="Next step">{I.next}</button>
            </div>
            <div className="tv-time-left">{fmt(totalLeft)} left{steps[ix + 1] ? ` · Next: ${steps[ix + 1].name}` : ""}</div>
            <div className="tv-player-opts">
              {voice.supported() && <button className={`tv-chip ${talk ? "on" : ""}`} onClick={() => { setTalk(!talk); if (talk) voice.stop(); }} aria-pressed={talk}>{I.voice(talk)}<span>{talk ? "Voice on" : "Read steps aloud"}</span></button>}
            </div>
            <SoundPicker compact />
            <p className="tv-note light">{NOTE}</p>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------- breathing visualizer ----------------

function Breathe({ initial, initialMin, onDone, onClose }: { initial?: BreathId; initialMin?: number; onDone: () => void; onClose: () => void }) {
  const [pid, setPid] = useState<BreathId | "custom">(initial ?? "box");
  const [custom, setCustom] = useState({ inS: 4, hold1: 0, outS: 6, hold2: 0 });
  const [noHold, setNoHold] = useState(false);
  const [min, setMin] = useState(initialMin && [1, 3, 5].includes(initialMin) ? initialMin : 3);
  const [run, setRun] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const [cue, setCue] = useState(true);
  const reduced = useReducedMotion();
  useWake(run);

  const base: BreathPattern = pid === "custom" ? { id: "even", name: "Your own", line: "", ...custom } : BREATHS.find((b) => b.id === pid)!;
  const p = noHold ? { ...base, hold1: 0, hold2: 0 } : base;
  const phases = [{ k: "in", s: p.inS, label: "Breathe in" }, { k: "hold", s: p.hold1, label: "Hold" }, { k: "out", s: p.outS, label: "Breathe out" }, { k: "hold2", s: p.hold2, label: "Hold" }].filter((x) => x.s > 0);
  const cycle = phases.reduce((a, x) => a + x.s, 0);
  const total = min * 60;
  let into = elapsed % cycle;
  let ph = phases[0];
  for (const x of phases) { if (into < x.s) { ph = x; break; } into -= x.s; }
  const count = Math.ceil(ph.s - into);
  const big = ph.k === "in" ? false : ph.k === "hold" ? true : ph.k === "out" ? false : false;
  const scale = ph.k === "in" || ph.k === "hold" ? 1 : 0.55;

  useEffect(() => {
    if (!run) return;
    let last = performance.now();
    const id = setInterval(() => { const now = performance.now(); setElapsed((x) => x + (now - last) / 1000); last = now; }, 100);
    return () => clearInterval(id);
  }, [run]);
  useEffect(() => { if (run && elapsed >= total) { setRun(false); setDone(true); sound.chime(); onDone(); } }, [elapsed, total, run, onDone]);
  const lastPh = useRef("");
  useEffect(() => {
    if (!run) return;
    const key = `${Math.floor(elapsed / cycle)}-${ph.k}`;
    if (key !== lastPh.current) { lastPh.current = key; if (cue) voice.say(ph.label, `b.${ph.k === "in" ? "in" : ph.k === "out" ? "out" : "hold"}`); }
  }, [elapsed, cycle, ph, run, cue]);
  useEffect(() => () => voice.stop(), []);
  void big;

  useEffect(() => { void voice.ready().then((ok) => { if (ok) ["in", "hold", "out"].forEach((x) => voice.prefetch(`b.${x}`)); }); }, []);
  const startIt = () => { sound.unlock(); sound.startDefault(); setDone(false); setElapsed(0); lastPh.current = ""; setRun(true); };
  const scened = !!useScene().sel;
  return (
    <div className={`tv-breathe ${scened ? "scened" : ""}`}>
      <SceneBg look="sea" className="tv-breathe-bg" />
      <div className="tv-breathe-in">
        <div className="tv-player-top">
          <button className="tv-icon" onClick={() => { voice.stop(); onClose(); }} aria-label="Close">{I.close}</button>
          <span className="tv-eyebrow">Breathe</span>
          <span style={{ width: 40 }} />
        </div>
        {!run && !done && (
          <div className="tv-br-pick">
            <h1>Follow the circle.</h1>
            <p>It grows as you breathe in and shrinks as you breathe out. Stop any time. If a hold feels uncomfortable, turn holds off.</p>
            <div className="tv-br-patterns" role="radiogroup" aria-label="Breathing pattern">
              {BREATHS.filter((b) => b.id !== "before").map((b) => (
                <button key={b.id} role="radio" aria-checked={pid === b.id} className={pid === b.id ? "on" : ""} onClick={() => setPid(b.id)}><b>{b.name}</b><span>{b.line}</span></button>
              ))}
              <button role="radio" aria-checked={pid === "custom"} className={pid === "custom" ? "on" : ""} onClick={() => setPid("custom")}><b>Your own timing</b><span>Set each count</span></button>
            </div>
            {pid === "custom" && (
              <div className="tv-br-custom">
                {([["inS", "In"], ["hold1", "Hold"], ["outS", "Out"], ["hold2", "Hold"]] as const).map(([key, label]) => (
                  <label key={key}>{label}<select value={custom[key]} onChange={(ev) => setCustom({ ...custom, [key]: Number(ev.target.value) })}>{(key === "inS" || key === "outS" ? [2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7]).map((n) => <option key={n} value={n}>{n}s</option>)}</select></label>
                ))}
              </div>
            )}
            <div className="tv-br-row">
              <div className="tv-seg" role="group" aria-label="How long">{[1, 3, 5].map((m) => <button key={m} className={min === m ? "on" : ""} aria-pressed={min === m} onClick={() => setMin(m)}>{m} min</button>)}</div>
              <label className="tv-switch"><input type="checkbox" checked={noHold} onChange={(ev) => setNoHold(ev.target.checked)} /> <span>No holds</span></label>
              {voice.supported() && <label className="tv-switch"><input type="checkbox" checked={cue} onChange={(ev) => setCue(ev.target.checked)} /> <span>Spoken cues</span></label>}
            </div>
            <button className="tv-btn big light" onClick={startIt}>{I.play}<span>Begin</span></button>
            <SoundPicker compact />
            <ScenePicker />
          </div>
        )}
        {run && (
          <div className="tv-br-run">
            <div className="tv-orb-wrap" aria-hidden="true">
              <div className="tv-orb-glow" style={reduced ? undefined : { transform: `scale(${scale * 1.15})`, transitionDuration: `${ph.s}s` }} />
              <div className="tv-orb" style={reduced ? undefined : { transform: `scale(${scale})`, transitionDuration: `${ph.s}s` }} />
            </div>
            <div className="tv-br-label" aria-live="assertive"><b>{ph.label}</b><span>{count}</span></div>
            {reduced && <div className="tv-br-bar"><i style={{ width: `${((ph.s - (ph.s - into)) / ph.s) * 100}%` }} /></div>}
            <div className="tv-time-left">{fmt(total - elapsed)} left</div>
            <div className="tv-after"><button className="tv-btn ghost" onClick={() => { setRun(false); voice.stop(); }}>Stop</button></div>
          </div>
        )}
        {done && (
          <div className="tv-move-done">
            <div className="tv-check-big">{I.check}</div>
            <h1>Well done.</h1>
            <p>{min} {min === 1 ? "minute" : "minutes"} of steady breathing. Notice how you feel.</p>
            <div className="tv-after"><button className="tv-btn light" onClick={startIt}>Again</button><button className="tv-btn ghost" onClick={onClose}>Done</button></div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- scenes: real nature video behind breathing and Reset sessions ----------------
// HR uploads the clips once (Console > Thrive > Scenes). The demo reads them from the live Hub.
const SCENE_BASE = DEMO_SITE ? "https://portal.alzapc.com" : "";
const SCENE_KEY = "thrive:scene";
const SCENE_EVT = "thrive-scene";
let sceneList: Promise<SceneId[]> | null = null;
function availableScenes() {
  if (!sceneList) sceneList = fetch(`${SCENE_BASE}/api/thrive/scene`).then((r) => r.json()).then((j: { ids?: string[] }) => SCENES.map((x) => x.id).filter((id) => j.ids?.includes(id))).catch(() => []);
  return sceneList;
}
const sceneSrc = (id: SceneId, k: "v" | "p") => `${SCENE_BASE}/api/thrive/scene?id=${id}&k=${k}`;
function useScene() {
  const [ids, setIds] = useState<SceneId[]>([]);
  const [sel, setSel] = useState<SceneId | "">("");
  useEffect(() => {
    let live = true;
    void availableScenes().then((x) => live && setIds(x));
    const read = () => { try { setSel((localStorage.getItem(SCENE_KEY) as SceneId | null) ?? ""); } catch {} };
    read();
    addEventListener(SCENE_EVT, read);
    return () => { live = false; removeEventListener(SCENE_EVT, read); };
  }, []);
  const pick = (id: SceneId | "") => {
    try { if (id) localStorage.setItem(SCENE_KEY, id); else localStorage.removeItem(SCENE_KEY); } catch {}
    dispatchEvent(new Event(SCENE_EVT));
    const nature = SCENES.find((x) => x.id === id)?.nature;
    if (nature && sound.supported() && sound.now().nature !== nature) { sound.unlock(); sound.play(nature); }
  };
  const cur: SceneId | "" = sel && ids.includes(sel as SceneId) ? (sel as SceneId) : "";
  return { ids, sel: cur, pick };
}
/** The chosen scene video, or the drawn sky when none is chosen (or it can't play). */
function SceneBg({ look, className }: { look: Look; className: string }) {
  const { sel } = useScene();
  const reduced = useReducedMotion();
  const [bad, setBad] = useState(false);
  const saveData = typeof navigator !== "undefined" && !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  useEffect(() => setBad(false), [sel]);
  if (!sel || bad) return <Scene look={look} className={className} />;
  return (
    <div className={`${className} tv-scenev`} aria-hidden="true">
      {reduced || saveData
        ? <img src={sceneSrc(sel, "p")} alt="" onError={() => setBad(true)} />
        : <video key={sel} src={sceneSrc(sel, "v")} poster={sceneSrc(sel, "p")} autoPlay muted loop playsInline preload="auto" onError={() => setBad(true)} />}
      <div className="tv-scenev-shade" />
    </div>
  );
}
/** A row of scene thumbnails. Hidden until HR has uploaded at least one. */
function ScenePicker() {
  const { ids, sel, pick } = useScene();
  if (!ids.length) return null;
  return (
    <div className="tv-scenes" role="radiogroup" aria-label="Scene">
      <span className="tv-scenes-l">Scene</span>
      <div className="tv-scenes-row">
        <button role="radio" aria-checked={!sel} className={`tv-scene-b ${!sel ? "on" : ""}`} onClick={() => pick("")}><span className="tv-scene-none" /> <b>Simple</b></button>
        {ids.map((id) => {
          const sc = SCENES.find((x) => x.id === id)!;
          return (
            <button key={id} role="radio" aria-checked={sel === id} className={`tv-scene-b ${sel === id ? "on" : ""}`} onClick={() => pick(id)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sceneSrc(id, "p")} alt="" loading="lazy" /> <b>{sc.name}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, []);
  return r;
}

// ---------------- sounds ----------------

function Sounds() {
  const [, setN] = useState(0);
  useEffect(() => sound.on(() => setN((n) => n + 1)), []);
  const cur = sound.now();
  const sleepAt = sound.sleepAt();
  if (!sound.supported()) return <div className="tv-empty">This browser can&apos;t play the sounds. Try Chrome or Safari.</div>;
  const tile = (s: { id: SoundId; name: string; look: Look; line?: string }, on: boolean) => (
    <button key={s.id} className={`tv-sound ${on ? "on" : ""}`} aria-pressed={on} onClick={() => { sound.unlock(); sound.toggle(s.id); }}>
      <Scene look={s.look} className="tv-sound-art"><span className="tv-sound-state">{on ? I.pause : I.play}</span></Scene>
      <b>{s.name}</b>{s.line && <span className="tv-sound-line">{s.line}</span>}
    </button>
  );
  return (
    <>
      <section className="tv-hello"><h1>Calm sounds</h1><p>Pick some music, add a nature sound underneath if you like, and let it play while you work, rest or fall asleep. It keeps playing while you move around Thrive.</p></section>
      <section className="tv-row"><div className="tv-row-h"><div><h2>Music</h2><p>Made for Thrive. Soft enough to work to.</p></div></div>
        <div className="tv-sound-grid">{MUSIC.map((m) => tile(m, cur.music === m.id))}</div></section>
      <section className="tv-row"><div className="tv-row-h"><div><h2>Nature</h2><p>Plays together with the music.</p></div></div>
        <div className="tv-sound-grid">{NATURE.map((m) => tile(m, cur.nature === m.id))}</div></section>
      <ScenePicker />
      <div className="tv-sound-ctl">
        <label>Volume <input type="range" min={0} max={1} step={0.05} value={sound.volume()} onChange={(e) => sound.setVolume(Number(e.target.value))} /></label>
        <div className="tv-seg" role="group" aria-label="Sleep timer">
          <span>Stop after</span>
          {[0, 15, 30, 60].map((m) => <button key={m} className={(m === 0 && !sleepAt) ? "on" : ""} onClick={() => sound.sleep(m)}>{m ? `${m} min` : "Off"}</button>)}
        </div>
        {sleepAt && <span className="tv-small">Stops at {new Date(sleepAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}
      </div>
    </>
  );
}

function MiniSound({ go }: { go: (r: Route) => void }) {
  const [, setN] = useState(0);
  useEffect(() => sound.on(() => setN((n) => n + 1)), []);
  const now = sound.now();
  const cur = sound.playing();
  if (!cur) return null;
  const label = [now.music, now.nature].filter(Boolean).map((id) => SOUNDS.find((s) => s.id === id)?.name).join(" + ");
  return (
    <div className="tv-mini" role="region" aria-label="Sound playing">
      <span className="tv-mini-eq" aria-hidden="true"><i /><i /><i /></span>
      <button className="tv-mini-t" onClick={() => go({ v: "sounds" })}>{label}</button>
      <button className="tv-mini-x" onClick={() => sound.stop()} aria-label="Stop sound">{I.pause}</button>
    </div>
  );
}

// ---------------- monthly challenge (private, on this device) ----------------

function ChallengePage({ c }: { c: Ctx }) {
  const t = c.data.theme;
  const ch: Challenge = t.challenge;
  const today = localToday();
  const ym = today.slice(0, 7);
  const key = c.k(`challenge:${ym}`);
  const [st, setSt] = useState<{ joined: boolean; days: string[] }>(() => store.get(key, { joined: false, days: [] as string[] }));
  const save = (n: typeof st) => { setSt(n); store.set(key, n); };
  const [y, m] = ym.split("-").map(Number);
  const daysIn = new Date(y, m, 0).getDate();
  const first = new Date(y, m - 1, 1).getDay();
  const dates = Array.from({ length: daysIn }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
  const weekday = (d: string) => { const w = new Date(`${d}T12:00:00`).getDay(); return w > 0 && w < 6; };
  const target = ch.days === "daily" ? daysIn : ch.days === "weekdays" ? dates.filter(weekday).length : Math.round((daysIn / 7) * 3);
  const got = st.days.length;
  const hit = got >= target;
  const tryIt = c.byId(ch.tryId);
  const toggleDay = (d: string) => save({ ...st, days: st.days.includes(d) ? st.days.filter((x) => x !== d) : [...st.days, d].sort() });
  return (
    <>
      <Scene look="dawn" className="tv-hero short">
        <div className="tv-hero-in"><span className="tv-eyebrow">{t.title} · This month&apos;s challenge</span><h1>{ch.title}</h1><p>{ch.goal}.</p></div>
      </Scene>
      <div className="tv-detail">
        <p className="tv-lede">{ch.how}</p>
        <p className="tv-small">Optional. Your progress is saved on this device only. Nobody else sees it, including your employer.</p>
        {!st.joined ? (
          <button className="tv-btn big" onClick={() => save({ ...st, joined: true })}>Join the challenge</button>
        ) : (
          <>
            <div className="tv-ch-prog">
              <b>{got} of {target}</b><span>{ch.days === "3x" ? "check-ins this month (3 a week)" : ch.days === "weekdays" ? "workdays" : "days"}</span>
              <div className="tv-bar"><i style={{ width: `${Math.min(100, (got / target) * 100)}%` }} /></div>
            </div>
            {hit && <div className="tv-ch-win">{I.check} You did it. That&apos;s a real habit forming.</div>}
            <button className={`tv-btn big ${st.days.includes(today) ? "done" : ""}`} onClick={() => toggleDay(today)}>{st.days.includes(today) ? <>{I.check}<span>Checked in today</span></> : "Check in for today"}</button>
            <div className="tv-cal" role="grid" aria-label="This month">
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="tv-cal-h">{d}</span>)}
              {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
              {dates.map((d) => {
                const future = d > today;
                return <button key={d} disabled={future} className={`${st.days.includes(d) ? "on" : ""} ${d === today ? "today" : ""}`} aria-pressed={st.days.includes(d)} aria-label={`${d}${st.days.includes(d) ? ", checked in" : ""}`} onClick={() => toggleDay(d)}>{Number(d.slice(8))}</button>;
              })}
            </div>
            <button className="tv-link" onClick={() => save({ joined: false, days: [] })}>Leave the challenge</button>
          </>
        )}
        {tryIt && (
          <div className="tv-suggest">
            <div><span className="tv-eyebrow dark">A good one for this challenge</span><b>{tryIt.title}</b><span>{tryIt.short} · {mins(tryIt.minutes)}</span></div>
            <button className="tv-btn" onClick={() => c.start(tryIt)}>{I.play}<span>Start</span></button>
          </div>
        )}
      </div>
    </>
  );
}

/** For the Console preview: the built-in library count. */
export const LIBRARY_SIZE = LIBRARY.length;

// ================= Move Quest =================

function QuestView({ c }: { c: Ctx }) {
  const [len, setLen] = useState<QuestLen>(15);
  const [where, setWhere] = useState<Where | "any">("any");
  const [seated, setSeated] = useState(false);
  const [q, setQ] = useState<Quest | null>(null);
  const [flip, setFlip] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [finished, setFinished] = useState<{ newBadges: string[]; streak: number } | null>(null);
  const [talk, setTalk] = useState(false);
  const logKey = c.k("quests");
  const [log, setLog] = useState<QuestLog>(() => store.get(logKey, { done: [] } as QuestLog));
  const today = localToday();
  const streak = streakOf(log, today);
  useEffect(() => { if (!startAt) return; const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, [startAt]);
  useEffect(() => { void voice.ready(); }, []);
  useWake(!!startAt && !finished);
  const left = q && startAt ? Math.max(0, q.len * 60 - (now - startAt) / 1000) : (q?.len ?? len) * 60;
  const nextM = q?.missions.find((m) => !done.includes(m.id));
  const say = (m?: Mission) => { if (talk && m && q) voice.say(missionLine(m, q.seated), `${q.seated && m.seated ? "ms" : "m"}.${m.id}`); };

  const deal = () => {
    sound.unlock();
    const nq = dealQuest(len, where, seated);
    setQ(nq); setDone([]); setStartAt(null); setFinished(null); setFlip((f) => f + 1);
    sound.note(7);
  };
  const begin = () => { if (!q) return; sound.unlock(); setStartAt(Date.now()); c.ping("start", "quest"); sound.chime(); say(q.missions[0]); };
  const check = (id: string) => {
    if (!q) return;
    const n = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(n);
    if (!done.includes(id)) {
      sound.note(5 + Math.min(8, n.length));
      const rest = q.missions.filter((m) => !n.includes(m.id));
      if (!rest.length) finish(n); else say(rest[0]);
    }
  };
  const finish = (d = done) => {
    if (!q) return;
    const tags = [...new Set(q.missions.filter((m) => d.includes(m.id)).flatMap((m) => m.tags))];
    if (q.where === "outside") tags.push("outdoors");
    const before = BADGES.filter((b) => b.test(log, streak)).map((b) => b.id);
    const nl: QuestLog = { done: [...log.done, { at: new Date().toISOString(), len: q.len, tags, theme: q.title }].slice(-200) };
    const st = streakOf(nl, today);
    const after = BADGES.filter((b) => b.test(nl, st)).map((b) => b.id);
    setLog(nl); store.set(logKey, nl);
    setFinished({ newBadges: after.filter((x) => !before.includes(x)), streak: st });
    setStartAt(null);
    voice.stop(); sound.cheer();
    c.ping("complete", "quest");
  };
  const earned = BADGES.filter((b) => b.test(log, streak));
  const lenOpts: QuestLen[] = [5, 15, 30];
  const whereOpts: [Where | "any", string][] = [["work", "At work"], ["inside", "Inside"], ["outside", "Outside"], ["any", "Surprise me"]];

  if (finished && q) return (
    <div className="tv-quest-done">
      <Confetti />
      <span className="tv-eyebrow dark">{q.title}</span>
      <h1>Quest complete.</h1>
      <p>{done.length} of {q.missions.length} missions, done. {finished.streak > 1 ? `That's ${finished.streak} days in a row.` : "Come back tomorrow to start a streak."}</p>
      {finished.newBadges.length > 0 && (
        <div className="tv-badges new">{finished.newBadges.map((id) => { const b = BADGES.find((x) => x.id === id)!; return <div key={id} className="tv-badge on"><Medal /><b>{b.name}</b><span>{b.line}</span></div>; })}</div>
      )}
      <div className="tv-after"><button className="tv-btn big" onClick={deal}>Deal another</button><button className="tv-btn big ghost-dark" onClick={() => { setQ(null); setFinished(null); }}>Done</button></div>
    </div>
  );

  return (
    <>
      <Scene look="dawn" className="tv-hero pillar quest">
        <div className="tv-hero-in">
          <span className="tv-eyebrow">Move Quest</span>
          <h1>{q ? q.title : "Get up. Go somewhere."}</h1>
          <p>{q ? q.line : "Pick your time. Thrive deals you a quest of real missions: stairs, fresh air, a color hunt, a thank-you. Never walking in place."}</p>
        </div>
      </Scene>

      {!q && (
        <div className="tv-quest-set">
          <div className="tv-qrow"><span>How long?</span><div className="tv-seg big">{lenOpts.map((l) => <button key={l} className={len === l ? "on" : ""} aria-pressed={len === l} onClick={() => setLen(l)}>{l} min</button>)}</div></div>
          <div className="tv-qrow"><span>Where are you?</span><div className="tv-seg big">{whereOpts.map(([w, l]) => <button key={w} className={where === w ? "on" : ""} aria-pressed={where === w} onClick={() => setWhere(w)}>{l}</button>)}</div></div>
          <label className="tv-switch dark"><input type="checkbox" checked={seated} onChange={(e) => setSeated(e.target.checked)} /> <span>Give me seated options</span></label>
          <button className="tv-btn big deal" onClick={deal}><span className="tv-cards" aria-hidden="true"><i /><i /><i /></span><span>Deal my quest</span></button>
        </div>
      )}

      {q && (
        <div key={flip} className="tv-quest-card">
          <div className="tv-quest-top">
            <div><b>{LEN_LABEL[q.len]}</b><span>{q.where === "work" ? "At work" : q.where === "inside" ? "Inside" : "Outside"}{q.seated ? " · seated options" : ""}</span></div>
            <div className={`tv-qtime ${startAt ? "on" : ""}`} aria-live="off">{fmt(left)}</div>
          </div>
          <div className="tv-qbar"><i style={{ width: `${(done.length / q.missions.length) * 100}%` }} /></div>
          <ol className="tv-missions">
            {q.missions.map((m, i) => {
              const on = done.includes(m.id);
              const cur = startAt && nextM?.id === m.id;
              return (
                <li key={m.id} className={`${on ? "done" : ""} ${cur ? "cur" : ""}`}>
                  <button className="tv-mcheck" onClick={() => check(m.id)} aria-pressed={on} aria-label={on ? `Undo: ${m.text}` : `Done: ${m.text}`} disabled={!startAt && !on}>{on ? I.check : <span>{i + 1}</span>}</button>
                  <div><b>{q.seated && m.seated ? m.seated : m.text}</b>{!(q.seated && m.seated) && m.how && <p>{m.how}</p>}<span className="tv-mmins">about {m.mins} min</span></div>
                  {!startAt && <button className="tv-swap" onClick={() => setQ(swapMission(q, m.id))} aria-label={`Swap: ${m.text}`} title="Swap this one">{I.restart}</button>}
                </li>
              );
            })}
          </ol>
          {!startAt ? (
            <div className="tv-after left">
              <button className="tv-btn big" onClick={begin}>{I.play}<span>Start the quest</span></button>
              <button className="tv-btn big ghost-dark" onClick={deal}>Deal again</button>
              {voice.supported() && <label className="tv-switch dark"><input type="checkbox" checked={talk} onChange={(e) => setTalk(e.target.checked)} /> <span>Read missions aloud</span></label>}
            </div>
          ) : (
            <div className="tv-after left">
              <button className="tv-btn big" onClick={() => finish()}>{left <= 0 ? "Time! Finish the quest" : "Finish the quest"}</button>
              <span className="tv-small">Tap each mission when you&apos;ve done it.</span>
            </div>
          )}
        </div>
      )}

      <section className="tv-row">
        <div className="tv-row-h"><div><h2>Your quests</h2><p>Only on this device. Nobody else sees them.</p></div></div>
        <div className="tv-qstats">
          <div><b>{log.done.length}</b><span>quests done</span></div>
          <div><b>{streak}</b><span>day streak</span></div>
          <div><b>{log.done.reduce((a, d) => a + d.len, 0)}</b><span>minutes moving</span></div>
        </div>
        <div className="tv-badges">{BADGES.map((b) => { const on = earned.some((e) => e.id === b.id); return <div key={b.id} className={`tv-badge ${on ? "on" : ""}`}><Medal /><b>{b.name}</b><span>{b.line}</span></div>; })}</div>
      </section>
      <p className="tv-note">{NOTE}</p>
    </>
  );
}

function Medal() {
  return <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><path d="M13 3h6l3 9h-6zM27 3h-6l-3 9h6z" fill="currentColor" opacity=".45" /><circle cx="20" cy="25" r="12" fill="currentColor" /><path d="M20 18l2 4.3 4.7.6-3.4 3.3.9 4.6-4.2-2.3-4.2 2.3.9-4.6-3.4-3.3 4.7-.6z" fill="#fff" /></svg>;
}

function Confetti() {
  const bits = useMemo(() => Array.from({ length: 70 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 0.8, s: 0.7 + Math.random() * 0.9, r: Math.random() * 360, c: ["#e7b884", "#17505d", "#c4583a", "#7fd1a4", "#8a8fbf"][i % 5] })), []);
  return <div className="tv-confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} style={{ left: `${b.l}%`, background: b.c, animationDelay: `${b.d}s`, animationDuration: `${2.2 + b.s}s`, transform: `rotate(${b.r}deg)` }} />)}</div>;
}

// ================= Let It Go =================

function LetGo({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"write" | "go" | "gone">("write");
  const words = useMemo(() => text.trim().split(/\s+/).filter(Boolean).slice(0, 80).map((w) => ({ w, x: (Math.random() - 0.5) * 220, r: (Math.random() - 0.5) * 90, d: Math.random() * 1.4 })), [text, phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => voice.stop(), []);
  const go = () => { if (!text.trim()) return; sound.unlock(); sound.startDefault(); setPhase("go"); setTimeout(() => { setPhase("gone"); setText(""); sound.chime(); }, 4200); };
  return (
    <div className="tv-breathe">
      <Scene look="dusk" className="tv-breathe-bg" />
      <div className="tv-breathe-in">
        <div className="tv-player-top"><button className="tv-icon" onClick={onClose} aria-label="Close">{I.close}</button><span className="tv-eyebrow">Let it go</span><span style={{ width: 40 }} /></div>
        {phase === "write" && (
          <div className="tv-br-pick">
            <h1>What&apos;s weighing on you?</h1>
            <p>Write it down. A worry, a frustration, a to-do that won&apos;t leave you alone. Then let it float away. Nothing is saved or sent anywhere.</p>
            <textarea className="tv-letgo-in" value={text} onChange={(e) => setText(e.target.value)} placeholder="I keep thinking about…" aria-label="What's weighing on you" maxLength={600} />
            <button className="tv-btn big light" onClick={go} disabled={!text.trim()}>Let it go</button>
          </div>
        )}
        {phase === "go" && (
          <div className="tv-letgo-fly" aria-live="polite">
            {words.map((x, i) => <span key={i} style={{ ["--x" as string]: `${x.x}px`, ["--r" as string]: `${x.r}deg`, animationDelay: `${x.d}s` }}>{x.w}</span>)}
          </div>
        )}
        {phase === "gone" && (
          <div className="tv-move-done">
            <h1>Gone, for now.</h1>
            <p>You don&apos;t have to carry it this minute. Take one slow breath. If it comes back, you can always let it go again.</p>
            <div className="tv-after"><button className="tv-btn light" onClick={() => setPhase("write")}>Let go of something else</button><button className="tv-btn ghost" onClick={onClose}>Done</button></div>
          </div>
        )}
      </div>
    </div>
  );
}

// ================= Ripple Pond =================

function Ripple({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const rings = useRef<{ x: number; y: number; t: number; big?: boolean }[]>([]);
  const [hint, setHint] = useState("Tap the water.");
  const reduced = useReducedMotion();
  useEffect(() => {
    sound.unlock(); sound.startDefault();
    const cv = ref.current!;
    const g = cv.getContext("2d")!;
    let raf = 0, alive = true;
    const size = () => { const d = devicePixelRatio || 1; cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener("resize", size);
    let lastBreath = 0;
    const draw = (now: number) => {
      if (!alive) return;
      const w = cv.clientWidth, h = cv.clientHeight;
      const grd = g.createRadialGradient(w / 2, h * 0.45, 20, w / 2, h / 2, Math.max(w, h));
      grd.addColorStop(0, "#2f6f7a"); grd.addColorStop(1, "#0d2430");
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      // a slow breathing ripple from the center every 10 seconds
      if (now - lastBreath > 10000) { lastBreath = now; rings.current.push({ x: w / 2, y: h / 2, t: now, big: true }); setHint("Breathe in as it grows... and out as it fades."); }
      rings.current = rings.current.filter((r) => now - r.t < (r.big ? 10000 : 4500));
      for (const r of rings.current) {
        const age = (now - r.t) / (r.big ? 10000 : 4500);
        const max = r.big ? Math.max(w, h) * 0.55 : 240;
        for (let k = 0; k < (r.big ? 2 : 3); k++) {
          const rad = Math.max(0, age * max - k * 18);
          g.beginPath(); g.arc(r.x, r.y, rad, 0, Math.PI * 2);
          g.strokeStyle = `rgba(220,245,245,${(1 - age) * (r.big ? 0.35 : 0.6) / (k + 1)})`;
          g.lineWidth = r.big ? 3 : 2; g.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { alive = false; cancelAnimationFrame(raf); removeEventListener("resize", size); };
  }, []);
  const tap = (e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    const x = e.clientX - b.left, y = e.clientY - b.top;
    rings.current.push({ x, y, t: performance.now() });
    sound.note(Math.round((1 - y / b.height) * 9) + 2);
  };
  return (
    <div className="tv-ripple">
      <canvas ref={ref} onPointerDown={tap} aria-label="A calm pond. Tap to make ripples and soft notes." role="img" />
      <div className="tv-ripple-top"><button className="tv-icon" onClick={onClose} aria-label="Close">{I.close}</button><span className="tv-eyebrow">Ripple pond</span><span style={{ width: 40 }} /></div>
      <p className="tv-ripple-hint" aria-live="polite">{reduced ? "Tap the water. Each tap is a soft note." : hint}</p>
      <div className="tv-ripple-snd"><SoundPicker compact /></div>
    </div>
  );
}

// ================= Money tools =================

const money = (n: number) => (Number.isFinite(n) ? n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : "–");
const num = (v: string) => Math.max(0, Number(String(v).replace(/[^\d.]/g, "")) || 0);
function NumIn({ id, label, value, set, pre, suf }: { id: string; label: string; value: string; set: (v: string) => void; pre?: string; suf?: string }) {
  return <label className="tv-num" htmlFor={id}><span>{label}</span><span className="tv-num-box">{pre && <i>{pre}</i>}<input id={id} inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} />{suf && <i>{suf}</i>}</span></label>;
}

function MoneyTools({ coachName }: { coachName?: string }) {
  type T = "grow" | "coffee" | "match" | "rainy" | "debt";
  const [tool, setTool] = useState<T | null>(null);
  const tabs: [T, string, string, string][] = [
    ["grow", "Watch it grow", "See $200 a month become real money", "↗"],
    ["coffee", "Coffee math", "What a daily habit adds up to", "☕︎"],
    ["match", "401(k) match", "The free money you might be missing", "+"],
    ["rainy", "Rainy day fund", "How long to a 3-month cushion", "☂︎"],
    ["debt", "Debt-free date", "Circle the day it's paid off", "✓"],
  ];
  const cur = tabs.find((t) => t[0] === tool);
  useEffect(() => {
    if (!tool) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setTool(null); };
    window.addEventListener("keydown", k);
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, [tool]);
  return (
    <section className="tv-row">
      <div className="tv-row-h"><div><h2>Money tools</h2><p>Quick, private, nothing is saved.</p></div></div>
      <div className="tv-mcards">
        {tabs.map(([k, l, d, ic]) => (
          <button key={k} className="tv-mcard" onClick={() => setTool(k)}>
            <span className="tv-mcard-i" aria-hidden="true">{ic}</span>
            <b>{l}</b>
            <span>{d}</span>
          </button>
        ))}
      </div>
      {cur && (
        <div className="tv-msheet-bg" onClick={() => setTool(null)}>
          <div className="tv-msheet" role="dialog" aria-modal="true" aria-label={cur[1]} onClick={(e) => e.stopPropagation()}>
            <div className="tv-msheet-h"><h2>{cur[1]}</h2><button className="tv-msheet-x" onClick={() => setTool(null)} aria-label="Close">×</button></div>
            <div className="tv-mtool">
              {tool === "grow" && <Grow />}
              {tool === "coffee" && <Coffee />}
              {tool === "match" && <Match />}
              {tool === "rainy" && <Rainy />}
              {tool === "debt" && <Debt />}
            </div>
            <p className="tv-note">For learning only, using simple assumptions. Not financial advice.{coachName ? ` For your own situation, meet with ${coachName}.` : ""}</p>
          </div>
        </div>
      )}
    </section>
  );
}

function fv(start: number, monthly: number, ratePct: number, years: number) {
  const r = ratePct / 100 / 12; const n = Math.round(years * 12);
  if (!r) return start + monthly * n;
  return start * Math.pow(1 + r, n) + monthly * ((Math.pow(1 + r, n) - 1) / r);
}

function Grow() {
  const [start, setStart] = useState("1000");
  const [monthly, setMonthly] = useState("200");
  const [rate, setRate] = useState(7);
  const [years, setYears] = useState(25);
  const s = num(start), m = num(monthly);
  const total = fv(s, m, rate, years);
  const put = s + m * years * 12;
  const marks = Array.from({ length: 5 }, (_, i) => Math.round(((i + 1) * years) / 5));
  const maxV = fv(s, m, rate, years);
  return (
    <div className="tv-tool">
      <div className="tv-tool-in">
        <NumIn id="g-start" label="Starting amount" value={start} set={setStart} pre="$" />
        <NumIn id="g-mo" label="Add each month" value={monthly} set={setMonthly} pre="$" />
        <label className="tv-range" htmlFor="g-yr"><span>Years: <b>{years}</b></span><input id="g-yr" type="range" min={1} max={45} value={years} onChange={(e) => setYears(Number(e.target.value))} /></label>
        <label className="tv-range" htmlFor="g-rt"><span>Yearly growth: <b>{rate}%</b></span><input id="g-rt" type="range" min={0} max={12} step={0.5} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
      </div>
      <div className="tv-tool-out">
        <span className="tv-small">In {years} years you could have</span>
        <b className="tv-big-money">{money(total)}</b>
        <span className="tv-small">You put in {money(put)}. Growth adds <b>{money(Math.max(0, total - put))}</b>.</span>
        <div className="tv-bars" aria-hidden="true">
          {marks.map((y) => { const v = fv(s, m, rate, y); const p = s + m * y * 12; return (
            <div key={y} className="tv-bar-col"><div className="tv-bar-stack" style={{ height: `${Math.max(4, (v / Math.max(1, maxV)) * 100)}%` }}><i className="grow" style={{ height: `${Math.max(0, ((v - p) / Math.max(1, v)) * 100)}%` }} /><i className="put" /></div><span>{y}y</span></div>
          ); })}
        </div>
        <div className="tv-legend"><span><i className="put" />What you put in</span><span><i className="grow" />Growth</span></div>
      </div>
    </div>
  );
}

function Coffee() {
  const [daily, setDaily] = useState("6");
  const [days, setDays] = useState(5);
  const d = num(daily);
  const yr = d * days * 52;
  const ten = fv(0, (d * days * 52) / 12, 7, 10);
  const thirty = fv(0, (d * days * 52) / 12, 7, 30);
  return (
    <div className="tv-tool">
      <div className="tv-tool-in">
        <NumIn id="c-d" label="A small daily spend (coffee, lunch out, an app)" value={daily} set={setDaily} pre="$" />
        <label className="tv-range" htmlFor="c-days"><span>Days a week: <b>{days}</b></span><input id="c-days" type="range" min={1} max={7} value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
      </div>
      <div className="tv-tool-out">
        <span className="tv-small">That&apos;s about</span>
        <b className="tv-big-money">{money(yr)} a year</b>
        <span className="tv-small">If you saved half of it and it grew at 7% a year:</span>
        <div className="tv-pair"><div><b>{money(ten / 2)}</b><span>in 10 years</span></div><div><b>{money(thirty / 2)}</b><span>in 30 years</span></div></div>
        <span className="tv-small">No guilt. Enjoy the coffee. Just know what it adds up to.</span>
      </div>
    </div>
  );
}

function Match() {
  const [pay, setPay] = useState("60000");
  const [mine, setMine] = useState("3");
  const [match, setMatch] = useState("100");
  const [cap, setCap] = useState("4");
  const p = num(pay), me = num(mine), mt = num(match), cp = num(cap);
  const get = (p * Math.min(me, cp) * mt) / 10000;
  const full = (p * cp * mt) / 10000;
  const missing = Math.max(0, full - get);
  return (
    <div className="tv-tool">
      <div className="tv-tool-in">
        <NumIn id="m-pay" label="Your yearly pay" value={pay} set={setPay} pre="$" />
        <NumIn id="m-me" label="What you put in" value={mine} set={setMine} suf="%" />
        <NumIn id="m-match" label="Your employer matches" value={match} set={setMatch} suf="%" />
        <NumIn id="m-cap" label="...of what you put in, up to" value={cap} set={setCap} suf="% of pay" />
      </div>
      <div className="tv-tool-out">
        {missing > 0 ? (
          <><span className="tv-small">You could be getting</span><b className="tv-big-money">{money(missing)} more a year</b><span className="tv-small">Put in {cp}% instead of {me}% to get the full match. That&apos;s free money from your employer, before any growth.</span></>
        ) : (
          <><span className="tv-small">Nice.</span><b className="tv-big-money">You get the full match</b><span className="tv-small">That&apos;s {money(full)} a year from your employer on top of your pay.</span></>
        )}
        <span className="tv-small">Not sure of your numbers? Check your benefits site or ask HR.</span>
      </div>
    </div>
  );
}

function Rainy() {
  const [need, setNeed] = useState("3000");
  const [months, setMonths] = useState(3);
  const [have, setHave] = useState("500");
  const [save, setSave] = useState("150");
  const goal = num(need) * months;
  const gap = Math.max(0, goal - num(have));
  const m = num(save) ? Math.ceil(gap / num(save)) : Infinity;
  const pct = goal ? Math.min(100, (num(have) / goal) * 100) : 0;
  const when = Number.isFinite(m) ? new Date(new Date().getFullYear(), new Date().getMonth() + m, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "";
  return (
    <div className="tv-tool">
      <div className="tv-tool-in">
        <NumIn id="r-need" label="Your must-pay bills each month" value={need} set={setNeed} pre="$" />
        <div className="tv-num"><span>Cushion</span><div className="tv-seg">{[1, 3, 6].map((x) => <button key={x} className={months === x ? "on" : ""} aria-pressed={months === x} onClick={() => setMonths(x)}>{x} month{x > 1 ? "s" : ""}</button>)}</div></div>
        <NumIn id="r-have" label="Saved so far" value={have} set={setHave} pre="$" />
        <NumIn id="r-save" label="You can set aside each month" value={save} set={setSave} pre="$" />
      </div>
      <div className="tv-tool-out">
        <span className="tv-small">Your goal</span>
        <b className="tv-big-money">{money(goal)}</b>
        <div className="tv-jar" aria-hidden="true"><i style={{ height: `${pct}%` }} /></div>
        <span className="tv-small">{gap === 0 ? "You're already there. Well done." : Number.isFinite(m) ? <>About <b>{m} month{m === 1 ? "" : "s"}</b> to go. You&apos;d get there around {when}.</> : "Add a monthly amount to see when you'd get there."}</span>
      </div>
    </div>
  );
}

function Debt() {
  const [bal, setBal] = useState("5000");
  const [apr, setApr] = useState("22");
  const [pay, setPay] = useState("200");
  const sim = (extra: number) => {
    let b = num(bal), months = 0, interest = 0;
    const r = num(apr) / 100 / 12, p = num(pay) + extra;
    if (p <= b * r) return { months: Infinity, interest: Infinity };
    while (b > 0.5 && months < 600) { const i = b * r; interest += i; b = b + i - p; months++; }
    return { months, interest };
  };
  const a = sim(0), b = sim(50);
  const y = (m: number) => (m >= 12 ? `${Math.floor(m / 12)} yr ${m % 12 ? `${m % 12} mo` : ""}`.trim() : `${m} mo`);
  return (
    <div className="tv-tool">
      <div className="tv-tool-in">
        <NumIn id="d-bal" label="What you owe" value={bal} set={setBal} pre="$" />
        <NumIn id="d-apr" label="Interest rate (APR)" value={apr} set={setApr} suf="%" />
        <NumIn id="d-pay" label="What you pay each month" value={pay} set={setPay} pre="$" />
      </div>
      <div className="tv-tool-out">
        {!Number.isFinite(a.months) ? (
          <><b className="tv-big-money">Payment too low</b><span className="tv-small">At this rate the interest grows faster than you pay it down. Even a little more each month makes a real difference.</span></>
        ) : (
          <>
            <span className="tv-small">Debt-free in</span>
            <b className="tv-big-money">{y(a.months)}</b>
            <span className="tv-small">You&apos;d pay about {money(a.interest)} in interest.</span>
            <div className="tv-pair"><div><b>{y(b.months)}</b><span>with $50 more a month</span></div><div><b>{money(a.interest - b.interest)}</b><span>less interest</span></div></div>
          </>
        )}
      </div>
    </div>
  );
}

// ================= Big Goals & Challenges (Move) =================
// Everything is on this device. Compact rows on Move; a full page per goal or challenge.

type GoalState = { id: string; start: string; days: number[]; time: string; done: number[]; finished?: boolean };
type ChState = { start: string; log: Record<string, number>; note?: string; finished?: boolean };
const GOALS_EVT = "thrive-goals";
function useGoals(c: Ctx) {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); addEventListener(GOALS_EVT, f); return () => removeEventListener(GOALS_EVT, f); }, []);
  const goal = store.get<GoalState | null>(c.k("goal"), null);
  const chs = store.get<Record<string, ChState>>(c.k("ch"), {});
  const save = (key: string, v: unknown) => { store.set(c.k(key), v); dispatchEvent(new Event(GOALS_EVT)); };
  const teams = store.get<MyTeam[]>(c.k("teams"), []);
  return {
    goal, chs, teams,
    setGoal: (g: GoalState | null) => {
      save("goal", g);
      // tell any team this goal belongs to (progress count only)
      const def = g ? goalById(g.id) : undefined;
      if (g && def) for (const t of teams.filter((t) => t.kind === "goal" && t.ref === (def.variantOf ?? def.id)))
        void c.team({ action: "progress", code: t.code, mid: t.mid, key: t.key, ref: g.id, done: g.done.length });
    },
    setCh: (id: string, s: ChState | null) => {
      const n = { ...chs }; if (s) n[id] = s; else delete n[id]; save("ch", n);
      const def = challengeById(id);
      if (s && def) for (const t of teams.filter((t) => t.kind === "ch" && t.ref === id)) void c.team({ action: "progress", code: t.code, mid: t.mid, key: t.key, done: chDayCount(def, s) });
    },
    setTeams: (list: MyTeam[]) => save("teams", list),
  };
}
const chDayCount = (def: ChallengeDef, s: ChState) => Object.values(s.log).filter((n) => n >= def.units).length;
const prettyDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const DAY_L = ["M", "T", "W", "Th", "F", "Sa", "Su"];
const fmtTime = (t: string) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
/** Apple, Google or Outlook. Apple gets the calendar file (Add All), Google a repeating event, Outlook the file to open. */
function CalPick({ apple, outlook, google }: { apple: string; outlook: string; google: { label: string; href: string }[] }) {
  const [g, setG] = useState(false);
  return (
    <div className="tv-addcal">
      <span className="tv-glabel">Add reminders to my calendar</span>
      <div className="tv-addcal-row">
        <a className="tv-addcal-b" href={apple}>iPhone / Apple</a>
        {google.length === 1 ? <a className="tv-addcal-b" href={google[0].href} target="_blank" rel="noreferrer">Google</a> : <button className={`tv-addcal-b ${g ? "on" : ""}`} aria-expanded={g} onClick={() => setG(!g)}>Google</button>}
        <a className="tv-addcal-b" href={outlook}>Outlook</a>
      </div>
      {g && google.length > 1 && <div className="tv-addcal-row sub"><span className="tv-small">Google adds one time per tap:</span>{google.map((x) => <a key={x.href} className="tv-addcal-b" href={x.href} target="_blank" rel="noreferrer">{x.label}</a>)}</div>}
    </div>
  );
}
const icsHref = (q: Record<string, string>) => `/api/thrive/ics?${new URLSearchParams({ ...q, p: location.pathname }).toString()}`;

/** The compact block on Move (and on Home when something is running). */
function GoalsBlock({ c, home }: { c: Ctx; home?: boolean }) {
  const { goal, chs, teams } = useGoals(c);
  const active = Object.entries(chs).filter(([id, s]) => !s.finished && challengeById(id));
  const g = goal && !goal.finished ? goalById(goal.id) : undefined;
  if (home && !g && !active.length && !teams.length) return null;
  return (
    <section className="tv-goals" aria-label="Goals and challenges">
      {(g || active.length > 0 || teams.length > 0) && (
        <div className="tv-goal-now">
          {home && <h2 className="tv-goals-h">Your goals today</h2>}
          {g && goal && <GoalMini c={c} g={g} s={goal} />}
          {active.map(([id, s]) => <ChMini key={id} c={c} def={challengeById(id)!} s={s} />)}
          {teams.length > 0 && <div className="tv-cstrip">{teams.map((t) => <button key={t.code} className="tv-cchip on" onClick={() => c.go({ v: "team", code: t.code })}><span className="tv-cchip-i" aria-hidden="true">{I.heart(true)}</span><span>{t.name}</span></button>)}</div>}
        </div>
      )}
      {!home && (
        <>
          <div className="tv-goals-row">
            <div className="tv-goals-h2"><h2>Set a big goal</h2><span>A plan, check-ins and calendar reminders</span></div>
            <div className="tv-gstrip">
              {MAIN_GOALS().map((x) => (
                <button key={x.id} className="tv-gcard" style={{ background: `linear-gradient(140deg, ${x.grad[0]}, ${x.grad[1]})` }} onClick={() => c.go({ v: "goal", id: goal && !goal.finished && levelsOf(x).some((l) => l.id === goal.id) ? goal.id : x.id })}>
                  <b>{x.pick?.card ?? x.card}</b><span>{x.pick?.sub ?? x.sub}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="tv-goals-row">
            <div className="tv-goals-h2"><h2>Everyday challenges</h2><span>Small, real-life, start today</span></div>
            <div className="tv-cstrip">
              {CHALLENGES.filter((x) => x.kind === "everyday").map((x) => (
                <button key={x.id} className={`tv-cchip ${chs[x.id] && !chs[x.id].finished ? "on" : ""}`} onClick={() => c.go({ v: "ch", id: x.id })}>
                  <span className="tv-cchip-i" aria-hidden="true">{x.icon}</span><span>{x.title}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function GoalMini({ c, g, s }: { c: Ctx; g: GoalDef; s: GoalState }) {
  const total = sessionsOf(g);
  const next = [...Array(total).keys()].find((i) => !s.done.includes(i)) ?? total - 1;
  const dates = planDates(g, s.start, s.days);
  return (
    <div className="tv-gm">
      <button className="tv-gm-hit" onClick={() => c.go({ v: "goal", id: g.id })}>
        <span className="tv-gm-i" style={{ background: `linear-gradient(140deg, ${g.grad[0]}, ${g.grad[1]})` }} aria-hidden="true">{Math.round((s.done.length / total) * 100)}%</span>
        <span className="tv-gm-t"><b>{g.card}</b><span>Session {next + 1} of {total} · {dates[next] ? prettyDate(dates[next]) : ""}</span><span className="tv-gm-s">{sessionAt(g, next).text}</span></span>
      </button>
      <GoalDoneBtn c={c} g={g} s={s} i={next} />
    </div>
  );
}
function GoalDoneBtn({ c, g, s, i, big }: { c: Ctx; g: GoalDef; s: GoalState; i: number; big?: boolean }) {
  const { setGoal } = useGoals(c);
  const total = sessionsOf(g);
  const done = s.done.includes(i);
  return (
    <button className={`tv-gm-btn ${done ? "done" : ""} ${big ? "big" : ""}`} aria-pressed={done} onClick={() => {
      const d = done ? s.done.filter((x) => x !== i) : [...s.done, i];
      const finished = d.length >= total;
      if (!done) { sound.unlock(); if (finished) { sound.cheer(); c.ping("complete", `goal-${g.id}`); } else sound.chime(); }
      setGoal({ ...s, done: d, finished });
    }}>{done ? <>{I.check}<span>Done</span></> : big ? "Mark today's session done" : "Done"}</button>
  );
}

function ChMini({ c, def, s }: { c: Ctx; def: ChallengeDef; s: ChState }) {
  const today = localToday();
  const n = s.log[today] ?? 0;
  const { setCh } = useGoals(c);
  const daysDone = chDayCount(def, s);
  const tap = () => {
    const v = Math.min(def.units, n + 1);
    const log = { ...s.log, [today]: v };
    const finished = Object.values(log).filter((x) => x >= def.units).length >= def.days;
    sound.unlock(); if (finished) { sound.cheer(); c.ping("complete", `ch-${def.id}`); } else sound.chime();
    setCh(def.id, { ...s, log, finished });
  };
  return (
    <div className="tv-gm">
      <button className="tv-gm-hit" onClick={() => c.go({ v: "ch", id: def.id })}>
        <span className="tv-gm-i ch" aria-hidden="true">{def.icon}</span>
        <span className="tv-gm-t"><b>{def.title}</b><span>Day {Math.min(def.days, daysDone + (n >= def.units ? 0 : 1))} of {def.days}{def.units > 1 ? ` · today ${n} of ${def.units}` : ""}</span></span>
      </button>
      {def.timer ? <button className="tv-gm-btn" onClick={() => c.go({ v: "ch", id: def.id })}>{n >= def.units ? <>{I.check}<span>Done</span></> : "Go"}</button>
        : <button className={`tv-gm-btn ${n >= def.units ? "done" : ""}`} disabled={n >= def.units} onClick={tap}>{n >= def.units ? <>{I.check}<span>Done</span></> : def.units > 1 ? "+1" : "Done"}</button>}
    </div>
  );
}

function GoalPage({ c, id }: { c: Ctx; id: string }) {
  const g = goalById(id);
  const { goal, setGoal } = useGoals(c);
  const mine = goal?.id === id ? goal : null;
  const [days, setDays] = useState<number[]>(g?.days ?? []);
  const [time, setTime] = useState(g?.time ?? "07:00");
  const [start, setStart] = useState(localToday());
  const [swap, setSwap] = useState(false);
  const [stop, setStop] = useState(false);
  if (!g) return <div className="tv-empty">That goal isn&apos;t here anymore. <button className="tv-link" onClick={() => c.go({ v: "move" })}>Back to Move</button></div>;
  const daily = g.perWeek === 7;
  const s = mine;
  const total = sessionsOf(g);
  const dates = planDates(g, s?.start ?? start, s?.days ?? days);
  const next = s ? ([...Array(total).keys()].find((i) => !s.done.includes(i)) ?? total - 1) : 0;
  const curWeek = s ? sessionAt(g, next).week : -1;
  const per = g.total ? 7 : g.perWeek;
  const weeks = Array.from({ length: Math.ceil(total / per) }, (_, w) => Array.from({ length: per }, (_, k) => w * per + k).filter((i) => i < total));
  const begin = () => { sound.unlock(); setGoal({ id: g.id, start, days: daily ? [0, 1, 2, 3, 4, 5, 6] : days, time, done: [] }); c.ping("start", `goal-${g.id}`); setSwap(false); };
  const levels = levelsOf(g);
  const other = goal && goal.id !== id && !goal.finished && !levels.some((l) => l.id === goal.id) ? goalById(goal.id) : undefined;
  const sibling = goal && goal.id !== id && !goal.finished && levels.some((l) => l.id === goal.id) ? goalById(goal.id) : undefined;
  /** Change level without losing progress: keep the number of sessions done. */
  const switchTo = (to: GoalDef) => {
    if (s) {
      const n = Math.min(s.done.length, sessionsOf(to) - 1);
      setGoal({ ...s, id: to.id, days: to.perWeek === 7 ? [0, 1, 2, 3, 4, 5, 6] : s.days.length === to.perWeek ? s.days : to.days, done: Array.from({ length: n }, (_, i) => i) });
    }
    c.go({ v: "goal", id: to.id });
  };
  const levelPick = levels.length > 1 && (
    <div className="tv-gcard-box">
      <b>{s ? "Your level" : "Where are you starting?"}</b>
      <div className="tv-levels" role="radiogroup" aria-label="Level">
        {levels.map((l) => (
          <button key={l.id} role="radio" aria-checked={l.id === g.id} className={l.id === g.id ? "on" : ""} onClick={() => l.id !== g.id && (s ? switchTo(l) : c.go({ v: "goal", id: l.id }))}>
            <b>{l.level}</b><span>{l.levelLine}</span>
          </button>
        ))}
      </div>
      {s && <p className="tv-small" style={{ margin: 0 }}>Switching keeps the sessions you&apos;ve done.</p>}
    </div>
  );
  return (
    <>
      <div className="tv-ghero" style={{ background: `linear-gradient(140deg, ${g.grad[0]}, ${g.grad[1]})` }}>
        <span className="tv-eyebrow">Big goal · {g.total ? `${g.total} days` : `${g.weeks} weeks`}{daily ? "" : ` · ${g.perWeek} days a week`}</span>
        <h1>{g.title}</h1>
        <p>{g.intro}</p>
        {s && <div className="tv-gprog" aria-label={`${s.done.length} of ${total} done`}><i style={{ width: `${(s.done.length / total) * 100}%` }} /></div>}
      </div>
      <div className="tv-detail tv-gbody">
        {s?.finished && <div className="tv-gwin"><Confetti /><b>You did it.</b><span>{g.finish}. That&apos;s a real thing you did.</span></div>}
        {s && !s.finished && (
          <div className="tv-gcard-box">
            <span className="tv-eyebrow dark">Next · session {next + 1} of {total}{dates[next] ? ` · ${prettyDate(dates[next])}` : ""}</span>
            <p className="tv-gnext">{sessionAt(g, next).text}</p>
            <GoalDoneBtn c={c} g={g} s={s} i={next} big />
            <CalPick
              apple={icsHref({ g: g.id, start: s.start, days: s.days.join(","), t: s.time, from: String(next) })}
              outlook={icsHref({ g: g.id, start: s.start, days: s.days.join(","), t: s.time, from: String(next), dl: "1" })}
              google={[{ label: "Google", href: goalGoogle(g, s.start, s.days, s.time, `${location.origin}${location.pathname}#goal-${g.id}`, next) }]}
            />
          </div>
        )}
        {levelPick}
        {sibling && !s && <p className="tv-small">You&apos;re on the <b>{sibling.level}</b> level. <button className="tv-link" onClick={() => c.go({ v: "goal", id: sibling.id })}>Back to my plan</button></p>}
        {!s && !sibling && (
          <div className="tv-gcard-box">
            {other && !swap ? (
              <><p className="tv-small">You&apos;re working on <b>{other.card}</b>. One big goal at a time keeps it doable.</p><button className="tv-btn" onClick={() => setSwap(true)}>Switch to this goal</button></>
            ) : (
              <>
                {!daily && (
                  <><span className="tv-glabel">Your days ({g.perWeek} a week)</span>
                  <div className="tv-gdays">{DAY_L.map((d, i) => <button key={d} className={days.includes(i) ? "on" : ""} aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort())}>{d}</button>)}</div></>
                )}
                <div className="tv-grow2">
                  <label><span className="tv-glabel">Reminder time</span><input type="time" value={time} onChange={(e) => setTime(e.target.value || g.time)} /></label>
                  <label><span className="tv-glabel">Start</span><input type="date" value={start} min={localToday()} onChange={(e) => setStart(e.target.value || localToday())} /></label>
                </div>
                <p className="tv-small">{days.length || daily ? <>Finish line: <b>{prettyDate(planDates(g, start, daily ? [0, 1, 2, 3, 4, 5, 6] : days).slice(-1)[0])}</b></> : "Pick at least one day."}</p>
                <button className="tv-btn big" disabled={!daily && !days.length} onClick={begin}>Start this goal</button>
                {other && <p className="tv-small">This replaces {other.card}.</p>}
              </>
            )}
          </div>
        )}
        {g.running && <RunTips c={c} week={s ? sessionAt(g, next).week : 0} />}
        <TeamBox c={c} kind="goal" refId={g.id} started={!!s && !s.finished} done={s?.done.length ?? 0} ends={dates[dates.length - 1] ?? ""} />
        <details className="tv-gplan" open={!s}>
          <summary><b>The plan</b><span>{total} sessions</span></summary>
          {weeks.map((list, w) => (
            <details key={w} className="tv-gweek" open={s ? w === curWeek : w === 0}>
              <summary>{g.total ? `Days ${w * 7 + 1}–${Math.min(total, w * 7 + 7)}` : `Week ${w + 1}`}{s ? <span>{list.filter((i) => s.done.includes(i)).length} of {list.length}</span> : null}</summary>
              {(g.total ? [list[0]] : list).map((i) => (
                <div key={i} className="tv-gsess">
                  {s ? <GoalDoneBtn c={c} g={g} s={s} i={i} /> : <span className="tv-gdot" />}
                  <span><b>{dates[i] ? prettyDate(dates[i]) : `Session ${i + 1}`}{g.total ? " and each day this week" : ""}</b>{sessionAt(g, i).text}</span>
                </div>
              ))}
            </details>
          ))}
        </details>
        <div className="tv-gres">
          <h2 className="tv-h2">Best free help</h2>
          {g.res.map((r) => <a key={r.url + r.name} href={r.url} target="_blank" rel="noreferrer"><b>{r.name}</b><span>{r.note}</span></a>)}
        </div>
        {s && <p className="tv-small">{stop ? <>Stop this goal? Your progress clears from this phone. <button className="tv-link" onClick={() => { setGoal(null); setStop(false); }}>Yes, stop</button> · <button className="tv-link" onClick={() => setStop(false)}>Keep going</button></> : <button className="tv-link" onClick={() => setStop(true)}>{s.finished ? "Clear this goal" : "Stop this goal"}</button>}</p>}
        <p className="tv-note">{NOTE}</p>
      </div>
    </>
  );
}

function ChPage({ c, id }: { c: Ctx; id: string }) {
  const def = challengeById(id);
  const { chs, setCh } = useGoals(c);
  const s = chs[id];
  const today = localToday();
  const [timer, setTimer] = useState<number | null>(null);
  const [ri, setRi] = useState(0);
  const finishRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (timer === null) return;
    if (timer <= 0) { setTimer(null); finishRef.current(); return; }
    const t = setTimeout(() => setTimer((x) => (x === null ? null : x - 1)), 1000);
    return () => clearTimeout(t);
  }, [timer]);
  if (!def) return <div className="tv-empty">That challenge isn&apos;t here anymore. <button className="tv-link" onClick={() => c.go({ v: "move" })}>Back to Move</button></div>;
  const read = def.fromRead ? c.byId(def.fromRead) : undefined;
  const n = s?.log[today] ?? 0;
  const daysDone = s ? chDayCount(def, s) : 0;
  const dayIdx = Math.min(def.days - 1, daysDone - (n >= def.units ? 1 : 0));
  const set = (v: number) => {
    if (!s) return;
    const log = { ...s.log, [today]: Math.max(0, Math.min(def.units, v)) };
    const finished = Object.values(log).filter((x) => x >= def.units).length >= def.days;
    if (v > n) { sound.unlock(); if (finished && !s.finished) { sound.cheer(); c.ping("complete", `ch-${def.id}`); } else sound.chime(); }
    setCh(def.id, { ...s, log, finished });
  };
  const begin = () => { sound.unlock(); setCh(def.id, { start: today, log: {} }); c.ping("start", `ch-${def.id}`); };
  finishRef.current = () => set(def.units);
  const days = Array.from({ length: def.days }, (_, i) => i);
  return (
    <>
      <div className="tv-ghero ch">
        <span className="tv-eyebrow">Challenge · {def.days} {def.id === "carry" ? "trips" : "days"}</span>
        <h1><span aria-hidden="true">{def.icon}</span> {def.title}</h1>
        <p>{def.line}</p>
      </div>
      <div className="tv-detail tv-gbody">
        {!s ? (
          <div className="tv-gcard-box">
            {def.today && <p className="tv-gnext">{def.today(0)}</p>}
            <button className="tv-btn big" onClick={begin}>Start today</button>
            <p className="tv-small">Only you see your progress. It stays on this phone.</p>
          </div>
        ) : (
          <>
            {s.finished && <div className="tv-gwin"><Confetti /><b>Challenge done.</b><span>{def.days} out of {def.days}. Pick another, or keep it going on your own.</span></div>}
            <div className="tv-gcard-box">
              <div className="tv-ch-top"><b>Today</b><span>{def.units > 1 ? `${n} of ${def.units}` : n >= def.units ? "Done" : "Not yet"}</span></div>
              {def.today && <p className="tv-gnext">{def.today(Math.max(0, dayIdx))}</p>}
              {def.note && <input className="tv-ch-note" value={s.note ?? ""} placeholder={def.note} onChange={(e) => setCh(def.id, { ...s, note: e.target.value.slice(0, 80) })} aria-label="Your tiny habit" />}
              {def.unit === "glass" ? (
                <div className="tv-glasses">{Array.from({ length: def.units }, (_, i) => (
                  <button key={i} aria-label={`Glass ${i + 1}`} aria-pressed={i < n} className={i < n ? "on" : ""} onClick={() => set(i < n ? i : i + 1)}>
                    <svg viewBox="0 0 40 50" width="100%" height="52" aria-hidden="true"><path d="M8 4h24l-3 42H11z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />{i < n && <path d="M10.2 16h19.6l-2.3 28H12.5z" fill="#57a7b8" />}</svg>
                  </button>
                ))}</div>
              ) : def.timer && n < def.units ? (
                <button className="tv-btn big" onClick={() => { sound.unlock(); setTimer(timer === null ? def.timer!(Math.max(0, dayIdx)) : null); }}>{timer !== null ? `${timer} sec · tap to stop` : `Start the ${def.timer(Math.max(0, dayIdx))}-second timer`}</button>
              ) : (
                <div className="tv-ch-units">{(def.unitLabels ?? ["Done"]).map((l, i) => (
                  <button key={l} className={i < n ? "on" : ""} aria-pressed={i < n} onClick={() => set(i < n ? i : i + 1)}>{i < n ? I.check : null}<span>{l}</span></button>
                ))}</div>
              )}
              {def.timer && n < def.units && <button className="tv-link" onClick={() => set(def.units)}>I did it without the timer</button>}
            </div>
            <div className="tv-gcard-box">
              <div className="tv-ch-top"><b>Your progress</b><span>{daysDone} of {def.days}</span></div>
              <div className="tv-ch-days">{days.map((i) => <span key={i} className={i < daysDone ? "on" : i === daysDone && !s.finished ? "now" : ""}>{i < daysDone ? I.check : i + 1}</span>)}</div>
            </div>
          </>
        )}
        <TeamBox c={c} kind="ch" refId={def.id} started={!!s && !s.finished} done={daysDone} ends={s ? (() => { const d = new Date(`${s.start}T12:00:00`); d.setDate(d.getDate() + def.days - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })() : ""} />
        {def.remind && def.remind.length > 0 && (
          <div className="tv-gcard-box">
            <b>Remind me</b>
            {def.remind.length > 1 && <div className="tv-ch-rem">{def.remind.map((r, i) => <button key={r.label} className={`tv-cchip ${ri === i ? "on" : ""}`} aria-pressed={ri === i} onClick={() => setRi(i)}>{r.label}</button>)}</div>}
            {def.remind.length === 1 && <p className="tv-small" style={{ margin: 0 }}>{def.remind[0].label}</p>}
            <CalPick
              apple={icsHref({ c: def.id, start: s?.start ?? today, r: String(ri) })}
              outlook={icsHref({ c: def.id, start: s?.start ?? today, r: String(ri), dl: "1" })}
              google={def.remind[ri].times.map((t) => ({ label: fmtTime(t), href: challengeGoogle(def, s?.start ?? today, t, `${location.origin}${location.pathname}#ch-${def.id}`) }))}
            />
          </div>
        )}
        {read?.read && <details className="tv-transcript"><summary>Why it helps</summary>{read.read.map((p, i) => <p key={i}>{p}</p>)}</details>}
        {s && <p className="tv-small"><button className="tv-link" onClick={() => setCh(def.id, null)}>{s.finished ? "Clear this challenge" : "Stop this challenge"}</button></p>}
        {!s?.finished && <div className="tv-goals-row"><div className="tv-goals-h2"><h2>More challenges</h2></div><div className="tv-cstrip">{CHALLENGES.filter((x) => x.id !== def.id && x.kind === def.kind).map((x) => <button key={x.id} className="tv-cchip" onClick={() => c.go({ v: "ch", id: x.id })}><span className="tv-cchip-i" aria-hidden="true">{x.icon}</span><span>{x.title}</span></button>)}</div></div>}
      </div>
    </>
  );
}


// ================= Team challenges: coworkers doing a goal or challenge together, by invite link =================
// Opt-in. People pick the name the team sees. The board shows progress counts and high-fives, never health details.

type TeamRes = { ok: boolean; reason?: string; board?: TeamBoard; mid?: string; key?: string };
const headOf = (kind: TeamKind, ref: string) => (kind === "goal" ? goalById(ref)?.variantOf ?? ref : ref);
const teamTitle = (kind: TeamKind, ref: string) => (kind === "goal" ? (() => { const g = goalById(headOf("goal", ref)); return g?.pick?.card ?? g?.card ?? "Goal"; })() : challengeById(ref)?.title ?? "Challenge");

// the demo: nothing is shared, so the crew is made up and lives in this browser
const DEMO_TEAMS = "thrive-demo-boards"; // not thrive:demo:teams, which is the demo's own team list
const DEMO_CREW = ["Maya R.", "Luis M.", "Priya S.", "Sam P."];
function demoTeam(b: Record<string, unknown>): TeamRes {
  type R = TeamBoard & { keys: Record<string, string> };
  const all = store.get<Record<string, R>>(DEMO_TEAMS, {});
  const put = (r: R) => { all[r.code] = r; store.set(DEMO_TEAMS, all); };
  const pub = (r: R, mid?: string): TeamBoard => { const { keys: _k, ...rest } = r; return { ...rest, members: [...r.members].sort((a, x) => a.name.localeCompare(x.name)), you: mid && r.members.some((m) => m.mid === mid) ? mid : undefined }; };
  const now = new Date().toISOString();
  const totalOf = (kind: TeamKind, ref: string) => (kind === "ch" ? challengeById(ref)?.days ?? 7 : (() => { const g = goalById(ref); return g ? sessionsOf(g) : 27; })());
  if (b.action === "create") {
    const kind = b.kind === "ch" ? "ch" : "goal";
    const ref = String(b.ref ?? "");
    const head = headOf(kind, ref);
    const code = newCode(), mid = newKey().slice(0, 10), key = newKey();
    const total = totalOf(kind, ref);
    const lv = kind === "goal" ? levelsOf(goalById(head)!) : [];
    const crew = DEMO_CREW.slice(0, 3).map((name, i) => { const l = lv.length > 1 ? lv[i % lv.length] : undefined; const t = l ? sessionsOf(l) : total; return { mid: `demo${i}`, name, ref: l?.id ?? ref, level: l?.level, done: Math.round(t * [0.35, 0.2, 0.5][i]), total: t, joined: now }; });
    const me = { mid, name: cleanName(b.display), ref, level: kind === "goal" && lv.length > 1 ? goalById(ref)?.level : undefined, done: Number(b.done) || 0, total, joined: now };
    const r: R = { code, kind, ref: head, name: String(b.name ?? ""), ends: String(b.ends ?? ""), members: [me, ...crew], fives: [{ from: "demo1", to: mid, at: now }], feed: [{ at: now, t: "five", who: crew[1].name, to: me.name }, ...crew.map((x) => ({ at: now, t: "join" as const, who: x.name })), { at: now, t: "join", who: me.name }], keys: { [mid]: key } };
    put(r);
    return { ok: true, mid, key, board: pub(r, mid) };
  }
  const r = all[String(b.code ?? "")];
  if (!r) return { ok: false, reason: "not_found" };
  const mid = String(b.mid ?? "");
  const mine = r.keys[mid] && r.keys[mid] === b.key ? r.members.find((m) => m.mid === mid) : undefined;
  if (b.action === "get") return { ok: true, board: pub(r, mine?.mid) };
  if (b.action === "join") {
    const nm = newKey().slice(0, 10), key = newKey();
    const ref = String(b.ref ?? r.ref);
    r.members.push({ mid: nm, name: cleanName(b.display), ref, level: r.kind === "goal" ? goalById(ref)?.level : undefined, done: Number(b.done) || 0, total: totalOf(r.kind, ref), joined: now });
    r.keys[nm] = key; r.feed.unshift({ at: now, t: "join", who: cleanName(b.display) }); put(r);
    return { ok: true, mid: nm, key, board: pub(r, nm) };
  }
  if (!mine) return { ok: false, reason: "not_member" };
  if (b.action === "progress") { const ref = String(b.ref ?? mine.ref); Object.assign(mine, { ref, done: Number(b.done) || 0, total: totalOf(r.kind, ref), level: r.kind === "goal" ? goalById(ref)?.level : undefined }); put(r); return { ok: true, board: pub(r, mid) }; }
  if (b.action === "five") { const to = r.members.find((m) => m.mid === b.to); if (to && !r.fives.some((f) => f.from === mid && f.to === to.mid)) { r.fives.push({ from: mid, to: to.mid, at: now }); r.feed.unshift({ at: now, t: "five", who: mine.name, to: to.name }); } put(r); return { ok: true, board: pub(r, mid) }; }
  if (b.action === "leave") { r.members = r.members.filter((m) => m.mid !== mid); delete all[r.code]; if (r.members.some((m) => r.keys[m.mid])) put(r); else store.set(DEMO_TEAMS, all); return { ok: true }; }
  return { ok: false };
}

/** On a goal or challenge page: the teams it's part of, and a way to start one. */
function TeamBox({ c, kind, refId, started, done, ends }: { c: Ctx; kind: TeamKind; refId: string; started: boolean; done: number; ends: string }) {
  const { teams, setTeams } = useGoals(c);
  const head = headOf(kind, refId);
  const mine = teams.filter((t) => t.kind === kind && t.ref === head);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(`${teamTitle(kind, refId)} crew`);
  const [who, setWho] = useState(() => store.get<string>(c.k("myname"), ""));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const create = async () => {
    const display = cleanName(who);
    if (!nameOk(display)) return setErr("Add the name your team will see, like Ben G.");
    setBusy(true); setErr("");
    const r = await c.team({ action: "create", kind, ref: refId, name, display, done, ends });
    setBusy(false);
    if (!r.ok || !r.board || !r.mid || !r.key) return setErr(r.reason === "demo" ? "Team challenges work on your company's Thrive link." : "That didn't work. Try again.");
    store.set(c.k("myname"), display);
    setTeams([...teams, { code: r.board.code, mid: r.mid, key: r.key, kind, ref: head, name: r.board.name }]);
    c.ping("start", `team-${head}`);
    c.go({ v: "team", code: r.board.code });
  };
  if (!started && !mine.length) return null;
  return (
    <div className="tv-gcard-box tv-teambox">
      {mine.map((t) => <button key={t.code} className="tv-teamrow" onClick={() => c.go({ v: "team", code: t.code })}><span className="tv-team-i" aria-hidden="true">{I.heart(true)}</span><span><b>{t.name}</b><span>Your team challenge</span></span><span aria-hidden="true">→</span></button>)}
      {started && !open && <button className="tv-btn ghost" onClick={() => setOpen(true)}>{mine.length ? "Start another team challenge" : "Make it a team challenge"}</button>}
      {open && (
        <div className="tv-teamform">
          <b>Challenge your coworkers</b>
          <label><span className="tv-glabel">Name your challenge</span><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
          <label><span className="tv-glabel">What your team sees for you</span><input value={who} maxLength={24} placeholder="First name and initial" onChange={(e) => setWho(e.target.value)} /></label>
          <p className="tv-small" style={{ margin: 0 }}>You&apos;ll get a link to share. Only people with it can see the team: names you each choose, progress and high-fives. Nothing else.</p>
          {err && <p className="tv-small" style={{ margin: 0, color: "#c2362b" }}>{err}</p>}
          <div className="tv-after"><button className="tv-btn" disabled={busy || !name.trim()} onClick={() => void create()}>{busy ? "Starting…" : "Start the challenge"}</button><button className="tv-link" onClick={() => setOpen(false)}>Cancel</button></div>
        </div>
      )}
    </div>
  );
}

function TeamPage({ c, code }: { c: Ctx; code: string }) {
  const { teams, setTeams, goal, setGoal, chs, setCh } = useGoals(c);
  const mine = teams.find((t) => t.code === code);
  const [b, setB] = useState<TeamBoard | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const [who, setWho] = useState(() => store.get<string>(c.k("myname"), ""));
  const [lvl, setLvl] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [leave, setLeave] = useState(false);
  useEffect(() => {
    let live = true;
    void c.team({ action: "get", code, mid: mine?.mid, key: mine?.key }).then((r) => {
      if (!live) return;
      if (r.ok && r.board) { setB(r.board); setState("ok"); } else setState("missing");
    });
    return () => { live = false; };
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  if (state === "loading") return <div className="tv-empty">Loading your team…</div>;
  if (state === "missing" || !b) return <div className="tv-empty">This team challenge has ended or the link isn&apos;t right. <button className="tv-link" onClick={() => c.go({ v: "move" })}>Back to Move</button></div>;
  const you = b.you;
  const kind = b.kind;
  const head = kind === "goal" ? goalById(b.ref) : undefined;
  const ch = kind === "ch" ? challengeById(b.ref) : undefined;
  const levels = head ? levelsOf(head) : [];
  const total = b.members.reduce((a, m) => a + m.total, 0);
  const done = b.members.reduce((a, m) => a + Math.min(m.done, m.total), 0);
  const url = typeof location !== "undefined" ? `${location.origin}${location.pathname}#team-${b.code}` : "";
  const share = async () => {
    const text = `Join my Thrive challenge, ${b.name}: ${url}`;
    try { if (navigator.share) { await navigator.share({ title: b.name, text, url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(url); setMsg("Link copied. Send it in Slack, Teams or a text."); } catch { setMsg(url); }
  };
  const join = async () => {
    const display = cleanName(who);
    if (!nameOk(display)) return setMsg("Add the name your team will see, like Ben G.");
    setBusy(true); setMsg("");
    // start (or keep) the goal or challenge on this phone, then join with your progress
    let ref = b.ref, n = 0;
    if (head) {
      const pick = goalById(lvl) ?? (goal && levelsOf(head).some((l) => l.id === goal.id) ? goalById(goal.id) : head)!;
      ref = pick.id;
      if (goal && goal.id === pick.id && !goal.finished) n = goal.done.length;
      else setGoal({ id: pick.id, start: localToday(), days: pick.perWeek === 7 ? [0, 1, 2, 3, 4, 5, 6] : pick.days, time: pick.time, done: [] });
    } else if (ch) {
      const cur = chs[ch.id];
      if (cur && !cur.finished) n = chDayCount(ch, cur); else setCh(ch.id, { start: localToday(), log: {} });
    }
    const r = await c.team({ action: "join", code, display, ref, done: n });
    setBusy(false);
    if (!r.ok || !r.board || !r.mid || !r.key) return setMsg(r.reason === "full" ? "This team is full." : "That didn't work. Try again.");
    store.set(c.k("myname"), display);
    setTeams([...teams.filter((t) => t.code !== code), { code, mid: r.mid, key: r.key, kind, ref: b.ref, name: b.name }]);
    c.ping("start", `team-${b.ref}`);
    setB(r.board);
    sound.unlock(); sound.chime();
  };
  const five = async (to: string) => {
    if (!mine) return;
    setB({ ...b, fives: [...b.fives, { from: mine.mid, to, at: new Date().toISOString() }] });
    sound.unlock(); sound.chime();
    const r = await c.team({ action: "five", code, mid: mine.mid, key: mine.key, to });
    if (r.ok && r.board) setB(r.board);
  };
  const quit = async () => {
    if (!mine) return;
    await c.team({ action: "leave", code, mid: mine.mid, key: mine.key });
    setTeams(teams.filter((t) => t.code !== code));
    c.go(head ? { v: "goal", id: goal && levelsOf(head).some((l) => l.id === goal.id) ? goal.id : head.id } : ch ? { v: "ch", id: ch.id } : { v: "move" });
  };
  const ended = localToday() > b.ends;
  const dot = (n?: string) => (n?.endsWith(".") ? "" : ".");
  const feedLine = (e: TeamBoard["feed"][number]) => e.t === "join" ? <><b>{e.who}</b> joined.</> : e.t === "five" ? <><b>{e.who}</b> high-fived <b>{e.to}</b>{dot(e.to)}</> : e.t === "half" ? <><b>{e.who}</b> is halfway there.</> : e.t === "done" ? <><b>{e.who}</b> finished!</> : null;
  const COLORS = ["#17505d", "#b07a35", "#7c69b0", "#1f6f8b", "#3f6b3a", "#8a3b2e"];
  return (
    <>
      <div className="tv-ghero team">
        <span className="tv-eyebrow">Team challenge · {teamTitle(kind, b.ref)} · {b.members.length} {b.members.length === 1 ? "person" : "people"}{b.ends ? ` · ${ended ? "ended" : "ends"} ${prettyDate(b.ends)}` : ""}</span>
        <h1>{b.name}</h1>
        {!you && <p>You&apos;re invited. Everyone does it their own way{levels.length > 1 ? " and picks their own level" : ""}. You finish together.</p>}
      </div>
      <div className="tv-detail tv-gbody">
        {!you ? (
          <div className="tv-gcard-box">
            <b>Join the team</b>
            <label><span className="tv-glabel">What your team sees for you</span><input className="tv-ch-note" value={who} maxLength={24} placeholder="First name and initial" onChange={(e) => setWho(e.target.value)} /></label>
            {levels.length > 1 && (
              <div className="tv-levels" role="radiogroup" aria-label="Your level">
                {levels.map((l) => { const on = (lvl || (goal && levels.some((x) => x.id === goal.id) ? goal!.id : head!.id)) === l.id; return <button key={l.id} role="radio" aria-checked={on} className={on ? "on" : ""} onClick={() => setLvl(l.id)}><b>{l.level}</b><span>{l.levelLine}</span></button>; })}
              </div>
            )}
            <p className="tv-small" style={{ margin: 0 }}>The team sees your name, your progress and high-fives. Nothing else, and not your employer. Leave any time.</p>
            {msg && <p className="tv-small" style={{ margin: 0, color: "#c2362b" }}>{msg}</p>}
            <button className="tv-btn big" disabled={busy} onClick={() => void join()}>{busy ? "Joining…" : "Join the challenge"}</button>
          </div>
        ) : (
          <div className="tv-gcard-box">
            <div className="tv-ch-top"><span>{kind === "goal" ? "Sessions done together" : "Days done together"}</span><b className="tv-team-tot">{done} of {total}</b></div>
            <div className="tv-gprog dark"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
            <button className="tv-btn ghost" onClick={() => void share()}>Invite coworkers</button>
            {msg && <p className="tv-small" style={{ margin: 0 }}>{msg}</p>}
          </div>
        )}
        <div className="tv-gcard-box">
          <b>The crew</b>
          {b.members.map((m, i) => {
            const me = m.mid === you;
            const gave = !!you && b.fives.some((f) => f.from === you && f.to === m.mid);
            const got = b.fives.filter((f) => f.to === m.mid).length;
            return (
              <div key={m.mid} className="tv-crew">
                <span className="tv-crew-av" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true">{m.name.slice(0, 1).toUpperCase()}</span>
                <div>
                  <b>{m.name}</b> <span className="tv-small">{m.level ? `· ${m.level} ` : ""}· {Math.min(m.done, m.total)} of {m.total}{got ? ` · ${got} high-five${got === 1 ? "" : "s"}` : ""}</span>
                  <div className="tv-crew-bar"><i style={{ width: `${(Math.min(m.done, m.total) / Math.max(1, m.total)) * 100}%` }} /></div>
                </div>
                {me ? <span className="tv-small">You</span> : you ? <button className={`tv-five ${gave ? "on" : ""}`} disabled={gave} onClick={() => void five(m.mid)}>{gave ? "High-fived" : "High-five"}</button> : <span />}
              </div>
            );
          })}
        </div>
        {you && b.feed.length > 0 && (
          <div className="tv-gcard-box"><b>Lately</b><div className="tv-feed">{b.feed.slice(0, 6).map((e, i) => <div key={i}>{feedLine(e)}</div>)}</div></div>
        )}
        {you && (head || ch) && <button className="tv-btn ghost" onClick={() => c.go(head ? { v: "goal", id: goal && levelsOf(head).some((l) => l.id === goal.id) ? goal.id : head.id } : { v: "ch", id: ch!.id })}>Open my plan</button>}
        {you && <p className="tv-small">{leave ? <>Leave the team? Your name and progress come off the board. <button className="tv-link" onClick={() => void quit()}>Yes, leave</button> · <button className="tv-link" onClick={() => setLeave(false)}>Stay</button></> : <button className="tv-link" onClick={() => setLeave(true)}>Leave the challenge</button>}</p>}
        <p className="tv-note">Team boards close 30 days after they end. Your employer only sees totals, like how many team challenges are running.</p>
      </div>
    </>
  );
}


/** Running tips on the 5K and half marathon goals: one for this week, the rest folded, plus the coach's videos. */
function RunTips({ c, week }: { c: Ctx; week: number }) {
  const rc = c.data.runCoach ?? DEFAULT_RUN_COACH;
  if (!rc.tips.length) return null;
  const tip = rc.tips[week % rc.tips.length];
  const rest = rc.tips.filter((t) => t !== tip);
  return (
    <div className="tv-gcard-box tv-runtip">
      <div className="tv-runtip-h">
        <span className="tv-runtip-av" aria-hidden="true">{rc.name.replace(/^coach\s+/i, "").slice(0, 1).toUpperCase()}</span>
        <span><b>{rc.name}</b>{rc.line && <span>{rc.line}</span>}</span>
      </div>
      <span className="tv-eyebrow dark">Tip for this week</span>
      <p className="tv-gnext">{tip}</p>
      {rest.length > 0 && <details className="tv-transcript"><summary>More tips from {rc.name.replace(/^coach\s+/i, "")}</summary>{rest.map((t) => <p key={t}>{t}</p>)}</details>}
      {rc.videos.length > 0 && <CoachVideos c={c} coach={{ name: rc.name, firm: "", url: "", videos: rc.videos }} title={`Watch ${rc.name}`} line="Short videos on form, pacing and staying injury-free." />}
    </div>
  );
}


// ================= Keep your progress (optional, by email link) =================
// Nothing changes for people who never ask. For those who do, progress saves quietly and follows them to any device.

type SaveRes = { ok: boolean; reason?: string; session?: string; data?: Record<string, unknown> | null; updatedAt?: string | null; wait?: boolean };
type SaveState = { session: string; email: string; at?: string };
const NO_SYNC = ["save", "keep-ask"]; // this device's own settings, never synced
function syncKeys(c: Ctx) {
  const pre = c.k("");
  const out: string[] = [];
  try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key?.startsWith(pre) && !NO_SYNC.includes(key.slice(pre.length))) out.push(key.slice(pre.length)); } } catch {}
  return out;
}
function snapshot(c: Ctx) { const o: Record<string, unknown> = {}; for (const x of syncKeys(c)) o[x] = store.get(c.k(x), null); return o; }
/** Merge saved progress into this phone: keep the most done, combine lists, never drop either side. */
function mergeInto(c: Ctx, server: Record<string, unknown>) {
  const local = snapshot(c);
  const out: Record<string, unknown> = { ...server, ...local };
  for (const key of Object.keys(server)) {
    const a = local[key], b = server[key];
    if (a == null) { out[key] = b; continue; }
    if (Array.isArray(a) && Array.isArray(b)) {
      if (key === "teams") { const seen = new Set((a as MyTeam[]).map((t) => t.code)); out[key] = [...a, ...(b as MyTeam[]).filter((t) => !seen.has(t.code))]; }
      else { const seen = new Set(a.map((x) => JSON.stringify(x))); out[key] = [...a, ...b.filter((x) => !seen.has(JSON.stringify(x)))].slice(0, 200); }
    } else if (key === "goal" && a && b && typeof a === "object" && typeof b === "object") {
      out[key] = ((b as GoalState).done?.length ?? 0) > ((a as GoalState).done?.length ?? 0) ? b : a;
    } else if (key === "ch" && a && b && typeof a === "object" && typeof b === "object") {
      const m: Record<string, ChState> = { ...(b as Record<string, ChState>), ...(a as Record<string, ChState>) };
      for (const [id, sb] of Object.entries(b as Record<string, ChState>)) { const sa = (a as Record<string, ChState>)[id]; if (sa && Object.keys(sb.log ?? {}).length > Object.keys(sa.log ?? {}).length) m[id] = sb; }
      out[key] = m;
    }
  }
  quiet = true;
  for (const [key, v] of Object.entries(out)) store.set(c.k(key), v);
  quiet = false;
  dispatchEvent(new Event(GOALS_EVT));
  return out;
}

/** Saves a few seconds after anything changes; on open, picks up what other devices saved; handles the email link. */
function SyncEngine({ c }: { c: Ctx }) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const push = async () => {
      const st = store.get<SaveState | null>(c.k("save"), null);
      if (!st) return;
      const r = await c.save({ action: "push", session: st.session, data: snapshot(c) });
      if (r.ok) store.set(c.k("save"), { ...st, at: new Date().toISOString() });
      else if (r.reason === "signed_out") store.set(c.k("save"), null);
    };
    const onStore = (e: Event) => {
      const key = String((e as CustomEvent).detail ?? "");
      if (!key.startsWith(c.k("")) || NO_SYNC.includes(key.slice(c.k("").length))) return;
      if (!store.get<SaveState | null>(c.k("save"), null)) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void push(), 3000);
    };
    addEventListener("thrive-store", onStore);
    // the email link: #signin-<token>
    const h = location.hash.slice(1);
    if (h.startsWith("signin-")) {
      history.replaceState(null, "", location.pathname);
      void c.save({ action: "redeem", t: h.slice(7) }).then(async (r) => {
        if (!r.ok || !r.session) { c.go({ v: "progress" }); store.set(c.k("save-err"), r.reason === "expired" ? "That link has expired. Send yourself a new one." : "That link didn't work. Send yourself a new one."); return; }
        const prev = store.get<SaveState | null>(c.k("save-pending"), null);
        store.set(c.k("save"), { session: r.session, email: prev?.email ?? "", at: new Date().toISOString() });
        store.set(c.k("save-pending"), null);
        if (r.data) mergeInto(c, r.data);
        await push();
        c.go({ v: "progress", welcome: true });
      });
    } else {
      const st = store.get<SaveState | null>(c.k("save"), null);
      if (st) void c.save({ action: "pull", session: st.session }).then((r) => { if (r.ok && r.data) mergeInto(c, r.data); else if (r.reason === "signed_out") store.set(c.k("save"), null); if (r.ok) void push(); });
    }
    return () => { removeEventListener("thrive-store", onStore); if (timer) clearTimeout(timer); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** On Home, once there's something worth keeping. "Not now" hides it for 30 days. */
function KeepCard({ c }: { c: Ctx }) {
  const { goal, chs, teams } = useGoals(c);
  const st = store.get<SaveState | null>(c.k("save"), null);
  const asked = store.get<number>(c.k("keep-ask"), 0);
  const [, bump] = useState(0);
  const worth = !!goal || Object.keys(chs).length > 0 || teams.length > 0;
  if (st || !worth || Date.now() - asked < 30 * 864e5) return null;
  return (
    <section className="tv-keep">
      <b>Keep your progress?</b>
      <span>Right now it lives only on this phone. Save it so a new phone or your laptop picks up where you left off. No password.</span>
      <div className="tv-keep-r"><button className="tv-keep-yes" onClick={() => c.go({ v: "progress" })}>Keep it</button><button className="tv-link" onClick={() => { store.set(c.k("keep-ask"), Date.now()); bump((n) => n + 1); }}>Not now</button></div>
    </section>
  );
}

function ProgressPage({ c, welcome }: { c: Ctx; welcome: boolean }) {
  const [st, setSt] = useState<SaveState | null>(() => store.get<SaveState | null>(c.k("save"), null));
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(() => { const e = store.get<string>(c.k("save-err"), ""); if (e) store.set(c.k("save-err"), ""); return e; });
  const [del, setDel] = useState(false);
  const { goal, chs, teams } = useGoals(c);
  const send = async () => {
    const e = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e)) return setErr("That email doesn't look right.");
    setBusy(true); setErr("");
    const r = await c.save({ action: "send", email: e });
    setBusy(false);
    if (!r.ok) return setErr("We couldn't send it just now. Try again in a minute.");
    store.set(c.k("save-pending"), { session: "", email: e });
    setSent(e);
  };
  const what = [goal && !goal.finished ? `your ${goalById(goal.id)?.card ?? "goal"} plan` : "", Object.keys(chs).length ? `${Object.keys(chs).length} challenge${Object.keys(chs).length === 1 ? "" : "s"}` : "", c.favs.length ? `${c.favs.length} favorite${c.favs.length === 1 ? "" : "s"}` : "", teams.length ? `${teams.length} team${teams.length === 1 ? "" : "s"}` : ""].filter(Boolean);
  const list = what.length > 1 ? `${what.slice(0, -1).join(", ")} and ${what[what.length - 1]}` : what[0] ?? "";
  if (st) return (
    <div className="tv-detail tv-gbody tv-prog">
      {welcome && <div className="tv-prog-big"><span className="tv-prog-ok">{I.check}</span><h1>{list ? "Welcome back." : "You're all set."}</h1><p>{list ? `${list[0].toUpperCase()}${list.slice(1)} ${what.length === 1 && !list.endsWith("s") ? "is" : "are"} here.` : "Your progress will save as you go and follow you to any device."}</p></div>}
      <div className="tv-gcard-box">
        <b>Your saved progress</b>
        {st.email && <div className="tv-prog-row"><span>Saved with</span><span>{st.email}</span></div>}
        <div className="tv-prog-row"><span>Last saved</span><span>{st.at ? new Date(st.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Soon"}</span></div>
        <div className="tv-prog-row"><span>On another device</span><span>Open your email link there</span></div>
        <div className="tv-prog-row"><button className="tv-link" onClick={() => { store.set(c.k("save"), null); setSt(null); }}>Sign out on this phone</button><span /></div>
        <div className="tv-prog-row">{del ? <span>Delete everything we saved? Your progress stays on this phone. <button className="tv-link danger" onClick={async () => { await c.save({ action: "delete", session: st.session }); store.set(c.k("save"), null); setSt(null); setDel(false); }}>Yes, delete</button> · <button className="tv-link" onClick={() => setDel(false)}>Keep it</button></span> : <button className="tv-link danger" onClick={() => setDel(true)}>Delete my saved progress</button>}<span /></div>
      </div>
      <p className="tv-small">Your employer never sees your email or what you do in Thrive. Delete erases what we saved, right away.</p>
    </div>
  );
  return (
    <div className="tv-detail tv-gbody tv-prog">
      {sent ? (
        <div className="tv-prog-big">
          <span className="tv-prog-ok mail">✉</span>
          <h1>Check your email</h1>
          <p>We sent a link to <b>{sent}</b>. Tap it on this phone, or on any device, to keep your progress there. It works for 30 minutes.</p>
          {c.demo ? <button className="tv-btn" onClick={() => { store.set(c.k("save"), { session: "demo", email: sent, at: new Date().toISOString() }); setSt(store.get(c.k("save"), null)); c.go({ v: "progress", welcome: true }); }}>Demo: open the link</button>
            : <p className="tv-small">Didn&apos;t get it? Check spam, or <button className="tv-link" onClick={() => setSent(null)}>try again</button>.</p>}
        </div>
      ) : (
        <>
          <div className="tv-prog-big"><span className="tv-prog-ok">{I.heart(true)}</span><h1>Keep your progress</h1><p>Right now everything lives on this phone. Add your email and we&apos;ll send a link. Tap it on any phone or computer and your goals, challenges and favorites come with you. No password.</p></div>
          <div className="tv-gcard-box">
            <label><span className="tv-glabel">Your email</span><input className="tv-ch-note" type="email" inputMode="email" autoComplete="email" value={email} placeholder="you@example.com" onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void send(); }} /></label>
            <p className="tv-small" style={{ margin: 0 }}>We suggest a personal email. Your employer never sees it either way, and we don&apos;t keep the address itself.</p>
            {err && <p className="tv-small" style={{ margin: 0, color: "#c2362b" }}>{err}</p>}
            <button className="tv-btn big" disabled={busy || !email.trim()} onClick={() => void send()}>{busy ? "Sending…" : "Send my link"}</button>
            {c.demo && <p className="tv-small" style={{ margin: 0 }}>This is the demo, so no email goes out.</p>}
          </div>
        </>
      )}
    </div>
  );
}

function demoSave(b: Record<string, unknown>): SaveRes {
  if (b.action === "send") return { ok: true };
  if (b.action === "pull") return { ok: true, data: null };
  return { ok: true };
}


// ================= Sound bath =================
// Singing bowls, a drone, a gong and chimes, generated live and placed around you. Headphones make it.

function SoundBath({ c, onClose }: { c: Ctx; onClose: () => void }) {
  const [min, setMin] = useState(() => store.get<number>("thrive:bath-min", 10));
  const [talk, setTalk] = useState(() => store.get<boolean>("thrive:bath-voice", true));
  const [phase, setPhase] = useState<"pick" | "on" | "done">("pick");
  const [left, setLeft] = useState(0);
  const [rings, setRings] = useState<{ id: number; x: number; k: string }[]>([]);
  const stopRef = useRef<(() => void) | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ringN = useRef(0);
  const endAt = useRef(0);
  useEffect(() => { void voice.ready().then((ok) => { if (ok) voice.prefetch("sb.0"); }); return () => { stopRef.current?.(); voice.stop(); timers.current.forEach(clearTimeout); }; }, []);
  // keep the screen on while it plays
  useEffect(() => {
    if (phase !== "on") return;
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    const tick = setInterval(() => setLeft(Math.max(0, Math.round((endAt.current - Date.now()) / 1000))), 1000);
    return () => { clearInterval(tick); void lock?.release().catch(() => {}); };
  }, [phase]);
  const strike = (k: string, pan: number) => {
    const id = ++ringN.current;
    setRings((r) => [...r.slice(-10), { id, x: 50 + pan * 32, k }]);
    timers.current.push(setTimeout(() => setRings((r) => r.filter((x) => x.id !== id)), 9000));
  };
  const begin = () => {
    sound.unlock();
    store.set("thrive:bath-min", min); store.set("thrive:bath-voice", talk);
    const total = min * 60;
    endAt.current = Date.now() + total * 1000;
    setLeft(total); setPhase("on");
    c.ping("start", "soundbath");
    stopRef.current = sound.bath(min, strike, () => { setPhase("done"); c.ping("complete", "soundbath"); sound.chime(); });
    if (talk) {
      const say = (i: number, at: number) => timers.current.push(setTimeout(() => voice.say(BATH_LINES[i], `sb.${i}`), at * 1000));
      say(0, 3);
      if (min >= 10) say(1, 75);
      say(2, total - 34);
      voice.prefetch("sb.1");
    }
  };
  const end = () => { stopRef.current?.(); stopRef.current = null; voice.stop(); timers.current.forEach(clearTimeout); timers.current = []; setPhase("done"); };
  return (
    <div className="tv-breathe tv-bath">
      <SceneBg look="night" className="tv-breathe-bg" />
      <div className="tv-breathe-in">
        <div className="tv-player-top"><button className="tv-icon" onClick={() => { end(); onClose(); }} aria-label="Close">{I.close}</button><span className="tv-eyebrow">Sound bath</span><span style={{ width: 40 }} /></div>
        {phase === "pick" && (
          <div className="tv-br-pick">
            <h1>Sound bath</h1>
            <p>Singing bowls, a soft gong and chimes that swell and fade around you. Sit back or lie down, close your eyes, and let it wash over you. Headphones make it even better.</p>
            <div className="tv-seg" role="radiogroup" aria-label="How long">
              {[5, 10, 20].map((m) => <button key={m} role="radio" aria-checked={min === m} className={min === m ? "on" : ""} onClick={() => setMin(m)}>{m} min</button>)}
            </div>
            <label className="tv-bath-voice"><input type="checkbox" checked={talk} onChange={(e) => setTalk(e.target.checked)} /> A gentle voice to begin and end</label>
            <button className="tv-btn big light" onClick={begin}>{I.play}<span>Begin</span></button>
            <ScenePicker />
          </div>
        )}
        {phase === "on" && (
          <div className="tv-bath-stage" aria-live="off">
            <div className="tv-bath-orb" aria-hidden="true" />
            {rings.map((r) => <span key={r.id} className={`tv-bath-ring ${r.k}`} style={{ left: `${r.x}%` }} aria-hidden="true" />)}
            <div className="tv-bath-time"><b>{fmt(left)}</b><span>Close your eyes. There&apos;s nothing to do.</span></div>
            <button className="tv-btn ghost" onClick={end}>End early</button>
          </div>
        )}
        {phase === "done" && (
          <div className="tv-move-done">
            <h1>Welcome back.</h1>
            <p>Take your time getting up. Notice how your body feels right now, and carry a little of this quiet into the rest of your day.</p>
            <div className="tv-after"><button className="tv-btn light" onClick={() => setPhase("pick")}>Another sound bath</button><button className="tv-btn ghost" onClick={onClose}>Done</button></div>
          </div>
        )}
      </div>
    </div>
  );
}
