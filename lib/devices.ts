import { DEFAULT_DEVICE_INTERVAL, DEVICE_INTERVALS, DEVICE_TOPIC_ROOT } from "@/lib/mqtt/constants";
import { encodeUtf8 } from "@/lib/mqtt/payload";
import type { DemoBroker } from "@/lib/mqtt/demo-broker";
import type { QoS } from "@/lib/mqtt/types";

export type DeviceInterval = (typeof DEVICE_INTERVALS)[number];
export { DEFAULT_DEVICE_INTERVAL, DEVICE_INTERVALS };

export interface DeviceTopics {
  prefix: string;
  temperature: string;
  humidity: string;
  pressure: string;
  lightSet: string;
  lightState: string;
}

export interface SensorSeries {
  temperature: number[];
  humidity: number[];
  pressure: number[];
}

export interface SensorReading {
  temperature: number;
  humidity: number;
  pressure: number;
}

export interface LightState {
  on: boolean;
  brightness: number;
}

export interface DevicePublish {
  topic: string;
  payload: Uint8Array;
  qos: QoS;
  retain: boolean;
}

export const SENSOR_SERIES_LENGTH = 30;

export function getDeviceTopics(clientId: string): DeviceTopics {
  const safeClientId = clientId.trim() || "sin-id";
  const prefix = `${DEVICE_TOPIC_ROOT}/${safeClientId}/sala`;
  return {
    prefix,
    temperature: `${prefix}/temperatura`,
    humidity: `${prefix}/humedad`,
    pressure: `${prefix}/presion`,
    lightSet: `${prefix}/luz/set`,
    lightState: `${prefix}/luz/estado`,
  };
}

export function createSeededRandom(seed = 2026): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function pushBounded(values: number[], value: number, maxLength: number): number[] {
  const next = [...values, value];
  return next.length > maxLength ? next.slice(next.length - maxLength) : next;
}

export function createInitialSensorSeries(seed = 2026, length = 24): SensorSeries {
  const random = createSeededRandom(seed);
  const temperature: number[] = [];
  const humidity: number[] = [];
  const pressure: number[] = [];

  for (let index = 0; index < length; index += 1) {
    const wave = Math.sin(index * 0.45);
    temperature.push(round(22 + wave * 0.9 + (random() - 0.5) * 0.4));
    humidity.push(round(48 - wave * 2.2 + (random() - 0.5) * 1.6));
    pressure.push(round(1013.2 + Math.cos(index * 0.35) * 0.7 + (random() - 0.5) * 0.5));
  }

  return { temperature, humidity, pressure };
}

export function getLatestSensorReading(series: SensorSeries): SensorReading {
  const last = (values: number[], fallback: number) =>
    values.length > 0 ? (values[values.length - 1] ?? fallback) : fallback;

  return {
    temperature: last(series.temperature, 22),
    humidity: last(series.humidity, 48),
    pressure: last(series.pressure, 1013.2),
  };
}

export function advanceSensorSeries(
  series: SensorSeries,
  random: () => number,
  maxLength = SENSOR_SERIES_LENGTH,
): SensorSeries {
  const current = getLatestSensorReading(series);

  const nextTemperature = round(
    clamp(current.temperature + (random() - 0.5) * 0.6 + (22 - current.temperature) * 0.12, 17, 29),
  );
  const nextHumidity = round(
    clamp(current.humidity + (random() - 0.5) * 1.8 + (48 - current.humidity) * 0.1, 34, 68),
  );
  const nextPressure = round(
    clamp(
      current.pressure + (random() - 0.5) * 0.6 + (1013.2 - current.pressure) * 0.08,
      996,
      1032,
    ),
  );

  return {
    temperature: pushBounded(series.temperature, nextTemperature, maxLength),
    humidity: pushBounded(series.humidity, nextHumidity, maxLength),
    pressure: pushBounded(series.pressure, nextPressure, maxLength),
  };
}

function jsonPayload(value: unknown): Uint8Array {
  return encodeUtf8(JSON.stringify(value));
}

export function createSensorPublishBatch(
  topics: DeviceTopics,
  reading: SensorReading,
  timestamp: number,
): DevicePublish[] {
  return [
    {
      topic: topics.temperature,
      payload: jsonPayload({
        value: reading.temperature,
        unit: "°C",
        timestamp,
      }),
      qos: 0,
      retain: false,
    },
    {
      topic: topics.humidity,
      payload: jsonPayload({
        value: reading.humidity,
        unit: "%",
        timestamp,
      }),
      qos: 0,
      retain: false,
    },
    {
      topic: topics.pressure,
      payload: jsonPayload({
        value: reading.pressure,
        unit: "hPa",
        timestamp,
      }),
      qos: 0,
      retain: false,
    },
  ];
}

export function createLightPayload(state: LightState, timestamp: number): Uint8Array {
  return jsonPayload({
    on: state.on,
    brightness: state.brightness,
    timestamp,
  });
}

export function publishLightCommand(
  broker: DemoBroker,
  topics: DeviceTopics,
  state: LightState,
  timestamp: number,
): void {
  broker.publishVirtual(topics.lightSet, createLightPayload(state, timestamp), {
    qos: 1,
    retain: false,
  });
}

export function publishLightState(
  broker: DemoBroker,
  topics: DeviceTopics,
  state: LightState,
  timestamp: number,
): void {
  broker.publishVirtual(topics.lightState, createLightPayload(state, timestamp), {
    qos: 1,
    retain: true,
  });
}
