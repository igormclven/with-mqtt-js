import { describe, expect, it } from "vitest";

import { createDefaultPreferences } from "@/lib/mqtt/config";
import {
  clientIdSchema,
  getFieldErrors,
  lastWillSchema,
  parseBrokerUrl,
  preferencesSchema,
  publishTextSchema,
  realConnectionConfigSchema,
  subscriptionSchema,
} from "@/lib/mqtt/schemas";

describe("validación de URL del broker", () => {
  it("acepta ws y wss", () => {
    expect(parseBrokerUrl("wss://test.mosquitto.org:8081/mqtt").ok).toBe(true);
    expect(parseBrokerUrl("ws://localhost:8083/mqtt").ok).toBe(true);
  });

  it("rechaza esquemas no WebSocket, URLs rotas y credenciales embebidas", () => {
    const http = parseBrokerUrl("http://broker.example");
    expect(http.ok).toBe(false);
    if (!http.ok) expect(http.error).toContain("ws://");
    expect(parseBrokerUrl("no-es-una-url").ok).toBe(false);
    const creds = parseBrokerUrl("wss://user:pass@broker.example/mqtt");
    expect(creds.ok).toBe(false);
    if (!creds.ok) expect(creds.error).toContain("credenciales");
  });
});

describe("esquema de conexión real", () => {
  const validConfig = {
    url: "wss://test.mosquitto.org:8081/mqtt",
    clientId: "mqttlab-1234abcd",
    protocolVersion: 5,
    clean: true,
    keepalive: 60,
    reconnectPeriod: 2000,
    connectTimeout: 10_000,
    will: {
      enabled: false,
      topic: "",
      payload: "",
      qos: 1,
      retain: false,
    },
  } as const;

  it("acepta una configuración válida y omite cadenas vacías", () => {
    const parsed = realConnectionConfigSchema.parse({
      ...validConfig,
      username: "",
      password: "",
    });
    expect(parsed.username).toBeUndefined();
    expect(parsed.password).toBeUndefined();
    expect(parsed.protocolVersion).toBe(5);
  });

  it("valida identificadores de cliente", () => {
    expect(clientIdSchema.safeParse("mqttlab-abc_123").success).toBe(true);
    expect(clientIdSchema.safeParse("").success).toBe(false);
    expect(clientIdSchema.safeParse("a".repeat(24)).success).toBe(false);
    expect(clientIdSchema.safeParse("con espacios").success).toBe(false);
    expect(clientIdSchema.safeParse("acentuación").success).toBe(false);
  });

  it("valida rangos numéricos y versión de protocolo", () => {
    const result = realConnectionConfigSchema.safeParse({
      ...validConfig,
      protocolVersion: 3,
      keepalive: -1,
      reconnectPeriod: -2,
      connectTimeout: 500,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = getFieldErrors(result.error);
      expect(errors["protocolVersion"]).toContain("MQTT");
      expect(errors.keepalive).toContain("negativo");
      expect(errors.reconnectPeriod).toContain("negativa");
      expect(errors.connectTimeout).toContain("1000");
    }
  });

  it("solo valida el Last Will cuando está activado", () => {
    expect(
      lastWillSchema.safeParse({
        enabled: false,
        topic: "",
        payload: "",
        qos: 1,
        retain: false,
      }).success,
    ).toBe(true);

    const invalid = lastWillSchema.safeParse({
      enabled: true,
      topic: "casa/#",
      payload: "x".repeat(65 * 1024),
      qos: 1,
      retain: false,
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const errors = getFieldErrors(invalid.error);
      expect(errors.topic).toContain("comodines");
      expect(errors.payload).toContain("64 KB");
    }
  });
});

describe("suscripciones y publicación", () => {
  it("valida filtros y QoS", () => {
    expect(subscriptionSchema.safeParse({ filter: "casa/+/temp", qos: 1 }).success).toBe(true);
    const invalid = subscriptionSchema.safeParse({
      filter: "casa/#/temp",
      qos: 3,
    });
    expect(invalid.success).toBe(false);
  });

  it("valida topics, payload y tamaño al publicar", () => {
    expect(
      publishTextSchema.safeParse({
        topic: "casa/salon/temp",
        payload: '{"v":1}',
        qos: 0,
        retain: true,
      }).success,
    ).toBe(true);

    const wildcard = publishTextSchema.safeParse({
      topic: "casa/+/temp",
      payload: "hola",
      qos: 0,
      retain: false,
    });
    expect(wildcard.success).toBe(false);
    if (!wildcard.success) {
      expect(getFieldErrors(wildcard.error).topic).toContain("comodines");
    }

    const huge = publishTextSchema.safeParse({
      topic: "casa/temp",
      payload: "a".repeat(65 * 1024),
      qos: 0,
      retain: false,
    });
    expect(huge.success).toBe(false);
    if (!huge.success) {
      expect(getFieldErrors(huge.error).payload).toContain("64 KB");
    }
  });
});

describe("preferencias", () => {
  it("acepta las preferencias por defecto", () => {
    const result = preferencesSchema.safeParse(createDefaultPreferences());
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.mode).toBe("demo");
      expect(result.data.version).toBe(1);
      expect("password" in result.data.realConfig).toBe(false);
    }
  });

  it("rechaza suscripciones duplicadas", () => {
    const base = createDefaultPreferences("mqttlab-test1234");
    const result = preferencesSchema.safeParse({
      ...base,
      subscriptions: [
        { filter: "casa/#", qos: 0 },
        { filter: "casa/#", qos: 1 },
      ],
    });
    expect(result.success).toBe(false);
  });
});
