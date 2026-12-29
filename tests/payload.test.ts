import { describe, expect, it } from "vitest";

import { formatClockTime, formatDuration, qosLabel } from "@/lib/mqtt/format";
import {
  decodeUtf8,
  encodeUtf8,
  formatByteSize,
  formatHexDump,
  getFormattedJson,
  getPayloadText,
  isPayloadWithinLimit,
  snapshotPayload,
  utf8ByteLength,
} from "@/lib/mqtt/payload";

describe("codificación y snapshots de payload", () => {
  it("codifica y decodifica UTF-8 correctamente", () => {
    const bytes = encodeUtf8("hola ñandú 🌍");
    expect(utf8ByteLength("hola ñandú 🌍")).toBe(bytes.byteLength);
    expect(decodeUtf8(bytes)).toBe("hola ñandú 🌍");
  });

  it("detecta UTF-8 inválido en modo estricto", () => {
    const invalid = new Uint8Array([0xff, 0xfe, 0xfd]);
    expect(decodeUtf8(invalid)).toBeNull();
    expect(decodeUtf8(invalid, { fatal: false })).toContain("\uFFFD");
  });

  it("crea snapshots sin copiar de más y marca truncados", () => {
    const bytes = encodeUtf8("1234567890");
    const complete = snapshotPayload(bytes, 20);
    expect(complete.size).toBe(10);
    expect(complete.truncated).toBe(false);
    expect(complete.bytes).not.toBe(bytes);
    expect(Array.from(complete.bytes)).toEqual(Array.from(bytes));

    const cut = snapshotPayload(bytes, 4);
    expect(cut.size).toBe(10);
    expect(cut.truncated).toBe(true);
    expect(decodeUtf8(cut.bytes)).toBe("1234");
  });

  it("obtiene texto de un snapshot truncado sin lanzar", () => {
    const snapshot = snapshotPayload(encodeUtf8("ñandú"), 1);
    expect(snapshot.truncated).toBe(true);
    expect(getPayloadText(snapshot)).not.toBeNull();
  });

  it("solo formatea como JSON objetos y arrays", () => {
    expect(getFormattedJson('{"a":1,"b":[2,3]}')).toBe(
      '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}',
    );
    expect(getFormattedJson(" [1,2] ")).toBe("[\n  1,\n  2\n]");
    expect(getFormattedJson("123")).toBeNull();
    expect(getFormattedJson('"texto"')).toBeNull();
    expect(getFormattedJson("{roto")).toBeNull();
    expect(getFormattedJson(null)).toBeNull();
  });
});

describe("volcado hexadecimal y tamaños", () => {
  it("genera un volcado legible", () => {
    const dump = formatHexDump(new Uint8Array([0x48, 0x69, 0x00, 0xff]));
    expect(dump).toContain("0000  48 69 00 ff");
    expect(dump).toContain("|Hi..|");
  });

  it("indica cuántos bytes quedan sin mostrar", () => {
    const dump = formatHexDump(new Uint8Array(20).fill(0x41), 16);
    expect(dump).toContain("4 bytes más sin mostrar");
  });

  it("formatea tamaños en B, KB y MB", () => {
    expect(formatByteSize(0)).toBe("0 B");
    expect(formatByteSize(1023)).toBe("1023 B");
    expect(formatByteSize(1024)).toBe("1 KB");
    expect(formatByteSize(1536)).toBe("1.5 KB");
    expect(formatByteSize(1024 * 1024)).toBe("1 MB");
    expect(formatByteSize(1.5 * 1024 * 1024)).toBe("1.5 MB");
  });

  it("comprueba el límite de 64 KB", () => {
    expect(isPayloadWithinLimit(new Uint8Array(64 * 1024))).toBe(true);
    expect(isPayloadWithinLimit(new Uint8Array(64 * 1024 + 1))).toBe(false);
  });

  it("formatea hora, duración y etiqueta QoS", () => {
    const timestamp = new Date(2026, 0, 1, 9, 5, 7, 42).getTime();
    expect(formatClockTime(timestamp)).toBe("09:05:07.042");
    expect(formatDuration(45_000)).toBe("45 s");
    expect(formatDuration(75_000)).toBe("1 min 15 s");
    expect(formatDuration(-5)).toBe("0 s");
    expect(qosLabel(2)).toBe("QoS 2");
  });
});
