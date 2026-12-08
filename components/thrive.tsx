"use client";

// Alza Thrive: Move + Reset. The employee page. No sign-in.
// Favorites, recently played and challenge check-ins live on this device only. Nobody else sees them,
// including the employer. The server only counts opens, starts and finishes for the company.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BREATHS, BreathId, BreathPattern, CAT_LABEL, CAT_LINE, Challenge, dailyPick, DROPS, EMPTY_SETTINGS, Experience, isQuick,
  LIBRARY, libraryFor, Look, MOVE_CATS, MoveCat, Need, NEEDS, NOTE, RESET_CATS, ResetCat, SoundId, SOUNDS, Theme, themeFor,
} from "@/lib/thrive";
import { DEMO_ACCENT, DEMO_COMPANY } from "@/lib/state";
import { LIVE } from "@/lib/supabase";
import { sound, voice } from "./thrivesound";

type Company = { name: string; accent: string; logo: string | null };
type Data = { company: Company; list: Experience[]; today: string; theme: Theme; featured: { from: string; id: string }[] };
type Route =
  | { v: "home" } | { v: "move" } | { v: "reset" } | { v: "saved" } | { v: "sounds" } | { v: "challenge" }
  | { v: "need"; need: Need } | { v: "x"; id: string } | { v: "breathe"; pattern?: BreathId; min?: number };

const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
const mins = (n: number) => `${n} min`;

function parseHash(h: string): Route {
  const x = h.replace(/^#/, "");
  if (x === "move" || x === "reset" || x === "saved" || x === "sounds" || x === "challenge") return { v: x };
  if (x === "breathe") return { v: "breathe" };
  let m = /^breathe-(box|slow|relax|even|before)(?:-(\d))?$/.exec(x);
  if (m) return { v: "breathe", pattern: m[1] as BreathId, min: m[2] ? Number(m[2]) : undefined };
  m = /^need-(relax|energy|focus|stressed|move|break)$/.exec(x);
  if (m) return { v: "need", need: m[1] as Need };
  m = /^x-([a-z0-9-]+)$/.exec(x);
  if (m) return { v: "x", id: m[1] };
  return { v: "home" };
}
const hashOf = (r: Route) => r.v === "home" ? "" : r.v === "need" ? `need-${r.need}` : r.v === "x" ? `x-${r.id}` : r.v === "breathe" ? (r.pattern ? `breathe-${r.pattern}${r.min ? `-${r.min}` : ""}` : "breathe") : r.v;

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
  check: <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};

// ---------------- the page ----------------

