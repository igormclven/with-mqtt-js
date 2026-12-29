export const SITE_NAME = "MQTT Lab";
export const SITE_TAGLINE = "Laboratorio MQTT en el navegador";
export const SITE_LOCALE = "es_ES";
export const DEFAULT_SITE_URL = "https://with-mqtt-js-two.vercel.app";
export const SITE_DESCRIPTION =
  "Plantilla Next.js 16 con MQTT.js 5: consola MQTT, broker demo local, dispositivos simulados y una guía completa en español.";

export const NAV_LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/consola", label: "Consola" },
  { href: "/dispositivos", label: "Dispositivos" },
  { href: "/guia", label: "Guía" },
] as const;

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;

  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return DEFAULT_SITE_URL;
    }
    const pathname = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
    return `${url.origin}${pathname}`;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function getSiteHost(): string {
  try {
    return new URL(getSiteUrl()).host;
  } catch {
    return new URL(DEFAULT_SITE_URL).host;
  }
}
