import { DevicesWorkspace } from "@/components/devices/devices-workspace";
import { staticPageMetadata } from "@/lib/seo";

export const metadata = staticPageMetadata({
  title: "Dispositivos simulados",
  description:
    "Sensor ambiental y luz inteligente simulados que publican telemetría y estado en el broker MQTT demo local.",
  path: "/dispositivos",
});

export default function DispositivosPage() {
  return (
    <div className="container-page py-10 md:py-14">
      <header className="max-w-3xl">
        <p className="eyebrow">Simulador</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-4xl">
          Dispositivos simulados
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-soft">
          Dos clientes virtuales publican telemetría y estado en el broker en memoria del entorno
          demo. Inicia la simulación, observa las gráficas y suscríbete al prefijo para ver los
          mensajes en la consola.
        </p>
      </header>
      <div className="mt-8">
        <DevicesWorkspace />
      </div>
    </div>
  );
}
