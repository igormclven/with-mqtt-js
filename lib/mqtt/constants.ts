export const MAX_TOPIC_BYTES = 65_535;
export const MAX_CLIENT_ID_LENGTH = 23;
export const MAX_PAYLOAD_BYTES = 64 * 1024;
export const MAX_STORED_PAYLOAD_BYTES = 64 * 1024;
export const MAX_SUBSCRIPTIONS = 50;
export const MAX_MESSAGES = 300;
export const MAX_LOGS = 100;

export const DEFAULT_KEEPALIVE = 60;
export const DEFAULT_RECONNECT_PERIOD = 2000;
export const DEFAULT_CONNECT_TIMEOUT = 10_000;

export const DEVICE_INTERVALS = [1000, 2000, 5000] as const;
export const DEFAULT_DEVICE_INTERVAL = 2000;
export const DEVICE_TOPIC_ROOT = "mqtt-lab";

export const PREFERENCES_STORAGE_KEY = "mqtt-lab:prefs:v1";
export const THEME_STORAGE_KEY = "mqtt-lab:theme";
