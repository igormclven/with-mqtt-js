"use client";

import { useState, type FormEvent } from "react";

import { SendIcon } from "@/components/icons";
import { useMqtt } from "@/components/mqtt/mqtt-provider";
import { encodeUtf8, formatByteSize } from "@/lib/mqtt/payload";
import { getFieldErrors, publishTextSchema } from "@/lib/mqtt/schemas";
import type { QoS } from "@/lib/mqtt/types";

type PayloadKind = "empty" | "json" | "json-invalid" | "text";

function inspectPayload(value: string): PayloadKind {
  const trimmed = value.trim();
  if (trimmed.length === 0) return "empty";
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      JSON.parse(trimmed);
      return "json";
    } catch {
      return "json-invalid";
    }
  }
  return "text";
}

export function PublishPanel() {
  const { status, publish, deviceTopics } = useMqtt();
  const connected = status === "connected";

  const [topic, setTopic] = useState("");
  const [payload, setPayload] = useState("");
  const [qos, setQos] = useState<QoS>(0);
  const [retain, setRetain] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const payloadBytes = encodeUtf8(payload);
  const payloadKind = inspectPayload(payload);

  function clearFeedback() {
    setError(null);
    setSuccess(null);
  }

  function fillExample() {
    setTopic(`${deviceTopics.prefix}/eco`);
    setPayload(
      JSON.stringify(
        {
          mensaje: "hola desde MQTT Lab",
          origen: "consola",
        },
        null,
        2,
      ),
    );
    setQos(0);
    setRetain(false);
    setFieldErrors({});
    clearFeedback();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();

    const parsed = publishTextSchema.safeParse({
      topic,
      payload,
      qos,
      retain,
    });
    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});

    setBusy(true);
    try {
      await publish({
        topic: parsed.data.topic,
        payload: encodeUtf8(parsed.data.payload),
        qos: parsed.data.qos,
        retain: parsed.data.retain,
      });
      setSuccess("Mensaje publicado.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo publicar el mensaje.");
    } finally {
      setBusy(false);
    }
  }

  const topicError = fieldErrors.topic;
  const payloadError = fieldErrors.payload;

  return (
    <section className="panel p-5" aria-labelledby="publicar-titulo">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Paso 3 · Envío</p>
          <h2 id="publicar-titulo" className="mt-1 text-lg font-bold tracking-tight text-ink">
            Publicar mensaje
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={fillExample}
          disabled={busy}
        >
          Usar ejemplo
        </button>
      </div>

      <form className="mt-4 grid gap-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label className="field-label" htmlFor="publish-topic">
            Topic de publicación
          </label>
          <input
            id="publish-topic"
            className={`input mt-1.5 font-mono text-[0.82rem] ${topicError ? "input-invalid" : ""}`}
            value={topic}
            onChange={(event) => {
              setTopic(event.target.value);
              setFieldErrors({});
              clearFeedback();
            }}
            placeholder={`${deviceTopics.prefix}/eco`}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            disabled={busy}
            aria-invalid={Boolean(topicError)}
            aria-describedby={topicError ? "publish-topic-error" : undefined}
          />
          {topicError ? (
            <p id="publish-topic-error" className="field-error" role="alert">
              {topicError}
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="field-label" htmlFor="publish-payload">
              Payload
            </label>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[0.68rem] text-muted">
                {formatByteSize(payloadBytes.byteLength)}
              </span>
              <span
                className={`badge ${
                  payloadKind === "json"
                    ? "badge-success"
                    : payloadKind === "json-invalid"
                      ? "badge-warm"
                      : "badge-neutral"
                }`}
                data-testid="payload-kind"
              >
                {payloadKind === "empty"
                  ? "Vacío"
                  : payloadKind === "json"
                    ? "JSON válido"
                    : payloadKind === "json-invalid"
                      ? "JSON incompleto"
                      : "Texto plano"}
              </span>
            </div>
          </div>
          <textarea
            id="publish-payload"
            className={`textarea mt-1.5 min-h-28 font-mono text-[0.82rem] ${payloadError ? "input-invalid" : ""}`}
            value={payload}
            onChange={(event) => {
              setPayload(event.target.value);
              setFieldErrors({});
              clearFeedback();
            }}
            placeholder={'{ "mensaje": "hola" }'}
            spellCheck={false}
            disabled={busy}
            aria-invalid={Boolean(payloadError)}
            aria-describedby="publish-payload-hint"
          />
          <p id="publish-payload-hint" className="field-hint">
            Se envía tal cual, sin reformatear. Un payload vacío con Retain elimina el mensaje
            retenido de ese topic.
          </p>
          {payloadError ? (
            <p className="field-error" role="alert">
              {payloadError}
            </p>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 sm:items-center">
          <div>
            <label className="field-label" htmlFor="publish-qos">
              QoS
            </label>
            <select
              id="publish-qos"
              className="select mt-1.5"
              value={qos}
              onChange={(event) => {
                setQos(Number(event.target.value) as QoS);
                clearFeedback();
              }}
              disabled={busy}
            >
              <option value={0}>QoS 0 · hasta 1 vez</option>
              <option value={1}>QoS 1 · al menos 1 vez</option>
              <option value={2}>QoS 2 · exactamente 1 vez</option>
            </select>
          </div>
          <div className="checkbox-row sm:items-center sm:pt-5">
            <input
              id="publish-retain"
              type="checkbox"
              checked={retain}
              aria-describedby="publish-retain-hint"
              onChange={(event) => {
                setRetain(event.target.checked);
                clearFeedback();
              }}
              disabled={busy}
            />
            <div>
              <label className="font-semibold text-ink" htmlFor="publish-retain">
                Retain
              </label>
              <p className="field-hint mt-0.5" id="publish-retain-hint">
                El broker guarda el último mensaje del topic.
              </p>
            </div>
          </div>
        </div>

        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        {success ? (
          <output aria-live="polite" className="block text-sm font-semibold text-success">
            {success}
          </output>
        ) : null}

        <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
          <button type="submit" className="btn btn-primary" disabled={!connected || busy}>
            <SendIcon className="size-4" />
            {busy ? "Publicando…" : "Publicar"}
          </button>
          {!connected ? (
            <span className="text-xs text-muted">Conecta a un broker para publicar.</span>
          ) : null}
        </div>
      </form>
    </section>
  );
}
