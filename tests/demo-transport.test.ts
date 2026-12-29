import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DemoBroker } from "@/lib/mqtt/demo-broker";
import { DemoTransport } from "@/lib/mqtt/demo-transport";
import { decodeUtf8 } from "@/lib/mqtt/payload";
import type { IncomingMessageEvent, LogEntry, TransportStateEvent } from "@/lib/mqtt/types";

function setup(
  options: {
    will?: {
      enabled: boolean;
      topic: string;
      payload: string;
      qos: 0 | 1 | 2;
      retain: boolean;
    };
  } = {},
) {
  const broker = new DemoBroker();
  const transport = new DemoTransport({
    broker,
    clientId: "mqttlab-demo",
    will: options.will,
    connectDelayMs: 100,
    reconnectDelayMs: 500,
  });
  const states: TransportStateEvent[] = [];
  const logs: LogEntry[] = [];
  const messages: IncomingMessageEvent[] = [];
  transport.on("state", (event) => states.push(event));
  transport.on("log", (event) => logs.push({ ...event, id: "", timestamp: 0 }));
  transport.on("message", (event) => messages.push(event));
  return { broker, transport, states, logs, messages };
}

describe("DemoTransport", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("conecta con retardo simulado y emite estados y logs", async () => {
    const { broker, transport, states, logs } = setup();
    const connection = transport.connect();
    expect(states.map((state) => state.status)).toEqual(["connecting"]);
    expect(broker.isClientRegistered("mqttlab-demo")).toBe(false);

    await vi.advanceTimersByTimeAsync(100);
    await expect(connection).resolves.toBeUndefined();
    expect(states.map((state) => state.status)).toEqual(["connecting", "connected"]);
    expect(logs.some((log) => log.message.includes("Conectado"))).toBe(true);
    expect(broker.isClientRegistered("mqttlab-demo")).toBe(true);
  });

  it("soporta suscripción, publicación, loopback y retenidos", async () => {
    const { transport, messages } = setup();
    const connection = transport.connect();
    await vi.advanceTimersByTimeAsync(100);
    await connection;

    const result = await transport.subscribe("casa/+/temp", 2);
    expect(result).toEqual({ filter: "casa/+/temp", qos: 2, grantedQos: 2 });

    await transport.publish({
      topic: "casa/salon/temp",
      payload: new TextEncoder().encode("22.4"),
      qos: 1,
      retain: true,
    });
    expect(messages).toHaveLength(1);
    expect(messages[0]?.qos).toBe(1);
    expect(decodeUtf8(messages[0]?.payload ?? new Uint8Array())).toBe("22.4");

    await transport.unsubscribe("casa/+/temp");
    await transport.publish({
      topic: "casa/salon/temp",
      payload: new TextEncoder().encode("23"),
      qos: 0,
      retain: false,
    });
    expect(messages).toHaveLength(1);

    // El retenido sobrevive y se entrega al volver a suscribirse.
    await transport.subscribe("casa/salon/temp", 1);
    expect(messages).toHaveLength(2);
    expect(messages[1]?.retain).toBe(true);
  });

  it("rechaza operaciones sin conexión, filtros inválidos y topics con wildcards", async () => {
    const { transport } = setup();
    await expect(transport.subscribe("casa/#", 0)).rejects.toThrow("Conecta el entorno demo");
    await expect(
      transport.publish({
        topic: "casa/salon",
        payload: new Uint8Array(),
        qos: 0,
        retain: false,
      }),
    ).rejects.toThrow("Conecta el entorno demo");

    const connection = transport.connect();
    await vi.advanceTimersByTimeAsync(100);
    await connection;

    await expect(transport.subscribe("casa/#/x", 0)).rejects.toThrow(
      "solo puede aparecer al final",
    );
    await expect(
      transport.publish({
        topic: "casa/+",
        payload: new Uint8Array(),
        qos: 0,
        retain: false,
      }),
    ).rejects.toThrow("comodines");
    await expect(
      transport.publish({
        topic: "casa/salon",
        payload: new Uint8Array(64 * 1024 + 1),
        qos: 0,
        retain: false,
      }),
    ).rejects.toThrow("64 KB");
  });

  it("simula un corte: publica Last Will, reconecta y restaura suscripciones", async () => {
    const will = {
      enabled: true,
      topic: "mqttlab/estado",
      payload: "desconectado",
      qos: 1 as const,
      retain: false,
    };
    const { broker, transport, states, logs, messages } = setup({ will });
    const connection = transport.connect();
    await vi.advanceTimersByTimeAsync(100);
    await connection;
    await transport.subscribe("mqttlab/sala/#", 0);
    await transport.subscribe("mqttlab/estado", 1);

    expect(() => transport.simulateDrop()).not.toThrow();
    expect(states[states.length - 1]?.status).toBe("reconnecting");
    expect(broker.isClientRegistered("mqttlab-demo")).toBe(false);
    expect(
      messages.some(
        (message) =>
          message.topic === "mqttlab/estado" && decodeUtf8(message.payload) === "desconectado",
      ),
    ).toBe(true);
    expect(logs.some((log) => log.message.includes("Last Will publicado"))).toBe(true);

    await vi.advanceTimersByTimeAsync(500);
    expect(states[states.length - 1]?.status).toBe("connected");
    expect(broker.isClientRegistered("mqttlab-demo")).toBe(true);
    expect(logs.some((log) => log.message.includes("suscripciones restauradas"))).toBe(true);

    await transport.publish({
      topic: "mqttlab/sala/temperatura",
      payload: new TextEncoder().encode("21"),
      qos: 0,
      retain: false,
    });
    expect(messages[messages.length - 1]?.topic).toBe("mqttlab/sala/temperatura");
  });

  it("sin Last Will el corte simulado solo reconecta", async () => {
    const { transport, logs } = setup();
    const connection = transport.connect();
    await vi.advanceTimersByTimeAsync(100);
    await connection;

    transport.simulateDrop();
    expect(logs.some((log) => log.message.includes("No hay Last Will configurado"))).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    expect(() => transport.simulateDrop()).not.toThrow();
  });

  it("un disconnect ordenado no publica el Last Will y limpia suscripciones", async () => {
    const will = {
      enabled: true,
      topic: "mqttlab/estado",
      payload: "desconectado",
      qos: 1 as const,
      retain: false,
    };
    const { broker, transport, states, messages } = setup({ will });
    const connection = transport.connect();
    await vi.advanceTimersByTimeAsync(100);
    await connection;
    await transport.subscribe("mqttlab/#", 0);

    await transport.disconnect();
    expect(states[states.length - 1]?.status).toBe("disconnected");
    expect(messages).toHaveLength(0);
    expect(broker.isClientRegistered("mqttlab-demo")).toBe(false);

    const secondConnection = transport.connect();
    await vi.advanceTimersByTimeAsync(100);
    await secondConnection;
    await transport.publish({
      topic: "mqttlab/sala/temperatura",
      payload: new TextEncoder().encode("21"),
      qos: 0,
      retain: false,
    });
    // La suscripción manual se limpió al desconectar.
    expect(messages).toHaveLength(0);
  });

  it("cancelar mientras conecta rechaza la promesa y deja el estado desconectado", async () => {
    const { transport, states } = setup();
    const connection = transport.connect();
    const assertion = expect(connection).rejects.toThrow("Conexión cancelada.");
    await transport.disconnect();
    await assertion;
    expect(states[states.length - 1]?.status).toBe("disconnected");
  });

  it("un disconnect durante la reconexión cancela el temporizador", async () => {
    const { transport, states } = setup();
    const connection = transport.connect();
    await vi.advanceTimersByTimeAsync(100);
    await connection;
    transport.simulateDrop();
    await transport.disconnect();
    await vi.advanceTimersByTimeAsync(1000);
    expect(states[states.length - 1]?.status).toBe("disconnected");
  });

  it("simulateDrop falla si no está conectado", () => {
    const { transport } = setup();
    expect(() => transport.simulateDrop()).toThrow(
      "Conecta el entorno demo antes de simular un corte",
    );
  });
});
