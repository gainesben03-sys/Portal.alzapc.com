// Alza Thrive: Move + Reset. Short guided wellness for employees, inside the Hub.
// Everything here is original Alza content. Sounds are generated in the browser, so nothing to license.
// Privacy: favorites, recently played and challenge check-ins stay on the employee's device.
// The server only ever counts opens, starts and finishes per company (never who).

export type Side = "reset" | "move";
export type ResetCat = "calm" | "breathe" | "clear" | "recharge" | "unwind";
export type MoveCat = "work" | "moving" | "stretch" | "habits";
export type Cat = ResetCat | MoveCat;
export type Need = "relax" | "energy" | "focus" | "stressed" | "move" | "break";
export type Look = "dawn" | "sky" | "sea" | "dusk" | "forest" | "night" | "sand";
export type BreathId = "box" | "slow" | "relax" | "even" | "before";

export interface MoveStep { name: string; secs: number; how: string; easier?: string }

export interface Experience {
  id: string;
  side: Side;
  cat: Cat;
  title: string;
  short: string; // one line on the card
  desc?: string; // the detail page
  minutes: number;
  look: Look;
  needs: Need[];
  cues?: string[]; // Reset: guided lines, spread evenly across the session
  breath?: BreathId; // Reset breathing: opens the visualizer with this pattern
  steps?: MoveStep[]; // Move: timed steps
  read?: string[]; // healthy habits: a short read
  level?: "Easy" | "Moderate";
  equipment?: string; // "None" unless set
  mods?: string[]; // modifications, seated or lower impact options
  // set from the Console
  audio?: string; // storage path of an uploaded recording
  audioUrl?: string; // short-lived link the employee page plays
  custom?: boolean;
  scope?: "all" | string[]; // which companies see it (default all)
  status?: "live" | "draft" | "archived";
  publishOn?: string; // yyyy-mm-dd
  expires?: string; // yyyy-mm-dd
}

export const CAT_LABEL: Record<Cat, string> = {
  calm: "Find calm", breathe: "Breathe", clear: "Clear your head", recharge: "Recharge", unwind: "Unwind",
  work: "Move at work", moving: "Get moving", stretch: "Stretch & recover", habits: "Healthy habits",
};
export const CAT_LINE: Record<Cat, string> = {
  calm: "Settle a busy mind.", breathe: "Your breath sets the pace.", clear: "Make room to think.", recharge: "A lift when you need one.", unwind: "Let the day go.",
  work: "For long stretches at a desk.", moving: "No gym needed.", stretch: "Loosen up, morning or night.", habits: "Small things that add up.",
};
export const RESET_CATS: ResetCat[] = ["calm", "breathe", "clear", "recharge", "unwind"];
export const MOVE_CATS: MoveCat[] = ["work", "moving", "stretch", "habits"];

export const NEEDS: { id: Need; label: string; line: string; look: Look }[] = [
  { id: "relax", label: "I need to relax", line: "Breathing, calm, quiet sounds", look: "sea" },
  { id: "energy", label: "I need energy", line: "Quick movement and a reset", look: "dawn" },
  { id: "focus", label: "I need to focus", line: "Clear the noise", look: "sky" },
  { id: "stressed", label: "I feel stressed", line: "Ground yourself, let it out", look: "dusk" },
  { id: "move", label: "I need to move", line: "Stretch, walk, loosen up", look: "forest" },
  { id: "break", label: "I need a break", line: "A few minutes, just for you", look: "sand" },
];

export const NOTE = "Move at your own pace. Skip anything that hurts or doesn't feel right, and check with your doctor if you're unsure. This isn't medical advice.";

// ---------------- Reset: guided sessions ----------------

const R = (x: Omit<Experience, "side">): Experience => ({ side: "reset", ...x });
const M = (x: Omit<Experience, "side">): Experience => ({ side: "move", equipment: "None", level: "Easy", ...x });

