import type { Metadata } from "next";

// "Add to Home Screen" opens this company's Thrive, full screen, like an app.
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const safe = /^[a-z0-9-]{1,80}$/.test(token) ? token : "demo";
  return {
    title: "Alza Thrive",
    manifest: `/thrive/${safe}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: "Thrive", statusBarStyle: "default" },
    icons: { apple: "/apple-touch-icon.png" },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
