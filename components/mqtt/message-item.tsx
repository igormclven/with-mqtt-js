"use client";

import { useState } from "react";

import { CopyButton } from "@/components/ui/copy-button";
import { formatClockTime } from "@/lib/mqtt/format";
import {
  formatByteSize,
  formatHexDump,
  getFormattedJson,
  getPayloadText,
} from "@/lib/mqtt/payload";
import type { MqttMessage } from "@/lib/mqtt/types";

type PayloadView = "json" | "text" | "hex";

export function MessageItem({ message }: { message: MqttMessage }) {
  const text = getPayloadText(message.payload);
  const json = getFormattedJson(text);
  const hex = formatHexDump(message.payload.bytes);
  const [view, setView] = useState<PayloadView>(json ? "json" : "text");

  const empty = message.payload.size === 0;
  const views: Array<{ id: PayloadView; label: string }> = [
    ...(json ? [{ id: "json" as const, label: "JSON" }] : []),
    { id: "text", label: "Texto" },
    { id: "hex", label: "Hex" },
  ];

  const shown = view === "json" ? (json ?? "") : view === "hex" ? hex : (text ?? "");

  const copyValue = view === "hex" ? hex : (text ?? hex);
  const previewRaw = (json ?? text ?? hex).replace(/\s+/g, " ").trim();
  const preview = previewRaw.length > 220 ? `${previewRaw.slice(0, 220).trimEnd()}…` : previewRaw;

  return (
    <li data-testid="message-item" data-direction={message.direction} data-topic={message.topic}>
      <details
        className={`message-card ${message.direction === "in" ? "message-card-in" : "message-card-out"}`}
      >
        <summary>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`badge ${message.direction === "in" ? "badge-accent" : "badge-warm"}`}>
              {message.direction === "in" ? "← Entrante" : "→ Saliente"}
            </span>
            <code className="break-all font-mono text-[0.8rem] font-semibold text-ink">
              {message.topic}
            </code>
            <span className="ml-auto flex flex-wrap items-center gap-1.5">
              <span className="badge badge-neutral">QoS {message.qos}</span>
              {message.retain ? <span className="badge badge-warm">Retain</span> : null}
              <span className="font-mono text-[0.66rem] text-muted">
                {formatByteSize(message.payload.size)}
              </span>
              <time
                className="font-mono text-[0.66rem] text-muted"
                dateTime={new Date(message.timestamp).toISOString()}
              >
                {formatClockTime(message.timestamp)}
              </time>
            </span>
          </div>
          <p className="message-preview mt-1.5">
            {empty ? "(payload vacío)" : preview || "(sin vista de texto)"}
          </p>
        </summary>

        <div className="message-body">
          <div className="flex flex-wrap items-center gap-1">
            {views.map((option) => (
              <button
                key={option.id}
                type="button"
                className="view-tab"
                aria-pressed={view === option.id}
                onClick={() => setView(option.id)}
              >
                {option.label}
              </button>
            ))}
            <span className="ml-auto">
              <CopyButton value={copyValue} label="Copiar payload" copiedLabel="Copiado" />
            </span>
          </div>

          {message.payload.truncated ? (
            <p className="field-hint text-warning">
              Vista recortada: el payload original ocupa {formatByteSize(message.payload.size)} y
              solo se muestran los primeros 64 KB.
            </p>
          ) : null}

          <pre
            className="code-pre mt-2.5 max-h-64 overflow-auto whitespace-pre-wrap break-all"
            data-testid="message-payload"
            tabIndex={0}
            aria-label="Contenido del payload"
          >
            {empty ? "(payload vacío)" : shown || "(sin contenido de texto)"}
          </pre>

          <p className="field-hint font-mono">
            {message.payload.size} {message.payload.size === 1 ? "byte" : "bytes"}
            {view === "hex" ? " · volcado hexadecimal" : ""}
          </p>
        </div>
      </details>
    </li>
  );
}
