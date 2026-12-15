// Move Quest: pick 5, 15 or 30 minutes and where you are, and Thrive deals a random quest of real missions.
// Go somewhere, notice something, connect with someone. Never walking in place.
// Progress, streaks and badges stay on the employee's device.

export type Where = "work" | "inside" | "outside";
export type QuestLen = 5 | 15 | 30;
export type Tag = "stairs" | "explore" | "notice" | "connect" | "strength" | "stretch" | "outdoors" | "calm" | "water";

export interface Mission {
  id: string;
  text: string; // the mission, short
  how?: string; // one line of detail
  mins: number; // about how long
  where: Where[];
  tags: Tag[];
  seated?: string; // a seated or low-impact version
}

export const MISSIONS: Mission[] = [
  // stairs
  { id: "stairs-1", text: "Climb one flight of stairs", how: "Take them at a steady pace. Pause at the top for three slow breaths.", mins: 2, where: ["work", "inside"], tags: ["stairs"], seated: "20 heel raises, then 20 toe taps." },
  { id: "stairs-2", text: "Stairs up, elevator down. Twice.", how: "Easy pace. The second climb counts double.", mins: 5, where: ["work", "inside"], tags: ["stairs"], seated: "Two rounds of 15 seated knee lifts." },
  { id: "stairs-count", text: "Count the steps on a staircase", how: "Climb it and count. Next quest, see if you can beat your time.", mins: 3, where: ["work", "inside", "outside"], tags: ["stairs", "notice"], seated: "Count 30 slow breaths, counting only the out-breaths." },
  { id: "stairs-top", text: "Find the highest floor you can reach", how: "Take the stairs as far as you're comfortable, and look out a window up there.", mins: 6, where: ["work"], tags: ["stairs", "explore"] },
  // explore
  { id: "farthest", text: "Walk to the farthest corner of your building", how: "Say hi to anyone you pass. Take a different way back.", mins: 5, where: ["work", "inside"], tags: ["explore"], seated: "Roll your shoulders and twist gently side to side for a minute." },
  { id: "new-route", text: "Take a route you've never taken", how: "A different hallway, a different door, a different street.", mins: 4, where: ["work", "inside", "outside"], tags: ["explore"] },
  { id: "block", text: "Walk around the block", how: "Or to the end of the street and back. Your pace, no phone.", mins: 10, where: ["outside"], tags: ["explore", "outdoors"] },
  { id: "landmark", text: "Walk to something you can see in the distance, and back", how: "A tree, a sign, a building. Pick it, go touch it, come back.", mins: 8, where: ["outside"], tags: ["explore", "outdoors"] },
  { id: "long-way", text: "Go the long way to get a drink", how: "Water, tea, coffee. The farthest kitchen or fountain wins.", mins: 4, where: ["work", "inside"], tags: ["explore", "water"] },
  { id: "mail", text: "Walk to the mailbox, the lobby or the front door and back", how: "Breathe in through your nose the whole way.", mins: 4, where: ["work", "inside"], tags: ["explore"] },
  { id: "loop", text: "Do one lap at your quickest comfortable pace", how: "Then one lap slow, like you have nowhere to be.", mins: 6, where: ["work", "inside", "outside"], tags: ["explore"] },
  // notice
  { id: "blue", text: "Find five things that are blue", how: "Walk until you've spotted all five.", mins: 3, where: ["work", "inside", "outside"], tags: ["notice", "explore"], seated: "Look around you. Find five blue things from your chair." },
  { id: "red-round", text: "Find something red, something round and something that makes you smile", mins: 4, where: ["work", "inside", "outside"], tags: ["notice", "explore"], seated: "Find all three from where you're sitting." },
  { id: "sounds", text: "Sound safari: name five sounds", how: "Walk slowly. Some will be far away, some very close.", mins: 3, where: ["work", "inside", "outside"], tags: ["notice", "calm"], seated: "Close your eyes and name five sounds." },
  { id: "photo", text: "Take a photo of something beautiful", how: "Just for you. Light on a wall, a leaf, a sign. It doesn't have to be special.", mins: 4, where: ["work", "inside", "outside"], tags: ["notice", "explore"] },
  { id: "sky", text: "Go outside and look at the sky for one minute", how: "Notice the color, the clouds, the temperature of the air.", mins: 3, where: ["work", "outside"], tags: ["notice", "outdoors", "calm"] },
  { id: "plants", text: "Find three plants or trees", how: "Touch a leaf or the bark of one. Notice the texture.", mins: 4, where: ["outside", "work"], tags: ["notice", "outdoors"] },
  { id: "window", text: "Walk to a window and find three things moving outside", mins: 2, where: ["work", "inside"], tags: ["notice", "calm"], seated: "Look out the nearest window, or picture your favorite view." },
  { id: "far-look", text: "Look at something far away for 20 seconds", how: "Give your eyes a break from the screen. Blink slowly.", mins: 1, where: ["work", "inside", "outside"], tags: ["notice", "calm"], seated: "Same from your seat. Look as far as you can." },
  { id: "sun", text: "Find the sunniest spot you can and stand in it", how: "One minute. Close your eyes if you like.", mins: 3, where: ["outside", "work", "inside"], tags: ["notice", "outdoors", "calm"] },
  // connect
  { id: "thank", text: "Thank someone in person", how: "Walk to their desk or find them. Be specific about what they did.", mins: 3, where: ["work"], tags: ["connect"], seated: "Send someone a two-line thank-you message." },
  { id: "call", text: "Walk while you call someone you like", how: "A friend, a parent, anyone who makes you laugh.", mins: 10, where: ["outside", "inside"], tags: ["connect", "explore"] },
  { id: "invite", text: "Invite a coworker on the rest of this quest", how: "Two is more fun. Ask on your way.", mins: 2, where: ["work"], tags: ["connect"] },
  { id: "gratitude-lap", text: "Gratitude lap", how: "Walk a loop and think of one person you're grateful for at each corner.", mins: 5, where: ["work", "inside", "outside"], tags: ["connect", "calm", "explore"], seated: "Think of three people you're grateful for, and why." },
  // strength (no walking in place)
  { id: "sit-stand", text: "10 slow sit-to-stands from a chair", how: "Stand all the way up, sit all the way down. Slowly.", mins: 2, where: ["work", "inside"], tags: ["strength"], seated: "10 seated leg lifts on each side." },
  { id: "wall-push", text: "10 wall push-ups", how: "Hands on a wall at shoulder height. Lean in, push away.", mins: 2, where: ["work", "inside", "outside"], tags: ["strength"], seated: "Press your palms together hard for 10 seconds, three times." },
  { id: "calf", text: "15 calf raises at a counter or rail", mins: 1, where: ["work", "inside", "outside"], tags: ["strength"], seated: "15 seated heel lifts." },
  { id: "balance", text: "Balance on one foot, 30 seconds each side", how: "Hold a wall or counter if you need to.", mins: 2, where: ["work", "inside", "outside"], tags: ["strength", "calm"], seated: "Lift one foot off the floor and hold, 20 seconds each side." },
  // stretch
  { id: "doorway", text: "Doorway chest stretch", how: "Forearms on the door frame, lean through gently for 30 seconds.", mins: 1, where: ["work", "inside"], tags: ["stretch"], seated: "Clasp your hands behind your back and lift your chest." },
  { id: "reach", text: "Reach for the ceiling, then fold toward the floor", how: "Three slow rounds. Soft knees.", mins: 1, where: ["work", "inside", "outside"], tags: ["stretch"], seated: "Reach up, then fold forward over your knees. Three rounds." },
  { id: "shake", text: "Shake it out for 30 seconds", how: "Hands, arms, shoulders, then let everything go still.", mins: 1, where: ["work", "inside", "outside"], tags: ["stretch"], seated: "Same, seated." },
  // calm and water
  { id: "drink", text: "Drink a full glass of water, slowly", how: "No phone. Just the water.", mins: 2, where: ["work", "inside"], tags: ["water", "calm"] },
  { id: "breathe-out", text: "Stand outside and take five slow breaths", how: "In through your nose for four, out for six.", mins: 2, where: ["outside", "work"], tags: ["calm", "outdoors"], seated: "Five slow breaths by an open window." },
  { id: "tidy", text: "Tidy one small space on your way back", how: "A shelf, a counter, your desk. Two minutes, then stop.", mins: 2, where: ["work", "inside"], tags: ["calm"] },
  { id: "plan", text: "Walk and plan the best part of your weekend", mins: 5, where: ["outside", "work", "inside"], tags: ["calm", "explore"] },
];

