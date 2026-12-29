import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Página no encontrada",
  description: "La ruta solicitada no existe en MQTT Lab.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-24 text-center">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-3 text-4xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
        Este topic no existe
      </h1>
      <p className="mt-4 max-w-md text-ink-soft">
        La ruta que buscas no está publicada. Vuelve al inicio o abre la consola para seguir
        explorando MQTT.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">
          Volver al inicio
        </Link>
        <Link href="/consola" className="btn btn-secondary">
          Abrir la consola
        </Link>
      </div>
    </div>
  );
}
