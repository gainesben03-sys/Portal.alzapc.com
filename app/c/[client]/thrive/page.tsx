"use client";

// Hub > Thrive > Overview. The employee link, totals (never who), and what this company adds to Thrive:
// Wellhub, counseling, benefits link, financial coach, workshops, and the optional monthly email.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ClientNav, ClientTopbar, Toast, useGuard, useToast } from "@/components/ui";
import { cleanCompany, PILLAR, ThriveCompanySettings, thriveName, Workshop } from "@/lib/thrive";
import { useStore } from "@/lib/store";
import { authHeader, LIVE } from "@/lib/supabase";

type Row = { month: string; visit: number; start: number; complete: number; wellhub: number; coach: number };
const show = (n: number) => (n < 0 ? "under 5" : String(n));
const monthName = (m: string) => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1).toLocaleDateString("en-US", { month: "long" });

export default function ThriveOverview() {
  const { client: clientId } = useParams<{ client: string }>();
  const ok = useGuard("client", clientId);
  const { getClient, config, patch, viewer, me } = useStore();
  const client = getClient(clientId);
  const toast = useToast();
  const cfg = config[clientId];
  const isAdvisor = viewer?.kind === "advisor";
  const canEdit = isAdvisor || me?.access === "exec";
  const [url, setUrl] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [ready, setReady] = useState(true);
  const [shouts, setShouts] = useState(0);
  const [teams, setTeams] = useState<{ teams: number; people: number } | null>(null);
  const [draft, setDraft] = useState<ThriveCompanySettings>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => { setDraft(cleanCompany(cfg?.thrive)); setDirty(false); }, [cfg?.thrive]);
  useEffect(() => {
    if (!ok) return;
    if (!LIVE) {
      setUrl(`${location.origin}/thrive/demo`);
      const m = new Date().toISOString().slice(0, 7);
      setRows([{ month: m, visit: 61, start: 44, complete: 31, wellhub: 9, coach: -1 }]);
      setShouts(23);
      setTeams({ teams: 2, people: 9 });
      return;
    }
    (async () => {
      const h = { "Content-Type": "application/json", ...(await authHeader()) };
      const link = await fetch("/api/thrive", { method: "POST", headers: h, body: JSON.stringify({ action: "link", clientId }) }).then((r) => r.json()).catch(() => null);
      if (link?.ok) setUrl(link.url);
      if (canEdit) {
        const st = await fetch("/api/thrive", { method: "POST", headers: h, body: JSON.stringify({ action: "stats", clientId }) }).then((r) => r.json()).catch(() => null);
        if (st?.ok) { setRows(st.rows); setReady(st.ready); setShouts(st.shouts); if (st.teams) setTeams(st.teams); }
      }
    })();
  }, [ok, clientId, canEdit]);

  if (!ok || !client) return null;
  if (!cfg?.modules.thrive)
    return (
      <div><ClientTopbar client={client} /><ClientNav clientId={client.id} /><main className="wrap"><div className="card">Thrive isn&apos;t turned on for {client.name}.</div></main></div>
    );

  const set = (p: Partial<ThriveCompanySettings>) => { setDraft({ ...draft, ...p }); setDirty(true); };
  const save = () => {
    patch({ config: { ...config, [clientId]: { ...cfg, thrive: cleanCompany(draft) } } });
    setDirty(false);
    toast.show("Saved. Employees see it the next time they open Thrive.");
  };
  const copy = () => navigator.clipboard?.writeText(url).then(() => toast.show("Link copied"), () => toast.show("Couldn't copy"));
  const work = draft.workshops ?? [];
  const setWork = (w: Workshop[]) => set({ workshops: w });
  const cur = rows?.[0];
  const f = (label: string, v: string | undefined, on: (s: string) => void, ph = "", type = "text") => (
    <label className="f">{label}<input className="f" type={type} value={v ?? ""} placeholder={ph} disabled={!canEdit} onChange={(e) => on(e.target.value)} /></label>
  );

  return (
    <div style={{ ["--accent" as string]: client.accent }}>
      <ClientTopbar client={client} />
      <ClientNav clientId={client.id} />
      <main className="wrap wide">
        <div className="row" style={{ alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <h1 className="grow" style={{ margin: 0 }}>{thriveName(client.name, draft)}</h1>
          {url && <a className="btn primary sm" href={url} target="_blank" rel="noreferrer">Open Thrive</a>}
        </div>
        <p className="small muted" style={{ marginTop: 6 }}>Everything employees use to feel good at work, in one link with no sign-in. Built on three pillars. What anyone uses stays private to them; you only ever see totals.</p>

        <div className="card section tvh-link">
          <div className="grow"><b>Employee link</b><code>{url || "…"}</code></div>
          <button className="btn sm" onClick={copy} disabled={!url}>Copy link</button>
          <Link className="btn sm" href={`/c/${clientId}/thrive/poster`}>Print a QR poster</Link>
        </div>

        <div className="tvh-pillars">
          <div className="card tvh-p" style={{ ["--pc" as string]: PILLAR.mind.color }}>
            <b>{PILLAR.mind.name}</b>
            <span>Guided resets, breathing, calm sounds, stretches and walks.</span>
            <span className="tiny">{draft.wellhub ? "With Wellhub" : "Wellhub off"} · {draft.helpPhone ? "Counseling number on" : "No counseling number"}</span>
          </div>
          <div className="card tvh-p" style={{ ["--pc" as string]: PILLAR.money.color }}>
            <b>{PILLAR.money.name}</b>
            <span>Free, private 1:1 coaching, money basics, your 401(k) and benefits.</span>
            <span className="tiny">{draft.coach === false ? "Coach off" : "Coach on"} · {work.length} workshop{work.length === 1 ? "" : "s"}</span>
          </div>
          <div className="card tvh-p" style={{ ["--pc" as string]: PILLAR.together.color }}>
            <b>{PILLAR.together.name}</b>
            <span>Shoutouts, birthdays, work anniversaries and The Pause.</span>
            <span className="tiny">{cfg.modules.recognition ? <Link href={`/c/${clientId}/recognition`}>Manage shoutouts</Link> : "Shoutouts are off"}</span>
          </div>
        </div>

        {canEdit && (
          <div className="card section">
            <h2 style={{ margin: 0 }}>{cur ? `${monthName(cur.month)} so far` : "This month"}</h2>
            <p className="tiny muted" style={{ margin: "2px 0 10px" }}>Totals only, never who. Anything under 5 shows as &quot;under 5&quot;.</p>
            {!ready ? <p className="small muted">Totals start once HR finishes setup.</p> : (
              <div className="tvh-stats">
                <div><b>{cur ? show(cur.visit) : "0"}</b><span>Thrive opens</span></div>
                <div><b>{cur ? show(cur.start) : "0"}</b><span>Sessions started</span></div>
                <div><b>{cur ? show(cur.complete) : "0"}</b><span>Sessions finished</span></div>
                <div><b>{shouts}</b><span>Shoutouts</span></div>
                {teams && teams.teams > 0 && <div><b>{teams.teams}</b><span>Team challenges · {teams.people < 5 ? "under 5" : teams.people} people</span></div>}
                {draft.wellhub && <div><b>{cur ? show(cur.wellhub) : "0"}</b><span>Wellhub taps</span></div>}
                {draft.coach !== false && <div><b>{cur ? show(cur.coach) : "0"}</b><span>Coach taps</span></div>}
              </div>
            )}
          </div>
        )}

        <div className="card section">
          <div className="row" style={{ alignItems: "center", gap: 10 }}>
            <h2 className="grow" style={{ margin: 0 }}>What {client.name} adds</h2>
            {canEdit && <button className="btn primary sm" onClick={save} disabled={!dirty}>{dirty ? "Save" : "Saved"}</button>}
          </div>
          <p className="tiny muted" style={{ margin: "2px 0 6px" }}>Anything left empty simply doesn&apos;t show.{canEdit ? "" : " Ask HR to change these."}</p>

          <div className="two">{f("Name before \"Thrive\" (optional)", draft.brand, (v) => set({ brand: v }), client.name)}<div className="tiny muted" style={{ alignSelf: "end", paddingBottom: 10 }}>Employees see <b>{thriveName(client.name, draft)}</b>. Use a short name if yours is long, like SRLA.</div></div>

          <fieldset className="tvh-fs">
            <legend>{PILLAR.mind.name}</legend>
            <label className="tvh-check"><input type="checkbox" checked={!!draft.wellhub} disabled={!canEdit} onChange={(e) => set({ wellhub: e.target.checked })} /> <span><b>Wellhub</b> · show a Wellhub card with your sign-up link</span></label>
            {draft.wellhub && <div className="two">{f("Wellhub sign-up link", draft.wellhubUrl, (v) => set({ wellhubUrl: v }), "https://…")}{f("One line (optional)", draft.wellhubLine, (v) => set({ wellhubLine: v }), "Gyms, studios and apps. Plans from $0.")}</div>}
            <div className="two">{f("Counseling / EAP phone", draft.helpPhone, (v) => set({ helpPhone: v }), "1-800-…")}{f("One line (optional)", draft.helpLine, (v) => set({ helpLine: v }), "Free and confidential, 24/7, for you and family.")}</div>
          </fieldset>

          <fieldset className="tvh-fs">
            <legend>{PILLAR.money.name}</legend>
            <label className="tvh-check"><input type="checkbox" checked={draft.coach !== false} disabled={!canEdit} onChange={(e) => set({ coach: e.target.checked ? undefined : false })} /> <span><b>Financial coach</b> · free, private 1:1 booking, plus short tips videos</span></label>
            <div className="two">{f("Benefits site link", draft.benefitsUrl, (v) => set({ benefitsUrl: v }), "https://…")}{f("Your 401(k) in one line", draft.retirement, (v) => set({ retirement: v }), "4% match from day one.")}</div>
            <div className="tiny muted" style={{ marginTop: 8 }}>Workshops</div>
            {work.map((w, i) => (
              <div key={i} className="tvh-ws">
                <input className="f" value={w.title} placeholder="Title" disabled={!canEdit} onChange={(e) => setWork(work.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} />
                <input className="f" value={w.when ?? ""} placeholder="When (e.g. Thu, Jan 15 at noon)" disabled={!canEdit} onChange={(e) => setWork(work.map((x, k) => (k === i ? { ...x, when: e.target.value } : x)))} />
                <input className="f" value={w.url ?? ""} placeholder="Sign-up link (https://…)" disabled={!canEdit} onChange={(e) => setWork(work.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))} />
                {canEdit && <button className="linklike small" onClick={() => setWork(work.filter((_, k) => k !== i))}>Remove</button>}
              </div>
            ))}
            {canEdit && work.length < 8 && <button className="btn sm" style={{ marginTop: 6 }} onClick={() => setWork([...work, { title: "" }])}>Add a workshop</button>}
          </fieldset>

          <fieldset className="tvh-fs">
            <legend>{PILLAR.together.name}</legend>
            <p className="small" style={{ margin: 0 }}>{cfg.modules.recognition ? <>Shoutouts, the wall and celebrations come from <Link href={`/c/${clientId}/recognition`}>Thrive Together</Link>. The Pause updates on its own each month.</> : "Turn on Recognition to add shoutouts, the wall and celebrations. The Pause shows either way."}</p>
          </fieldset>

          <fieldset className="tvh-fs">
            <legend>Monthly email</legend>
            <label className="tvh-check"><input type="checkbox" checked={!!draft.email} disabled={!isAdvisor} onChange={(e) => set({ email: e.target.checked || undefined })} /> <span><b>One Thrive email a month</b> · on the 1st: the month&apos;s theme, The Pause, the challenge and a recent shoutout, with one link. Off unless turned on, and it waits in the Outbox for HR&apos;s OK.</span></label>
            {!isAdvisor && <p className="tiny muted" style={{ margin: "4px 0 0" }}>Only HR can turn this on.</p>}
          </fieldset>
        </div>
      </main>
      <Toast msg={toast.msg} onDone={toast.clear} />
    </div>
  );
}
