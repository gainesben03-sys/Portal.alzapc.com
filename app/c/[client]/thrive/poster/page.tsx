"use client";

// A printable poster for the breakroom or job site: scan to open Thrive.
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useGuard } from "@/components/ui";
import { cleanCompany, PILLAR, thriveName } from "@/lib/thrive";
import { useStore } from "@/lib/store";
import { authHeader, LIVE } from "@/lib/supabase";

export default function ThrivePoster() {
  const { client: clientId } = useParams<{ client: string }>();
  const ok = useGuard("client", clientId);
  const { getClient, config } = useStore();
  const client = getClient(clientId);
  const [qr, setQr] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!ok) return;
    (async () => {
      let u = `${location.origin}/thrive/demo`;
      if (LIVE) {
        const j = await fetch("/api/thrive", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify({ action: "link", clientId }) }).then((r) => r.json()).catch(() => null);
        if (j?.ok) u = j.url;
      }
      setUrl(u);
      setQr(await QRCode.toDataURL(u, { margin: 1, width: 720, color: { dark: "#17213b", light: "#ffffff" } }));
    })();
  }, [ok, clientId]);
  if (!ok || !client) return null;
  return (
    <div className="tvp">
      <div className="tvp-bar"><button className="btn primary sm" onClick={() => window.print()} disabled={!qr}>Print</button><button className="btn sm" onClick={() => history.back()}>Back</button></div>
      <div className="tvp-page">
        <div className="tvp-mark">{thriveName(client.name, cleanCompany(config[clientId]?.thrive))}</div>
        <h1>A few minutes for you.</h1>
        <p className="tvp-lead">Breathing, short resets, stretches, money help and team shoutouts. Free for everyone at {client.name}.</p>
        <div className="tvp-qr">{qr ? <img src={qr} alt="QR code to open Thrive" /> : null}</div>
        <p className="tvp-scan">Scan with your phone camera. No sign-in, no app to download.</p>
        <div className="tvp-pil">
          {[PILLAR.mind, PILLAR.money, PILLAR.together].map((p) => <div key={p.name} style={{ borderColor: p.color }}><b>{p.name}</b><span>{p.line}</span></div>)}
        </div>
        <p className="tvp-url">{url.replace(/^https?:\/\//, "")}</p>
        <p className="tvp-priv">What you use stays private to you.</p>
      </div>
    </div>
  );
}
