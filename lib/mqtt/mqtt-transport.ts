import type { IClientOptions, MqttClient } from "mqtt";

import { getActiveWill } from "./config";
import { MAX_PAYLOAD_BYTES } from "./constants";
import { TransportEmitter } from "./emitter";
import { encodeUtf8 } from "./payload";
import { getTopicFilterError, getTopicNameError } from "./topics";
import type {
  ConnectionStatus,
  MqttTransport,
  PublishInput,
  QoS,
  RealConnectionConfig,
  SubscribeResult,
  TransportEventMap,
  TransportListener,
} from "./types";

interface MqttModule {
  connect: (url: string, options?: IClientOptions) => MqttClient;
}

export type LoadMqttModule = () => Promise<MqttModule>;

interface MinimalPublishPacket {
  qos?: number;
  retain?: boolean;
  dup?: boolean;
}

export interface MqttJsTransportOptions {
  loadMqtt?: LoadMqttModule;
  operationTimeoutMs?: number;
}

const defaultLoadMqtt: LoadMqttModule = () => import("mqtt");

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.length > 0) return error;
  return "Error desconocido de MQTT.";
}

function toUint8Array(payload: unknown): Uint8Array {
  if (payload instanceof Uint8Array) return new Uint8Array(payload);
  if (typeof payload === "string") return encodeUtf8(payload);
  if (payload instanceof ArrayBuffer) {
    return new Uint8Array(payload.slice(0));
  }
  return encodeUtf8(String(payload));
}

function normalizeQos(value: number | undefined): QoS {
  return value === 1 || value === 2 ? value : 0;
}

export function buildClientOptions(config: RealConnectionConfig): IClientOptions {
  const options: IClientOptions = {
    clientId: config.clientId,
    protocolVersion: config.protocolVersion,
    clean: config.clean,
    keepalive: config.keepalive,
    reconnectPeriod: config.reconnectPeriod,
    connectTimeout: config.connectTimeout,
    resubscribe: true,
  };

  if (config.username) options.username = config.username;
  if (config.password) options.password = config.password;

  const will = getActiveWill(config.will);
  if (will) {
    options.will = {
      topic: will.topic,
      payload: encodeUtf8(will.payload) as unknown as Buffer,
      qos: will.qos,
      retain: will.retain,
    };
  }

  return options;
}

/**
 * Adaptador de MQTT.js 5 para el navegador.
 * MQTT.js se carga de forma diferida en connect() para no incluirlo en el
 * bundle inicial de la página.
 */
export class MqttJsTransport implements MqttTransport {
  private readonly config: RealConnectionConfig;
  private readonly loadMqtt: LoadMqttModule;
  private readonly operationTimeoutMs: number;
  private readonly emitter = new TransportEmitter();

  private client: MqttClient | null = null;
  private status: ConnectionStatus = "disconnected";
  private statusError: string | undefined;
  private connectPromise: Promise<void> | null = null;
  private initial: {
    resolve: () => void;
    reject: (error: Error) => void;
  } | null = null;
  private manualDisconnect = false;
  private connectedOnce = false;
  private reconnectAttempts = 0;
  private lastError: string | null = null;

  constructor(config: RealConnectionConfig, options: MqttJsTransportOptions = {}) {
    this.config = config;
    this.loadMqtt = options.loadMqtt ?? defaultLoadMqtt;
    this.operationTimeoutMs = options.operationTimeoutMs ?? 10_000;
  }

  on<K extends keyof TransportEventMap>(event: K, listener: TransportListener<K>): () => void {
    return this.emitter.on(event, listener);
  }

  connect(): Promise<void> {
    if (this.status === "connected") return Promise.resolve();
    if (this.connectPromise) return this.connectPromise;

    this.manualDisconnect = false;
    this.connectedOnce = false;
    this.reconnectAttempts = 0;
    this.lastError = null;
    this.updateStatus("connecting");
    this.log("info", `Conectando a ${this.config.url}…`);

    const promise = this.open();
    this.connectPromise = promise;
    promise.then(
      () => {
        if (this.connectPromise === promise) this.connectPromise = null;
      },
      () => {
        if (this.connectPromise === promise) this.connectPromise = null;
      },
    );
    return promise;
  }

