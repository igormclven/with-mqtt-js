import { expect, test } from "@playwright/test";

import {
  connectDemoOnConsole,
  expectNoHorizontalOverflow,
  getDemoClientId,
  navigateWithHeader,
  setTheme,
  waitForHydration,
} from "./helpers";

async function openConsoleFromHome(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "Abrir la consola" }).click();
  await page.waitForURL("**/consola");
  await waitForHydration(page);
}

test.describe("Dispositivos simulados", () => {
  test("telemetría, luz, suscripción y estado compartido entre rutas", async ({ page }) => {
    await page.goto("/dispositivos");
    await waitForHydration(page);

    const startButton = page.getByRole("button", {
      name: "Iniciar simulación",
    });
    await expect(startButton).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Suscribirse a todo el prefijo" }),
    ).toBeDisabled();

    await page.getByRole("button", { name: "Conectar entorno demo" }).click();
    await expect(startButton).toBeEnabled({ timeout: 5000 });
    await expect(page.getByText("Entorno demo conectado")).toBeVisible();

    await page.getByLabel("Intervalo de publicación").selectOption("1000");
    await startButton.click();
    await expect(page.getByRole("button", { name: "Pausar simulación" })).toBeVisible();
    await expect(page.getByText("Publicando cada 1 s")).toBeVisible();

    await page.getByRole("button", { name: "Suscribirse a todo el prefijo" }).click();
    await expect(page.getByText(/Suscripción añadida/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver mensajes en la consola" })).toHaveAttribute(
      "href",
      "/consola",
    );
    await expectNoHorizontalOverflow(page);

    await expect(page.getByRole("img", { name: /Temperatura simulada/ })).toBeVisible();
    const initialTemperature = await page.getByTestId("sensor-temperature").innerText();
    await expect(page.getByTestId("sensor-temperature")).not.toHaveText(initialTemperature, {
      timeout: 5000,
    });

    const lightSwitch = page.getByRole("switch", {
      name: "Luz de la sala",
    });
    await expect(lightSwitch).toHaveAttribute("aria-checked", "false");
    await lightSwitch.click();
    await expect(lightSwitch).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("light-status")).toHaveText("Encendida");
    await expect(page.getByTestId("light-state-payload")).toContainText('"on": true');

    const brightness = page.getByLabel("Brillo");
    await brightness.focus();
    await brightness.press("ArrowLeft");
    await brightness.press("ArrowLeft");
    await brightness.press("ArrowLeft");
    await expect(page.getByTestId("light-brightness-value")).toHaveText("55%");
    await expect(page.getByTestId("light-state-payload")).toContainText('"brightness": 55');

    await navigateWithHeader(page, "Consola", "/consola");
    await expect(page.getByTestId("connection-status-label")).toHaveText("Conectado");
    await expect(
      page.getByTestId("subscription-item").filter({ hasText: "/sala/#" }),
    ).toContainText("Activa");

    const lightStateMessages = page.locator(
      '[data-testid="message-item"][data-topic$="/sala/luz/estado"]',
    );
    await expect(lightStateMessages.first()).toBeVisible({ timeout: 5000 });
    await expect(lightStateMessages.first()).toContainText('"brightness": 55');
    await expect(
      page.locator('[data-testid="message-item"][data-topic$="/sala/luz/set"]').first(),
    ).toBeVisible();

    const temperatureMessages = page.locator(
      '[data-testid="message-item"][data-topic$="/sala/temperatura"]',
    );
    await expect(temperatureMessages.first()).toBeVisible({
      timeout: 5000,
    });

    await navigateWithHeader(page, "Dispositivos", "/dispositivos");
    await expect(page.getByRole("button", { name: "Pausar simulación" })).toBeVisible();
    await page.getByRole("button", { name: "Pausar simulación" }).click();
    await expect(page.getByRole("button", { name: "Iniciar simulación" })).toBeVisible();
    await expect(page.getByText("En pausa").first()).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });

  test("sin conexión demo los dispositivos están desactivados y explican por qué", async ({
    page,
  }) => {
    await page.goto("/dispositivos");
    await waitForHydration(page);
    await expect(
      page.getByText(/Los dispositivos simulados viven en el entorno demo/),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Iniciar simulación" })).toBeDisabled();
    await expect(page.getByTestId("light-switch")).toBeDisabled();

    await page.getByRole("button", { name: "Conectar entorno demo" }).click();
    await expect(page.getByRole("button", { name: "Iniciar simulación" })).toBeEnabled({
      timeout: 5000,
    });
    await expect(page.getByTestId("light-switch")).toBeEnabled();

    await navigateWithHeader(page, "Consola", "/consola");
    await expect(page.getByTestId("connection-status-label")).toHaveText("Conectado");
    const panel = page.getByRole("region", {
      name: "Conecta tu cliente MQTT",
    });
    await panel.getByRole("button", { name: "Desconectar" }).click();
    await expect(page.getByTestId("connection-status-label")).toHaveText("Desconectado");
    await panel.getByText("Broker real", { exact: true }).click();
    await navigateWithHeader(page, "Dispositivos", "/dispositivos");
    await expect(page.getByRole("button", { name: "Iniciar simulación" })).toBeDisabled();
  });

  test("el tema oscuro y la consola mantienen estado y accesibilidad visual", async ({ page }) => {
    await openConsoleFromHome(page);
    await setTheme(page, "dark");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await connectDemoOnConsole(page);
    const clientId = await getDemoClientId(page);
    expect(clientId).toMatch(/^mqttlab-[a-z0-9]{8}$/);

    await navigateWithHeader(page, "Dispositivos", "/dispositivos");
    await expect(page.getByText("Entorno demo conectado")).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
});
