import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/lib/site";

const ROUTES = ["/", "/consola", "/dispositivos", "/guia"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date("2026-12-29T00:00:00.000Z");

  return ROUTES.map((route) => ({
    url: `${siteUrl}${route === "/" ? "" : route}`,
    lastModified,
    changeFrequency: "weekly",
    priority: route === "/" ? 1 : 0.8,
  }));
}
