"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { CloseIcon, MenuIcon } from "@/components/icons";
import { BrandMark } from "@/components/layout/brand-mark";
import { ConnectionStatusPill } from "@/components/layout/connection-status-pill";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { NAV_LINKS } from "@/lib/site";

export function SiteHeader() {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenPath(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <header className="site-header">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <BrandMark className="size-9 shrink-0" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-[0.98rem] font-bold tracking-tight text-ink">MQTT Lab</span>
            <span className="hidden font-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted sm:block">
              Next.js + MQTT.js
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
          {NAV_LINKS.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className="nav-link"
                aria-current={isActive ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ConnectionStatusPill />
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            className="icon-button"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            aria-controls="menu-movil"
            onClick={() => setOpenPath(open ? null : pathname)}
          >
            {open ? <CloseIcon className="size-5" /> : <MenuIcon className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="menu-movil" className="border-t border-line bg-surface px-5 pb-5 pt-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Menú móvil">
            {NAV_LINKS.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="nav-link w-full justify-start px-3 py-2.5 text-base"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setOpenPath(null)}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <ConnectionStatusPill />
            <ThemeToggle />
          </div>
        </div>
      ) : null}
    </header>
  );
}
