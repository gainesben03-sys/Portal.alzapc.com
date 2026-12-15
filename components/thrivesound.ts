// Alza Thrive sound: music and nature, generated live in the browser (nothing to download or license),
// plus the voice. Two layers can play at once: one music track and one nature sound.
import { isMusic, MusicId, NatureId, SoundId } from "@/lib/thrive";

type Ctx = AudioContext;
type Channel = "music" | "nature";
let ctx: Ctx | null = null;
let master: GainNode | null = null;
let bus: Record<Channel, GainNode> | null = null;
let verb: ConvolverNode | null = null;
const current: Record<Channel, { id: SoundId; stop: () => void } | null> = { music: null, nature: null };
const level: Record<Channel, number> = { music: 0.55, nature: 0.5 };
let vol = 0.8;
const listeners = new Set<() => void>();
let sleepTimer: ReturnType<typeof setTimeout> | null = null;
let sleepAt: number | null = null;

// soft, open scales that never clash
const PENTA = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.26, 739.99, 880.0]; // D major pentatonic
const CHORDS = [[73.42, 110.0, 146.83, 185.0, 220.0], [61.74, 92.5, 123.47, 146.83, 185.0], [65.41, 98.0, 130.81, 164.81, 196.0], [55.0, 82.41, 110.0, 138.59, 164.81]]; // D, Bm, C(add), A

function impulse(c: Ctx, seconds = 4.5, decay = 2.6) {
  const n = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
  }
  return buf;
}

function ac(): Ctx | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = vol;
    master.connect(ctx.destination);
    verb = ctx.createConvolver();
    verb.buffer = impulse(ctx);
    const wet = ctx.createGain(); wet.gain.value = 0.9;
    verb.connect(wet).connect(master);
    bus = { music: ctx.createGain(), nature: ctx.createGain() };
    bus.music.gain.value = level.music; bus.nature.gain.value = level.nature;
    bus.music.connect(master); bus.nature.connect(master);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function noiseBuffer(c: Ctx, kind: "white" | "pink" | "brown", seconds = 6): AudioBuffer {
  const n = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "white") d[i] = w * 0.5;
      else if (kind === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      else {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      }
    }
  }
  return buf;
}
const loop = (c: Ctx, buf: AudioBuffer) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; return s; };
function lfo(c: Ctx, hz: number, depth: number, target: AudioParam) {
  const o = c.createOscillator(); const g = c.createGain();
  o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(target); o.start();
  return o;
}

