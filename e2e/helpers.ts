import { expect, type Page } from "@playwright/test";

import { DEFAULT_BROKER_URL } from "@/lib/mqtt/config";
import { PREFERENCES_STORAGE_KEY } from "@/lib/mqtt/constants";

export { DEFAULT_BROKER_URL, PREFERENCES_STORAGE_KEY };

export async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    return !document.body.innerText.includes("mqttlab-00000000");
  });
}

export async function connectDemoOnConsole(page: Page) {
  const panel = page.getByRole("region", {
    name: "Conecta tu cliente MQTT",
  });
  await panel.getByRole("button", { name: "Conectar entorno demo" }).click();
  await expect(page.getByTestId("connection-status-label")).toHaveText("Conectado", {
    timeout: 5000,
  });
}

export async function navigateWithHeader(page: Page, label: string, path: string) {
  const desktopNav = page.getByRole("navigation", { name: "Principal" });
  if (await desktopNav.isVisible()) {
    await desktopNav.getByRole("link", { name: label, exact: true }).click();
  } else {
    const mobileNav = page.locator("#menu-movil");
    if ((await mobileNav.count()) === 0) {
      await page.locator('button[aria-controls="menu-movil"]').click();
    }
    await mobileNav.getByRole("link", { name: label, exact: true }).click();
  }
  await page.waitForURL(`**${path}`);
}

export async function addSubscription(page: Page, filter: string, qos: 0 | 1 | 2 = 0) {
  const panel = page.getByRole("region", { name: "Suscripciones" });
  await panel.getByLabel("Filtro de topic").fill(filter);
  await panel.getByLabel("QoS").selectOption(String(qos));
  await panel.getByRole("button", { name: /Suscribirse|Guardar/ }).click();
  await expect(panel.getByTestId("subscription-item").filter({ hasText: filter })).toBeVisible();
}

export async function publishMessage(
  page: Page,
  options: {
    topic: string;
    payload: string;
    qos?: 0 | 1 | 2;
    retain?: boolean;
  },
) {
  const panel = page.getByRole("region", { name: "Publicar mensaje" });
  await panel.getByLabel("Topic de publicación").fill(options.topic);
  await panel.getByLabel("Payload").fill(options.payload);
  await panel.getByLabel("QoS").selectOption(String(options.qos ?? 0));
  const retain = panel.getByLabel("Retain");
  if (options.retain) {
    await retain.check();
  } else {
    await retain.uncheck();
  }
  await panel.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(page.getByText("Mensaje publicado.")).toBeVisible();
}

export async function getDemoClientId(page: Page) {
  return (await page.getByTestId("demo-client-id").innerText()).trim();
}

export async function setTheme(page: Page, theme: "light" | "dark" | "system") {
  const visibleSelect = page.locator('select[aria-label="Tema de la interfaz"]:visible');
  let openedMenu = false;
  if ((await visibleSelect.count()) === 0) {
    await page.locator('button[aria-controls="menu-movil"]').click();
    openedMenu = true;
  }
  await page.locator('select[aria-label="Tema de la interfaz"]:visible').selectOption(theme);
  if (openedMenu) {
    await page.keyboard.press("Escape");
    await expect(page.locator("#menu-movil")).toHaveCount(0);
  }
}

export async function expectNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
}
