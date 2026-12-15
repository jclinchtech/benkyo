"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { BenkyoLogoMark } from "@/components/WashiIllustrations";

interface PublicLandingHeaderProps {
  sessionSummary?: { name: string; role: string } | null;
}

export function PublicLandingHeader({ sessionSummary = null }: PublicLandingHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleOutside(event: MouseEvent | TouchEvent) {
      if (mobileRef.current && !mobileRef.current.contains(event.target as Node)) {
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

  function renderLinks(onItemClick?: () => void) {
    return (
      <>
        <Link href="/#how-it-works" onClick={onItemClick}>
          The method
        </Link>
        <Link href="/#lesson-preview" onClick={onItemClick}>
          Lesson preview
        </Link>
        <Link href="/learn" onClick={onItemClick}>
          Study path
        </Link>
        <Link href={sessionSummary ? "/dashboard" : "/auth"} onClick={onItemClick}>
          {sessionSummary ? "Dashboard" : "Sign in"}
        </Link>
      </>
    );
  }

  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link href="/" className="public-brand">
          <BenkyoLogoMark className="h-10 w-10 shrink-0" />
          <span>
            BENKYO <small>Shimatsu</small>
          </span>
        </Link>
        <nav className="public-desktop-nav" aria-label="Public navigation">
          {renderLinks()}
        </nav>
        <Link className="public-header-cta" href="/learn/1">
          Try a free lesson
        </Link>
        <div ref={mobileRef} className="public-mobile-menu">
          <button
            type="button"
            className="public-mobile-toggle"
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-nav-panel"
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={23} aria-hidden="true" /> : <Menu size={23} aria-hidden="true" />}
          </button>
          {mobileOpen && (
            <nav
              id="public-mobile-nav-panel"
              className="public-mobile-nav"
              aria-label="Public navigation"
            >
              {renderLinks(() => setMobileOpen(false))}
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
