import type { Metadata } from "next";
import { nameForToken } from "@/lib/thrivename";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const safe = /^[a-z0-9-]{1,80}$/.test(token) ? token : "demo";
  const name = await nameForToken(safe);
  return {
    title: name,
    manifest: `/thrive/${safe}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: name.length > 14 ? "Thrive" : name, statusBarStyle: "default" },
    icons: { apple: "/apple-touch-icon.png" },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
