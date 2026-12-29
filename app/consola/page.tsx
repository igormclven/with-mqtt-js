import { ConsoleWorkspace } from "@/components/mqtt/console-workspace";
import { staticPageMetadata } from "@/lib/seo";

export const metadata = staticPageMetadata({
  title: "Consola MQTT",
  description:
    "Conecta un broker MQTT real o el entorno demo local, suscríbete con wildcards, publica mensajes y examina el flujo en directo.",
  path: "/consola",
});

export default function ConsolaPage() {
  return (
    <div className="container-page py-10 md:py-14">
      <header className="max-w-3xl">
        <p className="eyebrow">Laboratorio</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-4xl">
          Consola MQTT
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-soft">
          Conecta el entorno demo local o un broker WebSocket real, prepara tus suscripciones con
          wildcards y publica mensajes con QoS y retain. Todo lo que ocurre en la sesión queda en el
          flujo de mensajes y en el registro de conexión.
        </p>
      </header>
      <div className="mt-8">
        <ConsoleWorkspace />
      </div>
    </div>
  );
}
