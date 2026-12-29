import type { Metadata } from "next";
import Link from "next/link";

import { LiveDemoCard } from "@/components/home/live-demo-card";
import {
  ActivityIcon,
  ArrowRightIcon,
  BookIcon,
  CpuIcon,
  RadioIcon,
  ServerIcon,
  ShieldIcon,
  TerminalIcon,
} from "@/components/icons";
import { CodeBlock } from "@/components/ui/code-block";
import { staticPageMetadata } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";

const homeMetadata = staticPageMetadata({
  title: SITE_TAGLINE,
  description: SITE_DESCRIPTION,
  path: "/",
});

export const metadata: Metadata = {
  ...homeMetadata,
  title: { absolute: `${SITE_TAGLINE} · ${SITE_NAME}` },
};

const QUICK_START = `nvm use
npm ci
npm run dev

# http://localhost:3000`;

const exploreCards = [
  {
    href: "/consola",
    eyebrow: "Herramienta",
    title: "Consola MQTT",
    description:
      "Conecta, suscríbete con wildcards, publica JSON o texto, revisa el histórico y examina cada payload en JSON, texto o hex.",
    icon: TerminalIcon,
    bullets: [
      "QoS 0/1/2, retain y Last Will",
      "Broker demo local o WebSocket real",
      "Filtros, copia de payload y registro",
    ],
    action: "Abrir consola",
  },
  {
    href: "/dispositivos",
    eyebrow: "Simulador",
    title: "Dispositivos demo",
    description:
      "Un sensor ambiental y una luz inteligente publican telemetría y estado en el broker en memoria para ver el flujo completo.",
    icon: CpuIcon,
    bullets: [
      "Temperatura, humedad y presión en vivo",
      "Sparklines SVG sin librerías",
      "Comandos y estado con retain",
    ],
    action: "Ver dispositivos",
  },
  {
    href: "/guia",
    eyebrow: "Documentación",
    title: "Guía MQTT",
    description:
      "Una explicación práctica de MQTT 3.1.1 y 5.0, QoS, sesiones, Last Will, seguridad en el navegador y cómo reutilizar la plantilla.",
    icon: BookIcon,
    bullets: [
      "Conceptos con ejemplos y tablas",
      "Arquitectura de la plantilla",
      "Recetas y despliegue en Vercel",
    ],
    action: "Leer la guía",
  },
] as const;