/** A struck tone: a few partials with a long, soft decay (bells, bowls, piano). */
function strike(c: Ctx, out: AudioNode, wet: AudioNode | null, f: number, o: { at?: number; peak?: number; decay?: number; partials?: [number, number][]; type?: OscillatorType; attack?: number }) {
  const t = o.at ?? c.currentTime;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(o.peak ?? 0.1, t + (o.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + (o.decay ?? 3));
  g.connect(out);
  if (wet) { const s = c.createGain(); s.gain.value = 0.7; g.connect(s).connect(wet); }
  for (const [mult, amp] of o.partials ?? [[1, 1]]) {
    const os = c.createOscillator(); const og = c.createGain();
    os.type = o.type ?? "sine"; os.frequency.value = f * mult; og.gain.value = amp;
    os.connect(og).connect(g); os.start(t); os.stop(t + (o.decay ?? 3) + 0.2);
  }
}

function build(c: Ctx, out: GainNode, id: SoundId): () => void {
  const stops: (() => void)[] = [];
  const add = (n: AudioScheduledSourceNode) => { n.start(); stops.push(() => { try { n.stop(); } catch {} }); };
  const fade = c.createGain();
  fade.gain.value = 0;
  fade.gain.linearRampToValueAtTime(1, c.currentTime + 3);
  fade.connect(out);
  const wet = c.createGain(); wet.gain.value = 1; wet.connect(verb!);
  let alive = true;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const later = (ms: number, f: () => void) => { timers.push(setTimeout(() => alive && f(), ms)); };
  stops.push(() => { alive = false; timers.forEach(clearTimeout); });

  if (id === "spa") {
    // a slow, warm pad that drifts between four soft chords, with an occasional bell
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.3;
    const pad = c.createGain(); pad.gain.value = 0.09;
    lp.connect(pad); pad.connect(fade); const ps = c.createGain(); ps.gain.value = 0.5; pad.connect(ps).connect(wet);
    stops.push(() => { lfoA.stop(); });
    const lfoA = lfo(c, 0.05, 250, lp.frequency);
    let ci = 0;
    const chord = () => {
      const t = c.currentTime, len = 18;
      for (const f of CHORDS[ci % CHORDS.length]) for (const det of [-4, 4]) {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "triangle"; o.frequency.value = f; o.detune.value = det;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 6); g.gain.setValueAtTime(0.22, t + len - 4); g.gain.linearRampToValueAtTime(0, t + len + 3);
        o.connect(g).connect(lp); o.start(t); o.stop(t + len + 3.2);
      }
      ci++;
      later((len - 3) * 1000, chord);
    };
    chord();
    const bell = () => { strike(c, fade, wet, PENTA[5 + Math.floor(Math.random() * 7)], { peak: 0.035, decay: 5, partials: [[1, 1], [2.01, 0.25], [3.02, 0.08]] }); later(4000 + Math.random() * 7000, bell); };
    later(2500, bell);
  }
  if (id === "bowls") {
    const drone = c.createOscillator(); drone.type = "sine"; drone.frequency.value = 73.42;
    const dg = c.createGain(); dg.gain.value = 0.03; drone.connect(dg).connect(fade); add(drone);
    const bowl = () => {
      const f = [110, 146.83, 164.81, 220, 246.94][Math.floor(Math.random() * 5)];
      strike(c, fade, wet, f, { peak: 0.11, attack: 0.04, decay: 11, partials: [[1, 1], [1.004, 0.7], [2.71, 0.35], [2.715, 0.2], [5.15, 0.12]] });
      later(7000 + Math.random() * 6000, bowl);
    };
    bowl();
  }
  if (id === "piano") {
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600; lp.connect(fade);
    const phrase = () => {
      const n = 2 + Math.floor(Math.random() * 4);
      let at = c.currentTime + 0.1;
      let i = Math.floor(Math.random() * 8);
      for (let k = 0; k < n; k++) {
        i = Math.max(0, Math.min(PENTA.length - 1, i + [-2, -1, 1, 2][Math.floor(Math.random() * 4)]));
        strike(c, lp, wet, PENTA[i], { at, peak: 0.07, attack: 0.006, decay: 3.4, partials: [[1, 1], [2, 0.35], [3, 0.12], [4, 0.05]], type: "triangle" });
        at += 0.55 + Math.random() * 0.7;
      }
      // a low note under some phrases
      if (Math.random() < 0.6) strike(c, lp, wet, PENTA[Math.floor(Math.random() * 3)] / 2, { at: c.currentTime + 0.1, peak: 0.06, attack: 0.01, decay: 5, partials: [[1, 1], [2, 0.3]], type: "triangle" });
      later(4500 + Math.random() * 4500, phrase);
    };
    phrase();
  }
  if (id === "chimes") {
    const air = loop(c, noiseBuffer(c, "pink")); const hp = c.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 600; hp.Q.value = 0.4;
    const ag = c.createGain(); ag.gain.value = 0.05; air.connect(hp).connect(ag).connect(fade); add(air);
    const gust = lfo(c, 0.07, 0.04, ag.gain); stops.push(() => gust.stop());
    const cluster = () => {
      const n = 1 + Math.floor(Math.random() * 4);
      for (let k = 0; k < n; k++) strike(c, fade, wet, PENTA[7 + Math.floor(Math.random() * 7)], { at: c.currentTime + k * (0.12 + Math.random() * 0.35), peak: 0.04, decay: 4, partials: [[1, 1], [2.76, 0.3], [5.4, 0.1]] });
      later(1800 + Math.random() * 5000, cluster);
    };
    cluster();
  }
  if (id === "white" || id === "brown") {
    const src = loop(c, noiseBuffer(c, id));
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = id === "white" ? 9000 : 520;
    const g = c.createGain(); g.gain.value = id === "white" ? 0.22 : 0.9;
    src.connect(f).connect(g).connect(fade); add(src);
  }
  if (id === "rain") {
    const src = loop(c, noiseBuffer(c, "pink"));
    const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 500;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 7000;
    const g = c.createGain(); g.gain.value = 0.85;
    src.connect(hp).connect(lp).connect(g).connect(fade); add(src);
    const o = lfo(c, 0.13, 0.12, g.gain); stops.push(() => o.stop());
    const drops = loop(c, noiseBuffer(c, "white", 3));
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 1.4;
    const dg = c.createGain(); dg.gain.value = 0.06;
    drops.connect(bp).connect(dg).connect(fade); add(drops);
  }
  if (id === "ocean") {
    const src = loop(c, noiseBuffer(c, "brown", 8));
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
    const g = c.createGain(); g.gain.value = 0.55;
    src.connect(lp).connect(g).connect(fade); add(src);
    const o1 = lfo(c, 0.085, 0.45, g.gain); const o2 = lfo(c, 0.085, 500, lp.frequency);
    const foam = loop(c, noiseBuffer(c, "pink"));
    const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1800;
    const fg = c.createGain(); fg.gain.value = 0.05;
    foam.connect(hp).connect(fg).connect(fade); add(foam);
    const o3 = lfo(c, 0.085, 0.05, fg.gain);
    stops.push(() => { o1.stop(); o2.stop(); o3.stop(); });
  }
  if (id === "stream") {
    const src = loop(c, noiseBuffer(c, "white"));
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1400; bp.Q.value = 0.6;
    const g = c.createGain(); g.gain.value = 0.35;
    src.connect(bp).connect(g).connect(fade); add(src);
    const o1 = lfo(c, 3.1, 250, bp.frequency); const o2 = lfo(c, 0.7, 0.06, g.gain);
    stops.push(() => { o1.stop(); o2.stop(); });
  }
  if (id === "forest") {
    const src = loop(c, noiseBuffer(c, "pink", 8));
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100;
    const g = c.createGain(); g.gain.value = 0.4;
    src.connect(lp).connect(g).connect(fade); add(src);
    const o = lfo(c, 0.06, 0.18, g.gain); stops.push(() => o.stop());
    const chirp = () => {
      const t = c.currentTime; const n = 2 + Math.floor(Math.random() * 4); const base = 2600 + Math.random() * 1600;
      for (let i = 0; i < n; i++) {
        const os = c.createOscillator(); const eg = c.createGain(); const st = t + i * (0.09 + Math.random() * 0.05);
        os.frequency.setValueAtTime(base, st); os.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.5), st + 0.07);
        eg.gain.setValueAtTime(0, st); eg.gain.linearRampToValueAtTime(0.035, st + 0.01); eg.gain.exponentialRampToValueAtTime(0.0001, st + 0.09);
        os.connect(eg).connect(fade); os.start(st); os.stop(st + 0.12);
      }
      later(2500 + Math.random() * 6000, chirp);
    };
    later(1500, chirp);
  }

  return () => {
    const t = c.currentTime;
    fade.gain.cancelScheduledValues(t);
    fade.gain.setValueAtTime(fade.gain.value, t);
    fade.gain.linearRampToValueAtTime(0, t + 1.5);
    setTimeout(() => { stops.forEach((s) => s()); fade.disconnect(); wet.disconnect(); }, 1600);
  };
}

