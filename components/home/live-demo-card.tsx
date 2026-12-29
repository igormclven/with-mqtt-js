"use client";

import Link from "next/link";

import { ArrowRightIcon, CpuIcon, ServerIcon, TerminalIcon } from "@/components/icons";
import { useMqtt } from "@/components/mqtt/mqtt-provider";

const STATUS_LABELS: Record<string, string> = {
  disconnected: "Sin conexión",
  connecting: "Conectando…",
  connected: "En directo",
  reconnecting: "Reconectando…",
  disconnecting: "Desconectando…",
  error: "Error de conexión",
};

export function LiveDemoCard() {
  const { status, mode, error, connectionInfo, connectDemo, stats, messages, subscriptions } =
    useMqtt();

  const connected = status === "connected";
  const busy = status === "connecting" || status === "reconnecting" || status === "disconnecting";
  const canConnect = status === "disconnected" || status === "error";
  const activeMode = connectionInfo?.mode ?? mode;

  const statusTone = connected ? "live" : status === "error" ? "danger" : busy ? "warm" : "idle";

  return (
    <div className="panel relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute inset-0 lab-grid opacity-80" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">Demo en directo</p>
          <span
            className={`badge ${connected ? "badge-success" : status === "error" ? "badge-danger" : "badge-neutral"}`}
          >
            <span
              className="status-dot"
              data-tone={statusTone === "idle" ? undefined : statusTone}
              aria-hidden="true"
            />
            {STATUS_LABELS[status] ?? status}
          </span>
        </div>

        <div className="mt-7 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1.5 sm:gap-2">
          <div className="rounded-xl border border-line bg-surface px-2 py-3 text-center">
            <CpuIcon className="mx-auto size-5 text-accent-strong" />
            <p className="mt-1.5 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-muted">
              Sensor
            </p>
          </div>
          <div
            className={`h-px w-4 sm:w-7 ${connected ? "bg-accent" : "bg-line-strong"}`}
            aria-hidden="true"
          />
          <div className="rounded-xl border border-accent bg-accent-soft px-2 py-3 text-center">
            <ServerIcon className="mx-auto size-5 text-accent-strong" />
            <p className="mt-1.5 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-accent-strong">
              Broker
            </p>
          </div>
          <div
            className={`h-px w-4 sm:w-7 ${connected ? "bg-accent" : "bg-line-strong"}`}
            aria-hidden="true"
          />
          <div className="rounded-xl border border-line bg-surface px-2 py-3 text-center">
            <TerminalIcon className="mx-auto size-5 text-accent-strong" />
            <p className="mt-1.5 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-muted">
              Consola
            </p>
          </div>
        </div>

        <div className="mt-7 rounded-xl border border-line bg-surface/90 p-3.5 text-sm text-ink-soft">
          {connected ? (
            <>
              <p>
                Conectado a{" "}
                <span className="font-semibold text-ink">
                  {connectionInfo?.label ?? activeMode}
                </span>
                .
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-2 font-mono text-[0.68rem] text-muted">
                <div>
                  <dt>Mensajes</dt>
                  <dd className="text-base font-bold text-ink">{messages.length}</dd>
                </div>
                <div>
                  <dt>Recibidos</dt>
                  <dd className="text-base font-bold text-ink">{stats.received}</dd>
                </div>
                <div>
                  <dt>Filtros</dt>
                  <dd className="text-base font-bold text-ink">{subscriptions.length}</dd>
                </div>
              </dl>
            </>
          ) : (
            <p>
              El modo demo levanta un broker MQTT en memoria en tu navegador. Sin red, sin
              credenciales y sin instalar nada.
            </p>
          )}
        </div>

        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {canConnect ? (
            <button type="button" className="btn btn-primary" onClick={() => void connectDemo()}>
              {status === "error" ? "Reintentar demo local" : "Conectar entorno demo"}
            </button>
          ) : null}
          {busy ? (
            <button type="button" className="btn btn-secondary" disabled>
              {STATUS_LABELS[status]}
            </button>
          ) : null}
          <Link href="/consola" className="btn btn-secondary">
            Abrir consola
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
