import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DevicesWorkspace } from "@/components/devices/devices-workspace";
import { Sparkline } from "@/components/devices/sparkline";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ConsoleWorkspace } from "@/components/mqtt/console-workspace";
import { MqttProvider } from "@/components/mqtt/mqtt-provider";
import { createDefaultPreferences } from "@/lib/mqtt/config";
import { PREFERENCES_STORAGE_KEY, THEME_STORAGE_KEY } from "@/lib/mqtt/constants";

function renderConsole() {
  return render(
    <MqttProvider>
      <ConsoleWorkspace />
    </MqttProvider>,
  );
}

async function waitForHydration() {
  await waitFor(() => {
    expect(screen.getByTestId("demo-client-id").textContent).not.toBe("mqttlab-00000000");
  });
}

async function connectDemo(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Conectar entorno demo" }));
  await waitFor(
    () => {
      expect(screen.getByTestId("connection-status-label")).toHaveTextContent("Conectado");
    },
    { timeout: 3000 },
  );
}

function mockClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  return writeText;
}

describe("consola MQTT (integración de componentes)", () => {
  it("conecta, suscribe, publica, inspecciona, copia, filtra y persiste sin secretos", async () => {
    const user = userEvent.setup();
    const writeText = mockClipboard();
    const { unmount } = renderConsole();
    await waitForHydration();

    await connectDemo(user);

    const subscriptions = screen.getByRole("region", { name: "Suscripciones" });
    const publishPanel = screen.getByRole("region", {
      name: "Publicar mensaje",
    });
    const messagesPanel = screen.getByRole("region", { name: "Mensajes MQTT" });

    await user.type(within(subscriptions).getByLabelText("Filtro de topic"), "casa/+/temperatura");
    await user.selectOptions(within(subscriptions).getByLabelText("QoS"), "1");
    await user.click(within(subscriptions).getByRole("button", { name: "Suscribirse" }));
    await waitFor(() => {
      expect(within(subscriptions).getByTestId("subscription-item")).toHaveTextContent(
        "Activa · concedido QoS 1",
      );
    });

    await user.type(
      within(publishPanel).getByLabelText("Topic de publicación"),
      "casa/salon/temperatura",
    );
    const payloadInput = within(publishPanel).getByLabelText("Payload");
    await user.click(payloadInput);
    await user.paste('{ "valor": 21 }');
    expect(within(publishPanel).getByTestId("payload-kind")).toHaveTextContent("JSON válido");
    await user.click(within(publishPanel).getByRole("button", { name: "Publicar" }));

    await waitFor(() => {
      expect(screen.getByTestId("messages-summary")).toHaveTextContent("Mostrando 2 de 2 mensajes");
    });
    expect(screen.getByTestId("stat-received")).toHaveTextContent("1");
    expect(screen.getByTestId("stat-published")).toHaveTextContent("1");

    const messageItems = screen.getAllByTestId("message-item");
    expect(messageItems).toHaveLength(2);
    const outgoing = messageItems.find((item) => item.getAttribute("data-direction") === "out");
    expect(outgoing).toBeDefined();
    if (!outgoing) throw new Error("Falta el mensaje saliente");

    await user.click(within(outgoing).getByText("casa/salon/temperatura"));
    expect(within(outgoing).getByRole("button", { name: "Hex" })).toBeVisible();
    await user.click(within(outgoing).getByRole("button", { name: "Hex" }));
    expect(within(outgoing).getByTestId("message-payload")).toHaveTextContent(
      /0000\s+7b 20 22 76 61 6c 6f 72/,
    );
    await user.click(within(outgoing).getByRole("button", { name: "Texto" }));
    expect(within(outgoing).getByTestId("message-payload")).toHaveTextContent('{ "valor": 21 }');

    await user.click(within(outgoing).getByRole("button", { name: "Copiar payload" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('{ "valor": 21 }');
    });
    expect(within(outgoing).getByRole("button", { name: "Copiado" })).toBeVisible();

    await user.type(within(messagesPanel).getByLabelText("Buscar en los mensajes"), "no-coincide");
    expect(screen.getByTestId("messages-summary")).toHaveTextContent("Mostrando 0 de 2 mensajes");
    expect(
      within(messagesPanel).getByText("No hay mensajes que coincidan con los filtros"),
    ).toBeInTheDocument();
    await user.click(within(messagesPanel).getByRole("button", { name: "Limpiar filtros" }));
    expect(screen.getByTestId("messages-summary")).toHaveTextContent("Mostrando 2 de 2 mensajes");

    const connectionPanel = screen.getByRole("region", {
      name: "Conecta tu cliente MQTT",
    });
    await user.click(within(connectionPanel).getByRole("button", { name: "Desconectar" }));
    await waitFor(() => {
      expect(screen.getByTestId("connection-status-label")).toHaveTextContent("Desconectado");
    });
    expect(within(subscriptions).getByTestId("subscription-item")).toHaveTextContent("Guardada");
    expect(within(publishPanel).getByRole("button", { name: "Publicar" })).toBeDisabled();

    await waitFor(() => {
      const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
      expect(raw).not.toBeNull();
      const stored = JSON.parse(raw ?? "{}") as {
        mode: string;
        subscriptions: Array<{ filter: string; qos: number }>;
        realConfig: Record<string, unknown>;
      };
      expect(stored.mode).toBe("demo");
      expect(stored.subscriptions).toEqual([{ filter: "casa/+/temperatura", qos: 1 }]);
      expect(stored.realConfig).not.toHaveProperty("password");
    });

    unmount();
    renderConsole();
    await waitFor(() => {
      expect(screen.getByTestId("subscription-item")).toHaveTextContent("casa/+/temperatura");
    });
  });

  it("simula un corte y publica el Last Will configurado", async () => {
    const user = userEvent.setup();
    renderConsole();
    await waitForHydration();

    const clientId = screen.getByTestId("demo-client-id").textContent?.trim() ?? "";
    const willTopic = `mqtt-lab/${clientId}/estado`;

    await user.click(screen.getByText("Opciones avanzadas: Last Will"));
    const willCheckbox = screen.getByLabelText("Activar Last Will (testamento MQTT)");
    await user.click(willCheckbox);
    expect(willCheckbox).toBeChecked();

    const subscriptions = screen.getByRole("region", { name: "Suscripciones" });
    await user.type(within(subscriptions).getByLabelText("Filtro de topic"), willTopic);
    await user.click(within(subscriptions).getByRole("button", { name: "Guardar" }));
    await waitFor(() => {
      expect(within(subscriptions).getByTestId("subscription-item")).toHaveTextContent("Guardada");
    });

    await connectDemo(user);
    await waitFor(() => {
      expect(within(subscriptions).getByTestId("subscription-item")).toHaveTextContent("Activa");
    });

    await user.click(screen.getByRole("button", { name: "Simular corte" }));
    await waitFor(
      () => {
        expect(screen.getByTestId("connection-status-label")).toHaveTextContent("Reconectando…");
      },
      { timeout: 1000 },
    );
    await waitFor(
      () => {
        expect(screen.getByTestId("connection-status-label")).toHaveTextContent("Conectado");
      },
      { timeout: 3000 },
    );

    await waitFor(() => {
      const items = screen.getAllByTestId("message-item");
      expect(items.some((item) => item.getAttribute("data-topic") === willTopic)).toBe(true);
      expect(items.some((item) => item.textContent?.includes("desconectado"))).toBe(true);
    });

    await user.click(screen.getByText("Registro de conexión"));
    expect(screen.getByTestId("connection-log")).toHaveTextContent("Last Will publicado");
  });

  it("valida el modo real y nunca guarda la contraseña", async () => {
    const user = userEvent.setup();
    renderConsole();
    await waitForHydration();

    const connectionPanel = screen.getByRole("region", {
      name: "Conecta tu cliente MQTT",
    });
    await user.click(within(connectionPanel).getByRole("radio", { name: /Broker real/ }));

    const urlInput = within(connectionPanel).getByLabelText("URL WebSocket del broker");
    await user.clear(urlInput);
    await user.type(urlInput, "http://mal");
    await user.click(
      within(connectionPanel).getByRole("button", {
        name: "Conectar al broker",
      }),
    );
    expect(
      within(connectionPanel).getByText("La URL del broker debe empezar por ws:// o wss://."),
    ).toBeInTheDocument();
    expect(screen.getByTestId("connection-status-label")).toHaveTextContent("Desconectado");

    await user.clear(urlInput);
    await user.type(urlInput, "ws://localhost:8083/mqtt");
    const clientIdInput = within(connectionPanel).getByLabelText("Identificador de cliente");
    await user.clear(clientIdInput);
    await user.type(clientIdInput, "id inválido");
    await user.type(within(connectionPanel).getByLabelText("Usuario (opcional)"), "usuario");
    await user.type(within(connectionPanel).getByLabelText("Contraseña (opcional)"), "secreta123");
    await user.click(
      within(connectionPanel).getByRole("button", {
        name: "Conectar al broker",
      }),
    );
    expect(
      within(connectionPanel).getByText("Usa solo letras, números, guiones o guiones bajos."),
    ).toBeInTheDocument();

    await user.clear(clientIdInput);
    await user.type(clientIdInput, "mqttlab-valido");

    await waitFor(() => {
      const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
      expect(raw).not.toBeNull();
      expect(raw).toContain("mqttlab-valido");
      expect(raw).toContain("ws://localhost:8083/mqtt");
      expect(raw).toContain("usuario");
    });
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "";
    expect(raw).not.toContain("secreta123");
    const stored = JSON.parse(raw) as {
      mode: string;
      realConfig: Record<string, unknown>;
    };
    expect(stored.mode).toBe("real");
    expect(stored.realConfig).not.toHaveProperty("password");
  });

  it("carga preferencias guardadas y cae a los valores por defecto si están rotas", async () => {
    const stored = createDefaultPreferences("mqttlab-guardado");
    stored.mode = "real";
    stored.realConfig.url = "ws://localhost:9000/mqtt";
    stored.subscriptions = [{ filter: "casa/#", qos: 1 }];
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(stored));

    const first = renderConsole();
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: /Broker real/ })).toBeChecked();
    });
    expect(screen.getByLabelText("URL WebSocket del broker")).toHaveValue(
      "ws://localhost:9000/mqtt",
    );
    expect(screen.getByTestId("subscription-item")).toHaveTextContent("casa/#");
    expect(screen.getByTestId("subscription-item")).toHaveTextContent("Guardada");
    first.unmount();

    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, "{roto");
    renderConsole();
    await waitForHydration();
    expect(screen.getByRole("radio", { name: /Demo local/ })).toBeChecked();
    expect(screen.queryByTestId("subscription-item")).not.toBeInTheDocument();
  });
});

