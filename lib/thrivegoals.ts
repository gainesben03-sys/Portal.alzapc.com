// Thrive Move: Big Goals (a plan over weeks) and Challenges (short, tap-to-check-in). Everything asks for action.
// Progress lives on the employee's own device. The server only builds calendar reminders from these definitions
// (no personal data: just the goal, the days and the time they picked).

export interface Res { name: string; note: string; url: string }
export interface GoalDef {
  id: string; title: string; card: string; sub: string; intro: string; finish: string;
  weeks: number; perWeek: number; total?: number; // total overrides weeks x perWeek (e.g. 30 days)
  days: number[]; // default days, 0 = Monday
  time: string; // default reminder time, HH:MM
  grad: [string, string];
  session: (week: number, i: number, n: number, last: boolean) => string;
  res: Res[];
  level?: "Beginner" | "Intermediate" | "Faster"; // goals with more than one level
  levelLine?: string; // who the level is for
  variantOf?: string; // another level of this goal (the Beginner one is the main entry)
  pick?: { card: string; sub: string }; // how the main entry shows in the Big goals row
  running?: boolean; // shows running tips
}

const NHS_STRENGTH: Res = { name: "NHS strength exercises", note: "Simple moves, shown step by step", url: "https://www.nhs.uk/live-well/exercise/strength-exercises/" };

