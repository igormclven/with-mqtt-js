# MQTT Lab · with-mqtt-js

Laboratorio MQTT en español construido con Next.js 16 y MQTT.js 5. Incluye una consola completa, un broker demo en memoria, dispositivos simulados y una guía práctica para aprender y reutilizar la plantilla.

Sitio de producción: [https://with-mqtt-js-two.vercel.app](https://with-mqtt-js-two.vercel.app)

## Stack

| Tecnología     | Versión          | Uso                                                                   |
| -------------- | ---------------- | --------------------------------------------------------------------- |
| Node.js        | 26               | Entorno de desarrollo y build (`26.15.1` en `.nvmrc`)                 |
| Next.js        | 16.5.3           | App Router, Turbopack y rutas tipadas                                 |
| React          | 19.3.1           | Interfaz y proveedor de estado                                        |
| TypeScript     | 7.1.2            | Tipado estricto con `noUncheckedIndexedAccess`                        |
| MQTT.js        | 5.18.1           | Cliente MQTT en el navegador, cargado dinámicamente                   |
| Tailwind CSS   | 4.3.5            | Diseño propio con tokens CSS y tema claro/oscuro/sistema              |
| Zod            | 4.6.7            | Validación de conexión, topics, Last Will, publicación y preferencias |
| Oxlint / Oxfmt | 1.100.0 / 0.85.0 | Lint y formato                                                        |
| Vitest         | 5.1.2            | Pruebas unitarias y de componentes con Testing Library                |
| Playwright     | 1.66.1           | Pruebas e2e en escritorio y móvil con axe-core                        |

## Funcionalidades

### Rutas

- **`/`** — portada con demo en directo, accesos a las herramientas, arquitectura de la plantilla, primeros pasos y notas de seguridad.
- **`/consola`** — consola MQTT:
  - conexión en modo **Demo local** o **Broker real**;
  - formulario real con URL WebSocket, clientId, usuario, contraseña, MQTT 3.1.1/5.0, clean session, keepalive, reconexión, timeout y Last Will en opciones avanzadas;
  - suscripciones múltiples con validación de wildcards `+` y `#`, QoS 0/1/2 y estado de concesión;
  - publicación de texto o JSON con QoS, retain, contador de bytes y validación de tamaño;
  - flujo en vivo con filtros por texto y dirección, inspector de payload en JSON, texto y hexadecimal, copia al portapapeles, estadísticas y límite de 300 mensajes;
  - registro de eventos de conexión.
- **`/dispositivos`** — simulador disponible en modo demo:
  - sensor ambiental con temperatura, humedad y presión, sparklines SVG propias y datos deterministas;
  - luz inteligente con estado, brillo, comando y estado retenido;
  - suscripción rápida a todo el prefijo de la sesión;
  - los dispositivos son clientes virtuales del broker demo: su telemetría solo llega a la consola si el cliente está suscrito.
- **`/guia`** — documentación integrada sobre MQTT, QoS, retain, wildcards, Last Will, versiones del protocolo, seguridad, arquitectura, reutilización, scripts y despliegue.

### Otros detalles

- Tema claro, oscuro y sistema sin parpadeo, persistido en `mqtt-lab:theme`.
- Preferencias versionadas en `mqtt-lab:prefs:v1`; la contraseña nunca se persiste.
- Diseño responsive, foco visible, regiones desplazables accesibles, `prefers-reduced-motion` y contraste WCAG AA.
- SEO técnico: canonical, Open Graph 1200 × 630, Twitter Card, `robots.txt`, `sitemap.xml`, manifest, icono SVG y 404 propia.
- Cabeceras de seguridad (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) y sin `X-Powered-By`.
- Fuentes locales Instrument Sans y JetBrains Mono con licencias SIL OFL.

## Puesta en marcha

Requisitos: Node.js 26 y npm 12.

```bash
nvm use
npm ci
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). No hace falta configurar ninguna variable de entorno para usar el modo demo.

## Variables de entorno

Copia `.env.example` a `.env.local` solo si quieres cambiar los valores por defecto:

| Variable               | Obligatoria | Descripción                                                                                  |
| ---------------------- | ----------- | -------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | No          | URL canónica del sitio. Por defecto `https://with-mqtt-js-two.vercel.app`.                   |
| `NEXT_PUBLIC_MQTT_URI` | No          | URL inicial del formulario de broker real. Por defecto `wss://test.mosquitto.org:8081/mqtt`. |

Ambas variables son públicas: Next.js las incrusta en el JavaScript del cliente. Nunca pongas secretos en variables `NEXT_PUBLIC_*`.

Respecto a la versión de 2022, se han eliminado `NEXT_PUBLIC_MQTT_CLIENTID`, `NEXT_PUBLIC_MQTT_USERNAME` y `NEXT_PUBLIC_MQTT_PASSWORD`. El identificador de cliente se genera en el navegador y se puede editar o regenerar en la consola; usuario y contraseña se escriben en el formulario y la contraseña solo vive en memoria.

## Modos de conexión

### Demo local (por defecto)

Un `DemoBroker` en memoria implementa:

- coincidencia de topics con wildcards `+` y `#`, incluida la regla de que los comodines iniciales no casan con topics `$`;
- QoS concedido como mínimo entre publicación y suscripción;
- mensajes retenidos, incluido el borrado con payload vacío y retain;
- entrega en vivo a todos los clientes suscritos, con loopback al publicador;
- Last Will y reconexión simulados;
- clientes virtuales para los dispositivos simulados.

El QoS y la red se simulan; las reglas de topics, retención, QoS concedido y sesión sí se aplican. Los datos no salen del navegador y no se abre ninguna conexión de red.

### Broker real

El adaptador `MqttJsTransport` importa MQTT.js 5 de forma dinámica solo al conectar (`import("mqtt")`) y usa su build de navegador sobre `ws://` o `wss://`.

Opciones del formulario:

- versión de protocolo MQTT 5.0 (por defecto) o MQTT 3.1.1;
- sesión limpia, keepalive, periodo de reconexión y timeout;
- Last Will opcional;
- credenciales opcionales que se mantienen solo en memoria.

La URL sugerida por defecto es `wss://test.mosquitto.org:8081/mqtt`. Los brokers públicos son compartidos, no tienen garantías y algunos desactivan los mensajes retenidos o limitan el tráfico; si `test.mosquitto.org` no responde desde tu red, prueba otro broker WSS (por ejemplo `wss://broker.emqx.io:8084/mqtt`) o levanta uno propio. Para producción usa tu propio broker con ACL por topic y usuarios o tokens de corta duración.

### Seguridad

Cualquier credencial que use un cliente MQTT en el navegador es visible para quien controle ese navegador. Esta plantilla:

- no acepta contraseñas por variables de entorno;
- no guarda la contraseña en `localStorage`, en la URL ni en el registro de conexión;
- usa la demo local por defecto;
- recomienda `wss://` y credenciales efímeras o ACL en el broker.

No se incluye un proxy MQTT en servidor porque las conexiones persistentes encajan mal con funciones serverless de Vercel. Si necesitas ocultar credenciales, añade un backend propio o un puente MQTT/WebSocket.

## Scripts

| Comando                | Descripción                                                     |
| ---------------------- | --------------------------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo con Turbopack                            |
| `npm run build`        | Build de producción                                             |
| `npm run start`        | Servidor de producción                                          |
| `npm run lint`         | Oxlint                                                          |
| `npm run format`       | Oxfmt en modo escritura                                         |
| `npm run format:check` | Comprobación de formato                                         |
| `npm run typecheck`    | `next typegen` y TypeScript en modo estricto                    |
| `npm test`             | Vitest (unitarias y componentes)                                |
| `npm run test:e2e`     | Playwright contra `next build` + `next start` en el puerto 3210 |
| `npm run audit`        | `npm audit --audit-level=moderate`                              |
| `npm run check`        | Formato, lint, tipos, pruebas y build                           |

## Arquitectura

```text
app/
  layout.tsx              Proveedor MQTT, cabecera, pie y metadatos globales
  page.tsx                Portada
  consola/page.tsx        Consola MQTT
  dispositivos/page.tsx   Dispositivos simulados
  guia/page.tsx           Guía integrada
  og/route.tsx            Imagen Open Graph dinámica
  robots.ts, sitemap.ts, manifest.ts, not-found.tsx
components/
  layout/                 Cabecera, pie, marca, estado de conexión, tema
  mqtt/                   Proveedor, paneles de consola y registro
  devices/                Tarjetas de sensor y luz, sparkline, workspace
  home/                   Tarjeta de demo en directo
  ui/                     Botón de copiar y bloque de código
lib/
  mqtt/
    types.ts              Contratos de conexión, transporte, mensajes y QoS
    schemas.ts            Esquemas Zod y parseo de URL del broker
    topics.ts             Validación y coincidencia de topics/filtros
    payload.ts            UTF-8, snapshots, JSON, hex y tamaños
    demo-broker.ts        Broker en memoria con clientes y retenidos
    demo-transport.ts     Transporte demo, reconexión y Last Will simulados
    mqtt-transport.ts     Adaptador de MQTT.js 5 con importación dinámica
    config.ts             Valores por defecto y generación de clientId
    prefs.ts              Persistencia versionada sin secretos
  devices.ts              Topics, series deterministas y payloads de dispositivos
  site.ts, seo.ts         Identidad, URL canónica y metadatos
  theme.ts                Script de inicialización y persistencia del tema
tests/                    Vitest (dominio y componentes)
e2e/                      Playwright + axe-core
```

### Flujo de estado

`MqttProvider` vive en el layout raíz y conserva la conexión, las suscripciones, los mensajes y la simulación al navegar entre rutas con enlaces de Next.js. La interfaz usa `useMqtt()` y no conoce MQTT.js: solo habla con la interfaz `MqttTransport`, que implementan `DemoTransport` y `MqttJsTransport`.

- `connectDemo()` valida el clientId y el Last Will, crea un `DemoTransport` y aplica las suscripciones guardadas.
- `connectReal(config)` valida con Zod, sanea las preferencias sin contraseña y conecta con `MqttJsTransport`.
- Las suscripciones se pueden preparar sin conexión; se aplican automáticamente al conectar.
- `publish()` valida topic y tamaño, registra el mensaje saliente y actualiza estadísticas; los entrantes llegan por eventos del transporte.
- Los dispositivos publican con `DemoBroker.publishVirtual` y los cambios de luz se publican con QoS 1 en `luz/set` y `luz/estado` (retain).
- Al desconectar se conservan las suscripciones guardadas y se pausan los dispositivos; los mensajes se limpian al iniciar una nueva conexión.

### Reutilizar la plantilla

Envuelve tu aplicación con `MqttProvider` y consume `useMqtt()`. La API principal incluye `status`, `error`, `mode`, `subscriptions`, `messages`, `stats`, `logs`, `connectDemo()`, `connectReal(config)`, `disconnect()`, `subscribe(filter, qos)`, `unsubscribe(filter)`, `publish(input)`, `clearMessages()` y las acciones de simulación. Consulta ejemplos completos en `/guia#reutilizar`.

## Pruebas y verificación

```bash
npm run check
npm run test:e2e
npm run audit
```

- **Vitest:** 82 pruebas unitarias y de componentes.
  - topics, wildcards y regla `$`;
  - payloads, JSON, hex, límites y snapshots;
  - esquemas Zod y preferencias sin contraseña;
  - broker demo, transporte demo con Last Will y reconexión simulada;
  - adaptador real con MQTT.js simulado (eventos, reconexión, timeouts y errores);
  - simulación de dispositivos y flujos de consola y dispositivos con Testing Library.
- **Playwright:** 34 pruebas (17 escenarios en escritorio y 17 en móvil), sin omitidas.
  - rutas, canonical, Open Graph, cabeceras, 404, robots, sitemap, manifest e icono;
  - consola demo, validaciones, retenidos, Last Will, modo real con fallo rápido y persistencia sin contraseña;
  - dispositivos, telemetría, luz y estado compartido entre rutas;
  - axe-core con WCAG 2.1 A/AA en claro y oscuro, estados conectados, menú móvil y dispositivos;
  - sin errores de consola ni desbordamiento horizontal.
- Las pruebas e2e usan siempre el broker demo; no dependen de brokers públicos.
- La conexión real se comprobó de forma manual contra `wss://broker.emqx.io:8084/mqtt` (conexión, suscripción con wildcard, publicación QoS 1, recepción y desconexión). `test.mosquitto.org` no respondió durante la verificación y algunos brokers públicos no conservan mensajes retenidos.

## Decisiones técnicas

- **TypeScript 7.1.2 + Oxlint + Oxfmt:** evita el peer `<6.1.0` de `eslint-config-next`/`typescript-eslint` y mantiene el flujo del resto de plantillas actualizadas.
- **MQTT.js 5 con importación dinámica:** el cliente no entra en el bundle inicial y se carga solo al conectar con un broker real.
- **Transporte desacoplado:** permite una demo determinista, pruebas sin red y cambiar de broker sin tocar componentes.
- **Demo con semántica fiel:** wildcards, QoS concedido, retenidos, loopback, reconexión y Last Will se modelan en memoria; el QoS se etiqueta como simulado.
- **Preferencias sin secretos:** `localStorage` solo guarda modo, configuración real sin contraseña, suscripciones e intervalo de simulación.
- **Límites explícitos:** payload de 64 KB, 300 mensajes y 100 eventos de conexión en memoria, clientId de hasta 23 caracteres y 50 suscripciones.
- **Tailwind CSS 4 con diseño propio:** sin librería de componentes ni de gráficas; sparklines SVG y estilos con tokens CSS.
- **Regiones desplazables enfocables:** tablas, bloques de código, listas y registros con scroll reciben foco de teclado para cumplir axe.
- **Sin `.github/workflows/ci.yml`:** el build y el despliegue los gestiona Vercel. Dependabot queda configurado solo para npm.

## Despliegue en Vercel

La aplicación es estática en servidor: toda la actividad MQTT ocurre en el navegador, sin funciones serverless ni backend propio. Vercel ejecuta `npm run build` y publica el resultado.

- No requiere variables obligatorias.
- Opcionalmente define `NEXT_PUBLIC_SITE_URL` con tu dominio y `NEXT_PUBLIC_MQTT_URI` con otra URL inicial.
- No configures secretos MQTT en variables públicas.
- No se ha tocado la configuración de Vercel desde el dashboard; los deploys se gestionan desde la integración con GitHub.

## Créditos y licencia

Distribuido bajo licencia [MIT](./LICENSE) · Copyright (c) 2026 igormclven.

Basado en el ejemplo `with-mqtt-js` de Vercel/Next.js. MQTT.js es software libre bajo licencia MIT. Las fuentes Instrument Sans y JetBrains Mono se incluyen con sus licencias SIL Open Font License 1.1 en `app/fonts/licenses`.