  async disconnect(): Promise<void> {
    this.manualDisconnect = true;

    const pendingInitial = this.initial;
    this.initial = null;
    pendingInitial?.reject(new Error("Conexión cancelada."));

    const client = this.client;
    if (!client) {
      this.connectPromise = null;
      this.lastError = null;
      this.updateStatus("disconnected");
      return;
    }

    const wasConnecting = this.status === "connecting";
    if (this.status !== "disconnected" && this.status !== "error") {
      this.updateStatus("disconnecting");
      this.log("info", "Desconectando del broker…");
    }

    await new Promise<void>((resolve) => {
      let finished = false;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const finish = () => {
        if (finished) return;
        finished = true;
        if (timer) clearTimeout(timer);
        this.detachListeners(client);
        this.connectPromise = null;
        this.connectedOnce = false;
        this.lastError = null;
        this.updateStatus("disconnected");
        this.log("info", "Desconectado del broker.");
        resolve();
      };

      timer = setTimeout(finish, 1500);
      try {
        client.end(wasConnecting, {}, () => finish());
      } catch {
        finish();
      }
    });
  }

  subscribe(filter: string, qos: QoS): Promise<SubscribeResult> {
    const filterError = getTopicFilterError(filter);
    if (filterError) return Promise.reject(new Error(filterError));
    const client = this.requireConnectedClient("suscribirte");
    if (client instanceof Error) return Promise.reject(client);

    return this.runOperation<SubscribeResult>((done) => {
      client.subscribe(filter, { qos }, (error, granted) => {
        if (error) {
          done(new Error(describeError(error)));
          return;
        }
        const grantedQos = granted?.[0]?.qos;
        if (grantedQos !== undefined && grantedQos >= 128) {
          done(new Error("El broker rechazó la suscripción."));
          return;
        }
        const finalQos: QoS =
          grantedQos === 0 || grantedQos === 1 || grantedQos === 2 ? grantedQos : qos;
        done(null, { filter, qos, grantedQos: finalQos });
      });
    }, "La suscripción tardó demasiado. Revisa la conexión con el broker.");
  }

  unsubscribe(filter: string): Promise<void> {
    const filterError = getTopicFilterError(filter);
    if (filterError) return Promise.reject(new Error(filterError));
    const client = this.requireConnectedClient("desuscribirte");
    if (client instanceof Error) return Promise.reject(client);

    return this.runOperation<void>((done) => {
      client.unsubscribe(filter, (error) => {
        done(error ? new Error(describeError(error)) : null);
      });
    }, "La desuscripción tardó demasiado. Revisa la conexión con el broker.");
  }

  publish(input: PublishInput): Promise<void> {
    const topicError = getTopicNameError(input.topic);
    if (topicError) return Promise.reject(new Error(topicError));
    if (input.payload.byteLength > MAX_PAYLOAD_BYTES) {
      return Promise.reject(new Error("El payload supera el límite de 64 KB (65 536 bytes)."));
    }
    const client = this.requireConnectedClient("publicar");
    if (client instanceof Error) return Promise.reject(client);

    return this.runOperation<void>((done) => {
      client.publish(
        input.topic,
        input.payload as unknown as Buffer,
        { qos: input.qos, retain: input.retain },
        (error) => {
          done(error ? new Error(describeError(error)) : null);
        },
      );
    }, "La publicación tardó demasiado. Revisa la conexión con el broker.");
  }

  private async open(): Promise<void> {
    let mqttModule: MqttModule;
    try {
      mqttModule = await this.loadMqtt();
    } catch (error) {
      const message = `No se pudo cargar MQTT.js: ${describeError(error)}`;
      this.reportInitialFailure(message);
      throw new Error(message);
    }

    if (this.manualDisconnect) {
      throw new Error("Conexión cancelada.");
    }

    let client: MqttClient;
    try {
      client = mqttModule.connect(this.config.url, buildClientOptions(this.config));
    } catch (error) {
      const message = `No se pudo iniciar la conexión: ${describeError(error)}`;
      this.reportInitialFailure(message);
      throw new Error(message);
    }

    this.client = client;
    return new Promise<void>((resolve, reject) => {
      this.initial = { resolve, reject };
      this.attachListeners(client);
    });
  }

