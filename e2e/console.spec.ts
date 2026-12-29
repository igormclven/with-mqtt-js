import { expect, test } from "@playwright/test";

import {
  DEFAULT_BROKER_URL,
  PREFERENCES_STORAGE_KEY,
  addSubscription,
  connectDemoOnConsole,
  getDemoClientId,
  publishMessage,
  waitForHydration,
} from "./helpers";

test.describe("Consola MQTT", () => {
  test("demo: conecta, suscribe, publica, inspecciona, copia y persiste", async ({ page }) => {
    await page.goto("/consola");
    await waitForHydration(page);
    await connectDemoOnConsole(page);
    const clientIdBefore = await getDemoClientId(page);

    const subscriptionItem = page.getByTestId("subscription-item");
    await addSubscription(page, "casa/+/temperatura", 1);
    await expect(subscriptionItem).toContainText("casa/+/temperatura");
    await expect(subscriptionItem).toContainText("Activa · concedido QoS 1");

    await publishMessage(page, {
      topic: "casa/salon/temperatura",
      payload: '{ "valor": 21 }',
      qos: 1,
    });

    await expect(page.getByTestId("messages-summary")).toContainText("Mostrando 2 de 2 mensajes");
    await expect(page.getByTestId("stat-received")).toHaveText("1");
    await expect(page.getByTestId("stat-published")).toHaveText("1");
    await expect(page.getByTestId("message-item")).toHaveCount(2);

    const outgoing = page.locator('[data-testid="message-item"][data-direction="out"]');
    await expect(outgoing).toHaveCount(1);
    await outgoing.locator("summary").click();
    const payloadPre = outgoing.getByTestId("message-payload");
    await expect(payloadPre).toContainText('"valor": 21');

    await outgoing.getByRole("button", { name: "Hex" }).click();
    await expect(payloadPre).toHaveText(/0000\s+7b 20 22/);
    await outgoing.getByRole("button", { name: "Texto" }).click();
    await expect(payloadPre).toContainText('{ "valor": 21 }');

    await outgoing.getByRole("button", { name: /Copiar payload/ }).click();
    await expect(outgoing.getByRole("button", { name: "Copiado" })).toBeVisible();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toBe('{ "valor": 21 }');

    await page.getByLabel("Buscar en los mensajes").fill("no-coincide");
    await expect(page.getByTestId("messages-summary")).toContainText("Mostrando 0 de 2 mensajes");
    await expect(page.getByText("No hay mensajes que coincidan con los filtros")).toBeVisible();
    await page.getByRole("button", { name: "Limpiar filtros" }).click();
    await expect(page.getByTestId("messages-summary")).toContainText("Mostrando 2 de 2 mensajes");

    await page.getByLabel("Filtrar por dirección").selectOption("out");
    await expect(page.getByTestId("messages-summary")).toContainText("Mostrando 1 de 2 mensajes");
    await page.getByRole("button", { name: "Limpiar filtros" }).click();
    await expect(page.getByTestId("messages-summary")).toContainText("Mostrando 2 de 2 mensajes");

    await page.getByRole("button", { name: "Limpiar mensajes" }).click();
    await expect(page.getByTestId("messages-summary")).toContainText("Mostrando 0 de 0 mensajes");
    await expect(page.getByText("Todavía no hay mensajes")).toBeVisible();

    await page.getByTestId("connection-log").locator("summary").click();
    await expect(page.getByTestId("connection-log")).toContainText(
      "Conectado al entorno demo local.",
    );

    await page.getByRole("button", { name: "Desconectar", exact: true }).click();
    await expect(page.getByTestId("connection-status-label")).toHaveText("Desconectado");
    await expect(subscriptionItem).toContainText("Guardada");
    await expect(page.getByRole("button", { name: "Publicar", exact: true })).toBeDisabled();

    await page.reload();
    await waitForHydration(page);
    await expect(page.getByTestId("demo-client-id")).toHaveText(clientIdBefore);
    await expect(subscriptionItem).toContainText("casa/+/temperatura");
    await expect(subscriptionItem).toContainText("Guardada");
    await expect(page.getByRole("button", { name: "Publicar", exact: true })).toBeDisabled();

    await connectDemoOnConsole(page);
    await expect(subscriptionItem).toContainText("Activa");
    await publishMessage(page, {
      topic: "casa/salon/temperatura",
      payload: "hola de nuevo",
      qos: 0,
    });
    await expect(page.getByTestId("messages-summary")).toContainText("Mostrando 2 de 2 mensajes");
  });

  test("valida filtros, aplica retenidos y los borra con payload vacío", async ({ page }) => {
    await page.goto("/consola");
    await waitForHydration(page);
    await connectDemoOnConsole(page);

    const subscriptions = page.getByRole("region", {
      name: "Suscripciones",
    });
    await subscriptions.getByLabel("Filtro de topic").fill("casa/#/x");
    await subscriptions.getByRole("button", { name: "Suscribirse" }).click();
    await expect(subscriptions.getByRole("alert")).toContainText(
      "El comodín # solo puede aparecer al final del filtro.",
    );
    await expect(page.getByTestId("subscription-item")).toHaveCount(0);

    await addSubscription(page, "retenido/#", 0);
    await publishMessage(page, {
      topic: "retenido/aviso",
      payload: "hola retenido",
      retain: true,
    });
    await expect(page.getByTestId("message-item")).toHaveCount(2);
    await expect(page.locator('[data-testid="message-item"][data-direction="in"]')).toContainText(
      "hola retenido",
    );

    await page.getByRole("button", { name: "Limpiar mensajes" }).click();
    await subscriptions.getByRole("button", { name: "Quitar suscripción retenido/#" }).click();
    await expect(page.getByTestId("subscription-item")).toHaveCount(0);

    await addSubscription(page, "retenido/#", 0);
    await expect(page.getByTestId("message-item")).toHaveCount(1);
    const retained = page.locator('[data-testid="message-item"][data-direction="in"]');
    await expect(retained).toContainText("Retain");
    await expect(retained).toContainText("hola retenido");

    const publishPanel = page.getByRole("region", {
      name: "Publicar mensaje",
    });
    await publishPanel.getByLabel("Topic de publicación").fill("casa/+/invalido");
    await publishPanel.getByRole("button", { name: "Publicar", exact: true }).click();
    await expect(publishPanel.getByRole("alert")).toContainText(
      "Un topic de publicación no puede contener comodines",
    );
    await expect(page.getByTestId("message-item")).toHaveCount(1);

    await publishMessage(page, {
      topic: "retenido/aviso",
      payload: "",
      retain: true,
    });
    await expect(page.getByTestId("message-item")).toHaveCount(3);
    await expect(
      page.locator('[data-testid="message-item"][data-direction="in"]').first(),
    ).toContainText("(payload vacío)");

    await page.getByRole("button", { name: "Limpiar mensajes" }).click();
    await subscriptions.getByRole("button", { name: "Quitar suscripción retenido/#" }).click();
    await addSubscription(page, "retenido/#", 0);
    await expect(page.getByTestId("message-item")).toHaveCount(0);
  });

  test("el Last Will configurado se publica al simular un corte", async ({ page }) => {
    await page.goto("/consola");
    await waitForHydration(page);
    const clientId = await getDemoClientId(page);
    const willTopic = `mqtt-lab/${clientId}/estado`;

    await page.getByText("Opciones avanzadas: Last Will").click();
    const willCheckbox = page.getByLabel("Activar Last Will (testamento MQTT)");
    await willCheckbox.check();
    await expect(page.getByLabel("Topic del testamento")).toHaveValue(willTopic);

    await addSubscription(page, willTopic, 1);
    await expect(page.getByTestId("subscription-item")).toContainText("Guardada");
    await connectDemoOnConsole(page);
    await expect(page.getByTestId("subscription-item")).toContainText("Activa");

    await page.getByRole("button", { name: "Simular corte" }).click();
    await expect(page.getByTestId("connection-status-label")).toHaveText("Reconectando…", {
      timeout: 2000,
    });
    await expect(page.getByTestId("connection-status-label")).toHaveText("Conectado", {
      timeout: 5000,
    });

    const incoming = page
      .locator('[data-testid="message-item"][data-direction="in"]')
      .filter({ hasText: willTopic });
    await expect(incoming).toHaveCount(1);
    await expect(incoming).toContainText("desconectado");

    await page.getByTestId("connection-log").locator("summary").click();
    await expect(page.getByTestId("connection-log")).toContainText("Last Will publicado en");
  });

  test("modo real: valida el formulario, falla rápido y no guarda la contraseña", async ({
    page,
  }) => {
    await page.goto("/consola");
    await waitForHydration(page);

    const panel = page.getByRole("region", {
      name: "Conecta tu cliente MQTT",
    });
    await panel.getByText("Broker real", { exact: true }).click();
    await expect(panel.getByRole("radio", { name: /Broker real/ })).toBeChecked();

    const urlInput = panel.getByLabel("URL WebSocket del broker");
    await expect(urlInput).toHaveValue(DEFAULT_BROKER_URL);

    await urlInput.fill("http://mal");
    await panel.getByRole("button", { name: "Conectar al broker" }).click();
    await expect(
      panel.getByText("La URL del broker debe empezar por ws:// o wss://."),
    ).toBeVisible();
    await expect(page.getByTestId("connection-status-label")).toHaveText("Desconectado");

    await urlInput.fill("ws://127.0.0.1:1/mqtt");
    const clientIdInput = panel.getByLabel("Identificador de cliente", {
      exact: true,
    });
    await clientIdInput.fill("id inválido");
    await panel.getByLabel("Usuario (opcional)").fill("usuario");
    await panel.getByLabel("Contraseña (opcional)").fill("secreto-e2e");
    await panel.getByRole("button", { name: "Conectar al broker" }).click();
    await expect(
      panel.getByText("Usa solo letras, números, guiones o guiones bajos."),
    ).toBeVisible();

    await clientIdInput.fill("mqttlab-e2e");
    await panel.getByText("Opciones avanzadas: tiempos y Last Will").click();
    await panel.getByLabel("Timeout (ms)").fill("1000");
    await panel.getByLabel("Reconexión (ms)").fill("0");

    await page.waitForFunction(
      ({ key, url }) => {
        const raw = localStorage.getItem(key);
        if (!raw) return false;
        try {
          const parsed = JSON.parse(raw) as {
            mode?: string;
            realConfig?: {
              clientId?: string;
              url?: string;
              connectTimeout?: number;
              reconnectPeriod?: number;
              username?: string;
            };
          };
          return (
            parsed.mode === "real" &&
            parsed.realConfig?.clientId === "mqttlab-e2e" &&
            parsed.realConfig?.url === url &&
            parsed.realConfig.connectTimeout === 1000 &&
            parsed.realConfig.reconnectPeriod === 0 &&
            parsed.realConfig.username === "usuario"
          );
        } catch {
          return false;
        }
      },
      { key: PREFERENCES_STORAGE_KEY, url: "ws://127.0.0.1:1/mqtt" },
    );

    const rawBeforeConnect = await page.evaluate(
      (key) => localStorage.getItem(key),
      PREFERENCES_STORAGE_KEY,
    );
    expect(rawBeforeConnect).not.toContain("secreto-e2e");
    const storedBeforeConnect = JSON.parse(rawBeforeConnect ?? "{}") as {
      realConfig: Record<string, unknown>;
    };
    expect(storedBeforeConnect.realConfig.password).toBeUndefined();
    expect(storedBeforeConnect.realConfig.username).toBe("usuario");
    expect(storedBeforeConnect.realConfig.connectTimeout).toBe(1000);
    expect(storedBeforeConnect.realConfig.reconnectPeriod).toBe(0);

    await panel.getByRole("button", { name: "Conectar al broker" }).click();
    await expect(page.getByTestId("connection-status-label")).toHaveText("Error de conexión", {
      timeout: 8000,
    });
    await expect(panel.getByRole("alert").first()).toContainText(
      "No se pudo completar la conexión.",
    );
    await expect(panel.getByRole("button", { name: "Reintentar conexión" })).toBeVisible();

    await panel.getByRole("button", { name: "Desconectar", exact: true }).click();
    await expect(page.getByTestId("connection-status-label")).toHaveText("Desconectado");

    await page.reload();
    await expect(panel.getByRole("radio", { name: /Broker real/ })).toBeChecked();
    await expect(panel.getByLabel("URL WebSocket del broker")).toHaveValue("ws://127.0.0.1:1/mqtt");
    await expect(panel.getByLabel("Contraseña (opcional)")).toHaveValue("");

    const rawAfterReload = await page.evaluate(
      (key) => localStorage.getItem(key),
      PREFERENCES_STORAGE_KEY,
    );
    expect(rawAfterReload).not.toContain("secreto-e2e");
  });
});
