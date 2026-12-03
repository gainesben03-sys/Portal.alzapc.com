"use client";

// Get Input, the coworker's side: one open question from an email link. No login. English or Spanish.
// Only the manager and HR see the answer.
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTalk } from "@/components/perform";
import { INPUT_Q, Lang } from "@/lib/perform";

type Info = { company: string; accent: string; logo: string | null; me: string; first: string; manager: string; lang: Lang; closed: boolean; answer: string; done: boolean };

const SAMPLE: Info = { company: "Harborlight Events", accent: "#0f766e", logo: null, me: "Alex", first: "Sam", manager: "Dana", lang: "en", closed: false, answer: "", done: false };

export default function InputPage() {
  const { token } = useParams<{ token: string }>();
  const demo = token === "demo";
  const [info, setInfo] = useState<Info | null>(null);
  const [missing, setMissing] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const [a, setA] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const talk = useTalk(lang);

  useEffect(() => {
    fetch(`/api/input/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        const x: Info | null = j.ok ? j : j.reason === "demo" || demo ? SAMPLE : null;
        if (!x) return setMissing(true);
        setInfo(x); setLang(x.lang); setA(x.answer); setDone(x.done);
      })
      .catch(() => (demo ? (setInfo(SAMPLE), setA("")) : setMissing(true)));
  }, [token, demo]);

  const post = (submit: boolean, answer: string) =>
    demo ? Promise.resolve({ ok: true }) : fetch(`/api/input/${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer, lang, submit }) }).then((r) => r.json()).catch(() => ({ ok: false }));
  const set = (v: string) => {
    setA(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => post(false, v), 900);
  };
  useEffect(() => { if (talk.text) set(talk.text); }, [talk.text]); // eslint-disable-line react-hooks/exhaustive-deps

  const es = lang === "es";
  if (missing) return <div className="ex-page"><div className="ex-card"><h1>{es ? "Este enlace no está disponible" : "This link isn't available"}</h1><p className="ex-sub">{es ? "Puede que ya haya cerrado." : "It may have closed."}</p></div></div>;
  if (!info) return <div className="ex-page" />;

  let body;
  if (info.closed) body = <div className="my-rv-body"><h1 className="my-rv-h">{es ? "Ya está cerrado" : "This has closed"}</h1><p className="my-rv-p">{es ? `${info.manager} ya terminó la evaluación. Gracias de todos modos.` : `${info.manager} has already finished the review. Thanks anyway.`}</p></div>;
  else if (done) body = (
    <div className="my-rv-body my-rv-center">
      <span className="my-rv-check" aria-hidden="true">✓</span>
      <h1 className="my-rv-h">{es ? `Gracias, ${info.me}` : `Thanks, ${info.me}`}</h1>
      <p className="my-rv-p">{es ? `${info.manager} ya tiene su respuesta.` : `${info.manager} has your input.`}</p>
      <button className="btn" onClick={() => setDone(false)}>{es ? "Cambiar mi respuesta" : "Change my answer"}</button>
    </div>
  );
  else body = (
    <div className="my-rv-body">
      <p className="my-rv-p">{es ? `Hola ${info.me}. ${info.manager} se prepara para la evaluación de ${info.first} y le gustaría su opinión. Solo ${info.manager} y RR. HH. la verán.` : `Hi ${info.me}. ${info.manager} is getting ready for ${info.first}'s review and would value your input. Only ${info.manager} and HR will see it.`}</p>
      <label className="my-rv-q" htmlFor="ans">{INPUT_Q[lang](info.manager, info.first)}</label>
      <textarea id="ans" className="my-rv-in" rows={7} value={a} onChange={(e) => set(e.target.value)} placeholder={es ? "Unas frases sobre su trabajo bastan" : "A few lines about their work is plenty"} />
      {talk.supported && (
        <button className={`my-rv-mic ${talk.on ? "on" : ""}`} onClick={() => (talk.on ? talk.stop() : talk.start(true))}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4" /></svg>
          {talk.on ? (es ? "Escuchando… toque para parar" : "Listening… tap to stop") : es ? "Prefiero hablar" : "I'd rather say it"}
        </button>
      )}
      {err && <span className="small" style={{ color: "var(--red)" }}>{es ? "No se envió. Intente de nuevo." : "That didn't send. Try again."}</span>}
      <div className="my-rv-nav">
        <button className="btn primary" disabled={busy || !a.trim()} onClick={async () => {
          talk.stop();
          setBusy(true); setErr(false);
          const r = await post(true, a);
          setBusy(false);
          if (r.ok) setDone(true); else setErr(true);
        }}>{es ? `Enviar a ${info.manager}` : `Send to ${info.manager}`}</button>
      </div>
    </div>
  );

  return (
    <div className="ex-page my-rv" style={{ ["--ex" as string]: info.accent }}>
      <div className="my-rv-top no-print">
        {info.logo ? <img src={info.logo} alt={info.company} /> : <b>{info.company}</b>}
        <div className="pf-lang" role="group" aria-label="Language">
          <button className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
          <button className={lang === "es" ? "on" : ""} aria-pressed={lang === "es"} onClick={() => setLang("es")}>Español</button>
        </div>
      </div>
      {body}
    </div>
  );
}
