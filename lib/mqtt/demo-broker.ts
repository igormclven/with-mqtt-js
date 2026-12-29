import { getTopicFilterError, getTopicNameError, topicMatchesFilter } from "./topics";
import type { IncomingMessageEvent, PublishInput, QoS } from "./types";

interface BrokerClient {
  subscriptions: Map<string, QoS>;
  onMessage: (message: IncomingMessageEvent) => void;
}

interface RetainedMessage {
  topic: string;
  payload: Uint8Array;
  qos: QoS;
}

export interface VirtualPublishOptions {
  qos: QoS;
  retain: boolean;
}

/**
 * Broker MQTT mínimo en memoria para la demo local.
 * Implementa coincidencia de filtros, wildcards, QoS concedido, retenidos y
 * entrega a todos los clientes registrados (incluido el publicador si está
 * suscrito al topic, como haría un broker real).
 */
export class DemoBroker {
  private readonly clients = new Map<string, BrokerClient>();
  private readonly retained = new Map<string, RetainedMessage>();

  registerClient(clientId: string, onMessage: (message: IncomingMessageEvent) => void): void {
    this.clients.set(clientId, {
      subscriptions: new Map(),
      onMessage,
    });
  }

  unregisterClient(clientId: string): void {
    this.clients.delete(clientId);
  }

  isClientRegistered(clientId: string): boolean {
    return this.clients.has(clientId);
  }

  subscribe(clientId: string, filter: string, qos: QoS): QoS {
    const filterError = getTopicFilterError(filter);
    if (filterError) throw new Error(filterError);

    const client = this.clients.get(clientId);
    if (!client) throw new Error("El cliente demo no está conectado.");

    client.subscriptions.set(filter, qos);

    for (const retainedMessage of this.retained.values()) {
      if (!topicMatchesFilter(filter, retainedMessage.topic)) continue;
      client.onMessage({
        topic: retainedMessage.topic,
        payload: new Uint8Array(retainedMessage.payload),
        qos: Math.min(retainedMessage.qos, qos) as QoS,
        retain: true,
        dup: false,
      });
    }

    return qos;
  }

  unsubscribe(clientId: string, filter: string): void {
    const client = this.clients.get(clientId);
    if (!client) throw new Error("El cliente demo no está conectado.");
    client.subscriptions.delete(filter);
  }

  publishFromClient(clientId: string, input: PublishInput): void {
    if (!this.clients.has(clientId)) {
      throw new Error("El cliente demo no está conectado.");
    }
    this.publish(input.topic, input.payload, input.qos, input.retain);
  }

  publishVirtual(topic: string, payload: Uint8Array, options: VirtualPublishOptions): void {
    this.publish(topic, payload, options.qos, options.retain);
  }

  getRetainedTopics(): string[] {
    return [...this.retained.keys()];
  }

  private publish(topic: string, payload: Uint8Array, qos: QoS, retain: boolean): void {
    const topicError = getTopicNameError(topic);
    if (topicError) throw new Error(topicError);

    const body = new Uint8Array(payload);

    if (retain) {
      if (body.byteLength === 0) {
        this.retained.delete(topic);
      } else {
        this.retained.set(topic, {
          topic,
          payload: new Uint8Array(body),
          qos,
        });
      }
    }

    for (const client of this.clients.values()) {
      let maxGrantedQos: QoS | null = null;

      for (const [filter, subscriptionQos] of client.subscriptions) {
        if (!topicMatchesFilter(filter, topic)) continue;
        if (maxGrantedQos === null || subscriptionQos > maxGrantedQos) {
          maxGrantedQos = subscriptionQos;
        }
      }

      if (maxGrantedQos === null) continue;

      client.onMessage({
        topic,
        payload: new Uint8Array(body),
        qos: Math.min(qos, maxGrantedQos) as QoS,
        retain: false,
        dup: false,
      });
    }
  }
}
