import Link from "next/link";

import { ArrowRightIcon, BookIcon, RadioIcon, ShieldIcon } from "@/components/icons";
import { CodeBlock } from "@/components/ui/code-block";
import { staticPageMetadata } from "@/lib/seo";

export const metadata = staticPageMetadata({
  title: "Guía MQTT",
  description:
    "Conceptos de MQTT, QoS, retain, wildcards, Last Will, seguridad en el navegador y cómo reutilizar la plantilla MQTT Lab.",
  path: "/guia",
});

const TOC = [
  { href: "#que-es-mqtt", label: "¿Qué es MQTT?" },
  { href: "#topics-y-wildcards", label: "Topics y wildcards" },
  { href: "#qos-y-retain", label: "QoS y retain" },
  { href: "#sesion-will", label: "Sesión, reconexión y Last Will" },
  { href: "#versiones", label: "MQTT 3.1.1 frente a 5.0" },
  { href: "#seguridad", label: "Seguridad en el navegador" },
  { href: "#arquitectura", label: "Arquitectura de la plantilla" },
  { href: "#reutilizar", label: "Cómo reutilizarla" },
  { href: "#scripts", label: "Scripts y pruebas" },
  { href: "#despliegue", label: "Despliegue en Vercel" },
] as const;

const PROVIDER_SNIPPET = `// app/layout.tsx
import { MqttProvider } from "@/components/mqtt/mqtt-provider";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MqttProvider>{children}</MqttProvider>;
}`;

const HOOK_SNIPPET = `"use client";

import { useMqtt } from "@/components/mqtt/mqtt-provider";
import { encodeUtf8 } from "@/lib/mqtt/payload";

export function BotonDemo() {
  const { status, connectDemo, subscribe, publish } = useMqtt();

  async function probar() {
    await connectDemo();
    await subscribe("mqtt-lab/demo/#", 0);
    await publish({
      topic: "mqtt-lab/demo/eco",
      payload: encodeUtf8(JSON.stringify({ hola: "mundo" })),
      qos: 0,
      retain: false,
    });
  }

  return (
    <button type="button" onClick={() => void probar()}>
      Probar demo
    </button>
  );
}`;

const TRANSPORT_SNIPPET = `export interface MqttTransport {
  on<K extends keyof TransportEventMap>(
    event: K,
    listener: TransportListener<K>,
  ): () => void;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(filter: string, qos: QoS): Promise<SubscribeResult>;
  unsubscribe(filter: string): Promise<void>;
  publish(input: PublishInput): Promise<void>;
}`;

const REAL_TRANSPORT_SNIPPET =
  `// MqttJsTransport carga MQTT.js solo cuando se necesita
const module = await this.loadMqtt(); // () => import("mqtt")
const client = module.connect(this.config.url, options);

// En el navegador, MQTT.js usa su build para WebSocket (ws/wss)` + "\n";

const ENV_SNIPPET = `# .env.local
NEXT_PUBLIC_SITE_URL="https://with-mqtt-js-two.vercel.app"
NEXT_PUBLIC_MQTT_URI="wss://test.mosquitto.org:8081/mqtt"`;

const TOPIC_EXAMPLES = [
  {
    filter: "casa/salon/temperatura",
    topic: "casa/salon/temperatura",
    matches: "Sí",
    why: "Coincidencia exacta.",
  },
  {
    filter: "casa/+/temperatura",
    topic: "casa/salon/temperatura",
    matches: "Sí",
    why: "+ ocupa el nivel «salon».",
  },
  {
    filter: "casa/+/temperatura",
    topic: "casa/planta/salon/temperatura",
    matches: "No",
    why: "+ solo cubre un nivel.",
  },
  {
    filter: "casa/salon/#",
    topic: "casa/salon",
    matches: "Sí",
    why: "# también casa con el nivel padre y con niveles vacíos.",
  },
  {
    filter: "casa/#/temperatura",
    topic: "casa/salon/temperatura",
    matches: "Inválido",
    why: "# solo puede ir al final.",
  },
  {
    filter: "#",
    topic: "$SYS/broker/uptime",
    matches: "No",
    why: "Los comodines iniciales no casan con topics que empiezan por $.",
  },
] as const;

