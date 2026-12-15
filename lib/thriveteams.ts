// Thrive team challenges, shared by the page and the server. Opt-in by link; people pick the name the team sees.
// The board shows progress counts and high-fives only.

export type TeamKind = "goal" | "ch";
export interface TeamMember { mid: string; name: string; ref: string; level?: string; done: number; total: number; joined: string }
export interface TeamEvent { at: string; t: "join" | "five" | "half" | "done" | "leave"; who: string; to?: string }
export interface TeamBoard {
  code: string; kind: TeamKind; ref: string; name: string; ends: string;
  members: TeamMember[];
  fives: { from: string; to: string; at: string }[]; // last 7 days
  feed: TeamEvent[];
  you?: string; // your member id, when you're in it
  closed?: boolean;
}
export interface MyTeam { code: string; mid: string; key: string; kind: TeamKind; ref: string; name: string }

export const cleanName = (v: unknown) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
export const nameOk = (n: string) => n.length >= 1 && !n.includes("@") && !/\d{5,}/.test(n);
export const cleanTeamName = (v: unknown) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
const ALPH = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newCode(n = 6) { let s = ""; const a = new Uint32Array(n); crypto.getRandomValues(a); for (const x of a) s += ALPH[x % ALPH.length]; return s; }
export function newKey() { const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join(""); }
export const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
