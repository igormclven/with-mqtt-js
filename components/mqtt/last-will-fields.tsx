"use client";

import type { QoS } from "@/lib/mqtt/types";

interface LastWillFieldsProps {
  idPrefix: string;
  will: {
    enabled: boolean;
    topic: string;
    payload: string;
    qos: QoS;
    retain: boolean;
  };
  disabled: boolean;
  errors: Record<string, string>;
  onChange: (will: {
    enabled: boolean;
    topic: string;
    payload: string;
    qos: QoS;
    retain: boolean;
  }) => void;
}

export function LastWillFields({
  idPrefix,
  will,
  disabled,
  errors,
  onChange,
}: LastWillFieldsProps) {
  const topicError = errors["will.topic"];
  const payloadError = errors["will.payload"];

  return (
    <div className="grid gap-3">
      <div className="checkbox-row">
        <input
          id={`${idPrefix}-will-enabled`}
          type="checkbox"
          checked={will.enabled}
          disabled={disabled}
          aria-describedby={`${idPrefix}-will-enabled-hint`}
          onChange={(event) => onChange({ ...will, enabled: event.target.checked })}
        />
        <div>
          <label className="font-semibold text-ink" htmlFor={`${idPrefix}-will-enabled`}>
            Activar Last Will (testamento MQTT)
          </label>
          <p className="field-hint mt-0.5" id={`${idPrefix}-will-enabled-hint`}>
            El broker publicará este mensaje si la conexión se corta sin un DISCONNECT ordenado.
          </p>
        </div>
      </div>

      {will.enabled ? (
        <div className="grid gap-3 rounded-xl border border-line bg-paper p-3.5 sm:p-4">
          <div>
            <label className="field-label" htmlFor={`${idPrefix}-will-topic`}>
              Topic del testamento
            </label>
            <input
              id={`${idPrefix}-will-topic`}
              className={`input mt-1.5 font-mono text-[0.82rem] ${topicError ? "input-invalid" : ""}`}
              value={will.topic}
              onChange={(event) => onChange({ ...will, topic: event.target.value })}
              placeholder="mqtt-lab/sesion/estado"
              spellCheck={false}
              autoCapitalize="none"
              autoComplete="off"
              disabled={disabled}
              aria-invalid={Boolean(topicError)}
              aria-describedby={topicError ? `${idPrefix}-will-topic-error` : undefined}
            />
            {topicError ? (
              <p id={`${idPrefix}-will-topic-error`} className="field-error" role="alert">
                {topicError}
              </p>
            ) : null}
          </div>

          <div>
            <label className="field-label" htmlFor={`${idPrefix}-will-payload`}>
              Payload del testamento
            </label>
            <textarea
              id={`${idPrefix}-will-payload`}
              className={`textarea mt-1.5 min-h-20 font-mono text-[0.82rem] ${payloadError ? "input-invalid" : ""}`}
              value={will.payload}
              onChange={(event) => onChange({ ...will, payload: event.target.value })}
              rows={2}
              disabled={disabled}
              aria-invalid={Boolean(payloadError)}
              aria-describedby={payloadError ? `${idPrefix}-will-payload-error` : undefined}
            />
            {payloadError ? (
              <p id={`${idPrefix}-will-payload-error`} className="field-error" role="alert">
                {payloadError}
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-[10rem_1fr] sm:items-end">
            <div>
              <label className="field-label" htmlFor={`${idPrefix}-will-qos`}>
                QoS del testamento
              </label>
              <select
                id={`${idPrefix}-will-qos`}
                className="select mt-1.5"
                value={will.qos}
                onChange={(event) =>
                  onChange({
                    ...will,
                    qos: Number(event.target.value) as QoS,
                  })
                }
                disabled={disabled}
              >
                <option value={0}>QoS 0</option>
                <option value={1}>QoS 1</option>
                <option value={2}>QoS 2</option>
              </select>
            </div>
            <div className="checkbox-row items-center pb-2">
              <input
                id={`${idPrefix}-will-retain`}
                type="checkbox"
                checked={will.retain}
                disabled={disabled}
                onChange={(event) => onChange({ ...will, retain: event.target.checked })}
              />
              <label htmlFor={`${idPrefix}-will-retain`}>Publicar el testamento con retain</label>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
