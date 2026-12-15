// The 90-second guided demo on demo.alzapc.com: pick who you are, then five stops.
export type TourRole = "leader" | "manager" | "employee" | "story";
export interface TourStep { path: string; title: string; text: string; sel?: string; tryIt?: string; top?: boolean }

export const TOUR_ROLES: { id: TourRole; label: string; blurb: string }[] = [
  { id: "manager", label: "I manage a team", blurb: "Your team's week, shoutouts and reviews" },
  { id: "employee", label: "I'm an employee", blurb: "Your first day, the Team Wall and your review" },
];

const C = "/c/harborlight";
export const TOUR: Record<TourRole, TourStep[]> = {
  leader: [],
  manager: [
    { path: C, title: "What needs you", text: "Everything that needs you, from every part of the Hub, in one list. Red is late, amber is due soon.", sel: '[data-tour="mgr-attn"]', tryIt: "Tap a button on any item." },
    { path: C, title: "Your weekly briefing", text: "Birthdays, new starters and reviews coming up. What's happening, not more to-dos.", sel: '[data-tour="mgr-brief"]' },
    { path: C, title: "A manager moment", text: "One small idea for being a great manager this week, like a check-in or a shoutout.", sel: '[data-tour="mgr-moment"]', tryIt: "Tap Another idea." },
    { path: "/shout/demo", title: "Send a shoutout", text: "Pick a name, say why, send. It lands on the Team Wall and in their inbox.", tryIt: "Send one with any name. Watch the confetti." },
    { path: `${C}/actions`, title: "One list for everything", text: "Reviews, onboarding, hiring and HR requests, all here. They leave on their own when the work is done.", sel: ".mg-att", tryIt: "Tap Completed." },
  ],
  employee: [
    { path: "/welcome/demo", title: "Day one starts here", text: "Before your first day: when, where, who to ask for, and a short to-do list.", tryIt: "Check off a to-do." },
    { path: "/shout/demo", title: "Thank a coworker", text: "No app, no password. Pick a name, say why, send.", tryIt: "Send one with any name. Watch the confetti." },
    { path: "/shout/demo?wall=1", title: "The Team Wall", text: "Every shoutout lands here, plus team challenges like the Appreciation Chain and the Welcome Wagon.", tryIt: "Tap a challenge to see how it works." },
    { path: "/my-review/demo-review", title: "Your review, your language", text: "Read it in English or Spanish, add a comment, and sign off.", tryIt: "Switch to Spanish." },
  ],
  // demo.alzapc.com/story: one review from the manager's email to the employee's sign-off
  story: [
    { path: `${C}/reviews/rv-demo-1`, title: "Ask Sam first", text: "Four short questions go to Sam before you write a word.", sel: ".pf-prep", tryIt: "Tap Self-review, then Send it now." },
    { path: "/my-review/demo", title: "What Sam sees", text: "Sam gets an email and answers on his phone. No login, English or Spanish.", tryIt: "Answer the four questions and tap Send to Dana.", top: true },
    { path: `${C}/reviews/rv-demo-1`, title: "Now the review", text: "Sam's answers are waiting in step 1. Rate, write a few words, set a goal.", tryIt: "Go through the five steps, then Finalize and share.", top: true },
    { path: "/my-review/demo-review", title: "Sam gets his review", text: "He reads it in English or Spanish, adds a comment and signs off.", tryIt: "Switch to Español, then tap I've received it.", top: true },
  ],
};
export const STORY_LABEL = "Start to finish";

export const TOUR_KEY = "alza-demo-tour";
export interface TourState { role: TourRole; step: number; done?: boolean }
export function readTour(): TourState | null {
  try { return JSON.parse(sessionStorage.getItem(TOUR_KEY) || "null"); } catch { return null; }
}
export function writeTour(s: TourState | null) {
  try { if (s) sessionStorage.setItem(TOUR_KEY, JSON.stringify(s)); else sessionStorage.removeItem(TOUR_KEY); } catch {}
  window.dispatchEvent(new Event("alza-demo-tour"));
}
