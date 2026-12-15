// The manager's Action Center: one list, fed by every module that needs something from this person.
// Built from the records each module already keeps, so an item closes itself when the real work is done
// (the review is shared, the step is checked off, the candidate has a yes or no). Each item has a stable id
// made from its source record, so the same thing never shows twice.
// Only things the manager must do belong here. Recognition, check-ins and wellness are suggestions, not tasks.

import type { Action } from "./data";
import type { Candidate, Role } from "./modules";
import type { Hire } from "./hires";
import { stageOf, type PerformSettings, type Review } from "./perform";

export type MgrSource = "Reviews" | "Onboarding" | "Projects" | "Hiring" | "Approval" | "HR request";
export type MgrPriority = "overdue" | "soon" | "upcoming" | "done";
export interface MgrAction {
  id: string; // source:record, stable
  source: MgrSource;
  title: string;
  meta: string;
  employee?: string; // the person it's about, when there is one
  owner: string; // who has to act (email, lowercase)
  created?: string; // yyyy-mm-dd
  due?: string; // yyyy-mm-dd
  priority: MgrPriority;
  status: "open" | "done";
  doneAt?: string;
  href: string;
  button: string;
}

export interface MgrInput {
  clientId: string;
  me: { name: string; email: string };
  today: string; // yyyy-mm-dd, local
  actions: Action[];
  reviews?: Review[];
  perform?: PerformSettings;
  roles: Role[];
  candidates: Candidate[];
  hires: Hire[];
  hireTasks: (h: Hire) => Action[];
}

