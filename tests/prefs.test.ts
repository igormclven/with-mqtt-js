import { describe, expect, it } from "vitest";

import { createDefaultPreferences } from "@/lib/mqtt/config";
import { PREFERENCES_STORAGE_KEY } from "@/lib/mqtt/constants";
import {
  clearPreferences,
  loadPreferences,
  parsePreferences,
  parseStoredPreferences,
  savePreferences,
} from "@/lib/mqtt/prefs";
import type { Preferences } from "@/lib/mqtt/schemas";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    dump: () => Object.fromEntries(data),
  };
}

describe("persistencia de preferencias", () => {
  it("guarda, limpia y vuelve a cargar preferencias válidas", () => {
    const storage = createMemoryStorage();
    const preferences = createDefaultPreferences("mqttlab-persist1");
    preferences.mode = "real";
    preferences.subscriptions = [{ filter: "casa/+/temp", qos: 1 }];
    preferences.deviceIntervalMs = 5000;
    preferences.realConfig.will = {
      enabled: true,
      topic: "casa/estado",
      payload: "offline",
      qos: 1,
      retain: true,
    };

    savePreferences(preferences, storage);
    expect(loadPreferences(storage)).toEqual(preferences);

    clearPreferences(storage);
    expect(loadPreferences(storage)).toBeNull();
  });

  it("nunca serializa la contraseña aunque se cuele en el objeto", () => {
    const storage = createMemoryStorage();
    const preferences = createDefaultPreferences("mqttlab-persist2");
    const withSecret = preferences as Preferences & {
      realConfig: Preferences["realConfig"] & { password?: string };
    };
    withSecret.realConfig.password = "super-secreta";

    savePreferences(withSecret, storage);
    const raw = storage.dump()[PREFERENCES_STORAGE_KEY] ?? "";
    expect(raw).not.toContain("super-secreta");
    expect(raw).not.toContain("password");
    expect(loadPreferences(storage)?.realConfig).not.toHaveProperty("password");
  });

  it("tolera JSON corrupto, versiones antiguas y esquemas inválidos", () => {
    const corrupt = createMemoryStorage({
      [PREFERENCES_STORAGE_KEY]: "{no-json",
    });
    expect(loadPreferences(corrupt)).toBeNull();

    const oldVersion = createMemoryStorage({
      [PREFERENCES_STORAGE_KEY]: JSON.stringify({
        ...createDefaultPreferences("mqttlab-persist3"),
        version: 0,
      }),
    });
    expect(loadPreferences(oldVersion)).toBeNull();

    expect(parseStoredPreferences("null")).toBeNull();
    expect(parsePreferences({ version: 99 })).toBeNull();
  });

  it("no falla si el almacenamiento lanza errores o no existe", () => {
    const broken = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(loadPreferences(broken)).toBeNull();
    expect(() =>
      savePreferences(createDefaultPreferences("mqttlab-persist4"), broken),
    ).not.toThrow();
    expect(() => clearPreferences(broken)).not.toThrow();
    expect(loadPreferences(null)).toBeNull();
  });
});
