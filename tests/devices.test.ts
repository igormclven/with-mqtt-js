import { describe, expect, it } from "vitest";

import {
  advanceSensorSeries,
  createInitialSensorSeries,
  createLightPayload,
  createSeededRandom,
  createSensorPublishBatch,
  getDeviceTopics,
  getLatestSensorReading,
  publishLightCommand,
  publishLightState,
  SENSOR_SERIES_LENGTH,
} from "@/lib/devices";
import { DemoBroker } from "@/lib/mqtt/demo-broker";
import { decodeUtf8 } from "@/lib/mqtt/payload";
import type { IncomingMessageEvent } from "@/lib/mqtt/types";

describe("topics y simulación de dispositivos", () => {
  it("construye los topics a partir del identificador de sesión", () => {
    const topics = getDeviceTopics("mqttlab-abc123");
    expect(topics.prefix).toBe("mqtt-lab/mqttlab-abc123/sala");
    expect(topics.temperature).toBe("mqtt-lab/mqttlab-abc123/sala/temperatura");
    expect(topics.humidity).toBe("mqtt-lab/mqttlab-abc123/sala/humedad");
    expect(topics.pressure).toBe("mqtt-lab/mqttlab-abc123/sala/presion");
    expect(topics.lightSet).toBe("mqtt-lab/mqttlab-abc123/sala/luz/set");
    expect(topics.lightState).toBe("mqtt-lab/mqttlab-abc123/sala/luz/estado");
  });

  it("usa un identificador seguro si el clientId está vacío", () => {
    expect(getDeviceTopics("  ").prefix).toBe("mqtt-lab/sin-id/sala");
  });

  it("genera siempre la misma serie inicial con la misma semilla", () => {
    const first = createInitialSensorSeries(2026, 10);
    const second = createInitialSensorSeries(2026, 10);
    expect(first).toEqual(second);
    expect(first.temperature).toHaveLength(10);
    expect(first.humidity).toHaveLength(10);
    expect(first.pressure).toHaveLength(10);
    for (const value of first.temperature) {
      expect(value).toBeGreaterThanOrEqual(17);
      expect(value).toBeLessThanOrEqual(29);
    }
    for (const value of first.humidity) {
      expect(value).toBeGreaterThanOrEqual(34);
      expect(value).toBeLessThanOrEqual(68);
    }
    for (const value of first.pressure) {
      expect(value).toBeGreaterThanOrEqual(996);
      expect(value).toBeLessThanOrEqual(1032);
    }
  });

  it("avanza la serie respetando el máximo de puntos y los rangos", () => {
    const random = createSeededRandom(7);
    const initial = createInitialSensorSeries(2026, 4);
    let current = initial;
    for (let index = 0; index < 10; index += 1) {
      current = advanceSensorSeries(current, random, 6);
      expect(current.temperature.length).toBeLessThanOrEqual(6);
      const latest = getLatestSensorReading(current);
      expect(latest.temperature).toBeGreaterThanOrEqual(17);
      expect(latest.temperature).toBeLessThanOrEqual(29);
      expect(latest.humidity).toBeGreaterThanOrEqual(34);
      expect(latest.humidity).toBeLessThanOrEqual(68);
      expect(latest.pressure).toBeGreaterThanOrEqual(996);
      expect(latest.pressure).toBeLessThanOrEqual(1032);
    }
    expect(advanceSensorSeries(initial, random).temperature.length).toBeLessThanOrEqual(
      SENSOR_SERIES_LENGTH,
    );
  });

  it("la serie por defecto parte de 24 puntos", () => {
    expect(createInitialSensorSeries().temperature).toHaveLength(24);
  });

  it("crea lotes de telemetría JSON con QoS 0 y sin retain", () => {
    const topics = getDeviceTopics("mqttlab-demo");
    const timestamp = 1_700_000_000_000;
    const batch = createSensorPublishBatch(
      topics,
      { temperature: 22.4, humidity: 48, pressure: 1013.2 },
      timestamp,
    );
    expect(batch).toHaveLength(3);
    expect(batch.map((item) => item.topic)).toEqual([
      topics.temperature,
      topics.humidity,
      topics.pressure,
    ]);
    for (const item of batch) {
      expect(item.qos).toBe(0);
      expect(item.retain).toBe(false);
    }
    expect(JSON.parse(decodeUtf8(batch[0]?.payload ?? new Uint8Array()) ?? "")).toEqual({
      value: 22.4,
      unit: "°C",
      timestamp,
    });
    expect(JSON.parse(decodeUtf8(batch[2]?.payload ?? new Uint8Array()) ?? "")).toEqual({
      value: 1013.2,
      unit: "hPa",
      timestamp,
    });
  });

  it("construye el payload de luz con estado y timestamp", () => {
    const payload = createLightPayload({ on: true, brightness: 70 }, 1234);
    expect(JSON.parse(decodeUtf8(payload) ?? "")).toEqual({
      on: true,
      brightness: 70,
      timestamp: 1234,
    });
  });
});

describe("publicación de la luz en el broker demo", () => {
  it("publica comandos no retenidos y estado retenido con QoS 1", () => {
    const broker = new DemoBroker();
    const topics = getDeviceTopics("mqttlab-demo");
    const messages: IncomingMessageEvent[] = [];
    broker.registerClient("ui", (message) => messages.push(message));
    broker.subscribe("ui", `${topics.prefix}/#`, 2);

    publishLightCommand(broker, topics, { on: true, brightness: 80 }, 1000);
    publishLightState(broker, topics, { on: true, brightness: 80 }, 1001);

    expect(messages).toHaveLength(2);
    const command = messages[0];
    const state = messages[1];
    expect(command?.topic).toBe(topics.lightSet);
    expect(command?.qos).toBe(1);
    expect(command?.retain).toBe(false);
    expect(state?.topic).toBe(topics.lightState);
    expect(state?.qos).toBe(1);
    expect(state?.retain).toBe(false);
    expect(broker.getRetainedTopics()).toEqual([topics.lightState]);

    // Una nueva suscripción recibe el estado retenido con el QoS mínimo.
    const retained: IncomingMessageEvent[] = [];
    broker.registerClient("otro", (message) => retained.push(message));
    broker.subscribe("otro", topics.lightState, 0);
    expect(retained).toHaveLength(1);
    expect(retained[0]?.retain).toBe(true);
    expect(retained[0]?.qos).toBe(0);
  });
});
