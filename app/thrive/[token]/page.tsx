"use client";

import { useParams } from "next/navigation";
import { ThriveView } from "@/components/thrive";

export default function ThrivePage() {
  const { token } = useParams<{ token: string }>();
  return <ThriveView token={token} />;
}