const emit = () => listeners.forEach((f) => f());
const chanOf = (id: SoundId): Channel => (isMusic(id) ? "music" : "nature");
const PREF = "thrive:music";

export const sound = {
  supported: () => typeof window !== "undefined" && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext),
  /** What's playing, by layer. */
  now: () => ({ music: (current.music?.id as MusicId | undefined) ?? null, nature: (current.nature?.id as NatureId | undefined) ?? null }),
  /** Kept for older callers: the first thing playing. */
  playing: () => current.music?.id ?? current.nature?.id ?? null,
  volume: () => vol,
  sleepAt: () => sleepAt,
  play(id: SoundId) {
    const c = ac();
    if (!c || !bus) return;
    const ch = chanOf(id);
    if (current[ch]?.id === id) return;
    current[ch]?.stop();
    current[ch] = { id, stop: build(c, bus[ch], id) };
    if (ch === "music") { try { localStorage.setItem(PREF, id); } catch {} }
    emit();
  },
  toggle(id: SoundId) { if (current[chanOf(id)]?.id === id) sound.stop(chanOf(id)); else sound.play(id); },
  stop(ch?: Channel) {
    for (const k of ch ? [ch] : (["music", "nature"] as Channel[])) { current[k]?.stop(); current[k] = null; }
    if (ch === "music") { try { localStorage.setItem(PREF, "none"); } catch {} }
    if (!current.music && !current.nature) { if (sleepTimer) clearTimeout(sleepTimer); sleepTimer = null; sleepAt = null; }
    emit();
  },
  /** Start the person's music (spa unless they picked another or turned it off), if nothing is playing yet. */
  startDefault() {
    if (current.music) return;
    let pick = "spa";
    try { pick = localStorage.getItem(PREF) || "spa"; } catch {}
    if (pick !== "none" && isMusic(pick)) sound.play(pick);
  },
  setVolume(v: number) {
    vol = Math.max(0, Math.min(1, v));
    if (master && ctx) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.1);
    emit();
  },
  /** Lower the music while the voice speaks, then bring it back. */
  duck(on: boolean) {
    if (!bus || !ctx) return;
    bus.music.gain.setTargetAtTime(on ? level.music * 0.45 : level.music, ctx.currentTime, 0.4);
    bus.nature.gain.setTargetAtTime(on ? level.nature * 0.6 : level.nature, ctx.currentTime, 0.4);
  },
  sleep(min: number) {
    if (sleepTimer) clearTimeout(sleepTimer);
    sleepTimer = null; sleepAt = null;
    if (min > 0) { sleepAt = Date.now() + min * 60000; sleepTimer = setTimeout(() => sound.stop(), min * 60000); }
    emit();
  },
  chime(soft = true) {
    const c = ac();
    if (!c || !master || !verb) return;
    strike(c, master, verb, 587.33, { peak: soft ? 0.09 : 0.14, decay: 3.5, partials: [[1, 1], [2.76, 0.25]] });
    strike(c, master, verb, 880, { at: c.currentTime + 0.18, peak: soft ? 0.06 : 0.1, decay: 3, partials: [[1, 1], [2.76, 0.2]] });
  },
  /** A single soft note (for tapping in Ripple Pond). */
  note(i: number) {
    const c = ac();
    if (!c || !master || !verb) return;
    strike(c, master, verb, PENTA[Math.max(0, Math.min(PENTA.length - 1, i))], { peak: 0.08, decay: 4, partials: [[1, 1], [2.01, 0.2], [3.0, 0.06]] });
  },
  /** Celebration: a quick rising run. */
  cheer() {
    const c = ac();
    if (!c || !master || !verb) return;
    [5, 7, 9, 12].forEach((k, i) => strike(c, master!, verb, PENTA[k], { at: c.currentTime + i * 0.11, peak: 0.1, decay: 2.5, partials: [[1, 1], [2, 0.2]] }));
  },
  unlock() { ac(); },
  on(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
};

