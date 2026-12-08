// Alza Thrive sounds: generated live in the browser with the Web Audio API.
// Nothing is downloaded and there's nothing to license. One sound at a time, plus a soft chime.
import type { SoundId } from "@/lib/thrive";

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let master: GainNode | null = null;
let current: { id: SoundId; stop: () => void } | null = null;
let level = 0.6;
const listeners = new Set<() => void>();
let sleepTimer: ReturnType<typeof setTimeout> | null = null;
let sleepAt: number | null = null;

function ac(): Ctx | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = level;
    master.connect(ctx.destination);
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

function loop(c: Ctx, buf: AudioBuffer) {
  const s = c.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  return s;
}

function lfo(c: Ctx, hz: number, depth: number, target: AudioParam) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.value = hz;
  g.gain.value = depth;
  o.connect(g).connect(target);
  o.start();
  return o;
}

function build(c: Ctx, out: GainNode, id: SoundId): () => void {
  const stops: (() => void)[] = [];
  const add = (n: AudioScheduledSourceNode) => { n.start(); stops.push(() => { try { n.stop(); } catch {} }); };
  const fade = c.createGain();
  fade.gain.value = 0;
  fade.gain.linearRampToValueAtTime(1, c.currentTime + 2.5);
  fade.connect(out);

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
    stops.push(() => o.stop());
    const o = lfo(c, 0.13, 0.12, g.gain);
    // a few heavier drops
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
    const o1 = lfo(c, 0.085, 0.45, g.gain);
    const o2 = lfo(c, 0.085, 500, lp.frequency);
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
    const o1 = lfo(c, 3.1, 250, bp.frequency);
    const o2 = lfo(c, 0.7, 0.06, g.gain);
    stops.push(() => { o1.stop(); o2.stop(); });
  }
  if (id === "forest") {
    const src = loop(c, noiseBuffer(c, "pink", 8));
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100;
    const g = c.createGain(); g.gain.value = 0.4;
    src.connect(lp).connect(g).connect(fade); add(src);
    const o = lfo(c, 0.06, 0.18, g.gain);
    stops.push(() => o.stop());
    // birds now and then
    let alive = true;
    const chirp = () => {
      if (!alive || !ctx) return;
      const t = c.currentTime;
      const n = 2 + Math.floor(Math.random() * 4);
      const base = 2600 + Math.random() * 1600;
      for (let i = 0; i < n; i++) {
        const os = c.createOscillator(); const eg = c.createGain();
        os.type = "sine";
        const st = t + i * (0.09 + Math.random() * 0.05);
        os.frequency.setValueAtTime(base, st);
        os.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.5), st + 0.07);
        eg.gain.setValueAtTime(0, st); eg.gain.linearRampToValueAtTime(0.035, st + 0.01); eg.gain.exponentialRampToValueAtTime(0.0001, st + 0.09);
        os.connect(eg).connect(fade); os.start(st); os.stop(st + 0.12);
      }
      timer = setTimeout(chirp, 2500 + Math.random() * 6000);
    };
    let timer = setTimeout(chirp, 1500);
    stops.push(() => { alive = false; clearTimeout(timer); });
  }
  if (id === "drone") {
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
    const g = c.createGain(); g.gain.value = 0.16;
    lp.connect(g).connect(fade);
    for (const [f, type] of [[110, "sine"], [164.8, "triangle"], [220, "sine"], [277.2, "sine"]] as [number, OscillatorType][]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f;
      const og = c.createGain(); og.gain.value = f > 200 ? 0.35 : 0.6;
      o.connect(og).connect(lp); add(o);
      const d = lfo(c, 0.05 + Math.random() * 0.05, 1.5, o.detune);
      stops.push(() => d.stop());
    }
    const sw = lfo(c, 0.03, 0.06, g.gain);
    stops.push(() => sw.stop());
  }

  return () => {
    const t = c.currentTime;
    fade.gain.cancelScheduledValues(t);
    fade.gain.setValueAtTime(fade.gain.value, t);
    fade.gain.linearRampToValueAtTime(0, t + 1.2);
    setTimeout(() => { stops.forEach((s) => s()); fade.disconnect(); }, 1300);
  };
}

const emit = () => listeners.forEach((f) => f());

export const sound = {
  supported: () => typeof window !== "undefined" && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext),
  playing: () => current?.id ?? null,
  volume: () => level,
  sleepAt: () => sleepAt,
  play(id: SoundId) {
    const c = ac();
    if (!c || !master) return;
    if (current?.id === id) return;
    current?.stop();
    current = { id, stop: build(c, master, id) };
    emit();
  },
  stop() {
    current?.stop();
    current = null;
    if (sleepTimer) clearTimeout(sleepTimer);
    sleepTimer = null; sleepAt = null;
    emit();
  },
  setVolume(v: number) {
    level = Math.max(0, Math.min(1, v));
    if (master && ctx) master.gain.setTargetAtTime(level, ctx.currentTime, 0.1);
    emit();
  },
  /** Stop after n minutes (0 = no timer). */
  sleep(min: number) {
    if (sleepTimer) clearTimeout(sleepTimer);
    sleepTimer = null; sleepAt = null;
    if (min > 0) { sleepAt = Date.now() + min * 60000; sleepTimer = setTimeout(() => sound.stop(), min * 60000); }
    emit();
  },
  chime(soft = true) {
    const c = ac();
    if (!c || !master) return;
    const t = c.currentTime;
    for (const [f, d] of [[528, 1.6], [792, 1.2]] as [number, number][]) {
      const o = c.createOscillator(); const g = c.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(soft ? 0.12 : 0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.1);
    }
  },
  /** Wake the audio context from a tap, so iPhone allows sound later. */
  unlock() { ac(); },
  on(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
};

// ---------- the voice (the browser's own text-to-speech) ----------
let voicePick: SpeechSynthesisVoice | null = null;
function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  if (voicePick) return voicePick;
  const vs = speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("en"));
  const pref = ["Samantha", "Ava", "Allison", "Google US English", "Microsoft Aria", "Microsoft Jenny", "Karen", "Moira", "Serena"];
  voicePick = pref.map((n) => vs.find((v) => v.name.includes(n))).find(Boolean) ?? vs.find((v) => v.lang === "en-US") ?? vs[0] ?? null;
  return voicePick;
}
export const voice = {
  supported: () => typeof window !== "undefined" && "speechSynthesis" in window,
  say(text: string) {
    if (!voice.supported()) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, ", "));
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = 0.86; u.pitch = 0.98; u.volume = 0.95;
    speechSynthesis.speak(u);
  },
  stop() { if (voice.supported()) speechSynthesis.cancel(); },
};
