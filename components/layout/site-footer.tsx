import Link from "next/link";

import { BrandMark } from "@/components/layout/brand-mark";
import { NAV_LINKS, SITE_DESCRIPTION } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-paper-deep">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr]">
        <div className="max-w-md">
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-8" />
            <span className="font-bold tracking-tight text-ink">MQTT Lab</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">{SITE_DESCRIPTION}</p>
          <p className="mt-4 font-mono text-xs text-muted">
            Next.js 16 · React 19 · MQTT.js 5 · Tailwind CSS 4
          </p>
        </div>

        <div className="grid grid-cols-2 gap-6 text-sm">
          <div>
            <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted">
              Laboratorio
            </p>
            <ul className="mt-3 grid gap-2">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-ink-soft underline-offset-4 hover:text-accent-strong hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted">
              Plantilla
            </p>
            <ul className="mt-3 grid gap-2 text-ink-soft">
              <li>
                <a
                  href="https://github.com/igormclven/with-mqtt-js"
                  className="underline-offset-4 hover:text-accent-strong hover:underline"
                  rel="noreferrer"
                  target="_blank"
                >
                  Repositorio en GitHub
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/mqttjs/MQTT.js"
                  className="underline-offset-4 hover:text-accent-strong hover:underline"
                  rel="noreferrer"
                  target="_blank"
                >
                  MQTT.js
                </a>
              </li>
              <li>
                <Link
                  href="/guia#seguridad"
                  className="underline-offset-4 hover:text-accent-strong hover:underline"
                >
                  Notas de seguridad
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 igormclven · Licencia MIT · Tipografías bajo SIL OFL 1.1</p>
          <p className="font-mono">Basado en el ejemplo with-mqtt-js de Vercel</p>
        </div>
      </div>
    </footer>
  );
}
