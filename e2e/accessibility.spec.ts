import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import {
  addSubscription,
  connectDemoOnConsole,
  expectNoHorizontalOverflow,
  publishMessage,
  setTheme,
  waitForHydration,
} from "./helpers";

async function expectAxeClean(page: Page, context: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  if (results.violations.length > 0) {
    const summary = results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.slice(0, 4).map((node) => node.target.join(" ")),
    }));
    throw new Error(`Violaciones axe en ${context}: ${JSON.stringify(summary, null, 2)}`);
  }
  expect(results.violations).toEqual([]);
}

test.describe("Accesibilidad, desbordamiento y consola", () => {
  test("axe WCAG 2.1 A/AA en rutas estáticas en claro y oscuro", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      for (const path of ["/", "/consola", "/dispositivos", "/guia"]) {
        await page.goto(path);
        if (theme === "dark") {
          await expect(page.locator("html")).toHaveClass(/dark/);
        }
        await expectNoHorizontalOverflow(page);
        await expectAxeClean(page, `${path} (${theme})`);
      }
    }
  });

  test("axe en consola conectada con mensajes y detalles abiertos", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/consola");
    await waitForHydration(page);
    await expectAxeClean(page, "consola desconectada");

    await page.getByText("Opciones avanzadas: Last Will").click();
    await connectDemoOnConsole(page);
    await addSubscription(page, "casa/+/temperatura", 1);
    await publishMessage(page, {
      topic: "casa/salon/temperatura",
      payload: '{ "valor": 21, "estado": "ok" }',
      qos: 1,
    });
    const outgoing = page.locator('[data-testid="message-item"][data-direction="out"]').first();
    await outgoing.locator("summary").click();
    await outgoing.getByRole("button", { name: "Hex" }).click();

    await expectAxeClean(page, "consola conectada con mensajes");
    await expectNoHorizontalOverflow(page);

    await setTheme(page, "dark");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expectAxeClean(page, "consola conectada en oscuro");

    expect(errors).toEqual([]);
  });

  test("axe en dispositivos conectados, menú móvil y foco visible", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", {
      name: "Saltar al contenido",
    });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#contenido$/);

    await page.goto("/dispositivos");
    await waitForHydration(page);
    await page.getByRole("button", { name: "Conectar entorno demo" }).click();
    const startButton = page.getByRole("button", {
      name: "Iniciar simulación",
    });
    await expect(startButton).toBeEnabled({ timeout: 5000 });
    await startButton.click();
    await page.getByRole("switch", { name: "Luz de la sala" }).click();
    await expect(page.getByRole("button", { name: "Pausar simulación" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectAxeClean(page, "dispositivos conectados y en marcha");

    const viewport = page.viewportSize();
    const isMobile = (viewport?.width ?? 1280) < 768;
    if (isMobile) {
      await page.getByRole("button", { name: "Abrir menú" }).click();
      await expect(page.locator("#menu-movil")).toBeVisible();
      await expectAxeClean(page, "menú móvil abierto");
      await page.keyboard.press("Escape");
      await expect(page.locator("#menu-movil")).toHaveCount(0);
    }

    expect(errors).toEqual([]);
  });
});