export const LIBRARY: Experience[] = [
  R({
    id: "morning-reset", cat: "recharge", title: "The Morning Reset", minutes: 5, look: "dawn", needs: ["energy", "focus"],
    short: "Start the day on your terms.",
    desc: "Five minutes before the day starts asking things of you. Settle in, notice how you feel, and choose one thing to carry with you.",
    cues: [
      "Welcome. Find a comfortable way to sit, and let your hands rest.",
      "Take a slow breath in through your nose... and let it go.",
      "Once more. In... and out. Let your shoulders drop a little.",
      "Notice where you are. The chair under you. Your feet on the floor.",
      "Before the day fills up, check in. How are you, really?",
      "No need to change anything. Just notice it.",
      "Now think about the day ahead. Not the whole list. Just the shape of it.",
      "Pick one thing that would make today feel good. Something small.",
      "Hold that in mind. Picture it going well.",
      "Breathe in, and feel a little energy come with it.",
      "Breathe out, and let go of anything you don't need to carry yet.",
      "When you're ready, open your eyes if they were closed.",
      "Take that one thing with you. Have a good day.",
    ],
  }),
  R({
    id: "between-meetings", cat: "clear", title: "Between Meetings", minutes: 3, look: "sky", needs: ["break", "focus", "stressed"],
    short: "Close one door before you open the next.",
    desc: "A three-minute transition. Let the last meeting go so you can show up fresh for the next one.",
    cues: [
      "You have a few minutes. Let's use them well.",
      "Sit back. Take one deep breath in... and out.",
      "Think about the meeting you just left. Is there one thing to write down? Do it now, then let it go.",
      "Roll your shoulders back once, slowly.",
      "Breathe in for four... and out for six.",
      "Again. In... and a long breath out.",
      "Now look ahead. What's the next meeting for? One sentence.",
      "What do you want to bring to it?",
      "One more slow breath. You're ready.",
    ],
  }),
  R({
    id: "find-calm", cat: "calm", title: "Find Your Calm", minutes: 5, look: "sea", needs: ["relax", "stressed"],
    short: "A slow, steady place to land.",
    desc: "A simple guided settle. Follow your breath, soften what's tight, and let things slow down for a few minutes.",
    cues: [
      "Get comfortable. Close your eyes, or rest them on one spot.",
      "Breathe in slowly... and let it out even slower.",
      "Let your breath find its own pace. You don't have to control it.",
      "Notice the air coming in cool, and going out warm.",
      "If your mind wanders, that's normal. Just come back to the breath.",
      "Let your jaw loosen. Let your forehead go smooth.",
      "Imagine each breath out is a wave rolling back out to sea.",
      "In... the wave comes in. Out... it rolls away.",
      "Nothing to fix right now. Nowhere to be.",
      "Stay here a little longer. Just breathing.",
      "Start to notice the room again. Sounds around you.",
      "Wiggle your fingers. Take one more full breath.",
      "Carry a little of this calm with you.",
    ],
  }),
  R({
    id: "release-stress", cat: "calm", title: "Release the Stress", minutes: 5, look: "dusk", needs: ["stressed", "relax"],
    short: "Notice it, name it, let some of it go.",
    desc: "When the day is a lot. Find where the stress sits in your body and give it somewhere to go.",
    cues: [
      "Take a moment. You're allowed to stop for five minutes.",
      "Breathe in... and sigh it out through your mouth.",
      "Once more. In... and let it all out.",
      "Where do you feel the stress right now? Shoulders, jaw, stomach, chest?",
      "Just notice it. You don't have to make it go away.",
      "Breathe into that spot. Imagine it getting a little more room.",
      "As you breathe out, let it loosen, even a little.",
      "If it helps, name what's on your mind. Just a word or two.",
      "That's real, and it's okay that it's hard.",
      "Now, what's one thing in your control today? Even something small.",
      "Hold onto that. Let the rest wait.",
      "Breathe in steady... breathe out slow.",
      "When you're ready, come back. A little lighter, maybe.",
    ],
  }),
  R({
    id: "clear-head", cat: "clear", title: "Clear Your Head", minutes: 5, look: "sky", needs: ["focus", "break"],
    short: "Empty the tabs in your mind.",
    desc: "Too many thoughts at once? Set them down one at a time, so you can think clearly again.",
    cues: [
      "Sit comfortably and take a breath.",
      "Picture your thoughts like tabs open in a browser.",
      "Notice the first one. What is it? Name it, then let it sit for now.",
      "And the next one. Name it. Set it aside.",
      "You don't have to solve any of them right now.",
      "Bring your attention to your breath. In... and out.",
      "If a thought pulls you away, just say 'later' and come back.",
      "Imagine a clear sky. Thoughts are clouds passing through.",
      "Let them drift. The sky stays.",
      "Breathe in clarity. Breathe out the clutter.",
      "Now choose the one thing that matters most next.",
      "Just one. The rest can wait.",
      "Open your eyes. Start there.",
    ],
  }),
  R({
    id: "focus-reset", cat: "clear", title: "The Focus Reset", minutes: 5, look: "forest", needs: ["focus"],
    short: "Bring your attention back to one thing.",
    desc: "For when you've been pulled in every direction. Train your attention back to a single point.",
    cues: [
      "Sit up tall, but not stiff. Let your hands rest.",
      "Breathe in for four... and out for four.",
      "Pick one sound around you. Just listen to it.",
      "Now let it fade, and come back to your breath.",
      "Count each breath out. One... two... three... up to five.",
      "If you lose count, start again at one. That's the practice.",
      "Again. One... two... three... four... five.",
      "Notice how your attention feels now. A little steadier?",
      "Think of the task you're coming back to. Picture the very first step.",
      "Just that step. Not the whole thing.",
      "One more slow breath.",
      "Go do that first step.",
    ],
  }),
  R({
    id: "let-go-tension", cat: "unwind", title: "Let Go of Tension", minutes: 7, look: "dusk", needs: ["stressed", "relax"],
    short: "Tense, release, and feel the difference.",
    desc: "A gentle progressive relaxation. Squeeze one area for a few seconds, then let it go. Skip any area that doesn't feel right.",
    cues: [
      "Find a comfortable position, sitting or lying down.",
      "Take two slow breaths to arrive.",
      "Start with your hands. Make soft fists... hold... and let go.",
      "Feel the difference between tight and loose.",
      "Now your shoulders. Lift them toward your ears... hold... and drop.",
      "Again. Up... and let them fall.",
      "Your face. Scrunch it up gently... and soften.",
      "Your jaw. Let your teeth part a little. Let your tongue rest.",
      "Your stomach. Tighten it... hold... and release.",
      "Your legs. Press your feet into the floor... hold... and relax.",
      "Now notice your whole body. Heavier, maybe. Looser.",
      "If any spot still feels tight, breathe into it.",
      "Rest here for a few breaths.",
      "Take a full breath in, and stretch if you'd like.",
      "Come back slowly.",
    ],
  }),
  R({
    id: "body-scan", cat: "unwind", title: "Body Scan", minutes: 10, look: "night", needs: ["relax", "stressed"],
    short: "Ten minutes, head to toe.",
    desc: "Move your attention slowly through your body, noticing without judging. A good one for the end of the day.",
    cues: [
      "Settle in, sitting or lying down. Let your eyes close if that's comfortable.",
      "Take a few slow breaths. Let the floor or chair hold you.",
      "Bring your attention to the top of your head. Just notice what's there.",
      "Your forehead. Your eyes. Let them soften.",
      "Your jaw and the back of your neck.",
      "Your shoulders. Notice if they're holding anything.",
      "Down your arms, to your hands and fingertips.",
      "Your chest, rising and falling with each breath.",
      "Your stomach. Let it be soft.",
      "Your lower back, resting against the chair or floor.",
      "Your hips and the tops of your legs.",
      "Your knees. Your calves.",
      "Your feet and each of your toes.",
      "Now feel your whole body at once, breathing.",
      "If your mind wandered, that's fine. You came back.",
      "Rest here. Nothing else to do.",
      "Begin to move your fingers and toes.",
      "Take a deep breath in, and let it out.",
      "Open your eyes when you're ready.",
    ],
  }),
  R({
    id: "breathe-recharge", cat: "breathe", title: "Breathe and Recharge", minutes: 3, look: "dawn", needs: ["energy", "break"], breath: "even",
    short: "Even breaths to wake you up.",
    desc: "Equal breaths in and out, at a steady pace. Good for the afternoon slump.",
  }),
  R({
    id: "gratitude", cat: "recharge", title: "A Moment of Gratitude", minutes: 5, look: "sand", needs: ["break", "relax"],
    short: "Notice what's going right.",
    desc: "A few minutes to notice the good things, big or small. It's easy to skip past them.",
    cues: [
      "Get comfortable and take a breath.",
      "Think of one small thing today that went okay. Maybe a good coffee. A kind word.",
      "Stay with it. Let yourself enjoy it again.",
      "Now think of a person who made your week a little easier.",
      "What did they do? Picture it.",
      "If you want, plan to tell them. A short message is enough.",
      "Now something about yourself. Something you handled well lately.",
      "Give yourself a little credit for it.",
      "Breathe in. Notice how this feels.",
      "Breathe out slowly.",
      "Carry one of these with you for the rest of the day.",
    ],
  }),
  R({
    id: "end-of-day", cat: "unwind", title: "End-of-Day Reset", minutes: 5, look: "dusk", needs: ["relax", "stressed", "break"],
    short: "Close the laptop in your head too.",
    desc: "A way to finish work so it doesn't follow you home. Wrap up, note what's next, and let it go.",
    cues: [
      "The workday is wrapping up. Take a breath.",
      "Think about today. What got done? Even small things count.",
      "Is there anything you need to remember for tomorrow? Write it down so your mind doesn't have to hold it.",
      "Now picture closing a door behind you.",
      "Work will be there tomorrow. You don't need to carry it tonight.",
      "Roll your shoulders. Stretch your neck side to side.",
      "Breathe in... and let out a long breath.",
      "What are you looking forward to tonight?",
      "Shift your attention there.",
      "One more slow breath. You're done for today.",
    ],
  }),
  R({
    id: "visualization", cat: "clear", title: "Guided Visualization", minutes: 7, look: "sea", needs: ["relax", "break"],
    short: "A short walk somewhere calm.",
    desc: "Close your eyes and picture a quiet place. A coast at the end of the day, a breeze, nowhere to be.",
    cues: [
      "Close your eyes and take a slow breath.",
      "Picture a path that leads down to the water.",
      "The air is warm. There's a light breeze.",
      "You walk slowly. There's no rush.",
      "You can hear waves rolling in and out.",
      "You reach the sand. Notice how it feels under your feet.",
      "Find a spot to sit and look out at the water.",
      "Breathe with the waves. In as they come in. Out as they pull away.",
      "The sun is low. Everything is soft and warm.",
      "Let any worry float out on the water.",
      "Stay here a while. This place is yours.",
      "You can come back any time.",
      "Start to walk back up the path, slowly.",
      "Notice the room around you again.",
      "Open your eyes when you're ready.",
    ],
  }),
  R({
    id: "ground", cat: "calm", title: "Ground Yourself", minutes: 3, look: "forest", needs: ["stressed", "focus"],
    short: "Five things you can see. Right now.",
    desc: "A quick way back to the present when your mind is racing. Use your senses to come back to where you are.",
    cues: [
      "Let's slow things down. Feel your feet on the floor.",
      "Look around. Name five things you can see.",
      "Now four things you can feel. Your clothes, the chair, the air.",
      "Three things you can hear.",
      "Two things you can smell, or like the smell of.",
      "One slow breath.",
      "You're here. Right now, you're okay.",
    ],
  }),
  R({
    id: "relax-body", cat: "unwind", title: "Relax Your Body", minutes: 5, look: "sand", needs: ["relax"],
    short: "Let the tightness melt off.",
    desc: "A gentle settle, starting with your breath and working out to your hands, face and shoulders.",
    cues: [
      "Get comfortable. Take a deep breath in, and let it out with a sigh.",
      "Let your shoulders drop away from your ears.",
      "Unclench your hands. Let your fingers rest open.",
      "Soften the space between your eyebrows.",
      "Let your jaw hang a little loose.",
      "Breathe into your belly, slow and easy.",
      "With each breath out, let your body get a little heavier.",
      "Notice anywhere that's still holding on. Let it be, or let it go.",
      "Rest here for a few breaths.",
      "Take one more full breath, and come back slowly.",
    ],
  }),
  R({
    id: "sleep", cat: "unwind", title: "Prepare for Sleep", minutes: 10, look: "night", needs: ["relax"],
    short: "Wind down for a better night.",
    desc: "Lights low, phone down after this. A slow wind-down to help your body get ready for sleep.",
    cues: [
      "Get comfortable in bed, or wherever you're winding down.",
      "Let your body sink into what's holding it.",
      "Breathe in slowly... and out even slower.",
      "Today is done. You did what you could.",
      "If thoughts come up, picture setting them on a shelf for tomorrow.",
      "Bring your attention to your feet. Let them get heavy and warm.",
      "Your legs. Heavy and warm.",
      "Your stomach and chest, rising and falling.",
      "Your arms and hands. Heavy and still.",
      "Your shoulders, your neck, your face. All soft.",
      "Now just breathe. In... and out.",
      "Each breath out a little longer.",
      "Nothing left to do. Nowhere to be.",
      "Let your breathing slow on its own.",
      "Rest here. Let sleep come when it's ready.",
    ],
  }),
  R({
    id: "mindful-pause", cat: "clear", title: "Mindful Pause", minutes: 2, look: "sky", needs: ["break", "focus"],
    short: "Two minutes. Just this.",
    desc: "The shortest way to step out of autopilot.",
    cues: [
      "Stop what you're doing for two minutes.",
      "Feel your breath. Don't change it, just notice it.",
      "Notice what you can hear.",
      "Notice how your body feels in the chair.",
      "One slow breath in... and out.",
      "Back to your day, a little more present.",
    ],
  }),
  R({
    id: "difficult-day", cat: "calm", title: "Reset After a Difficult Day", minutes: 5, look: "dusk", needs: ["stressed", "relax"],
    short: "Some days are just hard.",
    desc: "For the days that took more than they gave. A few minutes to be kind to yourself before the evening.",
    cues: [
      "Today was a lot. It makes sense if you feel tired.",
      "Take a breath in... and let it out slowly.",
      "You don't have to figure anything out right now.",
      "Put a hand on your chest or your stomach if that feels okay.",
      "Feel it rise and fall.",
      "What would you say to a friend who had a day like this?",
      "Try saying that to yourself.",
      "Breathe in steadiness. Breathe out the weight of the day.",
      "Think of one thing you can do for yourself tonight. Something small and kind.",
      "Plan to do it.",
      "Tomorrow is a new day. Take one more breath.",
      "If things feel heavy for a while, reach out to someone. You don't have to carry it alone.",
    ],
  }),
  R({
    id: "intention", cat: "recharge", title: "Start with Intention", minutes: 5, look: "dawn", needs: ["focus", "energy"],
    short: "Decide how you want to show up.",
    desc: "Not a to-do list. One word for how you want to be today.",
    cues: [
      "Sit comfortably and take a slow breath.",
      "Before the day takes over, ask: how do I want to show up today?",
      "Pick one word. Patient. Focused. Kind. Curious. Whatever fits.",
      "Say it to yourself a few times.",
      "Picture a moment today where that word will matter.",
      "See yourself handling it the way you'd like to.",
      "Breathe in that word. Breathe out anything in the way.",
      "If the day gets busy, come back to your word.",
      "One more breath. Go have a good day.",
    ],
  }),
  R({
    id: "eyes-closed", cat: "calm", title: "One-Minute Eyes-Closed Pause", minutes: 1, look: "night", needs: ["break"],
    short: "Close your eyes. That's it.",
    desc: "One minute with your eyes closed. It helps more than you'd think.",
    cues: ["Close your eyes.", "Let your breath slow down.", "Notice the quiet behind your eyes.", "One more breath.", "Open your eyes."],
  }),
  // breathing exercises (visualizer)
  R({ id: "box-breathing", cat: "breathe", title: "Box Breathing", minutes: 3, look: "sky", needs: ["focus", "stressed"], breath: "box", short: "In, hold, out, hold. Four counts each.", desc: "A steady pattern to calm your nerves and sharpen focus. Hold too long? Switch off the holds any time." }),
  R({ id: "slow-breathing", cat: "breathe", title: "Slow Breathing", minutes: 3, look: "sea", needs: ["relax"], breath: "slow", short: "Breathe out longer than you breathe in.", desc: "A longer breath out tells your body it's okay to slow down. No holds." }),
  R({ id: "relax-breathing", cat: "breathe", title: "Breathing to Relax", minutes: 5, look: "night", needs: ["relax", "stressed"], breath: "relax", short: "Soft and slow for five minutes.", desc: "A gentle, slow rhythm for winding down." }),
  R({ id: "before-big-moment", cat: "breathe", title: "Before a Big Moment", minutes: 1, look: "dawn", needs: ["stressed", "focus"], breath: "before", short: "One minute before a hard conversation or presentation.", desc: "Short and steady. Use it right before something that makes you nervous." }),
  R({ id: "one-minute-breath", cat: "breathe", title: "One-Minute Breath", minutes: 1, look: "sky", needs: ["break", "relax"], breath: "even", short: "Sixty seconds, one breath at a time.", desc: "The smallest reset there is." }),

  // ---------------- Move ----------------
  M({
    id: "desk-stretch", cat: "work", title: "Five-Minute Desk Stretch", minutes: 5, look: "sky", needs: ["move", "break", "energy"],
    short: "Loosen up without leaving your chair.",
    desc: "A full stretch you can do at your desk. Great after a long block of computer work.",
    steps: [
      { name: "Reach up", secs: 30, how: "Sit tall. Lace your fingers and reach your palms up to the ceiling. Breathe.", easier: "Reach one arm at a time." },
      { name: "Side bend", secs: 40, how: "Reach your right arm overhead and lean gently left. Switch halfway.", easier: "Keep your hand on your head instead of reaching." },
      { name: "Seated twist", secs: 40, how: "Hold the back or arm of your chair and turn your chest gently to the right. Switch halfway.", easier: "Turn just your head and shoulders." },
      { name: "Neck release", secs: 40, how: "Drop your right ear toward your right shoulder. Breathe. Switch halfway.", easier: "Go only as far as feels easy." },
      { name: "Chest opener", secs: 30, how: "Clasp your hands behind your back, or hold the chair, and lift your chest.", easier: "Just squeeze your shoulder blades together." },
      { name: "Ankle circles", secs: 30, how: "Lift one foot and circle your ankle both ways. Switch halfway." },
      { name: "Wrist rolls", secs: 30, how: "Roll your wrists slowly in both directions. Open and close your hands." },
      { name: "Breathe", secs: 30, how: "Sit back, close your eyes and take three slow breaths." },
    ],
  }),
  M({
    id: "neck-shoulders", cat: "work", title: "Neck & Shoulder Release", minutes: 3, look: "sand", needs: ["move", "stressed"],
    short: "Where screen time likes to hide.",
    desc: "Gentle moves for the neck and shoulders. Slow and small is better than big and fast.",
    steps: [
      { name: "Shoulder rolls", secs: 30, how: "Roll your shoulders up, back and down. Slowly. Then reverse." },
      { name: "Ear to shoulder", secs: 40, how: "Tilt your right ear toward your right shoulder. Breathe. Switch halfway." },
      { name: "Chin tucks", secs: 30, how: "Pull your chin straight back, like making a double chin. Hold 3 seconds, release. Repeat.", easier: "Smaller movement is fine." },
      { name: "Look over your shoulder", secs: 40, how: "Turn your head to look over your right shoulder. Hold. Switch halfway." },
      { name: "Shrug and drop", secs: 20, how: "Lift your shoulders up to your ears, hold, then let them drop. Three times." },
      { name: "Rest", secs: 20, how: "Let your arms hang heavy and breathe." },
    ],
  }),
  M({
    id: "wrists-hands", cat: "work", title: "Wrist & Hand Stretches", minutes: 2, look: "sky", needs: ["move", "break"],
    short: "For keyboard and mouse days.",
    desc: "Quick relief for hands that type all day.",
    steps: [
      { name: "Open and close", secs: 20, how: "Make a fist, then spread your fingers wide. Repeat." },
      { name: "Wrist circles", secs: 20, how: "Circle your wrists slowly, both directions." },
      { name: "Prayer stretch", secs: 30, how: "Press your palms together in front of your chest and lower them slowly until you feel a gentle stretch." },
      { name: "Finger pull", secs: 30, how: "Gently pull each finger back one at a time. Switch hands halfway.", easier: "Skip the pull and just spread your fingers." },
      { name: "Shake it out", secs: 20, how: "Let your hands hang and shake them loosely." },
    ],
  }),
  M({
    id: "posture-reset", cat: "work", title: "Posture Reset", minutes: 2, look: "dawn", needs: ["move", "focus"],
    short: "Stack yourself back up.",
    desc: "A two-minute check to undo the screen slouch.",
    steps: [
      { name: "Feet flat", secs: 15, how: "Put both feet flat on the floor, hip-width apart." },
      { name: "Sit tall", secs: 25, how: "Imagine a string pulling the top of your head up. Lengthen your spine." },
      { name: "Shoulders back", secs: 25, how: "Roll your shoulders back and let them settle down, away from your ears." },
      { name: "Chin level", secs: 20, how: "Bring your chin back so your ears line up over your shoulders." },
      { name: "Screen check", secs: 20, how: "Is the top of your screen near eye level? Adjust if you can." },
      { name: "Breathe", secs: 15, how: "Take a deep breath into your belly. Hold the posture lightly, not stiffly." },
    ],
  }),
  M({
    id: "seated-mobility", cat: "work", title: "Seated Mobility", minutes: 5, look: "forest", needs: ["move", "energy"],
    short: "Get everything moving, sitting down.",
    desc: "Works for any desk, wheelchair or chair. Keep every move gentle.",
    steps: [
      { name: "Arm circles", secs: 40, how: "Arms out to the sides, small circles forward, then back." },
      { name: "Knee lifts", secs: 40, how: "Lift one knee a few inches, lower it, switch. Keep a steady rhythm.", easier: "Just press your heels into the floor, one at a time." },
      { name: "Torso turns", secs: 40, how: "Hands on your shoulders, turn slowly side to side." },
      { name: "Leg extensions", secs: 40, how: "Straighten one leg out in front, hold for a second, lower. Switch.", easier: "Point and flex your toes instead." },
      { name: "Cat-cow, seated", secs: 40, how: "Hands on your knees. Arch your back and look up, then round and look down. Slowly." },
      { name: "Shoulder blade squeeze", secs: 30, how: "Squeeze your shoulder blades together, hold, release." },
      { name: "Breathe", secs: 30, how: "Three slow breaths. Notice how you feel." },
    ],
  }),
  M({
    id: "movement-break", cat: "work", title: "Ten-Minute Movement Break", minutes: 10, look: "dawn", needs: ["move", "energy", "break"],
    short: "Up from the desk and back better.",
    desc: "Stand up, move around, come back fresh. Every move has a seated option.",
    steps: [
      { name: "Stand and reach", secs: 45, how: "Stand up, reach both arms overhead and stretch tall.", easier: "Do it seated." },
      { name: "Take the stairs", secs: 90, how: "Find a staircase and climb a flight at an easy pace. Pause at the top, then come back down slowly.", easier: "Seated: lift one knee, then the other, for the full time." },
      { name: "Find a window", secs: 60, how: "Walk to the nearest window and find three things moving outside.", easier: "Seated: look as far into the distance as you can and blink slowly." },
      { name: "Wall push-ups", secs: 60, how: "Hands on a wall at shoulder height. Bend your elbows, then push away. Go slow.", easier: "Push against your desk edge while seated." },
      { name: "Calf raises", secs: 45, how: "Hold the back of a chair. Rise up onto your toes, then lower slowly.", easier: "Seated: lift your heels while keeping your toes down." },
      { name: "Walk", secs: 120, how: "Walk somewhere, even just around the office or your home. Get a glass of water.", easier: "Seated: swing your arms and breathe deeply." },
      { name: "Forward fold", secs: 45, how: "Soften your knees and let your upper body hang toward the floor.", easier: "Seated: lean forward over your knees." },
      { name: "Shoulder rolls", secs: 45, how: "Roll your shoulders back and down a few times." },
      { name: "Breathe", secs: 45, how: "Stand or sit tall. Three slow, full breaths." },
    ],
  }),
  M({
    id: "walk-10", cat: "moving", title: "Take a 10-Minute Walk", minutes: 10, look: "forest", needs: ["move", "energy", "stressed", "break"],
    short: "Outside if you can. Anywhere if you can't.",
    desc: "A simple guided walk. Easy pace to start, a little quicker in the middle, slow to finish. Notice things along the way.",
    steps: [
      { name: "Easy start", secs: 120, how: "Walk at a relaxed pace. Let your arms swing. Notice what's around you." },
      { name: "Pick it up", secs: 180, how: "Walk a little faster, like you're running a bit late. Breathe through your nose if you can.", easier: "Stay at an easy pace. Any walking counts." },
      { name: "Look around", secs: 120, how: "Notice three things you haven't noticed before. A color, a sound, a smell." },
      { name: "Slow down", secs: 120, how: "Ease back to a relaxed pace. Let your breath settle." },
      { name: "Finish", secs: 60, how: "Stop, stand tall, take one deep breath. Nice work." },
    ],
  }),
  M({
    id: "bodyweight", cat: "moving", title: "Beginner Bodyweight", minutes: 7, look: "dawn", needs: ["move", "energy"], level: "Moderate",
    short: "A short, simple strength circuit.",
    desc: "No equipment, low impact, about seven minutes. Rest any time you need to.",
    steps: [
      { name: "Warm up: arm swings", secs: 45, how: "Swing your arms gently forward and back, then across your body. Let your shoulders loosen." },
      { name: "Chair squats", secs: 45, how: "Stand in front of a chair. Sit back slowly until you touch it, then stand up.", easier: "Use your hands on your knees or the armrests to help." },
      { name: "Rest", secs: 15, how: "Shake it out." },
      { name: "Wall push-ups", secs: 45, how: "Hands on the wall, bend your elbows, push back.", easier: "Stand closer to the wall." },
      { name: "Rest", secs: 15, how: "Breathe." },
      { name: "Step-backs", secs: 45, how: "Step one foot back into a small lunge, return, switch.", easier: "Hold a chair for balance, or just step back and tap." },
      { name: "Rest", secs: 15, how: "Breathe." },
      { name: "Standing knee lifts", secs: 45, how: "Lift one knee toward your hands, lower, switch. Keep it steady.", easier: "Seated knee lifts." },
      { name: "Rest", secs: 15, how: "Breathe." },
      { name: "Glute bridge or chair stand", secs: 45, how: "Lie on your back, feet flat, lift your hips. Or stand up and sit down from a chair slowly.", easier: "Squeeze your glutes while seated." },
      { name: "Cool down", secs: 60, how: "Walk slowly and take deep breaths. Stretch whatever feels tight." },
    ],
  }),
  M({
    id: "energizer", cat: "moving", title: "Five-Minute Energizer", minutes: 5, look: "sand", needs: ["energy", "move"],
    short: "For the 3 p.m. slump.",
    desc: "Quick, low-impact movement to wake your body up.",
    steps: [
      { name: "Shake out", secs: 30, how: "Shake your hands, arms, then legs. Loosen up." },
      { name: "Big arm circles", secs: 40, how: "Swing your arms in big circles, forward then back." },
      { name: "Go somewhere", secs: 60, how: "Walk to the farthest room or hallway you can reach in 30 seconds, then walk back.", easier: "Seated: reach your arms out wide and twist side to side." },
      { name: "Reach and twist", secs: 40, how: "Reach your right hand across to the left, then switch. Keep it flowing." },
      { name: "Calf raises", secs: 30, how: "Hold a counter or wall. Rise up onto your toes, then lower slowly.", easier: "Seated: lift your heels while your toes stay down." },
      { name: "Slow down", secs: 50, how: "March slowly and take big breaths." },
      { name: "Stretch tall", secs: 50, how: "Reach up, then fold forward softly. Come back up slowly." },
    ],
  }),
  M({
    id: "morning-stretch", cat: "stretch", title: "Morning Stretches", minutes: 5, look: "dawn", needs: ["energy", "move"],
    short: "Wake your body up gently.",
    desc: "A slow start for stiff mornings. Do it beside your bed or on the floor.",
    steps: [
      { name: "Full body reach", secs: 40, how: "Reach your arms up and point your toes. Make yourself long." },
      { name: "Knees side to side", secs: 50, how: "Lying down or seated, let your knees fall gently side to side." },
      { name: "Cat-cow", secs: 50, how: "On hands and knees or seated, arch and round your back slowly.", easier: "Seated version with hands on your knees." },
      { name: "Hamstring stretch", secs: 50, how: "Sit with one leg straight and reach toward your toes. Switch halfway.", easier: "Keep a soft bend in your knee." },
      { name: "Side stretch", secs: 40, how: "Reach one arm overhead and lean the other way. Switch." },
      { name: "Neck and shoulders", secs: 40, how: "Roll your shoulders and tilt your head side to side." },
      { name: "Breathe", secs: 30, how: "Three deep breaths. Ready for the day." },
    ],
  }),
  M({
    id: "full-body-stretch", cat: "stretch", title: "Full-Body Stretch", minutes: 8, look: "forest", needs: ["move", "relax"],
    short: "Head to toe, one stretch at a time.",
    desc: "A longer stretch for when everything feels tight. Hold each one gently and breathe.",
    steps: [
      { name: "Neck", secs: 50, how: "Tilt your head ear to shoulder, then chin to chest. Slowly." },
      { name: "Shoulders and chest", secs: 50, how: "Clasp your hands behind you and open your chest." },
      { name: "Arms", secs: 50, how: "Pull one arm across your chest with the other hand. Switch halfway." },
      { name: "Side body", secs: 50, how: "Reach up and lean to one side, then the other." },
      { name: "Upper back", secs: 40, how: "Clasp your hands in front, round your back, and push your hands away." },
      { name: "Hips", secs: 60, how: "Seated: cross one ankle over the opposite knee and lean forward a little. Switch halfway.", easier: "Just sit tall with your feet wide." },
      { name: "Hamstrings", secs: 60, how: "Put one heel out in front, keep your back flat and lean forward. Switch halfway." },
      { name: "Quads", secs: 50, how: "Holding a chair, bend one knee and hold your foot behind you. Switch halfway.", easier: "Lie on your side, or skip this one." },
      { name: "Calves", secs: 40, how: "Step one foot back and press the heel down. Switch halfway." },
      { name: "Rest", secs: 30, how: "Stand or sit tall and breathe." },
    ],
  }),
  M({
    id: "lower-back", cat: "stretch", title: "Lower-Back Mobility", minutes: 5, look: "sand", needs: ["move", "relax"],
    short: "Gentle moves for a stiff back.",
    desc: "Slow, small movements. Stop if anything causes pain.",
    steps: [
      { name: "Pelvic tilts", secs: 50, how: "Seated or lying down, gently tilt your pelvis forward and back." },
      { name: "Knee to chest", secs: 60, how: "Lying down, pull one knee gently toward your chest. Switch halfway.", easier: "Seated: hug one knee toward you." },
      { name: "Gentle twist", secs: 60, how: "Lying down, let both knees fall to one side. Switch halfway.", easier: "Seated twist, holding the chair." },
      { name: "Child's pose", secs: 50, how: "On your knees, sit back toward your heels and reach your arms forward.", easier: "Seated: fold forward over your legs." },
      { name: "Cat-cow", secs: 40, how: "Arch and round your back slowly." },
      { name: "Rest", secs: 40, how: "Lie or sit comfortably and breathe into your lower back." },
    ],
  }),
  M({
    id: "hips-legs", cat: "stretch", title: "Hip & Leg Stretches", minutes: 5, look: "forest", needs: ["move"],
    short: "Undo a long day of sitting.",
    desc: "Sitting tightens the hips. A few minutes here goes a long way.",
    steps: [
      { name: "Hip flexor", secs: 60, how: "Step one foot back into a small lunge, tuck your hips under. Switch halfway.", easier: "Hold a chair, or do it half-kneeling on a cushion." },
      { name: "Figure four", secs: 60, how: "Seated, cross one ankle over the other knee and sit tall. Switch halfway." },
      { name: "Hamstrings", secs: 60, how: "Heel out in front, flat back, lean forward gently. Switch halfway." },
      { name: "Inner thighs", secs: 50, how: "Seated with feet wide, lean forward a little.", easier: "Smaller range is fine." },
      { name: "Calves", secs: 40, how: "Step one foot back and press the heel down. Switch." },
      { name: "Rest", secs: 30, how: "Shake out your legs and breathe." },
    ],
  }),
  M({
    id: "evening-stretch", cat: "stretch", title: "Evening Relaxation Stretch", minutes: 5, look: "night", needs: ["relax"],
    short: "Slow down before bed.",
    desc: "Calm, easy stretches to help your body shift into rest mode.",
    steps: [
      { name: "Neck rolls", secs: 40, how: "Slow half circles with your head, ear to ear." },
      { name: "Forward fold", secs: 50, how: "Sit or stand and fold forward softly. Let your head hang.", easier: "Seated, rest your forearms on your thighs." },
      { name: "Gentle twist", secs: 60, how: "Lying down, let your knees fall to one side. Switch halfway.", easier: "Seated twist." },
      { name: "Legs up", secs: 60, how: "Lie down with your legs resting up a wall or on a chair.", easier: "Lie flat with a pillow under your knees." },
      { name: "Breathe", secs: 90, how: "Stay lying down. Breathe slowly, a little longer out than in." },
    ],
  }),
  // healthy habits: short reads
  M({ id: "hydration", cat: "habits", title: "The Hydration Habit", minutes: 2, look: "sea", needs: ["energy", "focus"], short: "The easiest energy boost there is.", read: [
    "Being even a little dehydrated can make you feel tired, foggy or cranky. The fix is simple, but it needs to be easy to remember.",
    "Keep a water bottle where you can see it. On your desk, in your bag, in the car.",
    "Tie it to things you already do. A glass with each meal. A refill every time you get up from your desk.",
    "Coffee and tea count. So does food with a lot of water in it, like fruit and soup.",
    "Try it for a week: one glass when you wake up, and one with every meal. Notice how you feel.",
  ] }),
  M({ id: "sleep-habits", cat: "habits", title: "Sleep Habits That Help", minutes: 3, look: "night", needs: ["relax", "energy"], short: "Small changes for better nights.", read: [
    "Sleep affects almost everything: mood, focus, patience, energy. A few habits can help.",
    "Keep a regular wake-up time, even on weekends. It's the anchor for everything else.",
    "Give yourself a wind-down: dim the lights and put screens away 30 minutes before bed if you can.",
    "Keep your room cool, dark and quiet. A fan or white noise can help.",
    "Can't sleep? Get up, do something calm in low light, and go back when you feel sleepy.",
    "If sleep is a struggle for weeks, it's worth talking to a doctor.",
  ] }),
  M({ id: "energy-management", cat: "habits", title: "Managing Your Energy", minutes: 3, look: "sand", needs: ["energy", "focus"], short: "Work with your rhythm, not against it.", read: [
    "Most people have a time of day when they think best. Notice yours.",
    "Put your hardest work in your best hours. Save email and admin for the slumps.",
    "Take short breaks every 60 to 90 minutes. Stand up, look away from the screen, move a little.",
    "Eat something with protein when energy dips, instead of only sugar.",
    "A five-minute walk often does more than another coffee.",
  ] }),
  M({ id: "everyday-nutrition", cat: "habits", title: "Everyday Eating, Simply", minutes: 2, look: "forest", needs: ["energy"], short: "No diets. Just a few easy ideas.", read: [
    "This isn't about rules or diets. Just a few ideas that make everyday eating a little easier.",
    "Add before you subtract: one more vegetable or fruit a day is a good start.",
    "Keep easy snacks around for busy days, like nuts, fruit or yogurt.",
    "Eat lunch away from your desk when you can. Even ten minutes helps.",
    "Anything specific about your health or diet is a conversation for your doctor.",
  ] }),
  M({ id: "movement-routine", cat: "habits", title: "Building a Routine That Sticks", minutes: 3, look: "dawn", needs: ["move", "energy"], short: "Start smaller than you think.", read: [
    "The best routine is the one you'll actually do. Start small enough that it feels almost too easy.",
    "Pick a time and attach it to something you already do: after coffee, after lunch, after you park.",
    "Five minutes counts. A walk counts. Stretching counts.",
    "Missed a day? Just do the next one. Two misses in a row is the only thing to avoid.",
    "Try one of the challenges in Thrive for a ready-made plan.",
  ] }),
];