export interface QuestTheme { id: string; title: string; line: string; tags: Tag[] }
export const THEMES: QuestTheme[] = [
  { id: "stair", title: "The Stair Quest", line: "Up you go.", tags: ["stairs", "notice", "stretch"] },
  { id: "color", title: "Color Hunt", line: "The world is brighter than you remember.", tags: ["notice", "explore"] },
  { id: "sound", title: "Sound Safari", line: "Listen closely.", tags: ["notice", "calm", "explore"] },
  { id: "long", title: "The Long Way Around", line: "No shortcuts today.", tags: ["explore", "water", "stretch"] },
  { id: "sky", title: "Sky Break", line: "Look up for a change.", tags: ["outdoors", "notice", "calm"] },
  { id: "field", title: "Field Trip", line: "Somewhere you haven't been lately.", tags: ["explore", "outdoors", "notice"] },
  { id: "kind", title: "Kindness Lap", line: "Move and make someone's day.", tags: ["connect", "explore"] },
  { id: "strong", title: "Quiet Strength", line: "A little strength, a lot of calm.", tags: ["strength", "stretch", "calm"] },
];

export const LEN_LABEL: Record<QuestLen, string> = { 5: "5 minutes", 15: "15 minutes", 30: "30 minutes" };

const pick = <T,>(a: T[], r: () => number) => a[Math.floor(r() * a.length)];
const shuffle = <T,>(a: T[], r: () => number) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export interface Quest { id: string; title: string; line: string; len: QuestLen; where: Where; missions: Mission[]; seated: boolean }

