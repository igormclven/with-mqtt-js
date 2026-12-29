import { afterEach, describe, expect, it, vi } from "vitest";
import type { MqttClient } from "mqtt";

import {
  buildClientOptions,
  MqttJsTransport,
  type LoadMqttModule,
} from "@/lib/mqtt/mqtt-transport";
import type {
  IncomingMessageEvent,
  RealConnectionConfig,
  TransportStateEvent,
} from "@/lib/mqtt/types";

type Listener = (...args: never[]) => void;

class FakeMqttClient {
  connected = false;
  handlers = new Map<string, Set<Listener>>();
  calls = {
    subscribe: [] as Array<{ topic: string; qos: number }>,
    unsubscribe: [] as string[],
    publish: [] as Array<{
      topic: string;
      payload: Uint8Array;
      qos: number;
      retain: boolean;
    }>,
    end: [] as Array<{ force: boolean; opts: unknown }>,
  };
  subscribeBehavior: "ok" | "error" | "reject128" | "hang" = "ok";
  grantedQos = 1;
  publishError: Error | null = null;
  unsubscribeError: Error | null = null;

  on(event: string, handler: Listener) {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
    return this;
  }

  emit(event: string, ...args: unknown[]) {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const handler of [...set]) {
      (handler as unknown as (...values: unknown[]) => void)(...args);
    }
  }

  removeAllListeners() {
    this.handlers.clear();
    return this;
  }

  subscribe(
    topic: string,
    opts: { qos: number },
    callback?: (error: Error | null, granted?: Array<{ topic: string; qos: number }>) => void,
  ) {
    this.calls.subscribe.push({ topic, qos: opts.qos });
    if (this.subscribeBehavior === "hang") return this;
    if (this.subscribeBehavior === "error") {
      callback?.(new Error("subscribe failed"));
      return this;
    }
    if (this.subscribeBehavior === "reject128") {
      callback?.(null, [{ topic, qos: 128 }]);
      return this;
    }
    callback?.(null, [{ topic, qos: this.grantedQos }]);
    return this;
  }

  unsubscribe(topic: string, callback?: (error?: Error) => void) {
    this.calls.unsubscribe.push(topic);
    callback?.(this.unsubscribeError ?? undefined);
    return this;
  }

  publish(
    topic: string,
    payload: Uint8Array,
    opts: { qos: number; retain: boolean },
    callback?: (error?: Error) => void,
  ) {
    this.calls.publish.push({
      topic,
      payload: new Uint8Array(payload),
      qos: opts.qos,
      retain: opts.retain,
    });
    callback?.(this.publishError ?? undefined);
    return this;
  }

  end(force: boolean, opts: unknown, callback?: () => void) {
    this.calls.end.push({ force, opts });
    callback?.();
    return this;
  }
}

function createConfig(overrides: Partial<RealConnectionConfig> = {}): RealConnectionConfig {
  return {
    url: "wss://broker.test:8084/mqtt",
    clientId: "mqttlab-test1234",
    protocolVersion: 5,
    clean: true,
    keepalive: 60,
    reconnectPeriod: 2000,
    connectTimeout: 10_000,
    ...overrides,
  };
}