// ---------------- Breathing patterns ----------------

export interface BreathPattern { id: BreathId; name: string; inS: number; hold1: number; outS: number; hold2: number; line: string }
export const BREATHS: BreathPattern[] = [
  { id: "box", name: "Box breathing", inS: 4, hold1: 4, outS: 4, hold2: 4, line: "In 4, hold 4, out 4, hold 4" },
  { id: "slow", name: "Slow breathing", inS: 4, hold1: 0, outS: 6, hold2: 0, line: "In 4, out 6" },
  { id: "relax", name: "Relaxing breath", inS: 4, hold1: 0, outS: 8, hold2: 0, line: "In 4, out 8" },
  { id: "even", name: "Even breathing", inS: 4, hold1: 0, outS: 4, hold2: 0, line: "In 4, out 4" },
  { id: "before", name: "Steady breath", inS: 4, hold1: 1, outS: 6, hold2: 0, line: "In 4, a short pause, out 6" },
];

// ---------------- Sounds (generated in the browser) ----------------

export type MusicId = "spa" | "bowls" | "piano" | "chimes";
export type NatureId = "rain" | "ocean" | "forest" | "stream" | "brown" | "white";
export type SoundId = MusicId | NatureId;
export const MUSIC: { id: MusicId; name: string; line: string; look: Look }[] = [
  { id: "spa", name: "Spa", line: "Warm, slow and soft", look: "sand" },
  { id: "bowls", name: "Singing bowls", line: "Low, ringing tones", look: "dusk" },
  { id: "piano", name: "Soft piano", line: "Gentle notes, drifting", look: "night" },
  { id: "chimes", name: "Wind chimes", line: "Light and airy", look: "sky" },
];
export const NATURE: { id: NatureId; name: string; look: Look }[] = [
  { id: "rain", name: "Rain", look: "sky" },
  { id: "ocean", name: "Ocean waves", look: "sea" },
  { id: "forest", name: "Forest", look: "forest" },
  { id: "stream", name: "Stream", look: "forest" },
  { id: "brown", name: "Deep noise", look: "night" },
  { id: "white", name: "White noise", look: "sky" },
];
export const SOUNDS: { id: SoundId; name: string; look: Look }[] = [...MUSIC, ...NATURE];

