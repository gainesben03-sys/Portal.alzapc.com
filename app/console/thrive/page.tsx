"use client";

// Alza Thrive (Move + Reset): HR manages the library, the Daily Reset schedule and the monthly themes here.
// One library for every company; anything can be limited to selected companies. Counts only, never who.
import { useEffect, useMemo, useState } from "react";
import { AlzaNav, AlzaTopbar, useGuard, useToast } from "@/components/ui";
import {
  BREATHS, BreathId, Cat, CAT_LABEL, cleanSettings, DEFAULT_VOICE, VOICES, EMPTY_SETTINGS, Experience, LIBRARY, Look, MOVE_CATS, Need, NEEDS, RESET_CATS, SCENES, SceneId, THEMES, DEFAULT_RUN_COACH, RunCoach, ThriveSettings, themeFor,
} from "@/lib/thrive";
import { useStore } from "@/lib/store";
import { authHeader, LIVE } from "@/lib/supabase";
import { cleanPartner, cleanVideos, DEFAULT_PARTNER, PausePartner } from "@/lib/pause";

type Stat = { clientId: string; month: string; visit: number; start: number; complete: number; top: { item: string; n: number }[] };
type Co = { id: string; name: string; on: boolean; email: boolean; url: string };
const DEMO_KEY = "alza-demo-thrive-v1";
const LOOKS: Look[] = ["dawn", "sky", "sea", "dusk", "forest", "night", "sand"];

async function api<T>(body: object): Promise<T | null> {
  try {
    const r = await fetch("/api/thrive", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify(body) });
    return (await r.json()) as T;
  } catch { return null; }
}
const under5 = (n: number) => (n < 5 ? "under 5" : String(n));

