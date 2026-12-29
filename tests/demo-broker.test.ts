import { describe, expect, it } from "vitest";

import { DemoBroker } from "@/lib/mqtt/demo-broker";
import { decodeUtf8, encodeUtf8 } from "@/lib/mqtt/payload";
import type { IncomingMessageEvent, QoS } from "@/lib/mqtt/types";

function publish(
  broker: DemoBroker,
  clientId: string,
  topic: string,
  text: string,
  qos: QoS = 0,
  retain = false,
) {
  broker.publishFromClient(clientId, {
    topic,
    payload: encodeUtf8(text),
    qos,
    retain,
  });
}

describe("DemoBroker", () => {
  it("entrega solo a los clientes cuyas suscripciones coinciden", () => {
    const broker = new DemoBroker();
    const a: IncomingMessageEvent[] = [];
    const b: IncomingMessageEvent[] = [];
    const c: IncomingMessageEvent[] = [];
    broker.registerClient("a", (message) => a.push(message));
    broker.registerClient("b", (message) => b.push(message));
    broker.registerClient("c", (message) => c.push(message));
    broker.subscribe("a", "casa/+/temperatura", 0);
    broker.subscribe("b", "casa/salon/#", 0);
    broker.subscribe("c", "oficina/#", 0);

    publish(broker, "a", "casa/salon/temperatura", "22.4");

    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(c).toHaveLength(0);
    expect(a[0]?.topic).toBe("casa/salon/temperatura");
    expect(decodeUtf8(a[0]?.payload ?? new Uint8Array())).toBe("22.4");
  });

  it("incluye loopback al publicador si está suscrito", () => {
    const broker = new DemoBroker();
    const messages: IncomingMessageEvent[] = [];
    broker.registerClient("ui", (message) => messages.push(message));
    broker.subscribe("ui", "eco/#", 0);
    publish(broker, "ui", "eco/test", "hola");
    expect(messages).toHaveLength(1);
    expect(messages[0]?.topic).toBe("eco/test");
  });

  it("concede el QoS mínimo y entrega una sola copia por cliente", () => {
    const broker = new DemoBroker();
    const messages: IncomingMessageEvent[] = [];
    broker.registerClient("ui", (message) => messages.push(message));
    broker.subscribe("ui", "a/#", 0);
    broker.subscribe("ui", "a/+/b", 2);

    publish(broker, "ui", "a/x/b", "uno", 2);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.qos).toBe(2);

    publish(broker, "ui", "a/x/b", "dos", 1);
    expect(messages[1]?.qos).toBe(1);

    publish(broker, "ui", "a/x/b", "tres", 0);
    expect(messages[2]?.qos).toBe(0);
  });

  it("entrega un mensaje retenido a nuevas suscripciones con retain true", () => {
    const broker = new DemoBroker();
    const existing: IncomingMessageEvent[] = [];
    broker.registerClient("a", (message) => existing.push(message));
    broker.subscribe("a", "estado/#", 1);

    publish(broker, "a", "estado/luz", "on", 1, true);
    expect(existing).toHaveLength(1);
    expect(existing[0]?.retain).toBe(false);
    expect(broker.getRetainedTopics()).toEqual(["estado/luz"]);

    const late: IncomingMessageEvent[] = [];
    broker.registerClient("b", (message) => late.push(message));
    broker.subscribe("b", "estado/+", 2);
    expect(late).toHaveLength(1);
    expect(late[0]?.retain).toBe(true);
    expect(late[0]?.qos).toBe(1);
    expect(decodeUtf8(late[0]?.payload ?? new Uint8Array())).toBe("on");
  });

  it("un publish retenido vacío borra el retenido y se entrega en vivo", () => {
    const broker = new DemoBroker();
    const messages: IncomingMessageEvent[] = [];
    broker.registerClient("a", (message) => messages.push(message));
    broker.subscribe("a", "estado/#", 1);

    publish(broker, "a", "estado/luz", "on", 1, true);
    publish(broker, "a", "estado/luz", "", 1, true);
    expect(broker.getRetainedTopics()).toEqual([]);
    expect(messages).toHaveLength(2);
    expect(messages[1]?.payload.byteLength).toBe(0);

    const late: IncomingMessageEvent[] = [];
    broker.registerClient("b", (message) => late.push(message));
    broker.subscribe("b", "estado/#", 1);
    expect(late).toHaveLength(0);
  });

  it("permite publicar clientes virtuales y entregar retenidos", () => {
    const broker = new DemoBroker();
    const messages: IncomingMessageEvent[] = [];
    broker.registerClient("ui", (message) => messages.push(message));
    broker.subscribe("ui", "dispositivo/#", 0);

    broker.publishVirtual("dispositivo/luz/estado", encodeUtf8("encendida"), {
      qos: 1,
      retain: true,
    });
    expect(messages).toHaveLength(1);
    expect(messages[0]?.qos).toBe(0);
    expect(messages[0]?.retain).toBe(false);

    const late: IncomingMessageEvent[] = [];
    broker.registerClient("otro", (message) => late.push(message));
    broker.subscribe("otro", "dispositivo/luz/estado", 1);
    expect(late[0]?.retain).toBe(true);
    expect(late[0]?.qos).toBe(1);
  });

  it("deja de entregar tras unsubscribe o al dar de baja al cliente", () => {
    const broker = new DemoBroker();
    const messages: IncomingMessageEvent[] = [];
    broker.registerClient("ui", (message) => messages.push(message));
    broker.subscribe("ui", "a/#", 0);
    publish(broker, "ui", "a/uno", "1");
    broker.unsubscribe("ui", "a/#");
    publish(broker, "ui", "a/dos", "2");
    expect(messages).toHaveLength(1);

    broker.subscribe("ui", "a/#", 0);
    broker.unregisterClient("ui");
    expect(() => publish(broker, "ui", "a/tres", "3")).toThrow("no está conectado");
  });

  it("rechaza operaciones inválidas o de clientes no conectados", () => {
    const broker = new DemoBroker();
    expect(() => broker.subscribe("nadie", "a/#", 0)).toThrow("no está conectado");
    broker.registerClient("ui", () => undefined);
    expect(() => broker.subscribe("ui", "a/#/b", 0)).toThrow("solo puede aparecer al final");
    expect(() => broker.unsubscribe("nadie", "a/#")).toThrow("no está conectado");
    expect(() =>
      broker.publishFromClient("nadie", {
        topic: "a/b",
        payload: encodeUtf8("x"),
        qos: 0,
        retain: false,
      }),
    ).toThrow("no está conectado");
    expect(() => broker.publishVirtual("a/+", encodeUtf8("x"), { qos: 0, retain: false })).toThrow(
      "comodines",
    );
  });
});