export default function GuiaPage() {
  return (
    <div className="container-page py-10 md:py-14">
      <header className="max-w-3xl">
        <p className="eyebrow">Documentación</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-4xl">
          Guía MQTT de MQTT Lab
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-soft">
          Todo lo necesario para entender qué hace la plantilla, qué muestra la demo y cómo
          adaptarla a tu propio broker o producto. Si prefieres experimentar primero, abre la{" "}
          <Link
            href="/consola"
            className="font-semibold text-accent-strong underline underline-offset-4"
          >
            consola
          </Link>{" "}
          y vuelve después.
        </p>
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-12">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav aria-label="Índice de la guía" className="panel-flat p-4 lg:p-3">
            <p className="flex items-center gap-2 font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted">
              <BookIcon className="size-3.5" />
              Contenido
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5 lg:grid">
              {TOC.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="block rounded-lg px-2.5 py-1.5 text-sm text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="guide-prose min-w-0 max-w-3xl">
          <section id="que-es-mqtt" aria-labelledby="que-es-mqtt-title">
            <h2 id="que-es-mqtt-title">¿Qué es MQTT?</h2>
            <p>
              MQTT es un protocolo de mensajería ligero basado en publicación y suscripción. En
              lugar de que un cliente pregunte directamente a otro, ambos hablan con un
              intermediario llamado <strong>broker</strong>:
            </p>
            <ul>
              <li>
                Un <strong>publicador</strong> envía un mensaje a un <em>topic</em>, por ejemplo{" "}
                <code>casa/salon/temperatura</code>.
              </li>
              <li>
                El <strong>broker</strong> lo reenvía a todos los clientes que tengan una
                suscripción que coincida con ese topic.
              </li>
              <li>
                Un <strong>suscriptor</strong> recibe el mensaje sin conocer la identidad del
                publicador.
              </li>
            </ul>
            <div className="not-prose my-5 grid gap-3 sm:grid-cols-3">
              <div className="panel-flat p-4">
                <RadioIcon className="size-5 text-accent-strong" />
                <p className="mt-2 text-sm font-bold text-ink">Publicador</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Envía datos a un topic concreto. No sabe quién escucha.
                </p>
              </div>
              <div className="panel-flat p-4">
                <span className="flex size-5 items-center justify-center rounded-full bg-accent-soft font-mono text-[0.65rem] font-bold text-accent-strong">
                  B
                </span>
                <p className="mt-2 text-sm font-bold text-ink">Broker</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Enruta mensajes, conserva retenidos y gestiona sesiones.
                </p>
              </div>
              <div className="panel-flat p-4">
                <BookIcon className="size-5 text-accent-strong" />
                <p className="mt-2 text-sm font-bold text-ink">Suscriptor</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Se suscribe a un filtro y recibe todos los mensajes que casan.
                </p>
              </div>
            </div>
            <p>
              En esta plantilla el cliente MQTT vive en el navegador. En modo demo habla con un{" "}
              <code>DemoBroker</code> en memoria; en modo real habla con un broker accesible por
              WebSocket (<code>ws://</code> o <code>wss://</code>).
            </p>
          </section>

          <section id="topics-y-wildcards" aria-labelledby="topics-title">
            <h2 id="topics-title">Topics y wildcards</h2>
            <p>
              Un topic es una cadena separada por barras que representa una jerarquía. Al publicar
              no se permiten comodines; al suscribirse sí:
            </p>
            <ul>
              <li>
                <code>+</code> coincide con <strong>un solo nivel</strong>, sea cual sea su
                contenido.
              </li>
              <li>
                <code>#</code> coincide con <strong>cero o más niveles</strong> y solo puede
                aparecer como último nivel del filtro.
              </li>
              <li>
                Los filtros que empiezan por <code>+</code> o <code>#</code> no casan con topics del
                sistema que empiezan por <code>$</code>, como <code>$SYS/...</code>.
              </li>
            </ul>
            <section
              className="table-wrap not-prose my-5"
              aria-label="Ejemplos de filtros y comodines"
              tabIndex={0}
            >
              <table className="table-base">
                <thead>
                  <tr>
                    <th scope="col">Filtro</th>
                    <th scope="col">Topic</th>
                    <th scope="col">¿Coincide?</th>
                    <th scope="col">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {TOPIC_EXAMPLES.map((example) => (
                    <tr key={`${example.filter}-${example.topic}`}>
                      <td>
                        <code className="break-all">{example.filter}</code>
                      </td>
                      <td>
                        <code className="break-all">{example.topic}</code>
                      </td>
                      <td className="whitespace-nowrap font-semibold">{example.matches}</td>
                      <td>{example.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <p>
              La consola valida el filtro antes de guardarlo y la demo aplica exactamente estas
              reglas, incluidas las de topics <code>$</code>. Puedes probarlo en{" "}
              <Link href="/consola">/consola</Link> suscribiéndote a{" "}
              <code>mqtt-lab/&lt;sesión&gt;/sala/#</code> y publicando en un topic hijo.
            </p>
          </section>

          <section id="qos-y-retain" aria-labelledby="qos-title">
            <h2 id="qos-title">QoS y retain</h2>
            <p>
              <strong>QoS</strong> define la garantía de entrega entre cliente y broker:
            </p>
            <section className="table-wrap not-prose my-5" aria-label="Niveles de QoS" tabIndex={0}>
              <table className="table-base">
                <thead>
                  <tr>
                    <th scope="col">Nivel</th>
                    <th scope="col">Garantía</th>
                    <th scope="col">Coste</th>
                    <th scope="col">Uso típico</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="whitespace-nowrap font-semibold">QoS 0</td>
                    <td>Como mucho una vez; puede perderse.</td>
                    <td>Mínimo, sin confirmación.</td>
                    <td>Telemetría frecuente que se refresca pronto.</td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap font-semibold">QoS 1</td>
                    <td>Al menos una vez; puede duplicarse.</td>
                    <td>Un PUBACK por mensaje.</td>
                    <td>Comandos y estados que no deben perderse.</td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap font-semibold">QoS 2</td>
                    <td>Exactamente una vez.</td>
                    <td>Mayor intercambio de paquetes.</td>
                    <td>Operaciones críticas donde duplicar es costoso.</td>
                  </tr>
                </tbody>
              </table>
            </section>
            <p>
              El QoS efectivo de una entrega es el mínimo entre el QoS de publicación y el QoS
              concedido a la suscripción. En el modo demo el intercambio de paquetes se simula en
              memoria: sirve para entender la semántica, no para medir fiabilidad de red.
            </p>
            <p>
              <strong>Retain</strong> hace que el broker guarde el último mensaje de un topic y lo
              entregue inmediatamente a cualquier nueva suscripción que coincida. Al publicar de
              nuevo con
              <code>retain</code> se sustituye; si publicas un payload vacío con <code>retain</code>
              , se elimina el mensaje retenido. En la demo, el estado de la luz inteligente usa
              retain; la telemetría del sensor no.
            </p>
          </section>

          <section id="sesion-will" aria-labelledby="sesion-title">
            <h2 id="sesion-title">Sesión, reconexión y Last Will</h2>
            <ul>
              <li>
                <strong>Sesión limpia (clean session / clean start):</strong> con el valor activado,
                el broker descarta el estado de la sesión anterior al desconectar. Desactívala solo
                si tu broker guarda suscripciones y mensajes encolados entre conexiones.
              </li>
              <li>
                <strong>Keepalive:</strong> intervalo en segundos para los latidos del cliente. Si
                el broker deja de recibir tráfico durante ese tiempo, considera la conexión perdida.
              </li>
              <li>
                <strong>Reconexión:</strong> MQTT.js reintenta automáticamente si{" "}
                <code>reconnectPeriod</code> es mayor que 0. En la consola verás el estado
                «Reconectando…» y los intentos en el registro.
              </li>
              <li>
                <strong>Last Will (testamento):</strong> mensaje que el broker publica si la
                conexión se corta sin un paquete DISCONNECT ordenado. Se configura en «Opciones
                avanzadas» al conectar.
              </li>
            </ul>
            <p>
              Para verlo en la demo: activa un Last Will en el panel de conexión, suscríbete a su
              topic, conecta el entorno demo y pulsa <strong>Simular corte</strong>. La conexión
              pasa a «Reconectando…», el testamento se publica y la suscripción se restaura al
              reconectar. Un botón «Desconectar» normal no publica el testamento.
            </p>
          </section>

          <section id="versiones" aria-labelledby="versiones-title">
            <h2 id="versiones-title">MQTT 3.1.1 frente a 5.0</h2>
            <p>
              La plantilla permite elegir la versión en el formulario del broker real y usa{" "}
              <strong>MQTT 5.0</strong> por defecto. MQTT 3.1.1 es el estándar más extendido y
              compatible; MQTT 5 añade códigos de razón, propiedades de usuario, mensajes de error
              más claros, suscripciones compartidas y otras mejoras.
            </p>
            <p>
              Si un broker antiguo rechaza la conexión con MQTT 5, cambia el selector a 3.1.1. El
              modo demo no negocia paquetes reales: usa un modelo común para practicar
              suscripciones, retención y reconexión.
            </p>
          </section>

          <section id="seguridad" aria-labelledby="seguridad-title">
            <h2 id="seguridad-title">Seguridad en el navegador</h2>
            <div className="not-prose my-5 flex gap-3 rounded-xl border border-line bg-surface p-4">
              <ShieldIcon className="mt-0.5 size-5 shrink-0 text-accent-strong" />
              <div className="text-sm leading-relaxed text-ink-soft">
                <p className="font-semibold text-ink">
                  Cualquier credencial que llegue al navegador es visible para quien controle ese
                  navegador.
                </p>
                <p className="mt-1">
                  No uses contraseñas de producción para conectar directamente desde el cliente.
                  Prefiere brokers con ACL por topic, usuarios efímeros o tokens de corta duración.
                </p>
              </div>
            </div>
            <ul>
              <li>
                Usa siempre <code>wss://</code> en producción. <code>ws://</code> solo tiene sentido
                en desarrollo local.
              </li>
              <li>
                No pongas secretos en variables <code>NEXT_PUBLIC_*</code>: Next.js las incrusta en
                el JavaScript del cliente.
              </li>
              <li>
                Esta plantilla no acepta contraseña por variable de entorno. La contraseña se
                escribe en el formulario, vive solo en memoria y se envía al cliente MQTT de esa
                pestaña; nunca se guarda en <code>localStorage</code> ni en el registro de conexión.
              </li>
              <li>
                El broker público <code>test.mosquitto.org</code> es compartido y sin garantías. No
                publiques información sensible, usa topics únicos y limpia los mensajes retenidos
                que crees (publicando un payload vacío con retain).
              </li>
              <li>
                El modo demo no abre conexiones de red: es el entorno recomendado para aprender y
                para las pruebas automáticas.
              </li>
            </ul>
            <p>
              ¿Por qué no hay un proxy con credenciales privadas en el servidor? Porque una conexión
              MQTT persistente encaja mal con funciones serverless de Vercel. Un backend propio con
              un broker o un puente MQTT/WebSocket sería la opción si necesitas ocultar credenciales
              de verdad.
            </p>
          </section>

          <section id="arquitectura" aria-labelledby="arquitectura-title">
            <h2 id="arquitectura-title">Arquitectura de la plantilla</h2>
            <p>
              El núcleo MQTT está en <code>lib/mqtt</code> y no depende de React. La interfaz
              consume un proveedor de estado en <code>components/mqtt/mqtt-provider.tsx</code>.
            </p>
            <ul>
              <li>
                <code>lib/mqtt/topics.ts</code>: validación de topics y filtros y coincidencia con
                wildcards.
              </li>
              <li>
                <code>lib/mqtt/payload.ts</code>: codificación UTF-8, detección de JSON, volcado
                hexadecimal y límites de tamaño.
              </li>
              <li>
                <code>lib/mqtt/demo-broker.ts</code> y <code>demo-transport.ts</code>: broker en
                memoria, clientes, retenidos, QoS concedido y reconexión simulada.
              </li>
              <li>
                <code>lib/mqtt/mqtt-transport.ts</code>: adaptador de MQTT.js 5 con importación
                dinámica y mapeo de eventos.
              </li>
              <li>
                <code>lib/mqtt/schemas.ts</code>: validación con Zod de conexión, Last Will,
                suscripciones, publicación y preferencias.
              </li>
              <li>
                <code>lib/mqtt/prefs.ts</code>: persistencia versionada sin contraseñas.
              </li>
            </ul>
            <CodeBlock
              code={TRANSPORT_SNIPPET}
              title="lib/mqtt/types.ts"
              className="not-prose my-5"
            />
            <p>
              Ambos transportes implementan la misma interfaz. El proveedor se encarga de la máquina
              de estados, las suscripciones guardadas, el historial, las estadísticas y los
              dispositivos simulados.
            </p>
            <CodeBlock
              code={REAL_TRANSPORT_SNIPPET}
              title="lib/mqtt/mqtt-transport.ts"
              className="not-prose my-5"
            />
            <p>
              La demo usa un <code>DemoBroker</code> con clientes registrados. Los dispositivos
              simulados son clientes virtuales: publican en el broker y solo llegan a la consola si
              el cliente de la interfaz está suscrito. Así se comporta un broker real y se evita que
              la telemetría aparezca como si la hubieras publicado tú.
            </p>
          </section>

          <section id="reutilizar" aria-labelledby="reutilizar-title">
            <h2 id="reutilizar-title">Cómo reutilizar la plantilla</h2>
            <p>
              Copia el repositorio, cambia el nombre en <code>package.json</code> y envuelve tu
              aplicación con el proveedor. El proveedor es un componente cliente; puedes colocarlo
              en el layout raíz para que la conexión y el historial sobrevivan a la navegación entre
              rutas.
            </p>
            <CodeBlock code={PROVIDER_SNIPPET} title="app/layout.tsx" className="not-prose my-5" />
            <p>
              Desde cualquier componente cliente puedes usar el hook <code>useMqtt()</code>.
              Conecta, suscribe y publica con la API tipada:
            </p>
            <CodeBlock
              code={HOOK_SNIPPET}
              title="components/boton-demo.tsx"
              className="not-prose my-5"
            />
            <p>
              La API principal de <code>useMqtt()</code> incluye <code>status</code>,{" "}
              <code>error</code>, <code>mode</code>, <code>subscriptions</code>,{" "}
              <code>messages</code>, <code>stats</code>, <code>logs</code>,{" "}
              <code>connectDemo()</code>, <code>connectReal(config)</code>,{" "}
              <code>disconnect()</code>, <code>subscribe(filter, qos)</code>,{" "}
              <code>unsubscribe(filter)</code>, <code>publish(input)</code>,{" "}
              <code>clearMessages()</code> y las acciones del simulador.
            </p>
            <p>
              Para cambiar la identidad edita <code>lib/site.ts</code> y el título en{" "}
              <code>app/layout.tsx</code>. Para adaptar los dispositivos, modifica{" "}
              <code>lib/devices.ts</code> y las tarjetas de <code>components/devices</code>. Si
              quieres conservar el núcleo pero cambiar la demo, sustituye los topics y componentes
              manteniendo <code>MqttProvider</code>.
            </p>
            <p>Variables de entorno opcionales:</p>
            <CodeBlock code={ENV_SNIPPET} title=".env.local" className="not-prose my-5" />
          </section>

          <section id="scripts" aria-labelledby="scripts-title">
            <h2 id="scripts-title">Scripts y pruebas</h2>
            <section
              className="table-wrap not-prose my-5"
              aria-label="Scripts disponibles"
              tabIndex={0}
            >
              <table className="table-base">
                <thead>
                  <tr>
                    <th scope="col">Comando</th>
                    <th scope="col">Qué hace</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <code>npm run dev</code>
                    </td>
                    <td>Servidor de desarrollo con Turbopack.</td>
                  </tr>
                  <tr>
                    <td>
                      <code>npm run check</code>
                    </td>
                    <td>Formato, oxlint, tipos, pruebas unitarias y build de producción.</td>
                  </tr>
                  <tr>
                    <td>
                      <code>npm run test</code>
                    </td>
                    <td>Vitest con pruebas de dominio y componentes.</td>
                  </tr>
                  <tr>
                    <td>
                      <code>npm run test:e2e</code>
                    </td>
                    <td>Playwright en escritorio y móvil contra el build de producción.</td>
                  </tr>
                  <tr>
                    <td>
                      <code>npm run audit</code>
                    </td>
                    <td>Auditoría de dependencias con npm.</td>
                  </tr>
                </tbody>
              </table>
            </section>
            <p>
              Las pruebas e2e usan siempre el entorno demo, nunca el broker público, para que sean
              deterministas. La prueba contra un broker real se hace de forma manual o controlada
              desde la consola.
            </p>
          </section>

          <section id="despliegue" aria-labelledby="despliegue-title">
            <h2 id="despliegue-title">Despliegue en Vercel</h2>
            <p>
              La aplicación es completamente estática en el servidor: la conexión MQTT ocurre en el
              navegador, así que no necesita funciones serverless ni un backend propio. Vercel
              detecta Next.js y ejecuta <code>npm run build</code>.
            </p>
            <ul>
              <li>
                No hay <code>.github/workflows/ci.yml</code>: el build y el despliegue los gestiona
                Vercel.
              </li>
              <li>
                Define <code>NEXT_PUBLIC_SITE_URL</code> si usas un dominio propio, y{" "}
                <code>NEXT_PUBLIC_MQTT_URI</code> si quieres otra URL inicial para el formulario
                real.
              </li>
              <li>
                No configures contraseñas MQTT en variables públicas. Si tu caso necesita secretos,
                añade un backend o un puente propio.
              </li>
              <li>
                Comprueba <code>/og</code>, <code>/robots.txt</code>, <code>/sitemap.xml</code> y{" "}
                <code>/manifest.webmanifest</code> tras el despliegue.
              </li>
            </ul>
            <div className="not-prose mt-6 flex flex-wrap gap-3">
              <Link href="/consola" className="btn btn-primary">
                Probar la consola
                <ArrowRightIcon className="size-4" />
              </Link>
              <Link href="/dispositivos" className="btn btn-secondary">
                Ver dispositivos
              </Link>
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
