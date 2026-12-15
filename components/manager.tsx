"use client";

// The manager experience: Home is a briefing, Actions is the one list of what needs them, Tools holds the rest.
// Everything shown comes from real records. Nothing is inferred about people, and empty sections hide.

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { ownsOpenWork } from "@/lib/data";
import { canSee, type ModuleKey } from "@/lib/modules";
import { useHub, LogSheet, personHref, useShoutHref } from "@/components/hub";
import { useDemo } from "@/components/perform";
import { performApi, type ListData } from "@/lib/performclient";
import { performFor, stageOf } from "@/lib/perform";
import { trainingApi, type ListData as TrainingList } from "@/lib/complianceclient";
import { stageOf as trainingStage } from "@/lib/compliance";
import { hireTasks } from "@/components/hires";
import { celebrations } from "@/lib/recognition";
import { weekItems, type TeamLog, type TeamMember } from "@/lib/team";
import { hasPractice } from "@/lib/practice";
import { loadNewsletters, type Newsletter } from "@/lib/newsletters";
import { dueText, managerActions, md, type MgrAction } from "@/lib/mgractions";

const isoLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const plus = (d: string, n: number) => isoLocal(new Date(new Date(`${d}T12:00:00`).getTime() + n * 864e5));
const firstOf = (n?: string) => (n || "").trim().split(/\s+/)[0] || "";

/** Is this person getting the manager experience? Client users with manager access. */
export function useIsManagerView() {
  const { viewer, me } = useStore();
  return viewer?.kind === "client" && me?.access === "manager";
}

// ---------------------------------------------------------------- data

