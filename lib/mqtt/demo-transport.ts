import { getActiveWill } from "./config";
import { MAX_PAYLOAD_BYTES } from "./constants";
import { DemoBroker } from "./demo-broker";
import { TransportEmitter } from "./emitter";
import { encodeUtf8 } from "./payload";
import { getTopicFilterError, getTopicNameError } from "./topics";
import type {
  ConnectionStatus,
  LastWillConfig,
  MqttTransport,
  PublishInput,
  QoS,
  SubscribeResult,
  TransportEventMap,
  TransportListener,
} from "./types";

export interface DemoTransportOptions {
  broker: DemoBroker;
  clientId: string;
  will?: LastWillConfig;
  connectDelayMs?: number;
  reconnectDelayMs?: number;
}

interface PendingConnect {
  resolve: () => void;
  reject: (error: Error) => void;
}

/**
 * Transporte de demostración: habla con DemoBroker en memoria y simula la
 * máquina de estados de un cliente MQTT (conexión, reconexión y Last Will).
 * El QoS se simula; no hay garantías de red reales.
 */
export class DemoTransport implements MqttTransport {
  private readonly broker: DemoBroker;
  private readonly clientId: string;
  private readonly will?: LastWillConfig;
  private readonly connectDelayMs: number;
  private readonly reconnectDelayMs: number;
  private readonly emitter = new TransportEmitter();
  private readonly subscriptions = new Map<string, QoS>();

  private status: ConnectionStatus = "disconnected";
  private registered = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingConnect: PendingConnect | null = null;
  private connectPromise: Promise<void> | null = null;
  private hadConnected = false;

  constructor(options: DemoTransportOptions) {
    this.broker = options.broker;
    this.clientId = options.clientId;
    this.will = getActiveWill(options.will);
    this.connectDelayMs = options.connectDelayMs ?? 250;
    this.reconnectDelayMs = options.reconnectDelayMs ?? 900;
  }

  on<K extends keyof TransportEventMap>(event: K, listener: TransportListener<K>): () => void {
    return this.emitter.on(event, listener);
  }

  connect(): Promise<void> {
    if (this.connectPromise) return this.connectPromise;
    if (this.status === "connected") return Promise.resolve();

    const promise = this.open();
    this.connectPromise = promise;
    promise.catch(() => {
      if (this.connectPromise === promise) this.connectPromise = null;
    });
    return promise;
  }

  async disconnect(): Promise<void> {
    this.clearTimer();

    const pending = this.pendingConnect;
    this.pendingConnect = null;
    if (pending) {
      pending.reject(new Error("Conexión cancelada."));
    }

    if (this.status === "disconnected" && !this.registered) {
      this.connectPromise = null;
      return;
    }

    if (this.status !== "error") {
      this.updateStatus("disconnecting");
      this.log("info", "Desconectando del entorno demo…");
    }

    if (this.registered) {
      this.broker.unregisterClient(this.clientId);
      this.registered = false;
    }

    this.subscriptions.clear();
    this.hadConnected = false;
    this.connectPromise = null;
    this.updateStatus("disconnected");
    this.log("info", "Desconectado del entorno demo.");
  }

  subscribe(filter: string, qos: QoS): Promise<SubscribeResult> {
    return Promise.resolve().then(() => {
      const filterError = getTopicFilterError(filter);
      if (filterError) throw new Error(filterError);
      this.assertConnected();
      const grantedQos = this.broker.subscribe(this.clientId, filter, qos);
      this.subscriptions.set(filter, qos);
      return { filter, qos, grantedQos };
    });
  }

  unsubscribe(filter: string): Promise<void> {
    return Promise.resolve().then(() => {
      this.assertConnected();
      this.broker.unsubscribe(this.clientId, filter);
      this.subscriptions.delete(filter);
    });
  }

  publish(input: PublishInput): Promise<void> {
    return Promise.resolve().then(() => {
      this.assertConnected();
      const topicError = getTopicNameError(input.topic);
      if (topicError) throw new Error(topicError);
      if (input.payload.byteLength > MAX_PAYLOAD_BYTES) {
        throw new Error("El payload supera el límite de 64 KB de la demo.");
      }
      this.broker.publishFromClient(this.clientId, input);
    });
  }

  /**
   * Simula un corte inesperado de la conexión (no un disconnect ordenado):
   * publica el Last Will si está configurado y programa una reconexión.
   */
  simulateDrop(): void {
    if (this.status !== "connected" || !this.registered) {
      throw new Error("Conecta el entorno demo antes de simular un corte.");
    }

    this.clearTimer();
    this.updateStatus("reconnecting");
    this.log("warning", "Corte de conexión simulado.");

    // En la demo publicamos el testamento antes de dar de baja al cliente
    // para que la propia interfaz pueda observarlo si está suscrita. En un
    // broker real lo recibirían los demás suscriptores conectados.
    if (this.will) {
      this.broker.publishVirtual(this.will.topic, encodeUtf8(this.will.payload), {
        qos: this.will.qos,
        retain: this.will.retain,
      });
      this.log("warning", `Last Will publicado en ${this.will.topic}.`);
    } else {
      this.log("info", "No hay Last Will configurado para este corte.");
    }

    this.broker.unregisterClient(this.clientId);
    this.registered = false;

    this.timer = setTimeout(() => {
      this.timer = null;
      this.finishReconnect();
    }, this.reconnectDelayMs);
  }

  private open(): Promise<void> {
    this.updateStatus("connecting");
    this.log("info", "Conectando al entorno demo local…");

    return new Promise<void>((resolve, reject) => {
      this.pendingConnect = { resolve, reject };
      this.timer = setTimeout(() => {
        this.timer = null;
        this.finishConnect();
      }, this.connectDelayMs);
    });
  }

  private finishConnect(): void {
    this.timer = null;
    this.registered = true;
    const wasReconnect = this.hadConnected;

    this.broker.registerClient(this.clientId, (message) => {
      this.emitter.emit("message", message);
    });

    this.hadConnected = true;
    this.updateStatus("connected");
    this.log(
      "success",
      wasReconnect ? "Reconectado al entorno demo local." : "Conectado al entorno demo local.",
    );

    const pending = this.pendingConnect;
    this.pendingConnect = null;
    pending?.resolve();

    if (wasReconnect) {
      this.restoreSubscriptions();
    }
  }

  private finishReconnect(): void {
    if ((this.status as ConnectionStatus) !== "reconnecting") return;

    this.registered = true;
    this.broker.registerClient(this.clientId, (message) => {
      this.emitter.emit("message", message);
    });

    this.updateStatus("connected");
    this.log("success", "Reconectado al entorno demo local.");
    this.restoreSubscriptions();
  }

  private restoreSubscriptions(): void {
    let restored = 0;
    for (const [filter, qos] of this.subscriptions) {
      try {
        this.broker.subscribe(this.clientId, filter, qos);
        restored += 1;
      } catch {
        // Los filtros guardados ya se validaron al suscribirse.
      }
    }
    if (restored > 0) {
      this.log(
        "info",
        `${restored} ${restored === 1 ? "suscripción restaurada" : "suscripciones restauradas"} tras la reconexión.`,
      );
    }
  }

  private assertConnected(): void {
    if (this.status !== "connected" || !this.registered) {
      throw new Error("Conecta el entorno demo antes de usar esta operación.");
    }
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private updateStatus(status: ConnectionStatus): void {
    this.status = status;
    this.emitter.emit("state", { status });
  }

  private log(level: TransportEventMap["log"]["level"], message: string): void {
    this.emitter.emit("log", { level, message });
  }
}