export const GOALS: GoalDef[] = [
  {
    id: "5k", title: "Your first 5K", card: "First 5K", sub: "Walk or run · 9 weeks", finish: "Run or walk a 5K",
    level: "Beginner", levelLine: "New to running, or coming back. Walk/run, 9 weeks.", pick: { card: "5K", sub: "3 levels · 6 to 9 weeks" }, running: true,
    intro: "Walk it, run it, or both. It starts with short runs between walks, and you build from there.",
    weeks: 9, perWeek: 3, days: [0, 2, 5], time: "07:00", grad: ["#17505d", "#2f8a8a"],
    session: (w, _i, _n, last) => last ? "Your 5K. Go at your own pace. Walk breaks are fine." : [
      "Walk 5 min. Then run 1 min, walk 90 sec. Do that 8 times.",
      "Walk 5 min. Then run 90 sec, walk 2 min. Do that 6 times.",
      "Walk 5 min. Run 90 sec, walk 90 sec, run 3 min, walk 3 min. Twice.",
      "Walk 5 min. Run 3, walk 90 sec, run 5, walk 2.5, run 3, walk 90 sec, run 5.",
      "Walk 5 min. Run 5 min, walk 3 min, three times.",
      "Walk 5 min. Run 10 min, walk 3 min, run 10 min.",
      "Walk 5 min. Run 25 min.",
      "Walk 5 min. Run 28 min.",
      "Walk 5 min. Run 30 min.",
    ][w],
    res: [
      { name: "NHS Couch to 5K app", note: "Free, with a coach in your ear", url: "https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/" },
      { name: "The full plan, week by week", note: "Free from the NHS, printable", url: "https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan" },
      { name: "Find a 5K near you", note: "Pick a date to aim for", url: "https://runsignup.com/" },
    ],
  },
  {
    id: "steps", title: "10,000 steps a day", card: "10,000 steps a day", sub: "Build up · 4 weeks", finish: "Walk 10,000 steps a day",
    intro: "Your phone already counts your steps. Raise the number a little each week until 10,000 feels normal.",
    weeks: 4, perWeek: 7, days: [0, 1, 2, 3, 4, 5, 6], time: "12:15", grad: ["#b07a35", "#d9a25b"],
    session: (w) => `Walk ${["6,000", "7,500", "8,500", "10,000"][w]} steps today. A walk at lunch gets you most of the way.`,
    res: [{ name: "NHS: get active", note: "Easy ways to fit in more walking", url: "https://www.nhs.uk/better-health/get-active/" }],
  },
  {
    id: "5k-int", variantOf: "5k", level: "Intermediate", levelLine: "You can run 20 minutes. Run the whole 5K, 6 weeks.", running: true,
    title: "Run the whole 5K", card: "5K, intermediate", sub: "Run it all · 6 weeks", finish: "Run a 5K without walking",
    intro: "Easy runs, one day a little faster, and one longer run that grows. Easy should feel like you could chat.",
    weeks: 6, perWeek: 3, days: [1, 3, 5], time: "06:45", grad: ["#17505d", "#2f8a8a"],
    session: (w, i, _n, last) => last ? "Race day: run your 5K. Start easy, finish strong." : i === 0
      ? `Easy run, ${[20, 20, 25, 25, 30, 20][w]} minutes.`
      : i === 1 ? ["Easy 15 min, then 4 × 1 min a little faster, walk 1 min between.", "Easy 15 min, then 5 × 1 min a little faster.", "Easy 15 min, then 6 × 1 min a little faster.", "Easy 20 min, then 3 × 3 min a little faster, 2 min easy between.", "Easy 20 min, then 4 × 3 min a little faster.", "Easy 15 min with 4 short, relaxed pickups."][w]
      : `Long easy run: ${[2, 2.5, 2.5, 3, 3, 3][w]} miles.`,
    res: [{ name: "Hal Higdon training plans", note: "Free, the classic plans for every level", url: "https://www.halhigdon.com/" }, { name: "Find a race", note: "Pick a date to aim for", url: "https://runsignup.com/" }],
  },
  {
    id: "5k-fast", variantOf: "5k", level: "Faster", levelLine: "You already run 5Ks. Take time off your best, 6 weeks.", running: true,
    title: "A faster 5K", card: "5K, faster", sub: "Get quicker · 6 weeks", finish: "Run a new best 5K",
    intro: "One speed day, one easy day, one tempo day. The easy day matters as much as the hard ones.",
    weeks: 6, perWeek: 3, days: [1, 3, 5], time: "06:30", grad: ["#17505d", "#2f8a8a"],
    session: (w, i, _n, last) => last ? "Race day: go for it. Even pace for 2 miles, then push." : i === 0
      ? ["Warm up 10 min. 6 × 400 m at goal 5K pace, 2 min jog between.", "Warm up 10 min. 8 × 400 m at goal pace.", "Warm up 10 min. 5 × 800 m at goal pace, 3 min jog between.", "Warm up 10 min. 6 × 800 m at goal pace.", "Warm up 10 min. 3 × 1 mile a little slower than goal pace, 3 min jog between.", "Warm up 10 min. 4 × 400 m at goal pace. Stay fresh."][w]
      : i === 1 ? `Easy run, ${[30, 35, 35, 40, 40, 25][w]} minutes. Truly easy.`
      : `Tempo: warm up, then ${[15, 20, 20, 25, 25, 10][w]} min comfortably hard, cool down.`,
    res: [{ name: "Hal Higdon training plans", note: "Free, the classic plans for every level", url: "https://www.halhigdon.com/" }, { name: "Find a race", note: "Pick a date to aim for", url: "https://runsignup.com/" }],
  },
  {
    id: "half-int", variantOf: "half", level: "Intermediate", levelLine: "You run regularly. All running, with one faster day a week.", running: true,
    title: "A stronger half marathon", card: "Half, intermediate", sub: "Run it all · 12 weeks", finish: "Run 13.1 miles",
    intro: "One easy day, one faster day, one long day. Most of your miles should feel easy.",
    weeks: 12, perWeek: 3, days: [1, 3, 5], time: "06:30", grad: ["#4b3a78", "#7c69b0"],
    session: (w, i, _n, last) => last ? "Race day: 13.1 miles. Run the first half slower than you want." : i === 0
      ? `Easy run, ${w < 4 ? 35 : w < 8 ? 40 : 45} minutes.`
      : i === 1 ? (w % 2 === 0 ? `Tempo: warm up, ${w < 6 ? 20 : 30} min comfortably hard, cool down.` : `Warm up, ${w < 6 ? 5 : 6} × 800 m a little faster, 2 min jog between.`)
      : `Long run: ${[5, 6, 6, 7, 8, 9, 10, 8, 11, 12, 8, 13.1][w]} miles at an easy pace.`,
    res: [{ name: "Hal Higdon training plans", note: "Free, the classic plans for every level", url: "https://www.halhigdon.com/" }, { name: "Find a race", note: "Pick a date to aim for", url: "https://runsignup.com/" }],
  },
  {
    id: "pushups", title: "Your first 10 push-ups", card: "First 10 push-ups", sub: "From the wall up · 6 weeks", finish: "Do 10 push-ups in a row",
    intro: "Start against a wall, then a counter, then your knees, then the floor. Each step makes the next one possible.",
    weeks: 6, perWeek: 3, days: [0, 2, 4], time: "07:00", grad: ["#17213b", "#3a4a78"],
    session: (w, _i, _n, last) => last ? "Test day: 10 push-ups in a row. Rest first, go slow." : [
      "Wall push-ups: 3 sets of 10. Hands on the wall, body straight.",
      "Counter or desk push-ups: 3 sets of 8.",
      "Knee push-ups on the floor: 3 sets of 6.",
      "Knee push-ups: 3 sets of 10, then 2 full push-ups.",
      "Full push-ups: 3 sets of 5. Knees down when you need to.",
      "Full push-ups: 2 sets of 8.",
    ][w],
    res: [NHS_STRENGTH],
  },
  {
    id: "hike", title: "A big day hike", card: "A big day hike", sub: "8+ miles · 6 weeks", finish: "Hike 8 miles or more",
    intro: "Two short walks a week, plus one longer one that grows each weekend. Then pick a trail and go.",
    weeks: 6, perWeek: 3, days: [1, 3, 5], time: "07:30", grad: ["#3f6b3a", "#6f9a5c"],
    session: (w, i, _n, last) => last ? "Your big hike: 8 miles or more. Pack water, food and layers." : i < 2 ? "Brisk walk, 30 to 40 minutes. Find a hill if you can." : `Long walk: ${[3, 4, 5, 6, 7, 8][w]} miles. Wear the shoes you'll hike in.`,
    res: [
      { name: "REI: hiking for beginners", note: "Trails, gear, what to bring", url: "https://www.rei.com/learn/expert-advice/hiking-for-beginners.html" },
      { name: "The ten essentials", note: "What to pack for a day out", url: "https://www.rei.com/learn/expert-advice/ten-essentials.html" },
      { name: "AllTrails", note: "Find a trail near you", url: "https://www.alltrails.com/" },
    ],
  },
  {
    id: "ride", title: "Ride 25 miles", card: "Ride 25 miles", sub: "Any bike · 8 weeks", finish: "Ride 25 miles in one go",
    intro: "Two easy rides a week and one longer ride that grows. Any bike works, including an e-bike or a gym bike.",
    weeks: 8, perWeek: 3, days: [1, 3, 5], time: "07:30", grad: ["#8a3b2e", "#c46a4f"],
    session: (w, i, _n, last) => last ? "Your 25 miles. Bring water and a snack, and take breaks." : i < 2 ? "Easy ride, 30 to 45 minutes." : `Long ride: ${[6, 8, 10, 13, 16, 19, 22, 25][w]} miles.`,
    res: [{ name: "League of American Bicyclists", note: "Riding skills and safety", url: "https://bikeleague.org/" }],
  },
  {
    id: "half", title: "A half marathon", card: "Half marathon", sub: "Run or walk · 12 weeks", finish: "Finish 13.1 miles",
    level: "Beginner", levelLine: "Run it or walk it. Two easy days and one long day.", pick: { card: "Half marathon", sub: "2 levels · 12 weeks" }, running: true,
    intro: "Run it or walk it. Two easy days and one long day each week. Walk breaks are a real strategy, not a cheat.",
    weeks: 12, perWeek: 3, days: [1, 3, 5], time: "06:30", grad: ["#4b3a78", "#7c69b0"],
    session: (w, i, _n, last) => last ? "Race day: 13.1 miles. Start slower than you want to." : i < 2 ? `Easy run or walk, ${w < 4 ? 30 : w < 8 ? 35 : 40} minutes.` : `Long day: ${[3, 4, 4, 5, 6, 7, 8, 6, 9, 10, 8, 13.1][w]} miles, at a pace you can talk at.`,
    res: [
      { name: "Hal Higdon training plans", note: "Free, the classic beginner plans", url: "https://www.halhigdon.com/" },
      { name: "Find a race", note: "Pick a date to aim for", url: "https://runsignup.com/" },
    ],
  },
  {
    id: "toes", title: "Touch your toes", card: "Touch your toes", sub: "10 min a day · 30 days", finish: "Touch your toes",
    intro: "Ten easy minutes a day. Never bounce, never push into pain. Most people get there in a month.",
    weeks: 5, perWeek: 7, total: 30, days: [0, 1, 2, 3, 4, 5, 6], time: "07:00", grad: ["#1f6f8b", "#57a7b8"],
    session: (w, _i, n, last) => last ? "Test: stand tall, knees soft, reach down. How close are you?" : `Day ${n + 1}: ${["Hamstring stretch on a step, 30 sec each leg, 3 times.", "Seated forward fold, 1 min. Figure-4 stretch, 30 sec each side.", "Ragdoll hang, 1 min. Calf stretch on the wall, 30 sec each.", "Standing forward fold, knees bent, 1 min. Hamstring stretch, 3 times."][w % 4]}`,
    res: [{ name: "NHS flexibility exercises", note: "Gentle stretches, shown step by step", url: "https://www.nhs.uk/live-well/exercise/flexibility-exercises/" }],
  },
  {
    id: "swim", title: "Swim a mile", card: "Swim a mile", sub: "Pool laps · 8 weeks", finish: "Swim a mile (70 lengths of a 25-yard pool)",
    intro: "Rest at the wall as often as you like. Every length counts, any stroke counts.",
    weeks: 8, perWeek: 3, days: [0, 2, 4], time: "06:30", grad: ["#24506e", "#4f86ad"],
    session: (w, _i, _n, last) => last ? "The mile: 70 lengths. Rest at the wall whenever you need." : `${[10, 16, 20, 26, 32, 40, 50, 60][w]} lengths, any stroke. Rest as needed.`,
    res: [
      { name: "U.S. Masters Swimming", note: "Adult lessons and pools near you", url: "https://www.usms.org/learntoswim" },
    ],
  },
];

