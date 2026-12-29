"use client";

import { useEffect, useSyncExternalStore } from "react";

import { MonitorIcon, MoonIcon, SunIcon } from "@/components/icons";
import {
  applyTheme,
  isThemePreference,
  readStoredTheme,
  saveTheme,
  type ThemePreference,
} from "@/lib/theme";

const THEME_EVENT = "mqtt-lab:theme-change";

function subscribeTheme(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(THEME_EVENT, onStoreChange);
  };
}

function getServerTheme(): ThemePreference {
  return "system";
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, readStoredTheme, getServerTheme);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => applyTheme("system");
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, [theme]);

  const Icon = theme === "light" ? SunIcon : theme === "dark" ? MoonIcon : MonitorIcon;

  return (
    <label className="theme-select-wrap">
      <Icon className="size-4 shrink-0" />
      <span className="sr-only">Tema de la interfaz</span>
      <select
        value={theme}
        onChange={(event) => {
          const next = event.target.value;
          if (isThemePreference(next)) saveTheme(next);
        }}
        aria-label="Tema de la interfaz"
      >
        <option value="system">Sistema</option>
        <option value="light">Claro</option>
        <option value="dark">Oscuro</option>
      </select>
    </label>
  );
}
