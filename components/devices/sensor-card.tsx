import { DropletIcon, GaugeIcon, ThermometerIcon } from "@/components/icons";
import { Sparkline } from "@/components/devices/sparkline";
import { getLatestSensorReading, type DeviceInterval, type SensorSeries } from "@/lib/devices";

interface SensorCardProps {
  series: SensorSeries;
  running: boolean;
  intervalMs: DeviceInterval;
}

function formatDecimal(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

function buildLabel(name: string, unit: string, values: number[]): string {
  if (values.length === 0) return `${name} simulada sin datos.`;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const latest = values[values.length - 1] ?? 0;
  return `${name} simulada: última lectura ${formatDecimal(latest)} ${unit}, mínimo ${formatDecimal(min)}, máximo ${formatDecimal(max)}.`;
}

export function SensorCard({ series, running, intervalMs }: SensorCardProps) {
  const reading = getLatestSensorReading(series);
  const intervalLabel = `${intervalMs / 1000} s`;

  const metrics = [
    {
      key: "temperature",
      label: "Temperatura",
      value: formatDecimal(reading.temperature),
      unit: "°C",
      icon: ThermometerIcon,
      color: "var(--metric-temp)",
      values: series.temperature,
      ariaLabel: buildLabel("Temperatura", "°C", series.temperature),
      testId: "sensor-temperature",
    },
    {
      key: "humidity",
      label: "Humedad",
      value: formatDecimal(reading.humidity),
      unit: "%",
      icon: DropletIcon,
      color: "var(--metric-humidity)",
      values: series.humidity,
      ariaLabel: buildLabel("Humedad", "%", series.humidity),
      testId: "sensor-humidity",
    },
    {
      key: "pressure",
      label: "Presión",
      value: formatDecimal(reading.pressure),
      unit: "hPa",
      icon: GaugeIcon,
      color: "var(--metric-pressure)",
      values: series.pressure,
      ariaLabel: buildLabel("Presión", "hPa", series.pressure),
      testId: "sensor-pressure",
    },
  ];

  return (
    <article className="panel p-5" aria-labelledby="sensor-card-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-paper text-accent-strong">
            <ThermometerIcon className="size-5" />
          </span>
          <div>
            <h3 id="sensor-card-title" className="text-base font-bold tracking-tight text-ink">
              Sensor ambiental
            </h3>
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-muted">
              Temperatura · humedad · presión
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="badge badge-neutral">Simulado</span>
          {running ? (
            <span className="badge badge-success">
              <span className="status-dot" data-tone="live" aria-hidden="true" />
              Publicando cada {intervalLabel}
            </span>
          ) : (
            <span className="badge badge-warm">En pausa</span>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.key} className="rounded-xl border border-line bg-paper p-3">
              <div className="flex items-center gap-1.5 text-muted">
                <Icon className="size-3.5 shrink-0" style={{ color: metric.color }} />
                <span className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.1em]">
                  {metric.label}
                </span>
              </div>
              <p className="mt-1.5 flex items-baseline gap-1">
                <span
                  className="text-[1.35rem] font-bold leading-none tracking-tight text-ink tabular-nums"
                  data-testid={metric.testId}
                >
                  {metric.value}
                </span>
                <span className="text-xs font-semibold text-muted">{metric.unit}</span>
              </p>
              <div className="mt-2" style={{ color: metric.color }}>
                <Sparkline values={metric.values} label={metric.ariaLabel} />
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-3.5 text-xs leading-relaxed text-muted">
        Publica tres mensajes JSON con QoS 0 y sin retain. La serie inicial es un histórico simulado
        de 24 puntos y se actualiza con cada tick.
      </p>
    </article>
  );
}
