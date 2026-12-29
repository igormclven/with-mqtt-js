"use client";

import { useState, type FormEvent } from "react";

import { PlusIcon, TrashIcon } from "@/components/icons";
import { useMqtt } from "@/components/mqtt/mqtt-provider";
import { subscriptionSchema } from "@/lib/mqtt/schemas";
import type { QoS } from "@/lib/mqtt/types";

export function SubscriptionPanel() {
  const { subscriptions, mode, status, subscribe, unsubscribe, deviceTopics } = useMqtt();

  const [filter, setFilter] = useState("");
  const [qos, setQos] = useState<QoS>(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const connected = status === "connected";
  const transitioning =
    status === "connecting" || status === "reconnecting" || status === "disconnecting";

  const suggestions =
    mode === "demo"
      ? [
          {
            label: "Todo el prefijo",
            filter: `${deviceTopics.prefix}/#`,
            qos: 0 as QoS,
          },
          {
            label: "Temperatura",
            filter: deviceTopics.temperature,
            qos: 0 as QoS,
          },
          {
            label: "Estado de la luz",
            filter: deviceTopics.lightState,
            qos: 1 as QoS,
          },
        ]
      : [];

  async function addSubscription(filterValue: string, qosValue: QoS, clearInput: boolean) {
    setError(null);
    const parsed = subscriptionSchema.safeParse({
      filter: filterValue,
      qos: qosValue,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "El filtro no es válido.");
      return;
    }

    setBusy(true);
    try {
      await subscribe(parsed.data.filter, parsed.data.qos);
      if (clearInput) setFilter("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo añadir la suscripción.");
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void addSubscription(filter, qos, true);
  }

  async function handleUnsubscribe(subscriptionFilter: string) {
    setError(null);
    setBusy(true);
    try {
      await unsubscribe(subscriptionFilter);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo eliminar la suscripción.");
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || transitioning;

  return (
    <section className="panel p-5" aria-labelledby="suscripciones-titulo">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Paso 2 · Temas</p>
          <h2 id="suscripciones-titulo" className="mt-1 text-lg font-bold tracking-tight text-ink">
            Suscripciones
          </h2>
        </div>
        <span className="badge badge-neutral">
          {subscriptions.length} {subscriptions.length === 1 ? "filtro" : "filtros"}
        </span>
      </div>

      <form className="mt-4 grid gap-3" onSubmit={handleSubmit} noValidate>
        <div>
          <label className="field-label" htmlFor="subscription-filter">
            Filtro de topic
          </label>
          <input
            id="subscription-filter"
            className="input mt-1.5 font-mono text-[0.82rem]"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setError(null);
            }}
            placeholder={`${deviceTopics.prefix}/#`}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            disabled={disabled}
          />
          <p className="field-hint">
            Admite <code className="code-inline">+</code> para un nivel y{" "}
            <code className="code-inline">#</code> para el final del filtro.
          </p>
        </div>

        <div className="grid grid-cols-[1fr_auto] items-end gap-2.5">
          <div>
            <label className="field-label" htmlFor="subscription-qos">
              QoS
            </label>
            <select
              id="subscription-qos"
              className="select mt-1.5"
              value={qos}
              onChange={(event) => setQos(Number(event.target.value) as QoS)}
              disabled={disabled}
            >
              <option value={0}>QoS 0 · hasta 1 vez</option>
              <option value={1}>QoS 1 · al menos 1 vez</option>
              <option value={2}>QoS 2 · exactamente 1 vez</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={disabled}>
            <PlusIcon className="size-4" />
            {connected ? "Suscribirse" : "Guardar"}
          </button>
        </div>

        {!connected ? (
          <p className="field-hint">
            Puedes preparar tus suscripciones ahora: se aplicarán automáticamente al conectar.
          </p>
        ) : null}
      </form>

      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      {suggestions.length > 0 ? (
        <div className="mt-4 border-t border-dashed border-line pt-3">
          <p className="font-mono text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-muted">
            Sugerencias demo
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void addSubscription(suggestion.filter, suggestion.qos, false)}
                disabled={disabled}
                title={suggestion.filter}
              >
                <PlusIcon className="size-3" />
                {suggestion.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        {subscriptions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-3.5 py-4 text-xs leading-relaxed text-muted">
            Aún no hay suscripciones. Añade un filtro como{" "}
            <code className="code-inline">{deviceTopics.prefix}/#</code> para empezar a recibir
            mensajes.
          </p>
        ) : (
          <ul className="grid gap-2">
            {subscriptions.map((subscription) => {
              const active = connected && subscription.grantedQos !== undefined;
              return (
                <li
                  key={subscription.id}
                  className="rounded-xl border border-line bg-paper px-3 py-2.5"
                  data-testid="subscription-item"
                >
                  <div className="flex items-start justify-between gap-2">
                    <code className="break-all font-mono text-[0.78rem] leading-relaxed text-ink">
                      {subscription.filter}
                    </code>
                    <button
                      type="button"
                      className="icon-button size-8 shrink-0"
                      onClick={() => void handleUnsubscribe(subscription.filter)}
                      disabled={disabled}
                      aria-label={`Quitar suscripción ${subscription.filter}`}
                      title="Quitar suscripción"
                    >
                      <TrashIcon className="size-3.5" />
                    </button>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="badge badge-neutral">QoS {subscription.qos}</span>
                    {active ? (
                      <span className="badge badge-success">
                        Activa · concedido QoS {subscription.grantedQos}
                      </span>
                    ) : connected ? (
                      <span className="badge badge-danger">Sin confirmar</span>
                    ) : (
                      <span className="badge badge-warm">Guardada</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
