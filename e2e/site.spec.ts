import { expect, test } from "@playwright/test";

import { expectNoHorizontalOverflow, setTheme } from "./helpers";

const CANONICAL_BASE = "https://with-mqtt-js-two.vercel.app";

const PAGES = [
  {
    path: "/",
    h1: "Un laboratorio MQTT completo en tu navegador.",
    title: "Laboratorio MQTT en el navegador · MQTT Lab",
  },
  {
    path: "/consola",
    h1: "Consola MQTT",
    title: "Consola MQTT · MQTT Lab",
  },
  {
    path: "/dispositivos",
    h1: "Dispositivos simulados",
    title: "Dispositivos simulados · MQTT Lab",
  },
  {
    path: "/guia",
    h1: "Guía MQTT de MQTT Lab",
    title: "Guía MQTT · MQTT Lab",
  },
] as const;

test.describe("Sitio, navegación y SEO", () => {
  test("las rutas principales responden con un solo h1, canonical y Open Graph", async ({
    page,
  }) => {
    for (const item of PAGES) {
      const response = await page.goto(item.path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(item.title);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveText(item.h1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `${CANONICAL_BASE}${item.path === "/" ? "" : item.path}`,
      );
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
        "content",
        item.title,
      );
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        "content",
        /\/og\?title=/,
      );
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
        "content",
        "summary_large_image",
      );
      await expect(page.locator("html")).toHaveAttribute("lang", "es");
    }
  });

  test("cabeceras de seguridad y 404 propia", async ({ page, request }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    const headers = response?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["x-powered-by"]).toBeUndefined();

    const notFound = await page.goto("/ruta-que-no-existe");
    expect(notFound?.status()).toBe(404);
    await expect(page.locator("h1")).toHaveText("Este topic no existe");
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("link", { name: "Volver al inicio" })).toBeVisible();

    const nested = await request.get("/articulos/no-existe");
    expect(nested.status()).toBe(404);
  });

  test("Open Graph, robots, sitemap, manifest e icono son válidos", async ({ request }) => {
    const og = await request.get("/og?title=Prueba%20de%20portada&description=Descripci%C3%B3n");
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toBe("image/png");
    const body = await og.body();
    expect(body.byteLength).toBeGreaterThan(10_000);
    expect(body.subarray(1, 4).toString()).toBe("PNG");

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain("User-Agent: *");
    expect(robotsText).toContain("Sitemap: https://with-mqtt-js-two.vercel.app/sitemap.xml");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const sitemapText = await sitemap.text();
    for (const item of PAGES) {
      expect(sitemapText).toContain(`${CANONICAL_BASE}${item.path === "/" ? "" : item.path}<`);
    }

    const manifest = await request.get("/manifest.webmanifest");
    expect(manifest.status()).toBe(200);
    const manifestJson = (await manifest.json()) as {
      name: string;
      icons: Array<{ src: string }>;
    };
    expect(manifestJson.name).toContain("MQTT Lab");
    expect(manifestJson.icons[0]?.src).toBe("/icon.svg");

    const icon = await request.get("/icon.svg");
    expect(icon.status()).toBe(200);
    expect(icon.headers()["content-type"]).toContain("image/svg+xml");
  });

  test("el tema claro/oscuro se aplica, persiste y se puede cambiar", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).not.toHaveClass(/dark/);

    await setTheme(page, "dark");
    await expect(html).toHaveClass(/dark/);
    await expect(html).toHaveAttribute("data-theme", "dark");
    expect(await page.evaluate(() => localStorage.getItem("mqtt-lab:theme"))).toBe("dark");

    await page.reload();
    await expect(html).toHaveClass(/dark/);
    await expect(html).toHaveAttribute("data-theme", "dark");

    await setTheme(page, "light");
    await expect(html).not.toHaveClass(/dark/);
    await expect(html).toHaveAttribute("data-theme", "light");
  });

  test("navegación de escritorio y menú móvil accesible", async ({ page }) => {
    await page.goto("/");
    const viewport = page.viewportSize();
    const isMobile = (viewport?.width ?? 1280) < 768;

    const menuButton = page.locator('button[aria-controls="menu-movil"]');
    if (isMobile) {
      await expect(page.locator("nav").first()).toBeHidden();
      await menuButton.click();
      await expect(menuButton).toHaveAttribute("aria-expanded", "true");
      const menu = page.locator("#menu-movil");
      await expect(menu).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(menuButton).toHaveAttribute("aria-expanded", "false");

      await menuButton.click();
      await menu.getByRole("link", { name: "Guía", exact: true }).click();
      await page.waitForURL("**/guia");
      await expect(page.locator("h1")).toHaveText("Guía MQTT de MQTT Lab");
      await expect(page.locator("#menu-movil")).toHaveCount(0);
    } else {
      const nav = page.getByRole("navigation", { name: "Principal" });
      await expect(nav).toBeVisible();
      await expect(menuButton).toBeHidden();
      await nav.getByRole("link", { name: "Guía", exact: true }).click();
      await page.waitForURL("**/guia");
      await expect(page.locator("h1")).toHaveText("Guía MQTT de MQTT Lab");
      await expect(nav.getByRole("link", { name: "Guía", exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
    }
  });

  test("las rutas estáticas no desbordan horizontalmente ni emiten errores", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    for (const theme of ["light", "dark"] as const) {
      await page.goto("/");
      await page.evaluate((value) => {
        localStorage.setItem("mqtt-lab:theme", value);
      }, theme);
      for (const item of PAGES) {
        await page.goto(item.path);
        await expectNoHorizontalOverflow(page);
        await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
          "content",
          /width=device-width/,
        );
      }
    }

    expect(errors).toEqual([]);
  });

  test("la guía enlaza a las herramientas y mantiene sus secciones", async ({ page }) => {
    await page.goto("/guia");
    const toc = page.getByRole("navigation", { name: "Índice de la guía" });
    await expect(toc.getByRole("link")).toHaveCount(10);
    await toc.getByRole("link", { name: "Seguridad en el navegador" }).click();
    await expect(page).toHaveURL(/#seguridad$/);
    await expect(page.getByRole("heading", { name: "Seguridad en el navegador" })).toBeVisible();
    await page.getByRole("link", { name: "Probar la consola" }).click();
    await page.waitForURL("**/consola");
    await expect(page.locator("h1")).toHaveText("Consola MQTT");
  });
});