export function useManagerData(clientId: string) {
  const s = useStore();
  const { me, actions, roles, candidates, hires, config, people, resources, clients } = s;
  const h = useHub(clientId);
  const cfg = config[clientId];
  const demo = useDemo(clientId);
  const today = isoLocal();
  const [rv, setRv] = useState<ListData | null>(null);
  const [rvDone, setRvDone] = useState(!cfg?.modules.perform);
  const [tr, setTr] = useState<TrainingList | null>(null);
  const [minute, setMinute] = useState<Newsletter | null>(null);
  const demoClients = useMemo(() => clients.map((c) => ({ id: c.id, name: c.name, accent: c.accent })), [clients]);

  useEffect(() => {
    if (!cfg?.modules.perform) { setRvDone(true); return; }
    performApi(clientId, { action: "list" }, demo).then((r) => r.ok && setRv(r as ListData)).catch(() => undefined).finally(() => setRvDone(true));
  }, [clientId, cfg?.modules.perform]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!cfg?.modules.compliance || !me?.email) return;
    trainingApi(clientId, { action: "list" }, { people, me: { email: me.email, admin: false } }).then((r) => r.ok && setTr(r as TrainingList)).catch(() => undefined);
  }, [clientId, cfg?.modules.compliance, me?.email]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    loadNewsletters({ clientId, light: true, demoClients }).then((r) => setMinute(r.list.filter((n) => n.inLibrary && n.kind === "manager-minute").sort((a, b) => b.month.localeCompare(a.month))[0] ?? null)).catch(() => undefined);
  }, [clientId, demoClients]);

  const name = me?.name ?? "";
  const email = (me?.email ?? "").toLowerCase();
  const myHires = hires.filter((x) => x.clientId === clientId && !x.outcome && !!name && (x.managerName || "").trim().toLowerCase() === name.trim().toLowerCase());
  const list = managerActions({
    clientId, me: { name, email }, today, actions, roles, candidates, hires,
    hireTasks: (x) => hireTasks(x, actions),
    reviews: rv?.reviews, perform: rv ? performFor(rv.settings) : undefined,
  });

  // ---- team numbers
  const team = h.team;
  const ps = performFor(rv?.settings);
  const reviewsSoon = (rv?.reviews ?? []).filter((r) => (r.managerEmail || "").toLowerCase() === email && ["not_started", "in_progress", "overdue", "ready"].includes(stageOf(r, ps, today)) && r.due <= plus(today, 45));
  const onboarding = myHires.filter((x) => x.status !== "Started" || (!!x.startDate && x.startDate >= plus(today, -90)));
  const moments = celebrations(team.map((p) => ({ ...p, active: p.active !== false })), new Date(), 30).filter((c) => c.days >= 0).sort((a, b) => a.days - b.days);
  let trainingLate = 0;
  if (tr) {
    const ids = new Set(team.map((p) => p.id));
    const latest = new Map<string, TrainingList["records"][number]>();
    for (const r of tr.records.filter((x) => x.status !== "cancelled" && ids.has(x.personId))) { const k = `${r.personId}|${r.courseId}`; const c = latest.get(k); if (!c || ["assigned", "sentback", "submitted"].includes(r.status) || (r.completedAt ?? "") > (c.completedAt ?? "")) latest.set(k, r); }
    trainingLate = [...latest.values()].filter((r) => trainingStage(r, tr.today) === "late").length;
  }
  const base = `/c/${clientId}`;
  const stats = [
    { n: team.length, label: team.length === 1 ? "Direct report" : "Direct reports", href: `${base}/hub/team`, always: true },
    { n: onboarding.length, label: "Onboarding", href: `${base}/hires` },
    { n: reviewsSoon.length, label: reviewsSoon.length === 1 ? "Review coming up" : "Reviews coming up", href: `${base}/reviews` },
    { n: moments.length, label: moments.length === 1 ? "Milestone this month" : "Milestones this month", href: cfg?.modules.recognition ? `${base}/recognition` : `${base}/hub/team` },
    { n: trainingLate, label: "Late on training", href: `${base}/training/required`, warn: true },
  ].filter((x) => x.n > 0 || (x.always && team.length > 0));

  // ---- weekly briefing: what's happening, never a repeat of an open action
  const inActions = new Set(list.open.map((a) => `${a.source}|${(a.employee || "").toLowerCase()}`));
  const brief: { key: string; icon: string; text: string; when: string; href?: string; at?: number }[] = [];
  for (const m of moments.filter((m) => m.days <= 7)) {
    const what = m.kind === "birthday" ? "birthday" : m.kind === "anniversary" ? `${m.years}-year anniversary` : "first day";
    brief.push({ key: `m-${m.kind}-${m.personId}`, icon: m.kind === "anniversary" ? String(m.years) : m.kind === "birthday" ? "★" : "→", text: `${m.name}'s ${what}${m.days === 0 ? " is today" : ""}`, when: m.days === 0 ? "Today" : m.days === 1 ? "Tomorrow" : md(plus(today, m.days)), at: m.days });
  }
  for (const x of myHires.filter((x) => x.startDate && x.startDate >= today && x.startDate <= plus(today, 21))) {
    if (inActions.has(`Onboarding|${(x.name || "").toLowerCase()}`)) continue;
    const open = hireTasks(x, actions).filter((a) => a.status !== "completed").length;
    brief.push({ key: `h-${x.id}`, icon: "→", text: `${x.name} starts ${md(x.startDate)}.${open ? ` ${open} onboarding step${open === 1 ? " is" : "s are"} still open with HR.` : " Onboarding is on track."}`, when: md(x.startDate).replace(/^\w+, /, ""), href: `${base}/hires/${x.id}`, at: Math.round((new Date(`${x.startDate}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 864e5) - 0.5 });
  }
  const later = (rv?.reviews ?? []).filter((r) => (r.managerEmail || "").toLowerCase() === email && stageOf(r, ps, today) === "not_started" && r.due > plus(today, 21) && r.due <= plus(today, 60));
  if (later.length) brief.push({ key: "rv-later", icon: "✎", text: `${later.length === 1 ? `${firstOf(later[0].name)}'s review comes` : `${later.length} reviews come`} due by ${md(later.map((r) => r.due).sort().slice(-1)[0])}. They'll move to your actions three weeks out.`, when: "Coming up", href: `${base}/reviews` });
  if (trainingLate) brief.push({ key: "tr", icon: "!", text: `${trainingLate} required training${trainingLate === 1 ? " is" : "s are"} late on your team.`, when: "This week", href: `${base}/training/required` });
  const restMoments = moments.filter((m) => m.days > 7).length;
  if (restMoments) brief.push({ key: "m-more", icon: "★", text: `${restMoments} more birthday${restMoments === 1 ? "" : "s"} and anniversaries later this month.`, when: "This month", href: cfg?.modules.recognition ? `${base}/recognition` : undefined });
  // dated items in date order (a start date before a birthday on the same day), then the rest
  brief.sort((a, b) => (a.at ?? 999) - (b.at ?? 999));
  if (minute) brief.push({ key: "mm", icon: "✉", text: `Manager Minute: ${minute.subject.replace(/^Manager Minute:\s*/i, "").replace(/\s*\|.*$/, "")}`, when: "2 min read", href: `${base}/newsletters` });

  // ---- manager moments: gentle ideas, never tasks
  const items = weekItems(team, h.logs);
  const practice = cfg?.modules.training ? resources.find((r) => hasPractice(r) && r.shares.some((x) => x.clientId === clientId)) : undefined;

  return { h, cfg, today, loading: !rvDone, list, stats, brief, items, moments, practice, team, me, base, roles, myHires, ownsProjects: ownsOpenWork(actions, clientId, me?.name) };
}

// ---------------------------------------------------------------- tools

type ToolKey = "team" | "perf" | "onb" | "rec" | "well" | "proj" | "ask" | "res" | "learn" | "train" | "req" | "news" | "pause" | "files" | "hire" | "leave";
const ICON: Record<ToolKey, string> = {
  team: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.8.3 5 2.6 5 5.8"/>',
  perf: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
  onb: '<path d="M5 21V4h9l1 2h4v9h-7l-1-2H5"/>',
  rec: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z"/>',
  well: '<path d="M12 21s-7-4.4-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z"/>',
  proj: '<path d="M4 6h16M4 12h10M4 18h13"/>',
  ask: '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 9.5a2 2 0 1 1 2.5 1.9c-.5.2-.5.6-.5 1.1"/>',
  res: '<path d="M5 4h10l4 4v12H5z"/><path d="M14 4v5h5"/>',
  learn: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M7 9v5c0 1.7 2.2 3 5 3s5-1.3 5-3V9"/>',
  train: '<circle cx="12" cy="12" r="8"/><path d="M10 9l5 3-5 3z"/>',
  req: '<path d="M9 4h6v3H9z"/><path d="M7 5H5v15h14V5h-2"/><path d="M9 13l2 2 4-4"/>',
  news: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
  pause: '<circle cx="12" cy="12" r="8"/><path d="M10 9v6M14 9v6"/>',
  files: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M5 20h14"/>',
  hire: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  leave: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
};
export const ToolIcon = ({ k }: { k: ToolKey }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON[k] }} />;

export type Tool = { k: ToolKey; label: string; href: string; match?: string[] };
/** Every tool this manager can open, in a sensible order. Follows the company's modules and their access. */
export function useManagerTools(clientId: string): Tool[] {
  const { config, me, actions, people } = useStore();
  const cfg = config[clientId];
  const access = me?.access;
  const base = `/c/${clientId}`;
  const mod = (k: ModuleKey) => !!cfg?.modules[k] && canSee(access, k);
  const leads = !!me?.email && people.some((p) => p.clientId === clientId && p.active && p.managerEmail.toLowerCase() === me.email.toLowerCase());
  const training = !!cfg?.modules.training;
  const t: (Tool | false)[] = [
    leads && { k: "team", label: "My Team", href: `${base}/hub/team`, match: [`${base}/hub/team`, `${base}/hub/p/`] },
    !!cfg?.modules.perform && { k: "perf", label: "Performance", href: `${base}/reviews`, match: [`${base}/reviews`] },
    mod("hires") && { k: "onb", label: "Onboarding", href: `${base}/hires`, match: [`${base}/hires`] },
    mod("recruiting") && { k: "hire", label: "Hiring", href: `${base}/recruiting`, match: [`${base}/recruiting`] },
    !!cfg?.modules.recognition && { k: "rec", label: cfg?.modules.thrive ? "Thrive Together" : "Recognition", href: `${base}/recognition`, match: [`${base}/recognition`] },
    !!cfg?.modules.thrive && { k: "well", label: "Thrive", href: `${base}/thrive`, match: [`${base}/thrive`, `${base}/pause`] },
    ownsOpenWork(actions, clientId, me?.name) && { k: "proj", label: "Projects", href: `${base}/projects`, match: [`${base}/projects`] },
    cfg?.askHr !== false && { k: "ask", label: "Ask HR", href: `${base}/hub/ask`, match: [`${base}/hub/ask`] },
    mod("resources") && { k: "res", label: "Resources", href: `${base}/resources`, match: [`${base}/resources`] },
    { k: "learn", label: training ? "Toolkit" : "Learn", href: `${base}/hub/library`, match: [`${base}/hub/library`, ...(training ? [] : [`${base}/hub/learn`, `${base}/hub/view`])] },
    training && { k: "train", label: "Trainings", href: `${base}/training`, match: [`${base}/hub/learn`, `${base}/hub/view`] },
    !!cfg?.modules.compliance && { k: "req", label: "Required training", href: `${base}/training/required`, match: [`${base}/training/required`] },
    { k: "news", label: "Newsletters", href: `${base}/newsletters`, match: [`${base}/newsletters`] },
    !cfg?.modules.thrive && { k: "pause", label: "The Pause", href: `${base}/pause`, match: [`${base}/pause`] },
    { k: "files", label: "Send files", href: `${base}/share`, match: [`${base}/share`] },
  ];
  return t.filter(Boolean) as Tool[];
}

export function ToolsGrid({ tools, compact }: { tools: Tool[]; compact?: boolean }) {
  return (
    <div className={`mg-tools ${compact ? "compact" : ""}`}>
      {tools.map((t) => (
        <Link key={t.href + t.label} href={t.href} className="mg-tool"><ToolIcon k={t.k} /><span>{t.label}</span></Link>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- pieces

export function ActionRow({ a, today }: { a: MgrAction; today: string }) {
  const tone = a.priority === "overdue" ? "red" : a.priority === "soon" ? "amber" : a.priority === "done" ? "green" : "";
  return (
    <div className={`mg-row ${tone}`}>
      <span className="mg-bar" aria-hidden="true" />
      <Link href={a.href} className="mg-row-t">
        <b>{a.title}</b>
        {a.meta && <span>{a.meta}</span>}
      </Link>
      <span className="mg-src">{a.source}</span>
      <span className="mg-due">{dueText(a, today)}</span>
      {a.status === "open" ? <Link href={a.href} className="mg-go">{a.button}</Link> : <span className="mg-ok" aria-label="Completed">✓</span>}
    </div>
  );
}

function hello() {
  const h = new Date().getHours();
  return h < 5 ? "Hi" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
const nWord = (n: number) => ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][n] ?? String(n);

// ---------------------------------------------------------------- Home

export function ManagerHome({ clientId }: { clientId: string }) {
  const d = useManagerData(clientId);
  const tools = useManagerTools(clientId);
  const shout = useShoutHref(clientId);
  const [log, setLog] = useState<{ kind: TeamLog["kind"]; person?: TeamMember } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [briefAll, setBriefAll] = useState(false);
  const [toolsOpen, setToolsOpen] = useState<boolean | null>(null);
  const first = firstOf(d.me?.name);
  const open = d.list.open;
  const thisWeek = open.filter((a) => a.priority !== "upcoming");
  const late = open.filter((a) => a.priority === "overdue").length;
  const shown = open.slice(0, 5);
  const nowLine = d.loading && !open.length ? "Pulling together your week…"
    : thisWeek.length ? `${nWord(thisWeek.length)} thing${thisWeek.length === 1 ? " needs" : "s need"} you this week.${late ? ` ${late === 1 ? "One is" : `${nWord(late)} are`} late.` : ""}`
    : open.length ? `Nothing is due this week. ${nWord(open.length)} thing${open.length === 1 ? " is" : "s are"} coming up.`
    : "You're all caught up. Here's what's coming up.";

  // gentle ideas, rotated by day; "Another idea" moves on
  const ideas = useMemo(() => {
    const out: { key: string; text: string; cta?: { label: string; href?: string; onClick?: () => void } }[] = [];
    const byId = (id?: string) => d.team.find((p) => p.id === id);
    for (const it of d.items.filter((x) => x.kind === "checkin").slice(0, 3)) {
      const p = byId(it.personId);
      if (p) out.push({ key: `ci-${p.id}`, text: `${it.why || `${firstOf(p.name)} is due for a check-in`}. Ten minutes over coffee goes a long way.`, cta: { label: "Log a check-in", onClick: () => setLog({ kind: "checkin", person: p }) } });
    }
    for (const m of d.moments.filter((m) => m.days <= 7 && m.kind !== "new").slice(0, 2)) {
      const p = byId(m.personId);
      if (p && shout) out.push({ key: `mo-${m.kind}-${p.id}`, text: `${m.name}'s ${m.kind === "anniversary" ? `${m.years}-year anniversary` : "birthday"} is ${m.days === 0 ? "today" : m.days === 1 ? "tomorrow" : "this week"}. A two-line shoutout means more than you'd think.`, cta: { label: "Send a shoutout", href: shout(p) } });
    }
    for (const it of d.items.filter((x) => x.kind === "recognize").slice(0, 2)) {
      const p = byId(it.personId);
      if (p && shout) out.push({ key: `rc-${p.id}`, text: `When did ${firstOf(p.name)} last hear "nice work" from you? Say it out loud this week, or send a shoutout.`, cta: { label: "Send a shoutout", href: shout(p) } });
    }
    if (d.practice) out.push({ key: "practice", text: "Have a hard conversation coming up? Practice it first. Five minutes, no one watching.", cta: { label: "Practice it", href: `${d.base}/hub/learn/${d.practice.id}` } });
    out.push({ key: "q", text: "Ask your team one question this week: what's one thing that would make work easier? Then fix the easiest one." });
    out.push({ key: "growth", text: "Pick one person and ask what they want to learn next. Growth conversations don't need to wait for a review." });
    return out;
  }, [d.items, d.moments, d.team, d.practice, d.base, shout]);
  const start = Math.floor(Date.now() / 864e5) % Math.max(1, ideas.length);
  const [ideaN, setIdeaN] = useState(0);
  const idea = ideas[(start + ideaN) % Math.max(1, ideas.length)];
  const briefShown = briefAll ? d.brief : d.brief.slice(0, 4);
  const toolsIsOpen = toolsOpen ?? !open.length;

  return (
    <div className="mg">
      <div className="mg-hello">
        <span className="mg-date">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</span>
        <h1>{hello()}{first ? `, ${first}` : ""}.</h1>
        <p>{nowLine}</p>
      </div>

      {open.length > 0 ? (
        <section className="mg-att" aria-labelledby="mg-att-h" data-tour="mgr-attn">
          <div className="mg-att-h"><h2 id="mg-att-h">Your attention</h2><span>{open.length} open</span><Link href={`${d.base}/actions`}>All actions</Link></div>
          {shown.map((a) => <ActionRow key={a.id} a={a} today={d.today} />)}
          {open.length > shown.length && <Link className="mg-more" href={`${d.base}/actions`}>+ {open.length - shown.length} more</Link>}
        </section>
      ) : !d.loading ? (
        <section className="mg-calm" data-tour="mgr-attn">
          <span className="mg-calm-i" aria-hidden="true">✓</span>
          <div><h2>Nothing needs you right now.</h2><p>Your team is up to date. Enjoy it.</p></div>
        </section>
      ) : null}

      {d.stats.length > 0 && (
        <div className="mg-team" data-tour="mgr-team">
          {d.stats.map((x) => <Link key={x.label} href={x.href} className={x.warn ? "warn" : ""}><b>{x.n}</b><span>{x.label}</span></Link>)}
        </div>
      )}

      <div className={`mg-two ${d.brief.length ? "" : "solo"}`}>
        {d.brief.length > 0 && (
          <section className="mg-card mg-brief" data-tour="mgr-brief">
            <h2>Your weekly briefing</h2>
            <ul>
              {briefShown.map((b) => (
                <li key={b.key}>
                  <span className="mg-bi" aria-hidden="true">{b.icon}</span>
                  {b.href ? <Link href={b.href}>{b.text}</Link> : <span>{b.text}</span>}
                  <span className="mg-when">{b.when}</span>
                </li>
              ))}
            </ul>
            {d.brief.length > 4 && <button className="linklike small" onClick={() => setBriefAll(!briefAll)}>{briefAll ? "Show less" : `Show ${d.brief.length - 4} more`}</button>}
          </section>
        )}
        {idea && (
          <section className="mg-moment" aria-live="polite" data-tour="mgr-moment">
            <span className="mg-moment-k">Manager moment</span>
            <p>{idea.text}</p>
            <div className="mg-moment-r">
              {idea.cta && (idea.cta.href ? <Link className="mg-moment-b" href={idea.cta.href}>{idea.cta.label}</Link> : <button className="mg-moment-b" onClick={idea.cta.onClick}>{idea.cta.label}</button>)}
              {ideas.length > 1 && <button className="mg-moment-s" onClick={() => setIdeaN(ideaN + 1)}>Another idea</button>}
            </div>
          </section>
        )}
      </div>

      {tools.length > 0 && (
        <section className="mg-explore">
          <button className="mg-explore-h" aria-expanded={toolsIsOpen} onClick={() => setToolsOpen(!toolsIsOpen)}>
            <span>Explore your tools</span><span aria-hidden="true" className={`mg-chev ${toolsIsOpen ? "up" : ""}`}>⌄</span>
          </button>
          {toolsIsOpen && <ToolsGrid tools={tools} compact />}
        </section>
      )}

      {log && <LogSheet clientId={clientId} kind={log.kind} person={log.person} team={d.team} onClose={() => setLog(null)} onSaved={(m) => { setLog(null); setMsg(m); }} />}
      {msg && <MgrToast msg={msg} onDone={() => setMsg(null)} />}
    </div>
  );
}

function MgrToast({ msg, onDone }: { msg: string; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 2400); return () => clearTimeout(t); }, [onDone]);
  return <div className="toast">{msg}</div>;
}

// ---------------------------------------------------------------- Actions page

export function ManagerActions({ clientId }: { clientId: string }) {
  const d = useManagerData(clientId);
  const [tab, setTab] = useState<"open" | "done">("open");
  const [src, setSrc] = useState<string>("All");
  const pool = tab === "open" ? d.list.open : d.list.done;
  const sources = ["All", ...Array.from(new Set([...d.list.open, ...d.list.done].map((a) => a.source)))];
  const list = src === "All" ? pool : pool.filter((a) => a.source === src);
  const groups: [string, MgrAction[]][] = tab === "open"
    ? [["Overdue", list.filter((a) => a.priority === "overdue")], ["Due this week", list.filter((a) => a.priority === "soon")], ["Coming up", list.filter((a) => a.priority === "upcoming")]]
    : [["Last 30 days", list]];
  return (
    <div className="mg">
      <div className="mg-ah">
        <h1>Actions</h1>
        <div className="mg-seg" role="tablist">
          <button role="tab" aria-selected={tab === "open"} className={tab === "open" ? "on" : ""} onClick={() => setTab("open")}>Open · {d.list.open.length}</button>
          <button role="tab" aria-selected={tab === "done"} className={tab === "done" ? "on" : ""} onClick={() => setTab("done")}>Completed</button>
        </div>
      </div>
      {sources.length > 2 && (
        <div className="mg-filt">{sources.map((x) => <button key={x} className={src === x ? "on" : ""} aria-pressed={src === x} onClick={() => setSrc(x)}>{x}</button>)}</div>
      )}
      {list.length === 0 ? (
        d.loading ? <p className="small muted">Loading…</p> :
        <section className="mg-calm">
          <span className="mg-calm-i" aria-hidden="true">✓</span>
          <div>{tab === "open" ? <><h2>You&apos;re all caught up.</h2><p>Nothing needs you right now. New items land here on their own.</p></> : <><h2>Nothing finished in the last 30 days yet.</h2><p>Completed items show up here.</p></>}</div>
        </section>
      ) : (
        <section className="mg-att">
          {groups.filter(([, l]) => l.length).map(([label, l]) => (
            <div key={label}>
              <div className="mg-grp">{label}</div>
              {l.map((a) => <ActionRow key={a.id} a={a} today={d.today} />)}
            </div>
          ))}
        </section>
      )}
      <p className="tiny muted">Items leave this list on their own when the work is done, and stay under Completed for 30 days.</p>
    </div>
  );
}

// ---------------------------------------------------------------- Tools page

export function ManagerToolsPage({ clientId, extra }: { clientId: string; extra?: ReactNode }) {
  const tools = useManagerTools(clientId);
  return (
    <div className="mg">
      <div className="mg-ah"><h1>Tools</h1></div>
      <ToolsGrid tools={tools} />
      {extra}
    </div>
  );
}

export { personHref };