function createHarness(
  overrides: Partial<RealConnectionConfig> = {},
  options: { operationTimeoutMs?: number; failLoader?: boolean } = {},
) {
  const client = new FakeMqttClient();
  let connectArgs: { url: string; options: Record<string, unknown> } | null = null;
  const loader = vi.fn(async () => {
    if (options.failLoader) throw new Error("chunk load failed");
    return {
      connect: (url: string, clientOptions: Record<string, unknown>) => {
        connectArgs = { url, options: clientOptions };
        return client as unknown as MqttClient;
      },
    };
  }) as unknown as LoadMqttModule;

  const transport = new MqttJsTransport(createConfig(overrides), {
    loadMqtt: loader,
    operationTimeoutMs: options.operationTimeoutMs ?? 1000,
  });

  const states: TransportStateEvent[] = [];
  const logs: string[] = [];
  const messages: IncomingMessageEvent[] = [];
  transport.on("state", (event) => states.push(event));
  transport.on("log", (event) => logs.push(`${event.level}:${event.message}`));
  transport.on("message", (event) => messages.push(event));

  return {
    client,
    loader,
    transport,
    states,
    logs,
    messages,
    getConnectArgs: () => connectArgs,
  };
}

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function connectTransport(harness: ReturnType<typeof createHarness>) {
  const promise = harness.transport.connect();
  await flush();
  harness.client.emit("connect");
  await promise;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("opciones de MQTT.js", () => {
  it("construye opciones con credenciales y Last Will", () => {
    const options = buildClientOptions(
      createConfig({
        username: "usuario",
        password: "secreta",
        protocolVersion: 4,
        clean: false,
        will: {
          enabled: true,
          topic: "mqttlab/estado",
          payload: "offline",
          qos: 1,
          retain: true,
        },
      }),
    );
    expect(options.clientId).toBe("mqttlab-test1234");
    expect(options.protocolVersion).toBe(4);
    expect(options.clean).toBe(false);
    expect(options.username).toBe("usuario");
    expect(options.password).toBe("secreta");
    expect(options.will?.topic).toBe("mqttlab/estado");
    expect(options.will?.qos).toBe(1);
    expect(options.will?.retain).toBe(true);
    const payload = new TextDecoder().decode(options.will?.payload as unknown as Uint8Array);
    expect(payload).toBe("offline");
  });

  it("omite credenciales y Last Will cuando no están configurados", () => {
    const options = buildClientOptions(
      createConfig({
        will: {
          enabled: false,
          topic: "ignorado",
          payload: "x",
          qos: 0,
          retain: false,
        },
      }),
    );
    expect(options.username).toBeUndefined();
    expect(options.password).toBeUndefined();
    expect(options.will).toBeUndefined();
    expect(options.resubscribe).toBe(true);
  });
});

describe("MqttJsTransport: conexión", () => {
  it("carga MQTT.js de forma diferida y resuelve al conectar", async () => {
    const harness = createHarness();
    expect(harness.loader).not.toHaveBeenCalled();

    const promise = harness.transport.connect();
    await flush();
    expect(harness.loader).toHaveBeenCalledTimes(1);
    expect(harness.getConnectArgs()?.url).toBe("wss://broker.test:8084/mqtt");
    expect(harness.states.map((state) => state.status)).toEqual(["connecting"]);

    harness.client.emit("connect");
    await expect(promise).resolves.toBeUndefined();
    expect(harness.states.map((state) => state.status)).toEqual(["connecting", "connected"]);
    expect(harness.logs.some((log) => log.includes("Conectado"))).toBe(true);
  });

  it("rechaza la conexión inicial ante un error y limpia el cliente", async () => {
    const harness = createHarness();
    const promise = harness.transport.connect();
    await flush();
    const rejection = expect(promise).rejects.toThrow("ECONNREFUSED");
    harness.client.emit("error", new Error("connect ECONNREFUSED"));
    await rejection;

    expect(harness.states[harness.states.length - 1]).toEqual({
      status: "error",
      error: "connect ECONNREFUSED",
    });
    expect(harness.client.calls.end[0]?.force).toBe(true);
    expect(harness.client.handlers.size).toBe(0);
  });

  it("rechaza la conexión inicial si el cliente se cierra antes de conectar", async () => {
    const harness = createHarness();
    const promise = harness.transport.connect();
    await flush();
    const rejection = expect(promise).rejects.toThrow("La conexión se cerró antes de completarse");
    harness.client.emit("close");
    await rejection;
    expect(harness.client.calls.end[0]?.force).toBe(true);
  });

  it("rechaza si falla la carga dinámica del módulo", async () => {
    const harness = createHarness({}, { failLoader: true });
    await expect(harness.transport.connect()).rejects.toThrow(
      "No se pudo cargar MQTT.js: chunk load failed",
    );
    expect(harness.states[harness.states.length - 1]?.status).toBe("error");
  });

  it("gestiona reconexión automática tras una conexión establecida", async () => {
    const harness = createHarness();
    await connectTransport(harness);

    harness.client.emit("reconnect");
    expect(harness.states[harness.states.length - 1]?.status).toBe("reconnecting");

    harness.client.emit("error", new Error("socket hang up"));
    expect(harness.states[harness.states.length - 1]).toEqual({
      status: "reconnecting",
      error: "socket hang up",
    });
    expect(harness.logs.some((log) => log.includes("socket hang up"))).toBe(true);

    harness.client.emit("connect");
    expect(harness.states[harness.states.length - 1]?.status).toBe("connected");
    expect(harness.logs.some((log) => log.includes("Reconexión completada"))).toBe(true);
  });

  it("con reconnectPeriod 0 pasa a error sin reintentos", async () => {
    const harness = createHarness({ reconnectPeriod: 0 });
    await connectTransport(harness);

    harness.client.emit("error", new Error("fallo"));
    expect(harness.states[harness.states.length - 1]).toEqual({
      status: "error",
      error: "fallo",
    });
    harness.client.emit("close");
    expect(harness.states[harness.states.length - 1]?.status).toBe("error");
  });

  it("marca offline y evita duplicar avisos con close", async () => {
    const harness = createHarness();
    await connectTransport(harness);

    harness.client.emit("offline");
    expect(harness.states[harness.states.length - 1]?.status).toBe("reconnecting");
    const logCount = harness.logs.length;
    harness.client.emit("close");
    expect(harness.logs.length).toBe(logCount);
  });
});

describe("MqttJsTransport: mensajes y operaciones", () => {
  it("mapea mensajes entrantes a eventos tipados", async () => {
    const harness = createHarness();
    await connectTransport(harness);

    harness.client.emit("message", "casa/temp", new Uint8Array([0x7b, 0x7d]), {
      qos: 2,
      retain: true,
      dup: true,
    });
    expect(harness.messages).toHaveLength(1);
    const message = harness.messages[0];
    expect(message?.topic).toBe("casa/temp");
    expect(new TextDecoder().decode(message?.payload)).toBe("{}");
    expect(message?.qos).toBe(2);
    expect(message?.retain).toBe(true);
    expect(message?.dup).toBe(true);
  });

  it("suscribe, publica y desuscribe con callbacks", async () => {
    const harness = createHarness();
    await connectTransport(harness);

    const result = await harness.transport.subscribe("casa/#", 2);
    expect(result).toEqual({ filter: "casa/#", qos: 2, grantedQos: 1 });
    expect(harness.client.calls.subscribe[0]).toEqual({
      topic: "casa/#",
      qos: 2,
    });

    await harness.transport.publish({
      topic: "casa/temp",
      payload: new Uint8Array([1, 2, 3]),
      qos: 1,
      retain: true,
    });
    expect(harness.client.calls.publish[0]).toEqual({
      topic: "casa/temp",
      payload: new Uint8Array([1, 2, 3]),
      qos: 1,
      retain: true,
    });

    await harness.transport.unsubscribe("casa/#");
    expect(harness.client.calls.unsubscribe).toEqual(["casa/#"]);
  });

  it("rechaza suscripciones inválidas, errores y códigos 128", async () => {
    const harness = createHarness();
    await expect(harness.transport.subscribe("casa/#", 0)).rejects.toThrow(
      "Conecta a un broker antes de suscribirte",
    );
    await connectTransport(harness);

    await expect(harness.transport.subscribe("casa/#/x", 0)).rejects.toThrow(
      "solo puede aparecer al final",
    );
    harness.client.subscribeBehavior = "error";
    await expect(harness.transport.subscribe("casa/#", 0)).rejects.toThrow("subscribe failed");
    harness.client.subscribeBehavior = "reject128";
    await expect(harness.transport.subscribe("casa/#", 0)).rejects.toThrow(
      "rechazó la suscripción",
    );
  });

  it("rechaza publicaciones inválidas y errores del cliente", async () => {
    const harness = createHarness();
    const valid = {
      topic: "casa/temp",
      payload: new Uint8Array([1]),
      qos: 0 as const,
      retain: false,
    };
    await expect(harness.transport.publish(valid)).rejects.toThrow(
      "Conecta a un broker antes de publicar",
    );
    await connectTransport(harness);

    await expect(harness.transport.publish({ ...valid, topic: "casa/+" })).rejects.toThrow(
      "comodines",
    );
    await expect(
      harness.transport.publish({
        ...valid,
        payload: new Uint8Array(64 * 1024 + 1),
      }),
    ).rejects.toThrow("64 KB");

    harness.client.publishError = new Error("publish failed");
    await expect(harness.transport.publish(valid)).rejects.toThrow("publish failed");
  });

  it("rechaza errores al desuscribir", async () => {
    const harness = createHarness();
    await connectTransport(harness);
    harness.client.unsubscribeError = new Error("unsub failed");
    await expect(harness.transport.unsubscribe("casa/#")).rejects.toThrow("unsub failed");
  });

  it("aplica timeout a operaciones que no responden", async () => {
    const harness = createHarness({}, { operationTimeoutMs: 20 });
    await connectTransport(harness);
    harness.client.subscribeBehavior = "hang";
    await expect(harness.transport.subscribe("casa/#", 0)).rejects.toThrow("tardó demasiado");
  });
});

describe("MqttJsTransport: desconexión", () => {
  it("cierra el cliente de forma ordenada y emite estados", async () => {
    const harness = createHarness();
    await connectTransport(harness);

    await harness.transport.disconnect();
    expect(harness.client.calls.end[0]?.force).toBe(false);
    expect(harness.states[harness.states.length - 1]?.status).toBe("disconnected");
    expect(harness.client.handlers.size).toBe(0);
  });

  it("cancela una conexión en curso y rechaza la promesa inicial", async () => {
    const harness = createHarness();
    const promise = harness.transport.connect();
    await flush();
    const rejection = expect(promise).rejects.toThrow("Conexión cancelada.");
    await harness.transport.disconnect();
    await rejection;
    expect(harness.client.calls.end[0]?.force).toBe(true);
    expect(harness.states[harness.states.length - 1]?.status).toBe("disconnected");
  });

  it("desconectar sin cliente es una operación silenciosa y segura", async () => {
    const harness = createHarness();
    await expect(harness.transport.disconnect()).resolves.toBeUndefined();
    expect(harness.states).toEqual([]);
  });
});