// Scenes: short, looping nature videos to rest your eyes on while you breathe. HR uploads them in the Console
// (free Pexels clips work well). Each one brings its matching nature sound.
// The sound bath's spoken lines (voice keys sb.0, sb.1, sb.2).
export const BATH_LINES = [
  "Welcome to your sound bath. Get comfortable. Sit back, or lie down if you can, and let your eyes close.",
  "There's nothing to do here. Let the sound wash over you. If your mind wanders, just come back to the next bowl.",
  "Slowly begin to come back. Wiggle your fingers and toes. Take a deep breath, and open your eyes when you're ready.",
];

export type SceneId = "forest" | "ocean" | "lake" | "rain" | "snow" | "waterfall" | "dusk";
export const SCENES: { id: SceneId; name: string; nature?: NatureId; look: Look; find: string }[] = [
  { id: "forest", name: "Forest light", nature: "forest", look: "forest", find: "sunlight forest canopy" },
  { id: "ocean", name: "Ocean shore", nature: "ocean", look: "sea", find: "calm ocean waves beach" },
  { id: "lake", name: "Mountain lake", look: "sky", find: "calm mountain lake reflection" },
  { id: "rain", name: "Rain on glass", nature: "rain", look: "sky", find: "rain on window" },
  { id: "snow", name: "Falling snow", look: "night", find: "snow falling forest" },
  { id: "waterfall", name: "Waterfall", nature: "stream", look: "forest", find: "waterfall slow motion" },
  { id: "dusk", name: "Desert dusk", look: "dusk", find: "desert sunset sky" },
];
export const isSceneId = (x: unknown): x is SceneId => SCENES.some((sc) => sc.id === x);
export type SceneFile = { v: string; p?: string; at: string };
export const isMusic = (id: string): id is MusicId => MUSIC.some((m) => m.id === id);

