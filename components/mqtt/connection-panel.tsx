"use client";

import { useState, type FormEvent } from "react";

import { ChevronDownIcon, RadioIcon, RefreshIcon, ServerIcon } from "@/components/icons";
import { LastWillFields } from "@/components/mqtt/last-will-fields";
import { useMqtt, type RealConfigPreferences } from "@/components/mqtt/mqtt-provider";
import { createDefaultWill } from "@/lib/mqtt/config";
import {
  clientIdSchema,
  getFieldErrors,
  lastWillSchema,
  realConnectionConfigSchema,
} from "@/lib/mqtt/schemas";
import type { ConnectionMode, ConnectionStatus, LastWillConfig } from "@/lib/mqtt/types";

const STATUS_LABELS: Record<ConnectionStatus, string> = {
  disconnected: "Desconectado",
  connecting: "Conectando…",
  connected: "Conectado",
  reconnecting: "Reconectando…",
  disconnecting: "Desconectando…",
  error: "Error de conexión",
};

function statusTone(status: ConnectionStatus): string {
  if (status === "connected") return "live";
  if (status === "error") return "danger";
  if (status === "connecting" || status === "reconnecting" || status === "disconnecting") {
    return "warm";
  }
  return "idle";
}

export function ConnectionPanel() {
  const {
    preferences,
    mode,
    status,
    error,
    connectionInfo,
    setMode,
    updateRealConfig,
    regenerateClientId,
    connectDemo,
    connectReal,
    disconnect,
    simulateDrop,
  } = useMqtt();

  const realConfig = preferences.realConfig;
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const busyConnection =
    status === "connected" ||
    status === "connecting" ||
    status === "reconnecting" ||
    status === "disconnecting";
  const fieldsDisabled = busyConnection || submitting;
  const modeDisabled = status !== "disconnected";
  const canSubmit = (status === "disconnected" || status === "error") && !submitting;

  const willConfig: LastWillConfig = realConfig.will ?? {
    ...createDefaultWill(realConfig.clientId),
  };

  function clearMessages() {
    setFieldErrors({});
    setActionMessage(null);
  }

  function patchRealConfig(patch: Partial<RealConfigPreferences>) {
    updateRealConfig({ ...realConfig, ...patch });
    clearMessages();
  }

  function handleModeChange(nextMode: ConnectionMode) {
    if (modeDisabled || nextMode === mode) return;
    setMode(nextMode);
    setPassword("");
    clearMessages();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    setActionMessage(null);

    try {
      if (mode === "demo") {
        const errors: Record<string, string> = {};
        const parsedId = clientIdSchema.safeParse(realConfig.clientId);
        if (!parsedId.success) {
          errors.clientId =
            parsedId.error.issues[0]?.message ?? "El identificador de sesión no es válido.";
        }
        if (willConfig.enabled) {
          const parsedWill = lastWillSchema.safeParse(willConfig);
          if (!parsedWill.success) {
            for (const [key, value] of Object.entries(getFieldErrors(parsedWill.error))) {
              errors[`will.${key}`] = value;
            }
          }
        }
        if (Object.keys(errors).length > 0) {
          setFieldErrors(errors);
          setActionMessage("Revisa los campos marcados antes de conectar.");
          return;
        }
        setFieldErrors({});
        await connectDemo();
        return;
      }

      const candidate = {
        ...realConfig,
        username:
          realConfig.username && realConfig.username.trim().length > 0
            ? realConfig.username
            : undefined,
        password: password.length > 0 ? password : undefined,
        will: willConfig,
      };
      const parsed = realConnectionConfigSchema.safeParse(candidate);
      if (!parsed.success) {
        setFieldErrors(getFieldErrors(parsed.error));
        setActionMessage("Revisa los campos marcados antes de conectar.");
        return;
      }
      setFieldErrors({});
      await connectReal(parsed.data);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDisconnect() {
    setSubmitting(true);
    setPassword("");
    clearMessages();
    try {
      await disconnect();
    } finally {
      setSubmitting(false);
    }
  }

  function handleSimulateDrop() {
    clearMessages();
    try {
      simulateDrop();
    } catch (caught) {
      setActionMessage(
        caught instanceof Error ? caught.message : "No se pudo simular el corte de conexión.",
      );
    }
  }

  const urlError = fieldErrors.url;
  const clientIdError = fieldErrors.clientId;
  const usernameError = fieldErrors.username;
  const passwordError = fieldErrors.password;
  const keepaliveError = fieldErrors.keepalive;
  const reconnectError = fieldErrors.reconnectPeriod;
  const timeoutError = fieldErrors.connectTimeout;

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="conexion-titulo">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Paso 1 · Conexión</p>
          <h2 id="conexion-titulo" className="mt-1 text-xl font-bold tracking-tight text-ink">
            Conecta tu cliente MQTT
          </h2>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <span className="badge badge-neutral">
            <span
              className="status-dot"
              data-tone={statusTone(status) === "idle" ? undefined : statusTone(status)}
              aria-hidden="true"
            />
            <span data-testid="connection-status-label">{STATUS_LABELS[status]}</span>
          </span>
          {connectionInfo ? (
            <span className="max-w-full break-all font-mono text-[0.7rem] text-muted sm:text-right">
              {connectionInfo.label} · {connectionInfo.clientId}
            </span>
          ) : (
            <span className="font-mono text-[0.7rem] text-muted">
              {mode === "demo" ? "Modo demo local" : "Modo broker real"}
            </span>
          )}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[var(--danger-soft)] bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          <span className="font-semibold">No se pudo completar la conexión. </span>
          {error}
        </div>
      ) : null}

      <form className="mt-5 grid gap-5" onSubmit={handleSubmit} noValidate>
        <fieldset className="grid gap-2" disabled={modeDisabled}>
          <legend className="field-label mb-1">Modo de conexión</legend>
          <div className="mode-grid">
            <label
              className={`mode-card ${mode === "demo" ? "is-active" : ""} ${modeDisabled ? "is-disabled" : ""}`}
            >
              <input
                type="radio"
                name="connection-mode"
                value="demo"
                className="sr-only"
                checked={mode === "demo"}
                onChange={() => handleModeChange("demo")}
                disabled={modeDisabled}
              />
              <ServerIcon className="size-5 shrink-0 text-accent-strong" />
              <span>
                <span className="mode-card-title">Demo local</span>
                <span className="mode-card-caption">Broker en memoria, sin red</span>
              </span>
            </label>
            <label
              className={`mode-card ${mode === "real" ? "is-active" : ""} ${modeDisabled ? "is-disabled" : ""}`}
            >
              <input
                type="radio"
                name="connection-mode"
                value="real"
                className="sr-only"
                checked={mode === "real"}
                onChange={() => handleModeChange("real")}
                disabled={modeDisabled}
              />
              <RadioIcon className="size-5 shrink-0 text-accent-strong" />
              <span>
                <span className="mode-card-title">Broker real</span>
                <span className="mode-card-caption">WebSocket seguro con MQTT.js</span>
              </span>
            </label>
          </div>
          {modeDisabled && status !== "connected" ? (
            <p className="field-hint">
              Espera a que termine la conexión actual o desconecta para cambiar de modo.
            </p>
          ) : null}
        </fieldset>

        {mode === "demo" ? (
          <>
            <div className="rounded-xl border border-line bg-paper px-3.5 py-3 text-sm text-ink-soft">
              <p>
                El modo demo usa un <strong>broker MQTT en memoria</strong> dentro de tu navegador.
                No se envía tráfico a Internet y el QoS se simula; las reglas de topics, wildcards,
                retención y Last Will sí se aplican.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs text-muted">Identificador de sesión:</span>
                <code className="code-inline break-all" data-testid="demo-client-id">
                  {realConfig.clientId || "sin-id"}
                </code>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    regenerateClientId();
                    clearMessages();
                  }}
                  disabled={fieldsDisabled}
                >
                  <RefreshIcon className="size-3.5" />
                  Regenerar
                </button>
              </div>
              {clientIdError ? (
                <p className="field-error" role="alert">
                  {clientIdError}
                </p>
              ) : null}
              <p className="field-hint">
                Prefijo de los dispositivos simulados:{" "}
                <code className="code-inline">
                  mqtt-lab/{realConfig.clientId || "sin-id"}/sala/#
                </code>
              </p>
            </div>

            <details className="advanced">
              <summary>
                <span>Opciones avanzadas: Last Will</span>
                <ChevronDownIcon className="chevron size-4" />
              </summary>
              <div className="mt-3">
                <LastWillFields
                  idPrefix="demo"
                  will={willConfig}
                  disabled={fieldsDisabled}
                  errors={fieldErrors}
                  onChange={(nextWill) => patchRealConfig({ will: nextWill })}
                />
              </div>
            </details>
          </>
        ) : (
          <div className="grid gap-4">
            <div>
              <label className="field-label" htmlFor="broker-url">
                URL WebSocket del broker
              </label>
              <input
                id="broker-url"
                className={`input mt-1.5 font-mono text-[0.82rem] ${urlError ? "input-invalid" : ""}`}
                value={realConfig.url}
                onChange={(event) => patchRealConfig({ url: event.target.value })}
                placeholder="wss://test.mosquitto.org:8081/mqtt"
                spellCheck={false}
                autoCapitalize="none"
                autoComplete="off"
                inputMode="url"
                disabled={fieldsDisabled}
                aria-invalid={Boolean(urlError)}
                aria-describedby={urlError ? "broker-url-error" : "broker-url-hint"}
              />
              <p id="broker-url-hint" className="field-hint">
                Usa <code className="code-inline">wss://</code> en producción. No incluyas
                credenciales en la URL.
              </p>
              {urlError ? (
                <p id="broker-url-error" className="field-error" role="alert">
                  {urlError}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="client-id">
                  Identificador de cliente
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="client-id"
                    className={`input font-mono text-[0.82rem] ${clientIdError ? "input-invalid" : ""}`}
                    value={realConfig.clientId}
                    onChange={(event) => patchRealConfig({ clientId: event.target.value })}
                    maxLength={64}
                    spellCheck={false}
                    autoCapitalize="none"
                    autoComplete="off"
                    disabled={fieldsDisabled}
                    aria-invalid={Boolean(clientIdError)}
                    aria-describedby={clientIdError ? "client-id-error" : "client-id-hint"}
                  />
                  <button
                    type="button"
                    className="icon-button shrink-0 self-center"
                    onClick={() => {
                      regenerateClientId();
                      clearMessages();
                    }}
                    disabled={fieldsDisabled}
                    aria-label="Regenerar identificador de cliente"
                    title="Regenerar identificador"
                  >
                    <RefreshIcon className="size-4" />
                  </button>
                </div>
                <p id="client-id-hint" className="field-hint">
                  Hasta 23 caracteres: letras, números, guiones o guiones bajos.
                </p>
                {clientIdError ? (
                  <p id="client-id-error" className="field-error" role="alert">
                    {clientIdError}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="field-label" htmlFor="protocol-version">
                  Versión del protocolo
                </label>
                <select
                  id="protocol-version"
                  className="select mt-1.5"
                  value={realConfig.protocolVersion}
                  onChange={(event) =>
                    patchRealConfig({
                      protocolVersion: Number(event.target.value) as 4 | 5,
                    })
                  }
                  disabled={fieldsDisabled}
                >
                  <option value={5}>MQTT 5.0 (recomendado)</option>
                  <option value={4}>MQTT 3.1.1</option>
                </select>
                <p className="field-hint">Elige 3.1.1 si tu broker aún no habla MQTT 5.</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="broker-username">
                  Usuario (opcional)
                </label>
                <input
                  id="broker-username"
                  className={`input mt-1.5 ${usernameError ? "input-invalid" : ""}`}
                  value={realConfig.username ?? ""}
                  onChange={(event) =>
                    patchRealConfig({
                      username: event.target.value.length > 0 ? event.target.value : undefined,
                    })
                  }
                  autoComplete="off"
                  spellCheck={false}
                  disabled={fieldsDisabled}
                  aria-invalid={Boolean(usernameError)}
                />
                {usernameError ? (
                  <p className="field-error" role="alert">
                    {usernameError}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="field-label" htmlFor="broker-password">
                  Contraseña (opcional)
                </label>
                <input
                  id="broker-password"
                  type="password"
                  className={`input mt-1.5 ${passwordError ? "input-invalid" : ""}`}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    clearMessages();
                  }}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={fieldsDisabled}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby="broker-password-hint"
                />
                <p id="broker-password-hint" className="field-hint">
                  Se queda solo en memoria: no se guarda en localStorage ni en variables públicas.
                </p>
                {passwordError ? (
                  <p className="field-error" role="alert">
                    {passwordError}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="checkbox-row">
              <input
                id="clean-session"
                type="checkbox"
                checked={realConfig.clean}
                disabled={fieldsDisabled}
                aria-describedby="clean-session-hint"
                onChange={(event) => patchRealConfig({ clean: event.target.checked })}
              />
              <div>
                <label className="font-semibold text-ink" htmlFor="clean-session">
                  Sesión limpia (clean session / clean start)
                </label>
                <p className="field-hint mt-0.5" id="clean-session-hint">
                  El broker descarta suscripciones y mensajes encolados de sesiones anteriores al
                  desconectar.
                </p>
              </div>
            </div>

            <details className="advanced">
              <summary>
                <span>Opciones avanzadas: tiempos y Last Will</span>
                <ChevronDownIcon className="chevron size-4" />
              </summary>
              <div className="mt-3 grid gap-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="field-label" htmlFor="keepalive">
                      Keepalive (s)
                    </label>
                    <input
                      id="keepalive"
                      type="number"
                      min={0}
                      max={65535}
                      step={1}
                      className={`input mt-1.5 ${keepaliveError ? "input-invalid" : ""}`}
                      value={realConfig.keepalive}
                      onChange={(event) =>
                        patchRealConfig({
                          keepalive: Number(event.target.value),
                        })
                      }
                      disabled={fieldsDisabled}
                      aria-invalid={Boolean(keepaliveError)}
                    />
                    {keepaliveError ? (
                      <p className="field-error" role="alert">
                        {keepaliveError}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <label className="field-label" htmlFor="reconnect-period">
                      Reconexión (ms)
                    </label>
                    <input
                      id="reconnect-period"
                      type="number"
                      min={0}
                      max={600000}
                      step={100}
                      className={`input mt-1.5 ${reconnectError ? "input-invalid" : ""}`}
                      value={realConfig.reconnectPeriod}
                      onChange={(event) =>
                        patchRealConfig({
                          reconnectPeriod: Number(event.target.value),
                        })
                      }
                      disabled={fieldsDisabled}
                      aria-invalid={Boolean(reconnectError)}
                    />
                    {reconnectError ? (
                      <p className="field-error" role="alert">
                        {reconnectError}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <label className="field-label" htmlFor="connect-timeout">
                      Timeout (ms)
                    </label>
                    <input
                      id="connect-timeout"
                      type="number"
                      min={1000}
                      max={120000}
                      step={1000}
                      className={`input mt-1.5 ${timeoutError ? "input-invalid" : ""}`}
                      value={realConfig.connectTimeout}
                      onChange={(event) =>
                        patchRealConfig({
                          connectTimeout: Number(event.target.value),
                        })
                      }
                      disabled={fieldsDisabled}
                      aria-invalid={Boolean(timeoutError)}
                    />
                    {timeoutError ? (
                      <p className="field-error" role="alert">
                        {timeoutError}
                      </p>
                    ) : null}
                  </div>
                </div>

                <LastWillFields
                  idPrefix="real"
                  will={willConfig}
                  disabled={fieldsDisabled}
                  errors={fieldErrors}
                  onChange={(nextWill) => patchRealConfig({ will: nextWill })}
                />
                <p className="field-hint">
                  Un valor de reconexión de 0 ms desactiva los reintentos automáticos.
                </p>
              </div>
            </details>
          </div>
        )}

        {actionMessage ? (
          <p className="field-error" role="alert">
            {actionMessage}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
          {status === "disconnected" || status === "error" ? (
            <>
              <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
                {submitting
                  ? "Conectando…"
                  : status === "error"
                    ? "Reintentar conexión"
                    : mode === "demo"
                      ? "Conectar entorno demo"
                      : "Conectar al broker"}
              </button>
              {status === "error" ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleDisconnect}
                  disabled={submitting}
                >
                  Desconectar
                </button>
              ) : null}
            </>
          ) : status === "disconnecting" ? (
            <button type="button" className="btn btn-secondary" disabled>
              Desconectando…
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleDisconnect}
              disabled={submitting}
            >
              {status === "connected" ? "Desconectar" : "Cancelar conexión"}
            </button>
          )}

          {mode === "demo" && status === "connected" ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleSimulateDrop}
              disabled={submitting}
            >
              Simular corte
            </button>
          ) : null}

          <span className="font-mono text-[0.7rem] text-muted sm:ml-auto">
            {mode === "demo" ? "Sin red · datos en memoria" : "Conexión directa desde el navegador"}
          </span>
        </div>
      </form>
    </section>
  );
}
