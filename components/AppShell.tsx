"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { PublicLandingHeader } from "@/components/PublicLandingHeader";

/** Keep the public landing page separate from the learner navigation. */
export function AppShell({ children, sessionSummary }: { children: React.ReactNode; sessionSummary: { name: string; role: string } | null }) {
  if (usePathname() === "/") return <><PublicLandingHeader sessionSummary={sessionSummary} /><main>{children}</main></>;
  return <div className="app-shell"><SiteHeader sessionSummary={sessionSummary} /><main className="app-content">{children}</main></div>;
}