const addDays = (d: string, n: number) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
export const SOON_DAYS = 7;
export function priorityOf(due: string | undefined, today: string): MgrPriority {
  if (!due) return "upcoming";
  if (due < today) return "overdue";
  if (due <= addDays(today, SOON_DAYS)) return "soon";
  return "upcoming";
}
const first = (n: string) => (n || "").trim().split(/\s+/)[0] || n;
const same = (a?: string, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

export function managerActions(i: MgrInput): { open: MgrAction[]; done: MgrAction[] } {
  const base = `/c/${i.clientId}`;
  const email = i.me.email.toLowerCase();
  const out = new Map<string, MgrAction>();
  const put = (a: Omit<MgrAction, "priority" | "owner"> & { owner?: string }) => {
    if (out.has(a.id)) return; // the same record, seen twice
    out.set(a.id, { ...a, owner: a.owner ?? email, priority: a.status === "done" ? "done" : priorityOf(a.due, i.today) });
  };
  const since = addDays(i.today, -30);

  // ---- tasks assigned to this person (projects, onboarding steps, approvals, requests from HR)
  const hireOf = new Map<string, Hire>();
  for (const h of i.hires.filter((h) => h.clientId === i.clientId)) for (const t of i.hireTasks(h)) hireOf.set(t.id, h);
  for (const a of i.actions) {
    if (a.clientId !== i.clientId || a.side !== "client" || !same(a.owner.name, i.me.name)) continue;
    const done = a.status === "completed";
    if (done && (a.completedAt ?? "").slice(0, 10) < since) continue;
    const h = hireOf.get(a.id);
    const steps = a.subtasks?.length ? `${a.subtasks.filter((x) => x.done).length} of ${a.subtasks.length} steps` : "";
    const source: MgrSource = h ? "Onboarding" : a.projectId ? "Projects" : a.kind === "approval" ? "Approval" : "HR request";
    put({
      id: `task:${a.id}`, source, title: a.title,
      meta: [h ? `${h.name}${h.startDate ? ` · starts ${md(h.startDate)}` : ""}` : "", steps || (a.kind === "approval" ? "Needs your OK" : a.kind === "document" ? "A document for HR" : a.kind === "information" ? "Information for HR" : "")].filter(Boolean).join(" · "),
      employee: h?.name, created: a.history[0]?.at?.slice(0, 10), due: a.due, status: done ? "done" : "open", doneAt: a.completedAt?.slice(0, 10),
      href: `${base}/a/${a.id}`, button: a.kind === "approval" ? "Review" : "Open",
    });
  }

  // ---- reviews this person writes: open ones due within 3 weeks (or late), and ones finished in the last 30 days
  if (i.reviews && i.perform) {
    const horizon = addDays(i.today, 21);
    for (const r of i.reviews) {
      if ((r.managerEmail || "").toLowerCase() !== email) continue;
      const st = stageOf(r, i.perform, i.today);
      const f = first(r.name);
      if (st === "done") {
        const when = (r.share?.ackAt || r.share?.deliveredAt || r.share?.at || "").slice(0, 10);
        if (when && when >= since) put({ id: `review:${r.id}`, source: "Reviews", title: `${f}'s review`, meta: r.name, employee: r.name, due: r.due, status: "done", doneAt: when, href: `${base}/reviews/${r.id}`, button: "View" });
        continue;
      }
      if (st === "cancelled" || st === "waiting") continue; // waiting = the employee's turn to sign off
      if (st === "not_started" && r.due > horizon) continue; // shows in the briefing until it's close
      put({
        id: `review:${r.id}`, source: "Reviews",
        title: st === "overdue" ? `${f}'s review is past due` : st === "ready" ? `Share ${f}'s review` : st === "in_progress" ? `Finish ${f}'s review` : `Write ${f}'s review`,
        meta: `${r.name}${r.self?.doneAt ? " · self-review is in" : ""}`,
        employee: r.name, due: r.due, status: "open", href: `${base}/reviews/${r.id}`, button: st === "not_started" ? "Start" : st === "ready" ? "Share" : "Continue",
      });
    }
  }

  // ---- hiring: candidates waiting on this person's yes or no
  for (const role of i.roles.filter((r) => r.clientId === i.clientId && (same(r.hiringManager?.email, email) || same(r.hiringManager?.name, i.me.name)))) {
    const waiting = i.candidates.filter((c) => c.roleId === role.id && !c.hidden && !c.cleared && !c.decision);
    if (waiting.length) {
      const oldest = waiting.map((c) => (c.sentAt || i.today).slice(0, 10)).sort()[0];
      put({ id: `hiring:${role.id}`, source: "Hiring", title: waiting.length === 1 ? `Give feedback on ${waiting[0].name}` : `Give feedback on ${waiting.length} candidates`, meta: role.title, created: oldest, due: addDays(oldest, 3), status: "open", href: `${base}/recruiting`, button: "Review" });
    }
    const decided = i.candidates.filter((c) => c.roleId === role.id && c.decision && (c.decidedAt || c.feedbackAt || "").slice(0, 10) >= since);
    if (decided.length && !waiting.length) {
      const when = decided.map((c) => (c.decidedAt || c.feedbackAt || "").slice(0, 10)).sort().slice(-1)[0];
      put({ id: `hiring:${role.id}`, source: "Hiring", title: `Feedback on ${role.title} candidates`, meta: `${decided.length} decided`, status: "done", doneAt: when, href: `${base}/recruiting`, button: "View" });
    }
  }

  const all = [...out.values()];
  const rank = { overdue: 0, soon: 1, upcoming: 2, done: 3 } as const;
  const open = all.filter((a) => a.status === "open").sort((a, b) => rank[a.priority] - rank[b.priority] || (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const done = all.filter((a) => a.status === "done").sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));
  return { open, done };
}

export const md = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
export function dueText(a: MgrAction, today: string) {
  if (a.status === "done") return a.doneAt ? `Done ${md(a.doneAt).replace(/^\w+, /, "")}` : "Done";
  if (!a.due) return "";
  const days = Math.round((new Date(`${a.due}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 864e5);
  if (days < 0) return days === -1 ? "1 day late" : `${-days} days late`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due ${md(a.due)}`;
}
