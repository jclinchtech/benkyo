"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Grid3X3,
  LayoutDashboard,
  LogIn,
  Menu,
  MessageSquarePlus,
  Repeat,
  Settings,
  UserCheck,
  X,
} from "lucide-react";
import { BenkyoLogoMark } from "@/components/WashiIllustrations";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/learn", label: "Lessons", icon: BookOpen },
  { href: "/kana", label: "Kana Lab", icon: Grid3X3 },
  { href: "/review", label: "Review", icon: Repeat },
  { href: "/suggestions", label: "Suggestions", icon: MessageSquarePlus },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

interface SiteHeaderProps {
  sessionSummary?: { name: string; role: string } | null;
}

export function SiteHeader({ sessionSummary = null }: SiteHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleOutside(event: MouseEvent | TouchEvent) {
      if (
        mobileContainerRef.current &&
        !mobileContainerRef.current.contains(event.target as Node)
      ) {
        setMobileOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [mobileOpen]);

  function renderNavLinks(onItemClick?: () => void) {
    return (
      <>
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onItemClick}
            className="workspace-link"
            aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}
          >
            <Icon size={19} aria-hidden="true" />
            {label}
          </Link>
        ))}
        <Link
          href="/auth"
          onClick={onItemClick}
          className="workspace-link workspace-account"
        >
          {sessionSummary ? <UserCheck size={19} aria-hidden="true" /> : <LogIn size={19} aria-hidden="true" />}
          {sessionSummary ? sessionSummary.name : "Sign in"}
        </Link>
      </>
    );
  }

  return (
    <header className="workspace-header">
      <Link href="/" className="workspace-brand">
        <BenkyoLogoMark className="h-10 w-10 shrink-0" />
        <span>
          BENKYO <small>Shimatsu</small>
        </span>
      </Link>
      <nav className="workspace-desktop-nav" aria-label="Learner navigation">
        {renderNavLinks()}
      </nav>
      <div ref={mobileContainerRef} className="workspace-mobile-menu">
        <button
          type="button"
          className="workspace-mobile-toggle"
          aria-expanded={mobileOpen}
          aria-controls="workspace-mobile-nav-panel"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={23} aria-hidden="true" /> : <Menu size={23} aria-hidden="true" />}
        </button>
        {mobileOpen && (
          <nav
            id="workspace-mobile-nav-panel"
            className="workspace-mobile-nav"
            aria-label="Learner navigation"
          >
            {renderNavLinks(() => setMobileOpen(false))}
          </nav>
        )}
      </div>
    </header>
  );
}