const architectureCards = [
  {
    title: "Transporte desacoplado",
    text: "La interfaz habla con una interfaz MqttTransport común. Cambiar demo por un broker real no toca los componentes.",
    icon: RadioIcon,
  },
  {
    title: "Broker demo fiel",
    text: "Wildcards, QoS concedido, mensajes retenidos, reconexión y Last Will funcionan en memoria sin depender de la red.",
    icon: ServerIcon,
  },
  {
    title: "MQTT.js bajo demanda",
    text: "MQTT.js 5 se importa dinámicamente solo al conectar con un broker real, para no cargar el cliente en la primera visita.",
    icon: ActivityIcon,
  },
  {
    title: "Calidad verificada",
    text: "TypeScript estricto, Zod, pruebas unitarias y e2e con Playwright y axe-core en escritorio y móvil.",
    icon: ShieldIcon,
  },
] as const;

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="container-page relative grid gap-10 py-14 md:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-12">
          <div>
            <p className="eyebrow">Plantilla Next.js 16 + MQTT.js 5</p>
            <h1 className="text-balance mt-4 text-4xl font-bold leading-[1.04] tracking-[-0.035em] text-ink sm:text-5xl lg:text-[3.5rem]">
              Un laboratorio MQTT completo en tu navegador.
            </h1>
            <p className="text-pretty mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
              Explora MQTT con una consola real, un broker demo local con dispositivos simulados y
              una guía en español. Todo listo para reutilizar como plantilla en Vercel.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/consola" className="btn btn-primary">
                Abrir la consola
                <ArrowRightIcon className="size-4" />
              </Link>
              <Link href="/guia" className="btn btn-secondary">
                Leer la guía
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.72rem] text-muted">
              <li>Sin backend</li>
              <li>Demo sin red</li>
              <li>MQTT 3.1.1 y 5.0</li>
              <li>Tema claro y oscuro</li>
              <li>WCAG AA</li>
            </ul>
          </div>

          <LiveDemoCard />
        </div>
      </section>

      <section className="container-page py-16 md:py-20">
        <div className="max-w-2xl">
          <p className="eyebrow">Explora</p>
          <h2 className="mt-2 text-3xl font-bold tracking-[-0.025em] text-ink">
            Tres formas de entender MQTT
          </h2>
          <p className="mt-3 text-ink-soft">
            Empieza por la consola para publicar y suscribirte, usa los dispositivos para ver
            tráfico realista y consulta la guía cuando quieras profundizar.
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {exploreCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="panel group flex flex-col p-5 transition-transform hover:-translate-y-0.5 sm:p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="eyebrow">{card.eyebrow}</span>
                  <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-paper text-accent-strong">
                    <Icon className="size-5" />
                  </span>
                </div>
                <h3 className="mt-4 text-xl font-bold tracking-tight text-ink">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{card.description}</p>
                <ul className="mt-4 grid gap-1.5 text-sm text-ink-soft">
                  {card.bullets.map((bullet) => (
                    <li key={bullet} className="flex gap-2">
                      <span
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-accent"
                        aria-hidden="true"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong">
                  {card.action}
                  <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="border-y border-line bg-paper-deep">
        <div className="container-page py-16 md:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow">Bajo el capó</p>
            <h2 className="mt-2 text-3xl font-bold tracking-[-0.025em] text-ink">
              Una plantilla pensada para reutilizar
            </h2>
            <p className="mt-3 text-ink-soft">
              El núcleo MQTT está separado de la interfaz y cubierto por pruebas para que puedas
              sustituir la demo, cambiar la marca o adaptar los topics sin empezar de cero.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {architectureCards.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="panel-flat p-5">
                  <Icon className="size-5 text-accent-strong" />
                  <h3 className="mt-3 text-base font-bold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container-page py-16 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="eyebrow">Primeros pasos</p>
            <h2 className="mt-2 text-3xl font-bold tracking-[-0.025em] text-ink">
              De cero a tu primer mensaje en un minuto
            </h2>
            <p className="mt-3 text-ink-soft">
              No necesitas configurar nada para probar la demo: el broker en memoria y los
              dispositivos funcionan nada más arrancar. Copia{" "}
              <code className="code-inline">.env.example</code> a{" "}
              <code className="code-inline">.env.local</code> solo si quieres cambiar la URL
              canónica o la URI inicial del broker real.
            </p>
            <ol className="mt-6 grid gap-3 text-sm text-ink-soft">
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-xs font-bold text-accent-strong">
                  1
                </span>
                <span>Instala dependencias y arranca el servidor de desarrollo.</span>
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-xs font-bold text-accent-strong">
                  2
                </span>
                <span>
                  Abre <code className="code-inline">/consola</code>, pulsa «Conectar entorno demo»
                  y suscríbete a <code className="code-inline">mqtt-lab/&lt;sesión&gt;/sala/#</code>
                  .
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-xs font-bold text-accent-strong">
                  3
                </span>
                <span>
                  Publica un JSON o inicia los dispositivos simulados para ver llegar los mensajes.
                  Cuando quieras, cambia al broker real.
                </span>
              </li>
            </ol>
          </div>

          <div className="grid gap-4">
            <CodeBlock code={QUICK_START} title="terminal" />
            <div className="rounded-xl border border-line bg-surface p-4 text-sm text-ink-soft">
              <p className="font-semibold text-ink">Variables opcionales</p>
              <ul className="mt-2 grid gap-1.5">
                <li>
                  <code className="code-inline">NEXT_PUBLIC_SITE_URL</code> cambia la URL canónica y
                  las imágenes sociales.
                </li>
                <li>
                  <code className="code-inline">NEXT_PUBLIC_MQTT_URI</code> rellena la URL inicial
                  del formulario de broker real.
                </li>
              </ul>
              <p className="mt-2 text-xs text-muted">
                Ambas son públicas: nunca pongas secretos en variables{" "}
                <code className="code-inline">NEXT_PUBLIC_*</code>.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page pb-4">
        <div className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-6 sm:flex-row sm:items-center">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
            <ShieldIcon className="size-6" />
          </span>
          <div className="flex-1">
            <h2 className="text-lg font-bold tracking-tight text-ink">
              Seguridad primero: demo local por defecto
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Las credenciales de un cliente MQTT en el navegador son visibles para quien controle
              ese navegador. Esta plantilla no incluye contraseñas en variables públicas, no las
              guarda en el navegador y trae un modo demo sin red para aprender y probar sin exponer
              nada.
            </p>
          </div>
          <Link href="/guia#seguridad" className="btn btn-secondary shrink-0">
            Leer notas de seguridad
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
