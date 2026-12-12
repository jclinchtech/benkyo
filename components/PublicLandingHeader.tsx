"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { BenkyoLogoMark } from "@/components/WashiIllustrations";

interface PublicLandingHeaderProps {
  sessionSummary?: { name: string; role: string } | null;
}

export function PublicLandingHeader({ sessionSummary = null }: PublicLandingHeaderProps) {
  const links = <><Link href="/#how-it-works">The method</Link><Link href="/#lesson-preview">Lesson preview</Link><Link href="/learn">Study path</Link><Link href={sessionSummary ? "/dashboard" : "/auth"}>{sessionSummary ? "Dashboard" : "Sign in"}</Link></>;
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link href="/" className="public-brand"><BenkyoLogoMark className="h-10 w-10 shrink-0" /><span>BENKYO <small>Shimatsu</small></span></Link>
        <nav className="public-desktop-nav" aria-label="Public navigation">{links}</nav>
        <Link className="public-header-cta" href="/learn/1">Try a free lesson</Link>
        <details className="public-mobile-menu"><summary aria-label="Open navigation"><Menu size={23} aria-hidden="true" /></summary><nav aria-label="Public navigation">{links}</nav></details>
      </div>
    </header>
  );
}
