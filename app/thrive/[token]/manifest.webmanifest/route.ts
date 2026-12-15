import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const safe = /^[a-z0-9-]{1,80}$/.test(token) ? token : "demo";
  return NextResponse.json(
    {
      name: "Alza Thrive",
      short_name: "Thrive",
      start_url: `/thrive/${safe}`,
      scope: `/thrive/${safe}`,
      display: "standalone",
      background_color: "#f4f1ec",
      theme_color: "#17213b",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