// ---------------- Monthly themes and challenges ----------------

export interface Challenge { title: string; goal: string; how: string; days: "daily" | "weekdays" | "3x"; tryId: string }
export interface Theme { month: number; title: string; line: string; challenge: Challenge }
export const THEMES: Theme[] = [
  { month: 1, title: "Fresh Start", line: "Small habits, started now.", challenge: { title: "Morning Movement", goal: "Start the day with a short movement activity", how: "Any stretch or walk in the morning counts. Check in when you do it.", days: "weekdays", tryId: "morning-stretch" } },
  { month: 2, title: "Find Your Balance", line: "A little steadier, a little calmer.", challenge: { title: "Stretch It Out", goal: "Complete a five-minute stretch every day", how: "Pick any stretch from Move. Check in each day you do it.", days: "daily", tryId: "desk-stretch" } },
  { month: 3, title: "Move More", line: "More movement, spread through the day.", challenge: { title: "Move More", goal: "Take a movement break each workday", how: "Any Move activity, or a quick walk. Check in each workday.", days: "weekdays", tryId: "movement-break" } },
  { month: 4, title: "Stress Less", line: "Tools for the busy days.", challenge: { title: "Daily Breath", goal: "One breathing exercise every day", how: "Even one minute counts. Check in each day.", days: "daily", tryId: "box-breathing" } },
  { month: 5, title: "Mental Wellness", line: "Take care of your head, too.", challenge: { title: "Five Minutes for You", goal: "One Reset session every weekday", how: "Any guided Reset. Check in each weekday.", days: "weekdays", tryId: "find-calm" } },
  { month: 6, title: "Get Outside", line: "Fresh air helps more than you'd think.", challenge: { title: "Get Outside", goal: "Spend time outdoors three times a week", how: "A walk, lunch outside, anything. Check in when you do it.", days: "3x", tryId: "walk-10" } },
  { month: 7, title: "Recharge", line: "Rest counts as productive.", challenge: { title: "Real Breaks", goal: "Take one real break every workday", how: "Step away from the screen for five minutes. Check in each day.", days: "weekdays", tryId: "mindful-pause" } },
  { month: 8, title: "Healthy Habits", line: "Small things that add up.", challenge: { title: "Hydration Habit", goal: "Build a consistent hydration routine", how: "A glass of water with each meal. Check in each day you do.", days: "daily", tryId: "hydration" } },
  { month: 9, title: "Reset Your Routine", line: "A good time to start again.", challenge: { title: "20-Minute Challenge", goal: "Walk for 20 minutes, three times a week", how: "Two 10-minute walks count. Check in when you finish.", days: "3x", tryId: "walk-10" } },
  { month: 10, title: "Sleep & Recovery", line: "Better nights, better days.", challenge: { title: "Wind Down", goal: "A wind-down routine before bed", how: "Screens away, lights low, a Reset if you want. Check in each night.", days: "daily", tryId: "sleep" } },
  { month: 11, title: "Gratitude", line: "Notice what's going right.", challenge: { title: "Three Good Things", goal: "Notice three good things each day", how: "Think of them, or write them down. Check in each day.", days: "daily", tryId: "gratitude" } },
  { month: 12, title: "Find Your Calm", line: "A calmer end to the year.", challenge: { title: "Daily Calm", goal: "Five calm minutes a day", how: "Any Reset or breathing exercise. Check in each day.", days: "daily", tryId: "find-calm" } },
];

