import {
  DEFAULT_CONNECT_TIMEOUT,
  DEFAULT_DEVICE_INTERVAL,
  DEFAULT_KEEPALIVE,
  DEFAULT_RECONNECT_PERIOD,
  DEVICE_TOPIC_ROOT,
} from "./constants";
import { parseBrokerUrl, type Preferences } from "./schemas";
import type { LastWillConfig, RealConnectionConfig } from "./types";

export const DEFAULT_BROKER_URL = "wss://test.mosquitto.org:8081/mqtt";

export function generateClientId(): string {
  const bytes = new Uint8Array(4);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `mqttlab-${suffix}`;
}

export function getInitialBrokerUrl(): string {
  const configured = process.env.NEXT_PUBLIC_MQTT_URI?.trim();
  if (configured && parseBrokerUrl(configured).ok) {
    return configured;
  }
  return DEFAULT_BROKER_URL;
}

export function createDefaultWill(clientId: string): LastWillConfig {
  return {
    enabled: false,
    topic: `${DEVICE_TOPIC_ROOT}/${clientId}/estado`,
    payload: "desconectado",
    qos: 1,
    retain: false,
  };
}

export function createDefaultRealConfig(clientId = generateClientId()): RealConnectionConfig {
  return {
    url: getInitialBrokerUrl(),
    clientId,
    protocolVersion: 5,
    clean: true,
    keepalive: DEFAULT_KEEPALIVE,
    reconnectPeriod: DEFAULT_RECONNECT_PERIOD,
    connectTimeout: DEFAULT_CONNECT_TIMEOUT,
    will: createDefaultWill(clientId),
  };
}

export function createDefaultPreferences(clientId = generateClientId()): Preferences {
  const realConfig = createDefaultRealConfig(clientId);
  return {
    version: 1,
    mode: "demo",
    realConfig: {
      url: realConfig.url,
      clientId: realConfig.clientId,
      username: realConfig.username,
      protocolVersion: realConfig.protocolVersion,
      clean: realConfig.clean,
      keepalive: realConfig.keepalive,
      reconnectPeriod: realConfig.reconnectPeriod,
      connectTimeout: realConfig.connectTimeout,
      will: realConfig.will,
    },
    subscriptions: [],
    deviceIntervalMs: DEFAULT_DEVICE_INTERVAL,
  };
}

export function getActiveWill(will: LastWillConfig | undefined): LastWillConfig | undefined {
  return will?.enabled ? will : undefined;
}

export function getDeviceTopicPrefix(clientId: string): string {
  return `${DEVICE_TOPIC_ROOT}/${clientId}`;
}

export function getClientIdForDisplay(config: RealConnectionConfig): string {
  return config.clientId.trim() || "mqttlab-sin-id";
}
