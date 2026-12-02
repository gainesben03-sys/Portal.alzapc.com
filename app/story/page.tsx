"use client";

// demo.alzapc.com/story: a review from start to finish, for manager trainings.
// It starts with the email a manager gets when a review opens (the same words the People Hub sends),
// then the guided card walks through Sam's self-assessment, the review and Sam's sign-off.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readTour, writeTour } from "@/lib/demotour";
import { demoStoryReset } from "@/lib/performclient";
import { CLIENTS } from "@/lib/data";
import { useStore } from "@/lib/store";
import { DEMO_SITE } from "@/lib/state";

const DANA = { name: "Dana Ortiz", role: "Office Manager", email: "dana@example.com" };

export default function Story() {
  const router = useRouter();
  const { setViewer, clients, ready } = useStore();
  const bp = clients[0] ?? CLIENTS[0];
  const [due, setDue] = useState("");

  useEffect(() => {
    if (!DEMO_SITE) return void router.replace("/");
    // start the story (or keep its place if they came back to the email)
    const t = readTour();
    if (!t || t.role !== "story" || t.done) writeTour({ role: "story", step: 0 });
    const d = new Date();
    d.setDate(d.getDate() + 9);
    setDue(d.toLocaleDateString("en-US", { month: "long", day: "numeric" }));
  }, [router]);

  const open = () => {
    try {
      localStorage.setItem(`alza-tour-v1:${DANA.email}`, "x");
      localStorage.setItem(`alza-push-ask:${DANA.email}`, JSON.stringify({ n: 9, until: Date.now() + 9e10 }));
      sessionStorage.setItem("alza-home-ok", "1");
    } catch {}
    demoStoryReset();
    setViewer({ kind: "client", clientId: bp.id, person: DANA });
    writeTour({ role: "story", step: 1 });
    router.push(`/c/${bp.id}/reviews/rv-demo-1`);
  };

  if (!DEMO_SITE || !ready) return <main className="st-page" />;
  const company = bp.name;
  return (
    <main className="st-page">
      <div className="st-mail">
        <div className="st-bar"><span>‹ Inbox</span><span className="st-time">8:02 AM</span></div>
        <div className="st-head">
          <h1 className="st-subject">Time for Sam&apos;s review (due {due})</h1>
          <div className="st-from">
            <span className="st-av" aria-hidden="true">{company.charAt(0)}</span>
            <div>
              <b>{company} People Hub</b>
              <span className="tiny muted">to Dana Ortiz</span>
            </div>
          </div>
        </div>
        <div className="st-email">
          <div className="st-stripe" style={{ background: bp.accent || "#192A43" }} />
          <div className="st-body">
            <p className="st-co">{company}</p>
            <p className="st-h">Time for Sam&apos;s review (due {due})</p>
            <p>Hi Dana, reviews are open for Sam Patel. Please have it done by {due}.</p>
            <p>It takes about 10 minutes, on your phone or computer, and saves as you go. You can rate, add a few words, and set goals. We&apos;ll help you put it into words if you want.</p>
            <button className="st-cta" style={{ background: bp.accent || "#192A43" }} onClick={open}>Open the review</button>
          </div>
          <p className="st-foot">{company}</p>
        </div>
      </div>
    </main>
  );
}
