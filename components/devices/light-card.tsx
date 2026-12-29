import { LightbulbIcon } from "@/components/icons";
import type { LightState } from "@/lib/devices";

interface LightCardProps {
  light: LightState;
  disabled: boolean;
  onChange: (patch: Partial<LightState>) => void;
}

export function LightCard({ light, disabled, onChange }: LightCardProps) {
  return (
    <article className="panel p-5" aria-labelledby="light-card-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-paper text-accent-strong">
            <LightbulbIcon className="size-5" />
          </span>
          <div>
            <h3 id="light-card-title" className="text-base font-bold tracking-tight text-ink">
              Luz inteligente
            </h3>
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-muted">
              Comando · estado retenido
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="badge badge-neutral">Simulado</span>
          <span
            className={`badge ${light.on ? "badge-success" : "badge-neutral"}`}
            data-testid="light-status"
          >
            {light.on ? "Encendida" : "Apagada"}
          </span>
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex justify-center">
          <div
            className="flex size-28 items-center justify-center rounded-full border transition-all"
            style={{
              borderColor: light.on ? "var(--highlight)" : "var(--line)",
              background: light.on ? "var(--highlight-soft)" : "var(--paper)",
              color: light.on ? "var(--warning)" : "var(--muted)",
              boxShadow: light.on
                ? "0 0 38px color-mix(in srgb, var(--highlight) 35%, transparent)"
                : "none",
            }}
          >
            <LightbulbIcon className="size-11" />
          </div>
        </div>

        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={light.on}
              aria-label="Luz de la sala"
              data-testid="light-switch"
              disabled={disabled}
              onClick={() => onChange({ on: !light.on })}
              className="inline-flex items-center gap-2.5 text-sm font-semibold text-ink disabled:opacity-60"
            >
              <span
                className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors"
                style={{
                  background: light.on ? "var(--accent)" : "var(--surface-strong)",
                  borderColor: light.on ? "var(--accent)" : "var(--line-strong)",
                }}
                aria-hidden="true"
              >
                <span
                  className="inline-block size-5 rounded-full bg-white shadow-sm transition-transform"
                  style={{
                    transform: light.on ? "translateX(1.35rem)" : "translateX(0.2rem)",
                  }}
                />
              </span>
              <span>{light.on ? "Encendida" : "Apagada"}</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="field-label" htmlFor="light-brightness">
                Brillo
              </label>
              <output
                htmlFor="light-brightness"
                className="font-mono text-xs text-ink-soft"
                data-testid="light-brightness-value"
              >
                {light.brightness}%
              </output>
            </div>
            <input
              id="light-brightness"
              type="range"
              min={0}
              max={100}
              step={5}
              value={light.brightness}
              disabled={disabled || !light.on}
              onChange={(event) => onChange({ brightness: Number(event.target.value) })}
              className="mt-2 w-full accent-[var(--accent)] disabled:opacity-50"
            />
            <p className="field-hint">
              El comando se publica en <code className="code-inline">luz/set</code> (QoS 1) y el
              estado en <code className="code-inline">luz/estado</code> (QoS 1, retain).
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-line bg-paper px-3 py-2.5">
        <p className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-muted">
          Último estado publicado
        </p>
        <pre className="code-pre mt-1.5" data-testid="light-state-payload">
          {JSON.stringify({ on: light.on, brightness: light.brightness }, null, 2)}
        </pre>
      </div>
    </article>
  );
}