/** Thrive Drops: a short prompt in the Hub that links to one activity. Changes by time of day. */
export const DROPS: { text: string; id: string; when: "am" | "mid" | "pm" | "any" }[] = [
  { text: "Have five minutes? Take a moment to reset.", id: "find-calm", when: "any" },
  { text: "You've been sitting for a while. Try this quick stretch.", id: "desk-stretch", when: "mid" },
  { text: "Feeling overwhelmed? Try a guided breathing exercise.", id: "box-breathing", when: "any" },
  { text: "A little movement makes a big difference.", id: "energizer", when: "mid" },
  { text: "Start the day on your terms.", id: "morning-reset", when: "am" },
  { text: "Wrapping up? Leave work at work.", id: "end-of-day", when: "pm" },
];

// ---------------- Settings (Console) ----------------

export interface ThriveSettings {
  custom: Experience[]; // experiences HR added
  edits: Record<string, Partial<Experience>>; // changes to built-in ones (title, short, status, scope, audio)
  featured: { from: string; id: string }[]; // scheduled Daily Reset picks (yyyy-mm-dd)
  themes: Record<string, { title?: string; line?: string; challenge?: Partial<Challenge> }>; // "1".."12"
  voiceId?: string; // ElevenLabs voice for the natural voice (blank = the default soft voice)
  scenes?: Partial<Record<SceneId, SceneFile>>; // uploaded scene videos (storage paths), changed only through the scene actions
  runCoach?: RunCoach; // running tips on the 5K and half marathon goals
}
export interface RunCoach { name: string; line: string; tips: string[]; videos: string[] }
// Starter tips. Edit them in Console > Thrive > Running coach (have the coach read them before they go out).
export const DEFAULT_RUN_COACH: RunCoach = {
  name: "Coach Jessica", line: "Running coach", videos: [],
  tips: [
    "Easy days should feel easy. If you can't talk in full sentences, slow down. That's where most of your fitness gets built.",
    "Start every run with five minutes of brisk walking. Your legs and lungs will thank you.",
    "Shorter, quicker steps beat long strides. Land under your hips, not out in front of you.",
    "Walk breaks are a strategy, not a failure. Plenty of strong runners use them.",
    "Shoes matter more than any gear. Get fitted at a running store, and replace them every 300 to 500 miles.",
    "Sore is normal. Sharp pain in one spot is not. Take two days off and see how it feels.",
    "Sleep is training. Most of your progress happens while you rest.",
    "Drink water through the day, not just right before you run.",
    "If a week felt too hard, repeat it. The plan works for you, not the other way around.",
    "Run with a friend or your team. You'll show up more often.",
    "The week before race day, do less. You can't cram fitness, but you can arrive rested.",
    "Race day: nothing new. Same shoes, same breakfast, and start slower than you want to.",
  ],
};
export const EMPTY_SETTINGS: ThriveSettings = { custom: [], edits: {}, featured: [], themes: {} };