export default function ConsoleThrive() {
  const ok = useGuard("advisor");
  const { clients } = useStore();
  const toast = useToast();
  const [set, setSet] = useState<ThriveSettings | null>(null);
  const [cos, setCos] = useState<Co[]>([]);
  const [stats, setStats] = useState<Stat[]>([]);
  const [statsReady, setStatsReady] = useState(true);
  const [tab, setTab] = useState<"library" | "schedule" | "scenes" | "run" | "coach" | "companies">("library");
  const [previews, setPreviews] = useState<Record<string, string>>({});
  useEffect(() => {
    if (tab !== "companies" || !LIVE || Object.keys(previews).length) return;
    void api<{ ok: boolean; list: { id: string; url: string }[] }>({ action: "previews" }).then((r) => r?.ok && setPreviews(Object.fromEntries(r.list.map((x) => [x.id, x.url]))));
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (location.hash === "#coach") setTab("coach"); }, []);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [side, setSide] = useState<"all" | "reset" | "move">("all");

  useEffect(() => {
    if (!ok) return;
    if (!LIVE) {
      let s = EMPTY_SETTINGS;
      try { s = cleanSettings(JSON.parse(localStorage.getItem(DEMO_KEY) ?? "null")); } catch {}
      setSet(s);
      setCos(clients.map((c, i) => ({ id: c.id, name: c.name, on: i === 0, email: false, url: `${location.origin}/thrive/demo` })));
      setStats([{ clientId: clients[0]?.id ?? "", month: new Date().toISOString().slice(0, 7), visit: 61, start: 44, complete: 31, top: [{ item: "find-calm", n: 9 }, { item: "desk-stretch", n: 7 }, { item: "box-breathing", n: 6 }] }]);
      return;
    }
    api<{ ok: boolean; settings: ThriveSettings; clients: Co[]; stats: Stat[]; statsReady: boolean }>({ action: "list" }).then((r) => {
      if (!r?.ok) return toast.show("Couldn't load Thrive");
      setSet(r.settings); setCos(r.clients); setStats(r.stats); setStatsReady(r.statsReady);
    });
  }, [ok, clients]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = useMemo<Experience[]>(() => !set ? [] : [...LIBRARY.map((e) => ({ ...e, ...(set.edits[e.id] ?? {}) })), ...set.custom], [set]);
  const title = (id: string) => all.find((e) => e.id === id)?.title ?? id;
  if (!ok) return null;

  const change = (s: ThriveSettings) => { setSet(s); setDirty(true); };
  const save = async () => {
    if (!set) return;
    setBusy(true);
    if (!LIVE) { try { localStorage.setItem(DEMO_KEY, JSON.stringify(set)); } catch {} setDirty(false); toast.show("Saved"); }
    else {
      const r = await api<{ ok: boolean; settings: ThriveSettings }>({ action: "save", settings: set });
      if (r?.ok) { setSet(r.settings); setDirty(false); toast.show("Saved. It's live for every company with Thrive on."); } else toast.show("Didn't save. Try again.");
    }
    setBusy(false);
  };
  const editItem = (id: string, patch: Partial<Experience>) => {
    if (!set) return;
    if (set.custom.some((e) => e.id === id)) change({ ...set, custom: set.custom.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
    else change({ ...set, edits: { ...set.edits, [id]: { ...(set.edits[id] ?? {}), ...patch } } });
  };
  const addItem = (kind: "reset" | "move") => {
    if (!set) return;
    let id = `my-${kind}`; let n = 1;
    while (all.some((e) => e.id === id)) id = `my-${kind}-${++n}`;
    const e: Experience = kind === "reset"
      ? { id, side: "reset", cat: "calm", title: "New Reset", short: "", minutes: 5, look: "sea", needs: [], cues: [], custom: true, scope: "all", status: "draft" }
      : { id, side: "move", cat: "work", title: "New Move activity", short: "", minutes: 5, look: "forest", needs: [], steps: [], level: "Easy", equipment: "None", custom: true, scope: "all", status: "draft" };
    change({ ...set, custom: [e, ...set.custom] });
    setSel(id); setTab("library");
  };
  const cur = sel ? all.find((e) => e.id === sel) : null;
  const list = all.filter((e) => side === "all" || e.side === side);

  return (
    <>
      <AlzaTopbar />
      <AlzaNav />
      <main className="wrap wide">
        <div className="row" style={{ alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <h1 className="grow" style={{ margin: 0 }}>Alza Thrive</h1>
          <a className="btn ghost sm" href="/thrive/demo" target="_blank" rel="noreferrer">Preview as an employee</a>
          {tab !== "coach" && tab !== "scenes" && <button className="btn primary sm" onClick={save} disabled={!dirty || busy}>{busy ? "Saving…" : dirty ? "Save" : "Saved"}</button>}
        </div>
        <p className="small muted" style={{ marginTop: 6 }}>Move + Reset for employees: guided sessions, breathing, stretches, walks and calm sounds. Turn it on per company under Features. Employees open their company&apos;s link, no sign-in. Their favorites and history stay on their own device. Companies only ever see totals.</p>

        <div className="seg tva-seg" style={{ margin: "10px 0 14px" }} role="tablist">
          {([["library", "Library"], ["schedule", "Voice, Daily Reset & themes"], ["scenes", "Scenes"], ["run", "Running coach"], ["coach", "Thrive Financially"], ["companies", "Companies & counts"]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>

        {tab === "coach" ? <CoachCard toast={toast.show} /> : tab === "run" ? (set ? <RunCoachCard rc={set.runCoach ?? DEFAULT_RUN_COACH} onChange={(rc) => change({ ...set, runCoach: rc })} /> : <div className="card section small muted">Loading…</div>) : tab === "scenes" ? <ScenesCard scenes={set?.scenes ?? {}} onSaved={(sc) => set && setSet({ ...set, scenes: sc })} toast={toast.show} /> : !set ? <div className="card section small muted">Loading…</div> : tab === "library" ? (
          <div className="tva-lib">
            <div className="card section">
              <div className="row" style={{ gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <div className="seg tva-seg">{(["all", "reset", "move"] as const).map((s) => <button key={s} className={side === s ? "on" : ""} onClick={() => setSide(s)}>{s === "all" ? "All" : s === "reset" ? "Reset" : "Move"}</button>)}</div>
                <span className="grow" />
                <button className="btn sm" onClick={() => addItem("reset")}>Add Reset</button>
                <button className="btn sm" onClick={() => addItem("move")}>Add Move</button>
              </div>
              <div className="tva-list">
                {list.map((e) => (
                  <button key={e.id} className={`tva-item ${sel === e.id ? "on" : ""}`} onClick={() => setSel(e.id)}>
                    <b>{e.title}</b>
                    <span>{e.side === "reset" ? "Reset" : "Move"} · {CAT_LABEL[e.cat]} · {e.minutes} min{e.custom ? " · Yours" : ""}{e.audio ? " · Audio" : ""}</span>
                    <i className={(e.status ?? "live") === "live" ? "live" : ""}>{(e.status ?? "live") === "live" ? (Array.isArray(e.scope) ? `${e.scope.length} co.` : "Live") : e.status === "draft" ? "Draft" : "Archived"}</i>
                  </button>
                ))}
              </div>
            </div>
            <div className="card section">
              {!cur ? <p className="small muted">Pick something on the left to edit it, or add your own. Built-in sessions can be renamed, limited to some companies, archived, or given a recording.</p> : (
                <Editor key={cur.id} e={cur} cos={cos} onChange={(p) => editItem(cur.id, p)} onDelete={cur.custom ? () => { change({ ...set, custom: set.custom.filter((x) => x.id !== cur.id), featured: set.featured.filter((f) => f.id !== cur.id) }); setSel(null); } : undefined} toast={toast.show} />
              )}
            </div>
          </div>
        ) : tab === "schedule" ? (
          <>
            <VoiceCard voiceId={set.voiceId} onChange={(v) => change({ ...set, voiceId: v })} dirty={dirty} />
            <div className="card section" style={{ marginTop: 14 }}>
              <h2 style={{ margin: 0 }}>Daily Reset</h2>
              <p className="small muted" style={{ margin: "4px 0 10px" }}>The featured session at the top of Thrive. With nothing scheduled, it rotates through short sessions on its own, a new one each day. Schedule one to feature it from a date until the next pick takes over.</p>
              {[...set.featured].sort((a, b) => a.from.localeCompare(b.from)).map((f, i) => (
                <div key={`${f.from}-${i}`} className="row" style={{ gap: 8, alignItems: "center", marginTop: 6 }}>
                  <input className="f" type="date" value={f.from} style={{ maxWidth: 170 }} onChange={(ev) => change({ ...set, featured: set.featured.map((x) => (x === f ? { ...x, from: ev.target.value } : x)) })} />
                  <select className="f grow" value={f.id} onChange={(ev) => change({ ...set, featured: set.featured.map((x) => (x === f ? { ...x, id: ev.target.value } : x)) })}>
                    {all.filter((e) => e.cat !== "habits").map((e) => <option key={e.id} value={e.id}>{e.title} ({e.minutes} min)</option>)}
                  </select>
                  <button className="linklike small" onClick={() => change({ ...set, featured: set.featured.filter((x) => x !== f) })}>Remove</button>
                </div>
              ))}
              <button className="btn sm" style={{ marginTop: 10 }} onClick={() => change({ ...set, featured: [...set.featured, { from: new Date().toISOString().slice(0, 10), id: "find-calm" }] })}>Schedule a featured session</button>
            </div>
            <div className="card section" style={{ marginTop: 14 }}>
              <h2 style={{ margin: 0 }}>Monthly themes and challenges</h2>
              <p className="small muted" style={{ margin: "4px 0 10px" }}>Shown under This month at Thrive. Challenges are optional, and each employee&apos;s check-ins stay on their own device. Blank uses the standard wording.</p>
              <div className="tva-themes">
                {THEMES.map((t) => {
                  const cur = themeFor(set, t.month);
                  const o = set.themes[String(t.month)] ?? {};
                  const up = (p: { title?: string; line?: string; challenge?: { title?: string; goal?: string } }) => change({ ...set, themes: { ...set.themes, [t.month]: { ...o, ...p, challenge: { ...(o.challenge ?? {}), ...(p.challenge ?? {}) } } } });
                  return (
                    <div key={t.month} className="tva-theme">
                      <b>{new Date(2026, t.month - 1, 1).toLocaleString("en-US", { month: "long" })}</b>
                      <input className="f" value={o.title ?? ""} placeholder={t.title} onChange={(ev) => up({ title: ev.target.value })} aria-label="Theme" />
                      <input className="f" value={o.line ?? ""} placeholder={t.line} onChange={(ev) => up({ line: ev.target.value })} aria-label="Theme line" />
                      <input className="f" value={o.challenge?.title ?? ""} placeholder={`Challenge: ${t.challenge.title}`} onChange={(ev) => up({ challenge: { title: ev.target.value } })} aria-label="Challenge" />
                      <input className="f" value={o.challenge?.goal ?? ""} placeholder={t.challenge.goal} onChange={(ev) => up({ challenge: { goal: ev.target.value } })} aria-label="Challenge goal" />
                      <span className="tiny muted">Suggests: {title(cur.challenge.tryId)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="card section">
              <h2 style={{ margin: 0 }}>Companies</h2>
              <p className="small muted" style={{ margin: "4px 0 10px" }}>Turn Thrive and the monthly note on or off in each company&apos;s Features. The monthly note is off unless you turn it on, and it waits in the Outbox.</p>
              <p className="small muted" style={{ margin: "0 0 10px" }}><b>Preview links</b> show a company its own branded Thrive before it goes live: their name, logo and colors, with sample people and content. Nothing is saved, counted or shared, and it works even while Thrive is off. It&apos;s a different link from the employee one.</p>
              <div className="scroll-x">
                <table className="compare">
                  <thead><tr><th>Company</th><th>Thrive</th><th>Monthly note</th><th>Employee link</th><th>Preview link</th></tr></thead>
                  <tbody>
                    {cos.map((c) => (
                      <tr key={c.id}>
                        <td><a href={`/console/clients/${c.id}`}>{c.name}</a></td>
                        <td>{c.on ? "On" : <span className="muted">Off</span>}</td>
                        <td>{c.email ? "On" : <span className="muted">Off</span>}</td>
                        <td>{c.on ? <button className="linklike small" onClick={() => navigator.clipboard?.writeText(c.url).then(() => toast.show("Link copied"), () => toast.show("Couldn't copy"))}>Copy link</button> : <span className="muted small">Turn on first</span>}</td>
                        <td>{previews[c.id] ? <span className="row" style={{ gap: 10 }}><button className="linklike small" onClick={() => navigator.clipboard?.writeText(previews[c.id]).then(() => toast.show("Preview link copied"), () => toast.show("Couldn't copy"))}>Copy</button><a className="small" href={previews[c.id]} target="_blank" rel="noreferrer">Open ↗</a></span> : <span className="muted small">{LIVE ? "…" : "Live Hub only"}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card section" style={{ marginTop: 14 }}>
              <h2 style={{ margin: 0 }}>Counts</h2>
              <p className="small muted" style={{ margin: "4px 0 10px" }}>Totals per company per month: how often Thrive was opened, and how many sessions were started and finished. Nothing about any person, and anything under 5 shows as &quot;under 5&quot;.</p>
              {!statsReady ? <p className="small" style={{ color: "var(--red)" }}>Counts need the 028_thrive.sql update in Supabase. Until then Thrive works, it just doesn&apos;t count.</p> : !stats.length ? <p className="small muted">No visits yet.</p> : (
                <div className="scroll-x">
                  <table className="compare">
                    <thead><tr><th>Company</th><th>Month</th><th>Opened</th><th>Started</th><th>Finished</th><th>Most started</th></tr></thead>
                    <tbody>
                      {stats.map((s) => (
                        <tr key={`${s.clientId}-${s.month}`}>
                          <td>{cos.find((c) => c.id === s.clientId)?.name ?? s.clientId}</td>
                          <td>{s.month}</td>
                          <td>{under5(s.visit)}</td><td>{under5(s.start)}</td><td>{under5(s.complete)}</td>
                          <td className="small">{s.top.filter((x) => x.n >= 5).map((x) => title(x.item)).join(", ") || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}

function Editor({ e, cos, onChange, onDelete, toast }: { e: Experience; cos: Co[]; onChange: (p: Partial<Experience>) => void; onDelete?: () => void; toast: (s: string) => void }) {
  const custom = !!e.custom;
  const [uploading, setUploading] = useState(false);
  const scoped = Array.isArray(e.scope);
  const ids = Array.isArray(e.scope) ? e.scope : [];
  const cats = (e.side === "reset" ? RESET_CATS : MOVE_CATS) as Cat[];
  const [stepsText, setStepsText] = useState(() => (e.steps ?? []).map((s) => [s.name, s.secs, s.how, s.easier ?? ""].join(" | ")).join("\n"));
  const upload = async (file: File) => {
    if (!LIVE) return toast("Uploads work on the live Hub");
    if (file.size > 50 * 1024 * 1024) return toast("Keep recordings under 50 MB");
    setUploading(true);
    const r = await api<{ ok: boolean; path: string; url: string }>({ action: "audio", name: file.name });
    if (!r?.ok) { setUploading(false); return toast("Couldn't start the upload"); }
    const put = await fetch(r.url, { method: "PUT", headers: { "Content-Type": file.type || "audio/mpeg" }, body: file }).catch(() => null);
    setUploading(false);
    if (!put?.ok) return toast("Upload didn't finish. Try again.");
    onChange({ audio: r.path });
    toast("Recording added. Save to publish it.");
  };
  const f = (label: string, v: string, set: (s: string) => void, rows = 0, ph = "") => (
    <label className="f">{label}
      {rows ? <textarea className="f" style={{ minHeight: rows * 24 }} value={v} placeholder={ph} onChange={(ev) => set(ev.target.value)} /> : <input className="f" value={v} placeholder={ph} onChange={(ev) => set(ev.target.value)} />}
    </label>
  );
  return (
    <div className="tva-ed">
      <div className="row" style={{ gap: 8, alignItems: "center" }}>
        <h2 className="grow pf-h" style={{ margin: 0, fontSize: 20 }}>{e.title}</h2>
        <a className="btn ghost sm" href={`/thrive/demo#x-${e.id}`} target="_blank" rel="noreferrer">Preview</a>
      </div>
      <p className="tiny muted" style={{ margin: "2px 0 8px" }}>{custom ? "Your own. Everything here can be changed." : "Built in. You can rename it, limit it to some companies, archive it or add a recording."}</p>
      <div className="two">
        {f("Title", e.title, (v) => onChange({ title: v }))}
        <label className="f">Status
          <select className="f" value={e.status ?? "live"} onChange={(ev) => onChange({ status: ev.target.value as Experience["status"] })}>
            <option value="live">Live</option><option value="draft">Draft (hidden)</option><option value="archived">Archived</option>
          </select>
        </label>
      </div>
      {f("Short line (on the card)", e.short, (v) => onChange({ short: v }))}
      {f("Description", e.desc ?? "", (v) => onChange({ desc: v }), 3)}
      {custom && (
        <>
          <div className="two">
            <label className="f">Category<select className="f" value={e.cat} onChange={(ev) => onChange({ cat: ev.target.value as Cat })}>{cats.map((c) => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}</select></label>
            <label className="f">Minutes<input className="f" type="number" min={1} max={60} value={e.minutes} onChange={(ev) => onChange({ minutes: Number(ev.target.value) || 1 })} /></label>
          </div>
          <div className="two">
            <label className="f">Picture<select className="f" value={e.look} onChange={(ev) => onChange({ look: ev.target.value as Look })}>{LOOKS.map((l) => <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>)}</select></label>
            {e.side === "move" ? (
              <label className="f">Level<select className="f" value={e.level ?? "Easy"} onChange={(ev) => onChange({ level: ev.target.value as "Easy" | "Moderate" })}><option>Easy</option><option>Moderate</option></select></label>
            ) : (
              <label className="f">Breathing pattern (optional)<select className="f" value={e.breath ?? ""} onChange={(ev) => onChange({ breath: (ev.target.value || undefined) as BreathId | undefined })}><option value="">None, use the script</option>{BREATHS.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.line})</option>)}</select></label>
            )}
          </div>
          <div className="f">Good for
            <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 4 }}>
              {NEEDS.map((n) => <label key={n.id} className="small" style={{ display: "flex", gap: 4 }}><input type="checkbox" checked={e.needs.includes(n.id)} onChange={(ev) => onChange({ needs: ev.target.checked ? [...e.needs, n.id] : e.needs.filter((x: Need) => x !== n.id) })} />{n.label.replace(/^I (need to |need |feel )/, "")}</label>)}
            </div>
          </div>
          {e.side === "reset" && !e.breath && f("Script (one line per cue; they're spread evenly across the session)", (e.cues ?? []).join("\n"), (v) => onChange({ cues: v.split("\n") }), 8, "Find a comfortable way to sit…")}
          {e.side === "move" && e.cat !== "habits" && (
            <label className="f">Steps, one per line: name | seconds | how to do it | easier option
              <textarea className="f" style={{ minHeight: 170 }} value={stepsText} placeholder="Reach up | 30 | Sit tall and reach your palms to the ceiling. | Reach one arm at a time." onChange={(ev) => {
                setStepsText(ev.target.value);
                onChange({ steps: ev.target.value.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p[0] && p[2]).map(([name, secs, how, easier]) => ({ name, secs: Number(secs) || 30, how, easier: easier || undefined })) });
              }} />
            </label>
          )}
          {e.side === "move" && e.cat === "habits" && f("The read (one paragraph per line)", (e.read ?? []).join("\n"), (v) => onChange({ read: v.split("\n") }), 8)}
          {e.side === "move" && f("Equipment", e.equipment ?? "None", (v) => onChange({ equipment: v }))}
          <div className="two">
            <label className="f">Show from (optional)<input className="f" type="date" value={e.publishOn ?? ""} onChange={(ev) => onChange({ publishOn: ev.target.value || undefined })} /></label>
            <label className="f">Hide after (optional)<input className="f" type="date" value={e.expires ?? ""} onChange={(ev) => onChange({ expires: ev.target.value || undefined })} /></label>
          </div>
        </>
      )}
      {e.side === "reset" && (
        <div className="f">Recording
          <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 4 }}>
            <span className="small">{e.audio ? "A recording plays for this session." : "None. The session uses the on-screen script and an optional voice."}</span>
            <label className="btn sm" style={{ cursor: "pointer" }}>{uploading ? "Uploading…" : e.audio ? "Replace" : "Upload audio"}<input type="file" accept="audio/*" hidden onChange={(ev) => ev.target.files?.[0] && upload(ev.target.files[0])} /></label>
            {e.audio && custom && <button className="linklike small" onClick={() => onChange({ audio: undefined })}>Remove</button>}
          </div>
          <span className="tiny muted">MP3 or M4A, under 50 MB. Only original or licensed recordings.</span>
        </div>
      )}
      <div className="f">Who sees it
        <div className="row" style={{ gap: 14, marginTop: 4 }}>
          <label className="small" style={{ display: "flex", gap: 4 }}><input type="radio" checked={!scoped} onChange={() => onChange({ scope: "all" })} />Every company with Thrive</label>
          <label className="small" style={{ display: "flex", gap: 4 }}><input type="radio" checked={scoped} onChange={() => onChange({ scope: cos.filter((c) => c.on).map((c) => c.id).slice(0, 1) })} />Only some companies</label>
        </div>
        {scoped && (
          <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 6 }}>
            {cos.map((c) => <label key={c.id} className="small" style={{ display: "flex", gap: 4 }}><input type="checkbox" checked={ids.includes(c.id)} onChange={(ev) => { const n = ev.target.checked ? [...ids, c.id] : ids.filter((x) => x !== c.id); onChange({ scope: n.length ? n : "all" }); }} />{c.name}{!c.on && <span className="muted"> (off)</span>}</label>)}
          </div>
        )}
      </div>
      {onDelete && <button className="linklike small" style={{ color: "var(--red)", marginTop: 12 }} onClick={onDelete}>Delete this one</button>}
    </div>
  );
}


function VoiceCard({ voiceId, onChange, dirty }: { voiceId?: string; onChange: (v: string | undefined) => void; dirty: boolean }) {
  const cur = voiceId || DEFAULT_VOICE;
  const known = VOICES.some((v) => v.id === cur);
  const [custom, setCustom] = useState(known ? "" : cur);
  const [msg, setMsg] = useState("");
  const sample = () => {
    if (dirty) return setMsg("Save first, then play the sample.");
    setMsg("Loading…");
    const a = new Audio(`/api/thrive/voice?k=c.find-calm.0&v=${cur}`);
    a.oncanplay = () => setMsg("");
    a.onerror = () => setMsg("Couldn't play it. Open the voice test below to see why.");
    void a.play().catch(() => setMsg("Couldn't play it. Open the voice test below to see why."));
  };
  return (
    <div className="card section">
      <h2 style={{ margin: 0 }}>Voice</h2>
      <p className="small muted" style={{ margin: "4px 0 10px" }}>The voice that guides Reset sessions, Move steps and quests, from ElevenLabs. Each line is made once and saved, so changing the voice re-makes lines the next time they play.</p>
      <div className="tva-voices">
        {VOICES.map((v) => (
          <label key={v.id} className={`tva-voice ${cur === v.id ? "on" : ""}`}>
            <input type="radio" name="voice" checked={cur === v.id} onChange={() => onChange(v.id === DEFAULT_VOICE ? undefined : v.id)} />
            <b>{v.name}</b><span>{v.line}</span>
          </label>
        ))}
      </div>
      <label className="f" style={{ marginTop: 10 }}>Or paste any ElevenLabs voice ID (Voices, then the voice&apos;s menu, then Copy voice ID)
        <input className="f" value={custom} placeholder="e.g. 21m00Tcm4TlvDq8ikWAM" onChange={(e) => { const v = e.target.value.trim(); setCustom(v); if (/^[A-Za-z0-9]{10,40}$/.test(v)) onChange(v); }} />
      </label>
      <div className="row" style={{ gap: 10, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
        <button className="btn sm" onClick={sample}>Play a sample</button>
        <a className="linklike small" href="/api/thrive/voice?check=test" target="_blank" rel="noreferrer">Run the voice test</a>
        {msg && <span className="small muted">{msg}</span>}
      </div>
    </div>
  );
}

/** The financial coach for Thrive Financially (and The Pause): booking link, YouTube, Tips videos. One for every company. */
const PAUSE_DEMO_KEY = "alza-demo-pause-v1";
function CoachCard({ toast }: { toast: (s: string) => void }) {
  const [partner, setPartner] = useState<PausePartner | null>(null);
  const [vidText, setVidText] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!LIVE) {
      let p = DEFAULT_PARTNER;
      try { const d = JSON.parse(localStorage.getItem(PAUSE_DEMO_KEY) ?? "null"); if (d?.partner) p = cleanPartner(d.partner); } catch {}
      setPartner(p);
      return;
    }
    (async () => {
      try {
        const r = await fetch("/api/pause", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify({ action: "list" }) });
        const j = (await r.json()) as { ok: boolean; partner?: PausePartner };
        setPartner(j.ok && j.partner ? j.partner : DEFAULT_PARTNER);
      } catch { setPartner(DEFAULT_PARTNER); }
    })();
  }, []);
  if (!partner) return <div className="card section small muted">Loading…</div>;
  const edit = (p: Partial<PausePartner>) => { setPartner({ ...partner, ...p }); setDirty(true); };
  const save = async () => {
    setBusy(true);
    if (!LIVE) {
      try { const d = JSON.parse(localStorage.getItem(PAUSE_DEMO_KEY) ?? "null") ?? {}; localStorage.setItem(PAUSE_DEMO_KEY, JSON.stringify({ ...d, partner })); } catch {}
      setVidText(null); setDirty(false); toast("Saved");
    } else {
      try {
        const r = await fetch("/api/pause", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify({ action: "partner", partner }) });
        const j = (await r.json()) as { ok: boolean; partner?: PausePartner };
        if (j.ok && j.partner) { setPartner(j.partner); setVidText(null); setDirty(false); toast("Saved. It's live in every company's Thrive."); } else toast("Didn't save. Try again.");
      } catch { toast("Didn't save. Try again."); }
    }
    setBusy(false);
  };
  const n = (partner.videos ?? []).length;
  const who = partner.name || "the coach";
  return (
    <div className="card section">
      <div className="row" style={{ alignItems: "center", gap: 10 }}>
        <h2 className="grow" style={{ margin: 0 }}>Financial coach</h2>
        <a className="btn ghost sm" href="/thrive/demo#money" target="_blank" rel="noreferrer">Preview</a>
        <button className="btn primary sm" onClick={save} disabled={!dirty || busy}>{busy ? "Saving…" : dirty ? "Save" : "Saved"}</button>
      </div>
      <p className="small muted" style={{ margin: "4px 0 10px" }}>Shows under Thrive Financially for every company with Thrive on (and in The Pause). Employees book directly, so no one at the company sees who booked. Until there&apos;s a booking link, it says booking opens soon.</p>
      <div className="two">
        <label className="f">Name<input className="f" value={partner.name} onChange={(e) => edit({ name: e.target.value })} /></label>
        <label className="f">Firm<input className="f" value={partner.firm} onChange={(e) => edit({ firm: e.target.value })} /></label>
      </div>
      <label className="f">Booking link (https://…)<input className="f" value={partner.url} placeholder="e.g. https://calendly.com/…" onChange={(e) => edit({ url: e.target.value })} /></label>
      <label className="f">YouTube channel (optional)<input className="f" value={partner.youtube ?? ""} placeholder="https://www.youtube.com/@…" onChange={(e) => edit({ youtube: e.target.value })} /></label>
      <p className="tiny muted" style={{ margin: "4px 0 10px" }}>Shows as &quot;More from {who} on YouTube&quot;.</p>
      <label className="f">Tips from {who} <span className="tiny muted">(up to 8 videos, one per line: a YouTube link or the embed code)</span>
        <textarea className="f" rows={5} value={vidText ?? (partner.videos ?? []).map((id) => `https://youtu.be/${id}`).join("\n")} placeholder={"https://youtu.be/…\n<iframe … src=\"https://www.youtube.com/embed/…\"></iframe>"} onChange={(e) => { setVidText(e.target.value); edit({ videos: cleanVideos(e.target.value) }); }} />
      </label>
      <p className="tiny muted" style={{ margin: "4px 0 0" }}>{n ? `${n} video${n === 1 ? "" : "s"} found. They play right inside Thrive, first one first.` : "Shorter is better. Employees tap a video and it plays inside Thrive."}</p>
    </div>
  );
}

/** The poster frame: a still from about a second in, made in the browser. */
async function posterOf(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    await new Promise((res) => { v.onloadeddata = res; v.onerror = res; setTimeout(res, 10000); });
    if (!v.videoWidth) return null;
    v.currentTime = Math.min(1.5, (v.duration || 3) / 3);
    await new Promise((res) => { v.onseeked = res; setTimeout(res, 5000); });
    const w = Math.min(1280, v.videoWidth);
    const h = Math.round((w * v.videoHeight) / v.videoWidth);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d")?.drawImage(v, 0, 0, w, h);
    return await new Promise<Blob | null>((res) => c.toBlob((b) => res(b), "image/jpeg", 0.82));
  } finally { URL.revokeObjectURL(url); }
}

/** Scene videos for breathing and Reset sessions. One clip per scene, for every company. */
function ScenesCard({ scenes, onSaved, toast }: { scenes: NonNullable<ThriveSettings["scenes"]>; onSaved: (s: NonNullable<ThriveSettings["scenes"]>) => void; toast: (s: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const put = async (id: SceneId, kind: "video" | "poster", body: Blob, type: string) => {
    const r = await api<{ ok: boolean; path: string; url: string }>({ action: "sceneUpload", id, kind });
    if (!r?.ok) return null;
    const res = await fetch(r.url, { method: "PUT", headers: { "Content-Type": type }, body }).catch(() => null);
    return res?.ok ? r.path : null;
  };
  const upload = async (id: SceneId, file: File) => {
    if (!LIVE) return toast("Uploads work on the live Hub");
    if (!/^video\/(mp4|webm|quicktime)$/.test(file.type)) return toast("Use an MP4 video");
    if (file.size > 50 * 1024 * 1024) return toast("Keep it under 50 MB. On Pexels, pick the HD (1280 x 720) size.");
    setBusy(id);
    const poster = await posterOf(file);
    const v = await put(id, "video", file, file.type);
    const p = poster ? await put(id, "poster", poster, "image/jpeg") : null;
    if (!v) { setBusy(null); return toast("Upload didn't finish. Try again."); }
    const r = await api<{ ok: boolean; scenes: NonNullable<ThriveSettings["scenes"]> }>({ action: "sceneSave", id, v, p: p ?? undefined });
    setBusy(null);
    if (!r?.ok) return toast("Didn't save. Try again.");
    onSaved(r.scenes);
    toast(poster ? "Scene added. It shows in Thrive within a few minutes." : "Scene added, but this browser couldn't make a preview frame. Try Chrome if the thumbnail looks blank.");
  };
  const remove = async (id: SceneId) => {
    setBusy(id);
    const r = await api<{ ok: boolean; scenes: NonNullable<ThriveSettings["scenes"]> }>({ action: "sceneRemove", id });
    setBusy(null);
    if (r?.ok) { onSaved(r.scenes); toast("Removed"); } else toast("Didn't remove. Try again.");
  };
  const have = Object.keys(scenes).length;
  return (
    <div className="card section">
      <h2 style={{ margin: 0 }}>Scenes</h2>
      <p className="small muted" style={{ margin: "4px 0 6px" }}>
        Short nature videos people can rest their eyes on while they breathe or do a Reset. Each one brings its matching nature sound. A scene only appears in Thrive once it has a video, so add as many or as few as you like ({have} of {SCENES.length} so far).
      </p>
      <p className="tiny muted" style={{ margin: "0 0 12px" }}>
        Pexels clips are free to use here, no credit needed. Pick a slow, calm clip with no people or logos, choose the HD 1280 x 720 download, and upload the MP4. 10 to 30 seconds is plenty: it loops.
      </p>
      <div className="th-scene-grid">
        {SCENES.map((sc) => {
          const f = scenes[sc.id];
          return (
            <div key={sc.id} className={`th-scene ${f ? "on" : ""}`}>
              <div className="th-scene-pic">
                {f?.p && LIVE ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/thrive/scene?id=${sc.id}&k=p&t=${encodeURIComponent(f.at)}`} alt="" />
                ) : <span>{f ? "Video added" : "No video yet"}</span>}
              </div>
              <b>{sc.name}</b>
              <span className="tiny muted">{sc.nature ? `Plays with ${sc.nature === "stream" ? "the stream" : sc.nature === "ocean" ? "ocean waves" : sc.nature} sound` : "Plays with the music only"}</span>
              <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <label className="btn sm">
                  {busy === sc.id ? "Uploading…" : f ? "Replace" : "Upload video"}
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" hidden disabled={!!busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(sc.id, file); }} />
                </label>
                <a className="small" href={`https://www.pexels.com/search/videos/${encodeURIComponent(sc.find)}/`} target="_blank" rel="noreferrer">Find one on Pexels ↗</a>
                {f && <button className="linklike small" disabled={!!busy} onClick={() => void remove(sc.id)}>Remove</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Running tips on the 5K and half marathon goals. One tip shows per plan week, in order; the rest fold under it. */
function RunCoachCard({ rc, onChange }: { rc: RunCoach; onChange: (rc: RunCoach) => void }) {
  const [tipText, setTipText] = useState<string | null>(null);
  const [vidText, setVidText] = useState<string | null>(null);
  return (
    <div className="card section">
      <h2 style={{ margin: 0 }}>Running coach</h2>
      <p className="small muted" style={{ margin: "4px 0 10px" }}>Shows on the 5K and half marathon goals at every level. Runners see one tip a week, in the order below, and can open the rest. Save at the top when you&apos;re done.</p>
      <div className="two">
        <label className="f">Name<input className="f" value={rc.name} maxLength={40} onChange={(e) => onChange({ ...rc, name: e.target.value })} /></label>
        <label className="f">Title (optional)<input className="f" value={rc.line} maxLength={60} placeholder="e.g. Running coach, RRCA certified" onChange={(e) => onChange({ ...rc, line: e.target.value })} /></label>
      </div>
      <label className="f">Tips <span className="tiny muted">(one per line, up to 40)</span>
        <textarea className="f" rows={12} value={tipText ?? rc.tips.join("\n")} onChange={(e) => { setTipText(e.target.value); onChange({ ...rc, tips: e.target.value.split("\n").map((t) => t.trim()).filter(Boolean).slice(0, 40) }); }} />
      </label>
      <label className="f">Videos <span className="tiny muted">(optional, up to 8: a YouTube link or the embed code, one per line)</span>
        <textarea className="f" rows={3} value={vidText ?? rc.videos.map((id) => `https://youtu.be/${id}`).join("\n")} onChange={(e) => { setVidText(e.target.value); onChange({ ...rc, videos: cleanVideos(e.target.value) }); }} />
      </label>
      <p className="tiny muted" style={{ margin: "4px 0 0" }}>These tips carry the coach&apos;s name, so have them read the list before it goes out.</p>
    </div>
  );
}
