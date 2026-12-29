import { PREFERENCES_STORAGE_KEY } from "./constants";
import { preferencesSchema, type Preferences } from "./schemas";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function getBrowserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPreferences(
  storage: StorageLike | null = getBrowserStorage(),
): Preferences | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const result = preferencesSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function savePreferences(
  preferences: Preferences,
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;

  // Se construye explícitamente para garantizar que nunca se cuelan secretos
  // (por ejemplo una contraseña) en el almacenamiento local.
  const safePreferences: Preferences = {
    version: 1,
    mode: preferences.mode,
    realConfig: {
      url: preferences.realConfig.url,
      clientId: preferences.realConfig.clientId,
      username: preferences.realConfig.username,
      protocolVersion: preferences.realConfig.protocolVersion,
      clean: preferences.realConfig.clean,
      keepalive: preferences.realConfig.keepalive,
      reconnectPeriod: preferences.realConfig.reconnectPeriod,
      connectTimeout: preferences.realConfig.connectTimeout,
      will: preferences.realConfig.will
        ? {
            enabled: preferences.realConfig.will.enabled,
            topic: preferences.realConfig.will.topic,
            payload: preferences.realConfig.will.payload,
            qos: preferences.realConfig.will.qos,
            retain: preferences.realConfig.will.retain,
          }
        : undefined,
    },
    subscriptions: preferences.subscriptions.map((subscription) => ({
      filter: subscription.filter,
      qos: subscription.qos,
    })),
    deviceIntervalMs: preferences.deviceIntervalMs,
  };

  try {
    storage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(safePreferences));
  } catch {
    // Sin almacenamiento disponible las preferencias siguen en memoria.
  }
}

export function clearPreferences(storage: StorageLike | null = getBrowserStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(PREFERENCES_STORAGE_KEY);
  } catch {
    // Nada que hacer si el almacenamiento no está disponible.
  }
}

export function parseStoredPreferences(raw: string): Preferences | null {
  try {
    const result = preferencesSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function parsePreferences(value: unknown): Preferences | null {
  const result = preferencesSchema.safeParse(value);
  return result.success ? result.data : null;
}