const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const ymd = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : undefined);
const ID = /^[a-z0-9][a-z0-9-]{1,48}$/;
const CATS: Cat[] = [...RESET_CATS, ...MOVE_CATS];
const LOOKS: Look[] = ["dawn", "sky", "sea", "dusk", "forest", "night", "sand"];
const NEED_IDS: Need[] = NEEDS.map((n) => n.id);

function cleanScope(v: unknown): "all" | string[] {
  if (Array.isArray(v)) { const ids = v.map((x) => s(x, 60)).filter(Boolean).slice(0, 200); return ids.length ? ids : "all"; }
  return "all";
}

function cleanExperience(x: unknown): Experience | null {
  const o = (x ?? {}) as Record<string, unknown>;
  const id = s(o.id, 50).toLowerCase();
  const cat = o.cat as Cat;
  const title = s(o.title, 80);
  if (!ID.test(id) || !CATS.includes(cat) || !title) return null;
  const side: Side = (MOVE_CATS as string[]).includes(cat) ? "move" : "reset";
  const lines = (v: unknown, n: number, len: number) => (Array.isArray(v) ? v.map((l) => s(l, len)).filter(Boolean).slice(0, n) : undefined);
  const steps = Array.isArray(o.steps) ? (o.steps as Record<string, unknown>[]).map((st) => ({ name: s(st.name, 60), secs: Math.max(5, Math.min(600, Math.round(Number(st.secs) || 30))), how: s(st.how, 300), easier: s(st.easier, 200) || undefined })).filter((st) => st.name && st.how).slice(0, 20) : undefined;
  return {
    id, side, cat, title,
    short: s(o.short, 120),
    desc: s(o.desc, 600) || undefined,
    minutes: Math.max(1, Math.min(60, Math.round(Number(o.minutes) || 5))),
    look: LOOKS.includes(o.look as Look) ? (o.look as Look) : "sky",
    needs: Array.isArray(o.needs) ? (o.needs as Need[]).filter((n) => NEED_IDS.includes(n)) : [],
    cues: lines(o.cues, 40, 240),
    breath: BREATHS.some((b) => b.id === o.breath) ? (o.breath as BreathId) : undefined,
    steps: steps?.length ? steps : undefined,
    read: lines(o.read, 12, 500),
    level: o.level === "Moderate" ? "Moderate" : side === "move" ? "Easy" : undefined,
    equipment: side === "move" ? s(o.equipment, 60) || "None" : undefined,
    mods: lines(o.mods, 8, 200),
    audio: typeof o.audio === "string" && /^thrive\/[\w./-]{1,200}$/.test(o.audio) ? o.audio : undefined,
    custom: true,
    scope: cleanScope(o.scope),
    status: o.status === "draft" || o.status === "archived" ? o.status : "live",
    publishOn: ymd(o.publishOn),
    expires: ymd(o.expires),
  };
}

function cleanEdit(x: unknown): Partial<Experience> {
  const o = (x ?? {}) as Record<string, unknown>;
  const e: Partial<Experience> = {};
  if (o.title) e.title = s(o.title, 80);
  if (o.short) e.short = s(o.short, 120);
  if (o.desc) e.desc = s(o.desc, 600);
  if (o.status === "archived" || o.status === "draft" || o.status === "live") e.status = o.status;
  if (o.scope !== undefined) e.scope = cleanScope(o.scope);
  if (typeof o.audio === "string" && /^thrive\/[\w./-]{1,200}$/.test(o.audio)) e.audio = o.audio;
  return e;
}