describe("dispositivos simulados (integración de componentes)", () => {
  it("conecta la demo, inicia telemetría, controla la luz y pausa", async () => {
    const user = userEvent.setup();
    render(
      <MqttProvider>
        <DevicesWorkspace />
      </MqttProvider>,
    );

    await waitFor(() => {
      expect(document.body.textContent).not.toContain("mqttlab-00000000");
    });

    await user.click(screen.getByRole("button", { name: "Conectar entorno demo" }));
    const startButton = await screen.findByRole(
      "button",
      { name: "Iniciar simulación" },
      { timeout: 3000 },
    );
    await waitFor(() => expect(startButton).toBeEnabled());

    await user.selectOptions(screen.getByLabelText("Intervalo de publicación"), "1000");
    await user.click(startButton);
    expect(screen.getByRole("button", { name: "Pausar simulación" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Suscribirse a todo el prefijo" }));
    expect(await screen.findByText(/Suscripción añadida/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver mensajes en la consola" })).toHaveAttribute(
      "href",
      "/consola",
    );

    const initialTemperature = screen.getByTestId("sensor-temperature").textContent;
    await waitFor(
      () => {
        expect(screen.getByTestId("sensor-temperature").textContent).not.toBe(initialTemperature);
      },
      { timeout: 3500 },
    );

    const lightSwitch = screen.getByRole("switch", {
      name: "Luz de la sala",
    });
    expect(lightSwitch).toHaveAttribute("aria-checked", "false");
    await user.click(lightSwitch);
    expect(lightSwitch).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("light-status")).toHaveTextContent("Encendida");

    const brightness = screen.getByLabelText("Brillo");
    await act(async () => {
      fireEvent.change(brightness, { target: { value: "55" } });
    });
    expect(screen.getByTestId("light-brightness-value")).toHaveTextContent("55%");
    expect(screen.getByTestId("light-state-payload")).toHaveTextContent('"brightness": 55');

    await user.click(screen.getByRole("button", { name: "Pausar simulación" }));
    expect(screen.getByRole("button", { name: "Iniciar simulación" })).toBeVisible();
    expect(screen.getAllByText("En pausa").length).toBeGreaterThan(0);
  });
});

describe("componentes auxiliares", () => {
  it("aplica y persiste el tema claro/oscuro", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    const select = screen.getByLabelText("Tema de la interfaz");
    expect(select).toHaveValue("system");

    await user.selectOptions(select, "dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement).toHaveClass("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");

    await user.selectOptions(select, "light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("la sparkline expone un resumen accesible", () => {
    render(<Sparkline values={[21, 22, 23]} label="Temperatura simulada: última lectura 23 °C." />);
    expect(
      screen.getByRole("img", {
        name: "Temperatura simulada: última lectura 23 °C.",
      }),
    ).toBeInTheDocument();
  });
});