// ---------- the voice ----------
// Best: a natural recorded-quality voice from the server (generated once per line, then cached).
// Fallback: the device's own best voice, slowed and softened.
let natural: boolean | null = null;
let checking: Promise<boolean> | null = null;
// Natural lines are decoded and played through the same audio context as the music. iPhones unlock that
// context on the first tap, so lines that start later on a timer still play (a new <audio> would be blocked).
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let playingSrc: AudioBufferSourceNode | null = null;
let voiceGain: GainNode | null = null;
let sayId = 0;

let voiceIdNow = "";
const src = (key: string) => `/api/thrive/voice?k=${encodeURIComponent(key)}&v=${voiceIdNow}`;
function load(key: string): Promise<AudioBuffer | null> {
  if (!buffers.has(key)) {
    const c = ac();
    buffers.set(key, !c ? Promise.resolve(null) : fetch(src(key)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => new Promise<AudioBuffer>((res, rej) => c.decodeAudioData(b, res, rej)))
      .catch(() => { buffers.delete(key); return null; }));
  }
  return buffers.get(key)!;
}

export const voice = {
  supported: () => typeof window !== "undefined" && ("speechSynthesis" in window || natural === true),
  /** Is the natural voice set up on the server? */
  async ready(): Promise<boolean> {
    if (natural !== null) return natural;
    if (!checking) checking = fetch("/api/thrive/voice?check=1", { cache: "no-store" }).then((r) => r.json()).then((j) => { voiceIdNow = String(j.voice ?? ""); return !!j.ok; }).catch(() => false).then((ok) => (natural = ok));
    return checking;
  },
  isNatural: () => natural === true,
  /** Warm up the next line so it starts without a gap. */
  prefetch(key?: string) { if (key && natural === true) void load(key); },
  /** Say a line. With a key and the natural voice ready, plays the natural recording; otherwise the device voice. */
  say(text: string, key?: string) {
    voice.stop();
    const id = ++sayId;
    if (key && natural === true) {
      void load(key).then((buf) => {
        if (id !== sayId) return; // something else started meanwhile
        const c = ac();
        if (!buf || !c || !master) return deviceSay(text);
        if (!voiceGain) { voiceGain = c.createGain(); voiceGain.gain.value = 1.15; voiceGain.connect(c.destination); }
        const n = c.createBufferSource();
        n.buffer = buf; n.connect(voiceGain);
        n.onended = () => { if (playingSrc === n) { playingSrc = null; sound.duck(false); } };
        playingSrc = n; sound.duck(true); n.start();
      });
      return;
    }
    deviceSay(text);
  },
  stop() {
    sayId++;
    if (playingSrc) { try { playingSrc.stop(); } catch {} playingSrc = null; }
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    sound.duck(false);
  },
};

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  const vs = speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("en"));
  const score = (v: SpeechSynthesisVoice) => {
    const n = v.name;
    let s = 0;
    if (/natural|neural|premium|enhanced|siri/i.test(n)) s += 10;
    if (/Ava|Samantha|Allison|Zoe|Serena|Aria|Jenny|Emma|Sonia|Libby|Moira|Karen|Google US English|Google UK English Female/.test(n)) s += 5;
    if (v.lang === "en-US") s += 1;
    if (/Fred|Albert|Bad News|Bells|Boing|Bubbles|Cellos|Whisper|Zarvox|Trinoids|Jester|Organ|Superstar|Wobble/i.test(n)) s -= 50;
    return s;
  };
  return vs.sort((a, b) => score(b) - score(a))[0] ?? null;
}

function deviceSay(text: string) {
  if (typeof speechSynthesis === "undefined") return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, ", "));
  const v = pickVoice();
  if (v) u.voice = v;
  u.rate = 0.8; u.pitch = 0.92; u.volume = 0.85;
  u.onstart = () => sound.duck(true);
  u.onend = () => sound.duck(false);
  speechSynthesis.speak(u);
}