export function cleanSettings(x: unknown): ThriveSettings {
  const o = (x ?? {}) as Record<string, unknown>;
  const custom = (Array.isArray(o.custom) ? o.custom : []).map(cleanExperience).filter((e): e is Experience => !!e).slice(0, 200);
  const edits: Record<string, Partial<Experience>> = {};
  for (const [k, v] of Object.entries((o.edits ?? {}) as Record<string, unknown>)) if (LIBRARY.some((e) => e.id === k)) edits[k] = cleanEdit(v);
  const all = new Set([...LIBRARY.map((e) => e.id), ...custom.map((e) => e.id)]);
  const featured = (Array.isArray(o.featured) ? o.featured : []).map((f) => ({ from: ymd((f as Record<string, unknown>).from) ?? "", id: s((f as Record<string, unknown>).id, 50) })).filter((f) => f.from && all.has(f.id)).slice(0, 100);
  const themes: ThriveSettings["themes"] = {};
  for (const [k, v] of Object.entries((o.themes ?? {}) as Record<string, Record<string, unknown>>)) {
    if (!/^(1[0-2]|[1-9])$/.test(k)) continue;
    const c = (v.challenge ?? {}) as Record<string, unknown>;
    themes[k] = { title: s(v.title, 60) || undefined, line: s(v.line, 140) || undefined, challenge: { title: s(c.title, 60) || undefined, goal: s(c.goal, 140) || undefined, how: s(c.how, 240) || undefined } };
  }
  const voiceId = /^[A-Za-z0-9]{10,40}$/.test(String(o.voiceId ?? "")) ? String(o.voiceId) : undefined;
  const scenes: NonNullable<ThriveSettings["scenes"]> = {};
  const PATH = /^thrive\/scenes\/[\w.-]{1,120}$/;
  for (const [k, v] of Object.entries((o.scenes ?? {}) as Record<string, Record<string, unknown>>)) {
    if (!isSceneId(k) || !v || !PATH.test(String(v.v ?? ""))) continue;
    scenes[k] = { v: String(v.v), p: PATH.test(String(v.p ?? "")) ? String(v.p) : undefined, at: s(v.at, 30) };
  }
  const rc = (o.runCoach ?? null) as Record<string, unknown> | null;
  const runCoach: RunCoach | undefined = rc ? {
    name: s(rc.name, 40) || DEFAULT_RUN_COACH.name,
    line: s(rc.line, 60),
    tips: (Array.isArray(rc.tips) ? rc.tips : []).map((t) => s(t, 280)).filter(Boolean).slice(0, 40),
    videos: (Array.isArray(rc.videos) ? rc.videos : []).map((v) => String(v)).filter((v) => /^[\w-]{11}$/.test(v)).slice(0, 8),
  } : undefined;
  return { custom, edits, featured, themes, voiceId, scenes: Object.keys(scenes).length ? scenes : undefined, runCoach };
}

/** Everything one company sees today: built-ins with HR's edits, plus HR's own, live and in scope. */
export function libraryFor(set: ThriveSettings, clientId: string | null, today: string): Experience[] {
  const base = LIBRARY.map((e) => ({ ...e, ...(set.edits[e.id] ?? {}) }));
  return [...base, ...set.custom].filter((e) => {
    if ((e.status ?? "live") !== "live") return false;
    if (e.publishOn && e.publishOn > today) return false;
    if (e.expires && e.expires < today) return false;
    const sc = e.scope ?? "all";
    return sc === "all" || (clientId !== null && sc.includes(clientId));
  });
}

export function themeFor(set: ThriveSettings, month: number): Theme {
  const t = THEMES[month - 1];
  const o = set.themes[String(month)] ?? {};
  return { ...t, title: o.title || t.title, line: o.line || t.line, challenge: { ...t.challenge, ...Object.fromEntries(Object.entries(o.challenge ?? {}).filter(([, v]) => v)) } as Challenge };
}

const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The Daily Reset: HR's scheduled pick if there is one, otherwise a short session that changes each day. */
export function dailyPick(list: Experience[], set: ThriveSettings, today: string): Experience | undefined {
  const sched = [...set.featured].filter((f) => f.from <= today).sort((a, b) => b.from.localeCompare(a.from))[0];
  const hit = sched && list.find((e) => e.id === sched.id);
  if (hit) return hit;
  const pool = list.filter((e) => e.minutes <= 7 && e.cat !== "habits");
  return pool.length ? pool[hash(today) % pool.length] : list[0];
}

export const isQuick = (e: Experience) => e.minutes <= (e.side === "reset" ? 3 : 5) && e.cat !== "habits";

// ---------------- per company (Hub > Thrive > Overview) ----------------

export interface Workshop { title: string; when?: string; url?: string }
/** What each company adds to Thrive. Everything is optional; empty parts don't show. */
export interface ThriveCompanySettings {
  brand?: string; // the name before "Thrive" (e.g. SRLA). Blank uses the company name.
  email?: boolean; // the monthly Thrive email (off unless HR turns it on)
  emailDay?: number;
  wellhub?: boolean; // show the Wellhub card
  wellhubUrl?: string;
  wellhubLine?: string;
  helpPhone?: string; // counseling / EAP
  helpLine?: string;
  benefitsUrl?: string; // the company's benefits site
  retirement?: string; // one line about their 401(k)
  coach?: boolean; // Alza's financial coach (on unless turned off)
  workshops?: Workshop[];
}

/** What employees see: "SRLA Thrive", "Presidio Bay Thrive". The client's brand leads. */
export function thriveBrand(companyName: string, co?: ThriveCompanySettings | null) { return (co?.brand || companyName || "").trim(); }
export function thriveName(companyName: string, co?: ThriveCompanySettings | null) { const b = thriveBrand(companyName, co); return b ? `${b} Thrive` : "Thrive"; }

export const PILLAR = {
  mind: { name: "Thrive Mentally & Physically", short: "Mind & Body", line: "Pause, recharge, move.", look: "sea" as Look, color: "#17505d" },
  money: { name: "Thrive Financially", short: "Money", line: "Plan, save, ask anything.", look: "sand" as Look, color: "#b07a35" },
  together: { name: "Thrive Together", short: "Together", line: "Notice each other. Celebrate the wins.", look: "dusk" as Look, color: "#c4583a" },
};

/** A few ElevenLabs voices that suit Thrive. Any voice ID from ElevenLabs works too. */
export const VOICES: { id: string; name: string; line: string }[] = [
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah", line: "Soft and warm (default)" },
  { id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", line: "Friendly, gentle" },
  { id: "pFZP5JQG7iQjIQuC4Bku", name: "Lily", line: "Calm, British" },
  { id: "Xb7hH8MSUJpSbSDYk0k2", name: "Alice", line: "Clear, British" },
  { id: "JBFqnCBsd6RMkjVDRZzb", name: "George", line: "Warm, deep" },
  { id: "nPczCjzI2devNBz1zQrb", name: "Brian", line: "Deep, steady" },
];
export const DEFAULT_VOICE = "EXAVITQu4vr4xnSDxMaL";

export const COACH_NOTE = "No fees for coaching or planning; standard commissions apply only if an employee chooses to invest through the advisor.";

const url = (v: unknown) => { const x = String(v ?? "").trim().slice(0, 400); return /^https:\/\/[^\s<>"]+$/i.test(x) ? x : undefined; };
export function cleanCompany(x: unknown): ThriveCompanySettings {
  const o = (x ?? {}) as Record<string, unknown>;
  const t = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n) || undefined;
  return {
    brand: t(o.brand, 28),
    email: o.email === true || undefined,
    emailDay: Number(o.emailDay) >= 1 && Number(o.emailDay) <= 28 ? Number(o.emailDay) : undefined,
    wellhub: o.wellhub === true || undefined,
    wellhubUrl: url(o.wellhubUrl),
    wellhubLine: t(o.wellhubLine, 140),
    helpPhone: t(String(o.helpPhone ?? "").replace(/[^\d+()\-. ext]/gi, ""), 40),
    helpLine: t(o.helpLine, 160),
    benefitsUrl: url(o.benefitsUrl),
    retirement: t(o.retirement, 140),
    coach: o.coach === false ? false : undefined,
    workshops: Array.isArray(o.workshops) ? (o.workshops as Record<string, unknown>[]).map((w) => ({ title: t(w.title, 90) ?? "", when: t(w.when, 80), url: url(w.url) })).filter((w) => w.title).slice(0, 8) : undefined,
  };
}

export interface TogetherData {
  shoutUrl?: string; // where "Give a shoutout" goes (the company's Team Wall)
  celebrate: { name: string; kind: "birthday" | "anniversary" | "new"; when: string; days: number; years?: number }[];
  wall: { to: string; from: string; message: string; value?: string; at: string }[];
}
export interface ThriveExtras {
  co: ThriveCompanySettings;
  pause?: { title: string; theme: string; url: string };
  coach?: { name: string; firm: string; url: string; youtube?: string; videos?: string[] };
  together?: TogetherData;
}