export function ThriveView({ token }: { token: string }) {
  const demo = !LIVE || token === "demo";
  const [data, setData] = useState<Data | null>(null);
  const [missing, setMissing] = useState<"" | "off" | "bad">("");
  const [route, setRouteState] = useState<Route>({ v: "home" });
  const [playing, setPlaying] = useState<Experience | null>(null);
  const k = (x: string) => `thrive:${token}:${x}`;
  const [favs, setFavs] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);

  const ping = useCallback((event: "visit" | "start" | "complete", item = "home") => {
    if (demo) return;
    fetch(`/api/thrive/${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, item }), keepalive: true }).catch(() => {});
  }, [demo, token]);

  useEffect(() => {
    setFavs(store.get(k("fav"), [] as string[]));
    setRecent(store.get(k("recent"), [] as string[]));
    const today = localToday();
    if (demo) {
      setData({ company: { name: DEMO_COMPANY, accent: DEMO_ACCENT, logo: null }, list: libraryFor(EMPTY_SETTINGS, null, today), today, theme: themeFor(EMPTY_SETTINGS, Number(today.slice(5, 7))), featured: [] });
    } else {
      fetch(`/api/thrive/${encodeURIComponent(token)}`)
        .then((r) => r.json())
        .then((j) => (j.ok ? setData({ company: j.company, list: j.list, today: j.today, theme: j.theme, featured: j.featured ?? [] }) : setMissing(j.reason === "off" ? "off" : "bad")))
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
  const ctx: Ctx = { data, go, start, favs, toggleFav, recent, byId, k, ping };
  const r = route;
  return (
    <Shell company={data.company} route={r} go={go}>
      {r.v === "home" && <Home c={ctx} />}
      {r.v === "reset" && <SideHome c={ctx} side="reset" />}
      {r.v === "move" && <SideHome c={ctx} side="move" />}
      {r.v === "need" && <NeedPage c={ctx} need={r.need} />}
      {r.v === "x" && (byId(r.id) ? <Detail c={ctx} e={byId(r.id)!} /> : <div className="tv-empty">That one isn&apos;t available anymore. <button className="tv-link" onClick={() => go({ v: "home" })}>Back to Thrive</button></div>)}
      {r.v === "saved" && <Saved c={ctx} />}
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
};

function Shell({ company, route, go, children }: { company?: Company; route?: Route; go?: (r: Route) => void; children: React.ReactNode }) {
  const tabs: { r: Route; label: string }[] = [{ r: { v: "home" }, label: "Home" }, { r: { v: "reset" }, label: "Reset" }, { r: { v: "move" }, label: "Move" }, { r: { v: "saved" }, label: "Saved" }];
  const on = (t: Route) => route?.v === t.v || (t.v === "reset" && route?.v === "breathe") || (t.v === "home" && (route?.v === "need" || route?.v === "challenge"));
  return (
    <div className="tv" style={company ? { ["--th-co" as string]: company.accent } : undefined}>
      <header className="tv-top">
        <button className="tv-brand" onClick={() => go?.({ v: "home" })} aria-label="Thrive home">
          <span className="tv-mark">ALZA THRIVE</span>
          {company && <span className="tv-co">{company.logo ? <img src={company.logo} alt={company.name} /> : company.name}</span>}
        </button>
        {go && (
          <nav className="tv-tabs" aria-label="Thrive">
            {tabs.map((t) => <button key={t.label} className={on(t.r) ? "on" : ""} aria-current={on(t.r) ? "page" : undefined} onClick={() => go(t.r)}>{t.label}</button>)}
          </nav>
        )}
      </header>
      <main className="tv-main">{children}</main>
      <footer className="tv-foot">Private to you. Your favorites and history stay on this device, and your employer never sees what you use. <span>Alza Thrive</span></footer>
    </div>
  );
}

// ---------------- cards ----------------

function Card({ e, c, wide }: { e: Experience; c: Ctx; wide?: boolean }) {
  return (
    <article className={`tv-card ${wide ? "wide" : ""}`}>
      <button className="tv-card-hit" onClick={() => c.go({ v: "x", id: e.id })} aria-label={`${e.title}, ${mins(e.minutes)}`}>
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
  const moveN = data.list.filter((e) => e.side === "move").length;
  const t = data.theme;
  return (
    <>
      <section className="tv-hello">
        <h1>Small things that make life better.</h1>
        <p>Your space to move, recharge and take care of yourself. Find a few minutes for you, whenever you need them.</p>
      </section>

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

      <section className="tv-two">
        <button className="tv-side reset" onClick={() => c.go({ v: "reset" })}>
          <Scene look="night" className="tv-side-art">
            <span className="tv-side-in"><span className="tv-eyebrow">Alza Reset</span><b>Pause. Recharge. Refocus.</b><span>Guided meditation, breathing, stress relief and calm sounds. {resetN} sessions.</span><span className="tv-side-go">Explore Reset →</span></span>
          </Scene>
        </button>
        <button className="tv-side move" onClick={() => c.go({ v: "move" })}>
          <Scene look="forest" className="tv-side-art">
            <span className="tv-side-in"><span className="tv-eyebrow">Alza Move</span><b>Move your body. Feel better.</b><span>Desk stretches, walks, gentle strength and healthy habits. {moveN} activities.</span><span className="tv-side-go">Explore Move →</span></span>
          </Scene>
        </button>
      </section>

      <section className="tv-tools">
        <button onClick={() => c.go({ v: "breathe" })}><span className="tv-orb-mini" aria-hidden="true" /><b>Breathing</b><span>A guided breath you can follow</span></button>
        <button onClick={() => c.go({ v: "sounds" })}><span className="tv-tool-i" aria-hidden="true">{I.wave}</span><b>Calm sounds</b><span>Rain, ocean, forest and more</span></button>
      </section>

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

function SideHome({ c, side }: { c: Ctx; side: "reset" | "move" }) {
  const [time, setTime] = useState<0 | 2 | 5 | 10>(0);
  const all = c.data.list.filter((e) => e.side === side);
  const fit = (e: Experience) => !time || (time === 2 ? e.minutes <= 2 : time === 5 ? e.minutes <= 5 : e.minutes <= 10);
  const cats = (side === "reset" ? RESET_CATS : MOVE_CATS) as (ResetCat | MoveCat)[];
  const quick = all.filter((e) => isQuick(e) && fit(e));
  return (
    <>
      <Scene look={side === "reset" ? "night" : "forest"} className="tv-hero">
        <div className="tv-hero-in">
          <span className="tv-eyebrow">{side === "reset" ? "Alza Reset" : "Alza Move"}</span>
          <h1>{side === "reset" ? "Pause. Recharge. Refocus." : "Move your body. Build healthy habits. Feel better."}</h1>
          {side === "reset" ? (
            <div className="tv-hero-act">
              <button className="tv-btn light" onClick={() => c.go({ v: "breathe" })}>Breathing exercises</button>
              <button className="tv-btn ghost" onClick={() => c.go({ v: "sounds" })}>Calm sounds</button>
            </div>
          ) : <p>No gym, no equipment. Every activity has an easier or seated option.</p>}
        </div>
      </Scene>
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

// ---------------- detail ----------------

function Detail({ c, e }: { c: Ctx; e: Experience }) {
  const on = c.favs.includes(e.id);
  const [readDone, setReadDone] = useState(false);
  const pattern = e.breath ? BREATHS.find((b) => b.id === e.breath) : undefined;
  return (
    <>
      <Scene look={e.look} className="tv-hero detail">
        <div className="tv-hero-in">
          <span className="tv-eyebrow">{e.side === "reset" ? "Alza Reset" : "Alza Move"} · {CAT_LABEL[e.cat]}</span>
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
  const cur = sound.playing();
  return (
    <div className={`tv-snd ${compact ? "compact" : ""}`}>
      <label className="tv-snd-l" htmlFor="tv-bg">Background</label>
      <select id="tv-bg" value={cur ?? ""} onChange={(e) => (e.target.value ? sound.play(e.target.value as SoundId) : sound.stop())}>
        <option value="">None</option>
        {SOUNDS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <input type="range" min={0} max={1} step={0.05} value={sound.volume()} aria-label="Background volume" onChange={(e) => sound.setVolume(Number(e.target.value))} />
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
    if (talk && !e.audioUrl) voice.say(cues[cueIx]);
  }, [cueIx, run, talk, e.audioUrl, cues]);

  useEffect(() => () => { voice.stop(); audio.current?.pause(); }, []);

  const toggle = () => {
    sound.unlock();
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
  const setVoice = (v: boolean) => { setTalk(v); store.set(k("voice"), v); if (!v) voice.stop(); else if (run && cueIx >= 0) voice.say(cues[cueIx]); };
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
      <Scene look={e.look} className="tv-player-bg" />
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
          {!e.audioUrl && voice.supported() && <button className={`tv-chip ${talk ? "on" : ""}`} onClick={() => setVoice(!talk)} aria-pressed={talk}>{I.voice(talk)}<span>{talk ? "Voice on" : "Voice off"}</span></button>}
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
  useEffect(() => { if (talk && run && step) voice.say(`${step.name}. ${easy && step.easier ? step.easier : step.how}`); }, [ix, talk, run, easy, step]);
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
    if (key !== lastPh.current) { lastPh.current = key; if (cue) voice.say(ph.label); }
  }, [elapsed, cycle, ph, run, cue]);
  useEffect(() => () => voice.stop(), []);
  void big;

  const startIt = () => { sound.unlock(); setDone(false); setElapsed(0); lastPh.current = ""; setRun(true); };
  return (
    <div className="tv-breathe">
      <Scene look="sea" className="tv-breathe-bg" />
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
  const cur = sound.playing();
  const sleepAt = sound.sleepAt();
  if (!sound.supported()) return <div className="tv-empty">This browser can&apos;t play the sounds. Try Chrome or Safari.</div>;
  return (
    <>
      <section className="tv-hello"><h1>Calm sounds</h1><p>Play one while you work, rest or fall asleep. It keeps playing while you browse Thrive.</p></section>
      <div className="tv-sound-grid">
        {SOUNDS.map((s) => (
          <button key={s.id} className={`tv-sound ${cur === s.id ? "on" : ""}`} aria-pressed={cur === s.id} onClick={() => (cur === s.id ? sound.stop() : sound.play(s.id))}>
            <Scene look={s.look} className="tv-sound-art"><span className="tv-sound-state">{cur === s.id ? I.pause : I.play}</span></Scene>
            <b>{s.name}</b>
          </button>
        ))}
      </div>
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
  const cur = sound.playing();
  if (!cur) return null;
  return (
    <div className="tv-mini" role="region" aria-label="Sound playing">
      <span className="tv-mini-eq" aria-hidden="true"><i /><i /><i /></span>
      <button className="tv-mini-t" onClick={() => go({ v: "sounds" })}>{SOUNDS.find((s) => s.id === cur)?.name}</button>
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
