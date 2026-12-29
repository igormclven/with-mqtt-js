"use client";

import Link from "next/link";
import { useState } from "react";

import { ActivityIcon, PauseIcon, PlayIcon } from "@/components/icons";
import { LightCard } from "@/components/devices/light-card";
import { SensorCard } from "@/components/devices/sensor-card";
import { useMqtt } from "@/components/mqtt/mqtt-provider";
import { CopyButton } from "@/components/ui/copy-button";
import { DEVICE_INTERVALS, type DeviceInterval } from "@/lib/devices";

export function DevicesWorkspace() {
  const {
    mode,
    status,
    error,
    connectDemo,
    deviceRunning,
    sensorSeries,
    lightState,
    deviceTopics,
    deviceIntervalMs,
    setDeviceInterval,
    startDevices,
    pauseDevices,
    updateLight,
    subscribe,
    subscriptions,
  } = useMqtt();

  const [subError, setSubError] = useState<string | null>(null);
  const [subMessage, setSubMessage] = useState<string | null>(null);
  const [busySub, setBusySub] = useState(false);

  const demoConnected = mode === "demo" && status === "connected";
  const transitioning =
    status === "connecting" || status === "reconnecting" || status === "disconnecting";
  const canConnectDemo = status === "disconnected" || status === "error";
  const prefixFilter = `${deviceTopics.prefix}/#`;
  const prefixSubscribed = subscriptions.some(
    (subscription) => subscription.filter === prefixFilter,
  );

  async function handleSubscribePrefix() {
    setSubError(null);
    setSubMessage(null);
    setBusySub(true);
    try {
      await subscribe(prefixFilter, 0);
      setSubMessage("Suscripción añadida. Abre la consola para ver la telemetría en directo.");
    } catch (caught) {
      setSubError(caught instanceof Error ? caught.message : "No se pudo añadir la suscripción.");
    } finally {
      setBusySub(false);
    }
  }

  const topicRows = [
    {
      topic: deviceTopics.temperature,
      purpose: "Temperatura ambiente",
      example: '{"value":22.4,"unit":"°C","timestamp":…}',
      qos: "0",
      retain: "No",
    },
    {
      topic: deviceTopics.humidity,
      purpose: "Humedad relativa",
      example: '{"value":48,"unit":"%","timestamp":…}',
      qos: "0",
      retain: "No",
    },
    {
      topic: deviceTopics.pressure,
      purpose: "Presión atmosférica",
      example: '{"value":1013.2,"unit":"hPa","timestamp":…}',
      qos: "0",
      retain: "No",
    },
    {
      topic: deviceTopics.lightSet,
      purpose: "Comando de luz",
      example: '{"on":true,"brightness":70,"timestamp":…}',
      qos: "1",
      retain: "No",
    },
    {
      topic: deviceTopics.lightState,
      purpose: "Estado de luz",
      example: '{"on":true,"brightness":70,"timestamp":…}',
      qos: "1",
      retain: "Sí",
    },
  ];

  return (
    <div className="grid min-w-0 gap-5">
      {!demoConnected ? (
        <section
          className="min-w-0 rounded-xl border border-line bg-surface px-4 py-4 text-sm text-ink-soft"
          aria-label="Estado de los dispositivos simulados"
        >
          {status === "connected" && mode === "real" ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>
                Estás conectado a un broker real. Los dispositivos simulados solo están disponibles
                en el entorno demo local para no publicar tráfico artificial en brokers públicos.
              </p>
              <Link href="/consola" className="btn btn-secondary btn-sm">
                Ir a la consola
              </Link>
            </div>
          ) : transitioning ? (
            <p>
              {status === "connecting"
                ? "Conectando el entorno demo…"
                : status === "reconnecting"
                  ? "Reconectando el entorno demo…"
                  : "Desconectando…"}{" "}
              Los dispositivos se activarán cuando la conexión esté lista.
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>
                Los dispositivos simulados viven en el entorno demo local. Conecta la demo para
                iniciar la telemetría sin salir del navegador.
              </p>
              {canConnectDemo ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void connectDemo()}
                >
                  Conectar entorno demo
                </button>
              ) : null}
            </div>
          )}
          {error ? (
            <p className="field-error" role="alert">
              {error}
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="panel p-5" aria-labelledby="control-simulacion">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Simulador</p>
            <h2 id="control-simulacion" className="mt-1 text-lg font-bold tracking-tight text-ink">
              Control de la simulación
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`badge ${demoConnected ? "badge-success" : "badge-neutral"}`}>
              <span
                className="status-dot"
                data-tone={demoConnected ? "live" : undefined}
                aria-hidden="true"
              />
              {demoConnected ? "Entorno demo conectado" : "Entorno demo inactivo"}
            </span>
            <span className="badge badge-neutral">Datos simulados · sin red</span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:flex sm:flex-wrap sm:items-end">
          {deviceRunning ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={pauseDevices}
              disabled={!demoConnected}
            >
              <PauseIcon className="size-4" />
              Pausar simulación
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={startDevices}
              disabled={!demoConnected}
            >
              <PlayIcon className="size-4" />
              Iniciar simulación
            </button>
          )}

          <div>
            <label className="field-label" htmlFor="device-interval">
              Intervalo de publicación
            </label>
            <select
              id="device-interval"
              className="select mt-1.5 w-auto"
              value={deviceIntervalMs}
              onChange={(event) => setDeviceInterval(Number(event.target.value) as DeviceInterval)}
              disabled={!demoConnected}
            >
              {DEVICE_INTERVALS.map((interval) => (
                <option key={interval} value={interval}>
                  Cada {interval / 1000} s
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 sm:min-w-56 sm:flex-1">
            <p className="field-label">Prefijo de los dispositivos</p>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2">
              <code className="min-w-0 flex-1 break-all font-mono text-[0.76rem] text-ink">
                {deviceTopics.prefix}/#
              </code>
              <CopyButton
                value={prefixFilter}
                label="Copiar prefijo"
                copiedLabel="Copiado"
                iconOnly
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-dashed border-line pt-4">
          {prefixSubscribed ? (
            <>
              <span className="badge badge-accent">Prefijo suscrito</span>
              <Link href="/consola" className="btn btn-secondary btn-sm">
                Ver mensajes en la consola
              </Link>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleSubscribePrefix()}
              disabled={!demoConnected || busySub}
            >
              <ActivityIcon className="size-3.5" />
              Suscribirse a todo el prefijo
            </button>
          )}
          <span className="text-xs text-muted">
            Los mensajes solo aparecen en la consola si estás suscrito al filtro.
          </span>
        </div>

        {subError ? (
          <p className="field-error" role="alert">
            {subError}
          </p>
        ) : null}
        {subMessage ? (
          <output className="mt-2 block text-sm font-semibold text-success" aria-live="polite">
            {subMessage}
          </output>
        ) : null}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <SensorCard series={sensorSeries} running={deviceRunning} intervalMs={deviceIntervalMs} />
        <LightCard light={lightState} disabled={!demoConnected} onChange={updateLight} />
      </div>

      <section className="panel p-5" aria-labelledby="mapa-topics">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Referencia</p>
            <h2 id="mapa-topics" className="mt-1 text-lg font-bold tracking-tight text-ink">
              Mapa de topics
            </h2>
          </div>
          <CopyButton value={deviceTopics.prefix} label="Copiar prefijo" copiedLabel="Copiado" />
        </div>
        <p className="mt-2 text-sm text-ink-soft">
          Todos los topics cuelgan de <code className="code-inline">{deviceTopics.prefix}</code>.
          Los dispositivos publican como clientes virtuales del broker demo: si estás suscrito al
          prefijo, sus mensajes llegan a la consola como entrantes.
        </p>

        <section
          className="table-wrap mt-4"
          aria-label="Mapa de topics de dispositivos"
          tabIndex={0}
        >
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col">Topic</th>
                <th scope="col">Uso</th>
                <th scope="col">Payload de ejemplo</th>
                <th scope="col">QoS</th>
                <th scope="col">Retain</th>
              </tr>
            </thead>
            <tbody>
              {topicRows.map((row) => (
                <tr key={row.topic}>
                  <td className="min-w-52">
                    <code className="break-all font-mono text-[0.72rem] text-ink">{row.topic}</code>
                  </td>
                  <td>{row.purpose}</td>
                  <td className="min-w-56">
                    <code className="break-all font-mono text-[0.7rem]">{row.example}</code>
                  </td>
                  <td className="whitespace-nowrap">QoS {row.qos}</td>
                  <td className="whitespace-nowrap">{row.retain}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </section>
    </div>
  );
}
