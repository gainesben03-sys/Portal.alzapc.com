"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ClientNav, ClientTopbar, useGuard } from "@/components/ui";
import { ManagerToolsPage, useIsManagerView } from "@/components/manager";
import { useStore } from "@/lib/store";

/** Every tool a manager can open, in one place. */
export default function ToolsPage() {
  const { client: clientId } = useParams<{ client: string }>();
  const ok = useGuard("client", clientId);
  const { getClient, ready } = useStore();
  const client = getClient(clientId);
  const mgr = useIsManagerView();
  const router = useRouter();
  useEffect(() => { if (ok && ready && client && !mgr) router.replace(`/c/${clientId}`); }, [ok, ready, client, mgr, clientId, router]);
  if (!ok || !client || !mgr) return null;
  return (
    <div style={{ ["--accent" as string]: client.accent }}>
      <ClientTopbar client={client} />
      <ClientNav clientId={client.id} />
      <main className="wrap wide"><ManagerToolsPage clientId={client.id} /></main>
    </div>
  );
}
