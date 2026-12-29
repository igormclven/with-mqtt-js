"use client";

import { ChevronDownIcon } from "@/components/icons";
import { useMqtt } from "@/components/mqtt/mqtt-provider";
import { formatClockTime } from "@/lib/mqtt/format";

const LEVEL_STYLES: Record<string, string> = {
  info: "badge-neutral",
  success: "badge-success",
  warning: "badge-warm",
  error: "badge-danger",
};

const LEVEL_LABELS: Record<string, string> = {
  info: "INFO",
  success: "OK",
  warning: "AVISO",
  error: "ERROR",
};

export function ConnectionLog() {
  const { logs } = useMqtt();
  const latest = logs[logs.length - 1];
  const orderedLogs = [...logs].reverse();

  return (
    <details className="panel log-details" data-testid="connection-log">
      <summary>
        <span className="text-sm font-bold text-ink">Registro de conexión</span>
        <span className="badge badge-neutral">{logs.length}</span>
        {latest ? (
          <span className="hidden min-w-0 flex-1 truncate font-mono text-[0.7rem] text-muted sm:block">
            {latest.message}
          </span>
        ) : null}
        <ChevronDownIcon className="chevron ml-auto size-4 shrink-0 text-muted" />
      </summary>
      <section
        className="max-h-64 overflow-y-auto p-4"
        tabIndex={0}
        aria-label="Eventos del registro de conexión"
      >
        {logs.length === 0 ? (
          <p className="text-xs text-muted">
            Sin eventos todavía. Conecta o desconecta para ver aquí el detalle de la sesión.
          </p>
        ) : (
          <ol className="grid gap-1.5">
            {orderedLogs.map((entry) => (
              <li
                key={entry.id}
                className="flex items-start gap-2.5 font-mono text-[0.72rem] leading-relaxed"
              >
                <time className="shrink-0 text-muted">{formatClockTime(entry.timestamp)}</time>
                <span className={`badge shrink-0 ${LEVEL_STYLES[entry.level] ?? "badge-neutral"}`}>
                  {LEVEL_LABELS[entry.level] ?? entry.level}
                </span>
                <span className="break-words text-ink-soft">{entry.message}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </details>
  );
}