/** Deal a quest: a theme, then missions that fit where you are, adding up to about the time you picked. */
export function dealQuest(len: QuestLen, where: Where | "any", seated = false, r: () => number = Math.random): Quest {
  const spot: Where = where === "any" ? pick<Where>(["work", "inside", "outside"], r) : where;
  const fits = (m: Mission) => m.where.includes(spot) && (!seated || !!m.seated || m.tags.includes("notice") || m.tags.includes("calm"));
  const themes = THEMES.filter((t) => MISSIONS.filter(fits).filter((m) => m.tags.some((g) => t.tags.includes(g))).reduce((a, m) => a + m.mins, 0) >= len * 0.8);
  const theme = pick(themes.length ? themes : THEMES, r);
  const pool = shuffle(MISSIONS.filter(fits), r).sort((a, b) => Number(b.tags.some((g) => theme.tags.includes(g))) - Number(a.tags.some((g) => theme.tags.includes(g))));
  const out: Mission[] = [];
  let total = 0;
  for (const m of pool) {
    if (out.length >= (len === 5 ? 3 : len === 15 ? 5 : 7)) break;
    if (total + m.mins > len + 2) continue;
    out.push(m); total += m.mins;
  }
  // keep the strength and stretch bits near the end, the noticing near the start
  const order = (m: Mission) => (m.tags.includes("notice") ? 0 : m.tags.includes("explore") || m.tags.includes("stairs") ? 1 : m.tags.includes("connect") ? 2 : 3);
  out.sort((a, b) => order(a) - order(b));
  return { id: `${theme.id}-${Date.now().toString(36)}`, title: theme.title, line: theme.line, len, where: spot, missions: out, seated };
}

/** Swap one mission for a different one that fits. */
export function swapMission(q: Quest, id: string, r: () => number = Math.random): Quest {
  const used = new Set(q.missions.map((m) => m.id));
  const old = q.missions.find((m) => m.id === id);
  const fits = MISSIONS.filter((m) => !used.has(m.id) && m.where.includes(q.where) && (!q.seated || !!m.seated) && (!old || Math.abs(m.mins - old.mins) <= 3));
  if (!fits.length) return q;
  const next = pick(fits, r);
  return { ...q, missions: q.missions.map((m) => (m.id === id ? next : m)) };
}

// ---------- badges (on the device only) ----------
export interface QuestLog { done: { at: string; len: QuestLen; tags: Tag[]; theme: string }[] }
export const BADGES: { id: string; name: string; line: string; test: (l: QuestLog, streak: number) => boolean }[] = [
  { id: "first", name: "First Quest", line: "You finished your first quest.", test: (l) => l.done.length >= 1 },
  { id: "three", name: "On a Roll", line: "Three days in a row.", test: (_l, s) => s >= 3 },
  { id: "stairs", name: "Stair Climber", line: "Five quests with stairs.", test: (l) => l.done.filter((d) => d.tags.includes("stairs")).length >= 5 },
  { id: "outside", name: "Explorer", line: "Five quests outdoors.", test: (l) => l.done.filter((d) => d.tags.includes("outdoors")).length >= 5 },
  { id: "kind", name: "Good Company", line: "Three quests that included someone else.", test: (l) => l.done.filter((d) => d.tags.includes("connect")).length >= 3 },
  { id: "thirty", name: "The Long Haul", line: "Finished a 30-minute quest.", test: (l) => l.done.some((d) => d.len === 30) },
  { id: "ten", name: "Ten Quests", line: "Ten quests done.", test: (l) => l.done.length >= 10 },
  { id: "week", name: "Seven-Day Streak", line: "A quest every day for a week.", test: (_l, s) => s >= 7 },
];

export function streakOf(l: QuestLog, today: string): number {
  const days = new Set(l.done.map((d) => d.at.slice(0, 10)));
  let n = 0;
  const d = new Date(`${today}T12:00:00`);
  if (!days.has(today)) d.setDate(d.getDate() - 1);
  for (;;) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!days.has(k)) break;
    n++; d.setDate(d.getDate() - 1);
  }
  return n;
}

/** The words the voice reads for a mission (used to look up a cached natural voice line). */
export const missionLine = (m: Mission, seated = false) => `${seated && m.seated ? m.seated : m.text}.${!seated && m.how ? ` ${m.how}` : ""}`.replace(/\.\./g, ".");