export const goalById = (id: string) => GOALS.find((g) => g.id === id);
/** The goals in the Big goals row: one entry per goal, levels live on its page. */
export const MAIN_GOALS = () => GOALS.filter((g) => !g.variantOf);
/** All levels of a goal, Beginner first. */
export const levelsOf = (g: GoalDef) => { const head = g.variantOf ?? g.id; return GOALS.filter((x) => x.id === head || x.variantOf === head); };
export const sessionsOf = (g: GoalDef) => g.total ?? g.weeks * g.perWeek;

/** Plan dates: walk forward from the start date, one session on each chosen weekday. Local dates, yyyy-mm-dd. */
export function planDates(g: GoalDef, start: string, days: number[]): string[] {
  const want = new Set(days.length ? days : g.days);
  const n = sessionsOf(g);
  const out: string[] = [];
  const d = new Date(`${start}T12:00:00`);
  for (let guard = 0; out.length < n && guard < 800; guard++) {
    const wd = (d.getDay() + 6) % 7; // 0 = Monday
    if (want.has(wd)) out.push(ymd(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}
/** Session i of the plan: its week and its text. */
export function sessionAt(g: GoalDef, i: number) {
  const n = sessionsOf(g);
  const per = g.total ? 7 : g.perWeek;
  const week = Math.min(g.weeks - 1, Math.floor(i / per));
  return { week, text: g.session(week, i % per, i, i === n - 1) };
}
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ---------------- challenges ----------------

export interface ChallengeDef {
  id: string; title: string; line: string; icon: string;
  days: number; // check-ins to finish (a day counts when all its taps are done)
  units: number; unitLabels?: string[]; // taps per day (8 glasses, 3 meals...)
  unit?: "glass" | "dot";
  today?: (day: number) => string; // what to do on day N (0-based)
  timer?: (day: number) => number; // seconds, for a built-in timer
  note?: string; // input placeholder, for "your tiny habit"
  remind?: { label: string; times: string[] }[];
  fromRead?: string; // the reading card it replaces
  kind: "everyday" | "habit";
}

export const CHALLENGES: ChallengeDef[] = [
  // habits: each reading card becomes something to do
  { id: "water", kind: "habit", fromRead: "hydration", title: "Drink up", line: "8 glasses a day for a week. Tap one each time.", icon: "∿", days: 7, units: 8, unit: "glass",
    remind: [{ label: "With each meal", times: ["08:00", "12:00", "18:00"] }, { label: "Every 2 hours at work", times: ["09:00", "11:00", "13:00", "15:00", "17:00"] }] },
  { id: "sleep", kind: "habit", fromRead: "sleep-habits", title: "Lights out on time", line: "Pick a lights-out time and keep it for 7 nights.", icon: "☾", days: 7, units: 1, unitLabels: ["I made it last night"],
    today: () => "Screens away 30 minutes before. Lights out by your time.", remind: [{ label: "Wind-down reminder at 9:30 pm", times: ["21:30"] }] },
  { id: "energy", kind: "habit", fromRead: "energy-management", title: "Energy check", line: "Three times a day for 3 days: stand, drink water, 10 slow breaths.", icon: "↯", days: 3, units: 3, unitLabels: ["10 am", "2 pm", "4 pm"],
    remind: [{ label: "At 10, 2 and 4", times: ["10:00", "14:00", "16:00"] }] },
  { id: "color", kind: "habit", fromRead: "everyday-nutrition", title: "Add a color", line: "Add one fruit or vegetable to every meal for 5 days.", icon: "❀", days: 5, units: 3, unitLabels: ["Breakfast", "Lunch", "Dinner"],
    remind: [{ label: "Before each meal", times: ["07:45", "11:45", "17:45"] }] },
  { id: "tiny", kind: "habit", fromRead: "movement-routine", title: "One tiny habit", line: "Pick one tiny habit. Don't break the chain for 14 days.", icon: "∞", days: 14, units: 1, unitLabels: ["Done today"], note: "My tiny habit (e.g. 5 squats after I brush my teeth)",
    remind: [{ label: "Every morning", times: ["08:00"] }] },
  // everyday physical challenges
  { id: "stairs", kind: "everyday", title: "Stairs only, all week", line: "Every flight counts. No elevator for 5 days.", icon: "↑", days: 5, units: 1, unitLabels: ["Stairs only today"], remind: [{ label: "Each morning", times: ["08:30"] }] },
  { id: "floor", kind: "everyday", title: "Up from the floor, no hands", line: "Sit on the floor, stand up without your hands. 5 times, 7 days.", icon: "↥", days: 7, units: 1, unitLabels: ["Did my 5"],
    today: (d) => d < 2 ? "Use one hand if you need to. It's about getting stronger, not perfect." : "5 times, slow and steady. Cross your ankles to make it harder." },
  { id: "balance", kind: "everyday", title: "Stand on one foot", line: "30 seconds each side while you brush your teeth. 14 days.", icon: "◎", days: 14, units: 1, unitLabels: ["Both sides done"], timer: () => 30,
    today: (d) => d < 7 ? "Near a counter. Fingertips down if you wobble." : "Try it with your eyes closed for the last 10 seconds." },
  { id: "plank", kind: "everyday", title: "Plank to one minute", line: "A little longer each day for 14 days.", icon: "▭", days: 14, units: 1, unitLabels: ["Held it"], timer: (d) => Math.min(60, 20 + d * 3),
    today: (d) => `Hold ${Math.min(60, 20 + d * 3)} seconds. On your knees is fine.` },
  { id: "lunchwalk", kind: "everyday", title: "Walk to lunch", line: "Walk somewhere for lunch, or walk after it. 5 days.", icon: "→", days: 5, units: 1, unitLabels: ["Walked today"], remind: [{ label: "At noon", times: ["11:55"] }] },
  { id: "carry", kind: "everyday", title: "Carry it in, one trip", line: "Your next 3 shopping trips: carry the bags in, no cart to the door.", icon: "⌂", days: 3, units: 1, unitLabels: ["Carried it in"],
    today: () => "Split the weight evenly, stand tall, short steps." },
  { id: "squat", kind: "everyday", title: "Squat while the kettle boils", line: "10 squats every time you wait for something. 7 days.", icon: "⌄", days: 7, units: 1, unitLabels: ["Did my squats"],
    today: (d) => d < 3 ? "Sit back toward a chair and stand up. Touch and go." : "Slower on the way down: count to three." },
];
export const challengeById = (id: string) => CHALLENGES.find((c) => c.id === id);
export const challengeForRead = (expId: string) => CHALLENGES.find((c) => c.fromRead === expId);

// ---------------- calendar reminders (.ics) ----------------

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const stamp = (date: string, time: string) => `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
function addMin(time: string, m: number) { const [h, mm] = time.split(":").map(Number); const t = h * 60 + mm + m; return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; }
function vevent(uid: string, date: string, time: string, mins: number, title: string, body: string, url?: string) {
  return ["BEGIN:VEVENT", `UID:${uid}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`, `DTSTART:${stamp(date, time)}`, `DTEND:${stamp(date, addMin(time, mins))}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(body + (url ? `\n\nOpen Thrive: ${url}` : ""))}`, ...(url ? [`URL:${url}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"].join("\r\n");
}
const wrap = (events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Thrive//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...events, "END:VCALENDAR"].join("\r\n");
/** Times are "floating" (no time zone), so each phone reads them as its own local time. */
export function goalIcs(g: GoalDef, start: string, days: number[], time: string, url?: string, from = 0) {
  const dates = planDates(g, start, days);
  const ev = dates.map((d, i) => i < from ? "" : vevent(`thrive-${g.id}-${start}-${i}@thrive`, d, time, 30, `${g.card}: session ${i + 1} of ${dates.length}`, sessionAt(g, i).text, url)).filter(Boolean);
  return wrap(ev);
}
export function challengeIcs(c: ChallengeDef, start: string, times: string[], url?: string) {
  const ev: string[] = [];
  const d = new Date(`${start}T12:00:00`);
  for (let day = 0; day < c.days; day++) {
    const date = ymd(d);
    times.forEach((t, k) => ev.push(vevent(`thrive-${c.id}-${start}-${day}-${k}@thrive`, date, t, 5, c.title, c.today?.(day) ?? c.line, url)));
    d.setDate(d.getDate() + 1);
  }
  return wrap(ev);
}

// ---------------- Google Calendar: one repeating event by link ----------------
const BYDAY = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
function googleLink(o: { title: string; details: string; date: string; time: string; mins: number; rrule: string }) {
  const p = new URLSearchParams({ action: "TEMPLATE", text: o.title, dates: `${stamp(o.date, o.time)}/${stamp(o.date, addMin(o.time, o.mins))}`, details: o.details, recur: `RRULE:${o.rrule}` });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}
/** A goal as one repeating Google event: the chosen weekdays, as many times as there are sessions left. */
export function goalGoogle(g: GoalDef, start: string, days: number[], time: string, url: string, from = 0) {
  const dates = planDates(g, start, days);
  const left = dates.length - from;
  const first = dates[from] ?? dates[0];
  const daily = days.length >= 7;
  const rrule = daily ? `FREQ=DAILY;COUNT=${left}` : `FREQ=WEEKLY;BYDAY=${[...days].sort().map((d) => BYDAY[d]).join(",")};COUNT=${left}`;
  return googleLink({ title: `${g.card} (Thrive)`, details: `${g.intro}\n\nToday's session and your plan: ${url}`, date: first, time, mins: 30, rrule });
}
/** A challenge time as one daily Google event for the challenge's length. */
export function challengeGoogle(c: ChallengeDef, start: string, time: string, url: string) {
  return googleLink({ title: `${c.title} (Thrive)`, details: `${c.line}\n\nCheck in: ${url}`, date: start, time, mins: 5, rrule: `FREQ=DAILY;COUNT=${c.days}` });
}
