"use client";

import Link from "next/link";

import { useMqtt } from "@/components/mqtt/mqtt-provider";
import type { ConnectionStatus } from "@/lib/mqtt/types";

function getStatusPresentation(
  status: ConnectionStatus,
  mode: "demo" | "real",
): { label: string; tone: "live" | "warm" | "danger" | "idle" } {
  switch (status) {
    case "connected":
      return {
        label: mode === "demo" ? "Demo conectada" : "Broker conectado",
        tone: "live",
      };
    case "connecting":
      return { label: "Conectando…", tone: "warm" };
    case "reconnecting":
      return { label: "Reconectando…", tone: "warm" };
    case "disconnecting":
      return { label: "Desconectando…", tone: "warm" };
    case "error":
      return { label: "Error de conexión", tone: "danger" };
    default:
      return { label: "Sin conexión", tone: "idle" };
  }
}

export function ConnectionStatusPill() {
  const { status, mode, connectionInfo } = useMqtt();
  const activeMode = connectionInfo?.mode ?? mode;
  const { label, tone } = getStatusPresentation(status, activeMode);

  return (
    <Link
      href="/consola"
      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:bg-surface-strong"
      aria-label={`Estado de conexión: ${label}. Ir a la consola`}
      data-testid="connection-pill"
    >
      <span
        className="status-dot"
        data-tone={tone === "idle" ? undefined : tone}
        aria-hidden="true"
      />
      <span>{label}</span>
    </Link>
  );
}