  private attachListeners(client: MqttClient): void {
    const isCurrent = () => this.client === client;

    client.on("connect", () => {
      if (!isCurrent()) return;

      const reconnecting = this.connectedOnce;
      this.connectedOnce = true;
      this.reconnectAttempts = 0;
      this.lastError = null;
      this.updateStatus("connected");
      this.log(
        "success",
        reconnecting ? "Reconexión completada." : `Conectado a ${this.config.url}.`,
      );

      if (!reconnecting) {
        const initial = this.initial;
        this.initial = null;
        initial?.resolve();
      }
    });

    client.on("reconnect", () => {
      if (!isCurrent() || this.manualDisconnect || !this.connectedOnce) return;
      this.reconnectAttempts += 1;
      this.updateStatus("reconnecting", this.lastError ?? undefined);
      this.log("info", `Reintentando conexión (intento ${this.reconnectAttempts})…`);
    });

    client.on("offline", () => {
      if (!isCurrent() || this.manualDisconnect || !this.connectedOnce) return;
      const previous = this.status;
      const canReconnect = this.config.reconnectPeriod > 0;
      const message =
        this.lastError ??
        (canReconnect
          ? "Sin conexión con el broker; se reintentará automáticamente."
          : "Sin conexión con el broker.");
      this.updateStatus(canReconnect ? "reconnecting" : "error", message);
      if (previous !== "reconnecting" && previous !== "error") {
        this.log("warning", "El cliente se ha quedado sin conexión.");
      }
    });

    client.on("close", () => {
      if (!isCurrent() || this.manualDisconnect) return;

      if (!this.connectedOnce) {
        const message =
          this.lastError ?? "La conexión se cerró antes de completarse. Revisa la URL del broker.";
        this.lastError = message;
        this.log("error", message);
        this.updateStatus("error", message);
        const initial = this.initial;
        this.initial = null;
        this.forceEndClient(client);
        initial?.reject(new Error(message));
        return;
      }

      const previous = this.status;
      const canReconnect = this.config.reconnectPeriod > 0;
      const message = this.lastError ?? "La conexión con el broker se cerró.";
      this.updateStatus(canReconnect ? "reconnecting" : "error", message);
      if (previous !== "reconnecting" && previous !== "error") {
        this.log(
          canReconnect ? "warning" : "error",
          canReconnect ? "Conexión cerrada; se reintentará automáticamente." : "Conexión cerrada.",
        );
      }
    });

    client.on("error", (error: Error) => {
      if (!isCurrent() || this.manualDisconnect) return;
      const message = describeError(error);
      this.lastError = message;
      this.log("error", message);

      if (!this.connectedOnce) {
        this.updateStatus("error", message);
        const initial = this.initial;
        this.initial = null;
        this.forceEndClient(client);
        initial?.reject(new Error(message));
        return;
      }

      this.updateStatus(this.config.reconnectPeriod > 0 ? "reconnecting" : "error", message);
    });

    client.on("disconnect", () => {
      if (!isCurrent() || this.manualDisconnect) return;
      this.log("warning", "El broker solicitó la desconexión.");
    });

    client.on("message", (topic: string, payload: unknown, packet: MinimalPublishPacket) => {
      if (!isCurrent()) return;
      this.emitter.emit("message", {
        topic,
        payload: toUint8Array(payload),
        qos: normalizeQos(packet.qos),
        retain: Boolean(packet.retain),
        dup: Boolean(packet.dup),
      });
    });
  }

  private reportInitialFailure(message: string): void {
    this.lastError = message;
    this.log("error", message);
    this.updateStatus("error", message);
  }

  private forceEndClient(client: MqttClient): void {
    this.detachListeners(client);
    try {
      client.end(true, {}, () => undefined);
    } catch {
      // El cliente ya estaba cerrado.
    }
  }

  private detachListeners(client: MqttClient): void {
    if (this.client === client) this.client = null;
    try {
      client.removeAllListeners();
    } catch {
      // Algunos clientes simulados no implementan removeAllListeners.
    }
  }

  private requireConnectedClient(action: string): MqttClient | Error {
    if (this.status !== "connected" || !this.client) {
      return new Error(`Conecta a un broker antes de ${action}.`);
    }
    return this.client;
  }

  private runOperation<T>(
    executor: (done: (error: Error | null, value?: T) => void) => void,
    timeoutMessage: string,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error(timeoutMessage));
      }, this.operationTimeoutMs);

      const done = (error: Error | null, value?: T) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error) reject(error);
        else resolve(value as T);
      };

      try {
        executor(done);
      } catch (error) {
        done(new Error(describeError(error)));
      }
    });
  }

  private updateStatus(status: ConnectionStatus, error?: string): void {
    const stateError = status === "connected" || status === "connecting" ? undefined : error;
    if (this.status === status && this.statusError === stateError) return;
    this.status = status;
    this.statusError = stateError;
    this.emitter.emit("state", stateError ? { status, error: stateError } : { status });
  }

  private log(level: TransportEventMap["log"]["level"], message: string): void {
    this.emitter.emit("log", { level, message });
  }
}
