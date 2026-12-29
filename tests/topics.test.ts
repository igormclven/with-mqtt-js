import { describe, expect, it } from "vitest";

import {
  getTopicFilterError,
  getTopicNameError,
  isValidTopicFilter,
  isValidTopicName,
  topicMatchesFilter,
} from "@/lib/mqtt/topics";

describe("validación de topics", () => {
  it("acepta topics de publicación válidos", () => {
    expect(isValidTopicName("casa/salon/temperatura")).toBe(true);
    expect(isValidTopicName("/")).toBe(true);
    expect(isValidTopicName("a//b")).toBe(true);
    expect(isValidTopicName("$SYS/broker/uptime")).toBe(true);
    expect(getTopicNameError("casa/salon")).toBeNull();
  });

  it("rechaza topics de publicación inválidos", () => {
    expect(isValidTopicName("")).toBe(false);
    expect(getTopicNameError("")).toBe("El topic no puede estar vacío.");
    expect(getTopicNameError("casa/+/temp")).toContain("comodines");
    expect(getTopicNameError("casa/#")).toContain("comodines");
    expect(getTopicNameError("a\u0000b")).toContain("nulos");
    expect(getTopicNameError("a".repeat(65_536))).toContain("65 535");
  });

  it("acepta filtros válidos con wildcards", () => {
    expect(isValidTopicFilter("#")).toBe(true);
    expect(isValidTopicFilter("+")).toBe(true);
    expect(isValidTopicFilter("casa/+/temperatura")).toBe(true);
    expect(isValidTopicFilter("casa/#")).toBe(true);
    expect(isValidTopicFilter("/")).toBe(true);
    expect(isValidTopicFilter("a//+")).toBe(true);
    expect(getTopicFilterError("casa/+/#")).toBeNull();
  });

  it("rechaza filtros inválidos explicando el motivo", () => {
    expect(isValidTopicFilter("")).toBe(false);
    expect(getTopicFilterError("casa/#/temperatura")).toContain("solo puede aparecer al final");
    expect(getTopicFilterError("casa/te#")).toContain("nivel completo");
    expect(getTopicFilterError("casa/+temp")).toContain("nivel completo");
    expect(getTopicFilterError("casa/++")).toContain("nivel completo");
    expect(getTopicFilterError("a\u0000b")).toContain("nulos");
    expect(getTopicFilterError("a".repeat(65_536))).toContain("65 535");
  });
});

describe("coincidencia de filtros MQTT", () => {
  it("coincide de forma exacta y con + en un solo nivel", () => {
    expect(topicMatchesFilter("casa/salon/temperatura", "casa/salon/temperatura")).toBe(true);
    expect(topicMatchesFilter("casa/+/temperatura", "casa/salon/temperatura")).toBe(true);
    expect(topicMatchesFilter("casa/+/temperatura", "casa/planta/salon/temperatura")).toBe(false);
    expect(topicMatchesFilter("+", "casa")).toBe(true);
    expect(topicMatchesFilter("+", "casa/salon")).toBe(false);
    expect(topicMatchesFilter("a/+/b", "a//b")).toBe(true);
  });

  it("# coincide con cero o más niveles y solo al final", () => {
    expect(topicMatchesFilter("casa/#", "casa")).toBe(true);
    expect(topicMatchesFilter("casa/#", "casa/salon/temperatura")).toBe(true);
    expect(topicMatchesFilter("casa/#", "casa/")).toBe(true);
    expect(topicMatchesFilter("#", "casa/salon")).toBe(true);
    expect(topicMatchesFilter("sport/tennis/#", "sport/tennis")).toBe(true);
    expect(topicMatchesFilter("a/+/#", "a/b")).toBe(true);
    expect(topicMatchesFilter("casa/#/temperatura", "casa/salon/temperatura")).toBe(false);
  });

  it("no mezcla comodines iniciales con topics del sistema $", () => {
    expect(topicMatchesFilter("#", "$SYS/broker/uptime")).toBe(false);
    expect(topicMatchesFilter("+/broker/uptime", "$SYS/broker/uptime")).toBe(false);
    expect(topicMatchesFilter("$SYS/#", "$SYS/broker/uptime")).toBe(true);
    expect(topicMatchesFilter("$SYS/broker/+", "$SYS/broker/uptime")).toBe(true);
  });

  it("devuelve false si el filtro o el topic no son válidos", () => {
    expect(topicMatchesFilter("casa/#/x", "casa/x")).toBe(false);
    expect(topicMatchesFilter("casa/+", "casa/+")).toBe(false);
    expect(topicMatchesFilter("", "casa")).toBe(false);
    expect(topicMatchesFilter("#", "")).toBe(false);
  });
});
