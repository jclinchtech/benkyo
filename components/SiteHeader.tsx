"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Grid3X3, LayoutDashboard, LogIn, Menu, Repeat, Shield, UserCheck } from "lucide-react";
import { BenkyoLogoMark } from "@/components/WashiIllustrations";
import { isAdminRole } from "@/lib/auth/roles";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/learn", label: "Lessons", icon: BookOpen },
  { href: "/kana", label: "Kana Lab", icon: Grid3X3 },
  { href: "/review", label: "Review", icon: Repeat },
] as const;

interface SiteHeaderProps {
  sessionSummary?: { name: string; role: string } | null;
}

export function SiteHeader({ sessionSummary = null }: SiteHeaderProps) {
  const pathname = usePathname();
  const navigation = (
    <>
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className="workspace-link" aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}>
          <Icon size={19} aria-hidden="true" />{label}
        </Link>
      ))}
      {isAdminRole(sessionSummary?.role) && <Link href="/admin" className="workspace-link" aria-current={pathname.startsWith("/admin") ? "page" : undefined}><Shield size={19} aria-hidden="true" />Admin</Link>}
      <Link href="/auth" className="workspace-link workspace-account">
        {sessionSummary ? <UserCheck size={19} aria-hidden="true" /> : <LogIn size={19} aria-hidden="true" />}
        {sessionSummary ? sessionSummary.name : "Sign in"}
      </Link>
    </>
  );
  return (
    <header className="workspace-header">
      <Link href="/" className="workspace-brand"><BenkyoLogoMark className="h-10 w-10 shrink-0" /><span>BENKYO <small>Shimatsu</small></span></Link>
      <nav className="workspace-desktop-nav" aria-label="Learner navigation">{navigation}</nav>
      <details key={pathname} className="workspace-mobile-menu">
        <summary aria-label="Open navigation"><Menu size={23} aria-hidden="true" /></summary>
        <nav aria-label="Learner navigation">{navigation}</nav>
      </details>
    </header>
  );
}
