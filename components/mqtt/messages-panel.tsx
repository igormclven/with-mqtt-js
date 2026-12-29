"use client";

import { useMemo, useState } from "react";

import { SearchIcon, TrashIcon } from "@/components/icons";
import { MessageItem } from "@/components/mqtt/message-item";
import { useMqtt } from "@/components/mqtt/mqtt-provider";
import { formatByteSize } from "@/lib/mqtt/payload";

type DirectionFilter = "all" | "in" | "out";

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function MessagesPanel() {
  const { messages, stats, clearMessages } = useMqtt();
  const [query, setQuery] = useState("");
  const [direction, setDirection] = useState<DirectionFilter>("all");

  const normalizedQuery = normalizeSearch(query.trim());

  const filteredMessages = useMemo(() => {
    const filtered = messages.filter((message) => {
      if (direction !== "all" && message.direction !== direction) {
        return false;
      }
      if (!normalizedQuery) return true;
      const text = message.payload.bytes.length
        ? new TextDecoder("utf-8").decode(message.payload.bytes)
        : "";
      const haystack = normalizeSearch(`${message.topic}\n${text}`);
      return haystack.includes(normalizedQuery);
    });
    return [...filtered].reverse();
  }, [messages, direction, normalizedQuery]);

  const hasFilters = query.trim().length > 0 || direction !== "all";

  function resetFilters() {
    setQuery("");
    setDirection("all");
  }

  return (
    <section className="panel p-5" aria-labelledby="mensajes-titulo">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">En vivo</p>
          <h2 id="mensajes-titulo" className="mt-1 text-lg font-bold tracking-tight text-ink">
            Mensajes MQTT
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={clearMessages}
          disabled={messages.length === 0}
        >
          <TrashIcon className="size-3.5" />
          Limpiar mensajes
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-line bg-paper px-3 py-2">
          <dt className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-muted">
            Recibidos
          </dt>
          <dd className="text-lg font-bold text-ink" data-testid="stat-received">
            {stats.received}
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-paper px-3 py-2">
          <dt className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-muted">
            Publicados
          </dt>
          <dd className="text-lg font-bold text-ink" data-testid="stat-published">
            {stats.published}
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-paper px-3 py-2">
          <dt className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-muted">
            En pantalla
          </dt>
          <dd className="text-lg font-bold text-ink" data-testid="stat-visible">
            {messages.length}
          </dd>
        </div>
      </dl>
      <p className="mt-2 font-mono text-[0.68rem] text-muted">
        Tráfico acumulado: {formatByteSize(stats.bytesReceived + stats.bytesPublished)}
        {stats.dropped > 0
          ? ` · ${stats.dropped} descartados por límite de 300`
          : " · límite de 300 mensajes en memoria"}
      </p>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-[1fr_10rem]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <label className="sr-only" htmlFor="message-search">
            Buscar en los mensajes
          </label>
          <input
            id="message-search"
            className="input pl-9"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por topic o payload"
            spellCheck={false}
            autoComplete="off"
          />
        </div>
        <div>
          <label className="sr-only" htmlFor="message-direction">
            Filtrar por dirección
          </label>
          <select
            id="message-direction"
            className="select"
            value={direction}
            onChange={(event) => setDirection(event.target.value as DirectionFilter)}
          >
            <option value="all">Todas las direcciones</option>
            <option value="in">Solo entrantes</option>
            <option value="out">Solo salientes</option>
          </select>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <output
          className="block text-xs text-muted"
          aria-live="polite"
          data-testid="messages-summary"
        >
          Mostrando {filteredMessages.length} de {messages.length}{" "}
          {messages.length === 1 ? "mensaje" : "mensajes"}.
        </output>
        {hasFilters ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
            Limpiar filtros
          </button>
        ) : null}
      </div>

      <div className="mt-3">
        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center">
            <p className="text-sm font-semibold text-ink-soft">Todavía no hay mensajes</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted">
              Conecta, suscríbete a un filtro y publica un mensaje. También puedes usar la demo de
              dispositivos para generar telemetría.
            </p>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line px-4 py-6 text-center">
            <p className="text-sm font-semibold text-ink-soft">
              No hay mensajes que coincidan con los filtros
            </p>
            <p className="mt-1 text-xs text-muted">
              Prueba con otro texto o vuelve a mostrar todas las direcciones.
            </p>
          </div>
        ) : (
          <ol
            className="grid max-h-[36rem] gap-2.5 overflow-y-auto pr-1"
            aria-label="Mensajes MQTT recibidos y publicados"
            tabIndex={0}
          >
            {filteredMessages.map((message) => (
              <MessageItem key={message.id} message={message} />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
