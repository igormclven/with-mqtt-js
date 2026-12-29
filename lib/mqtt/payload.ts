import { MAX_PAYLOAD_BYTES, MAX_STORED_PAYLOAD_BYTES } from "./constants";
import type { PayloadSnapshot } from "./types";

const encoder = new TextEncoder();

export function encodeUtf8(value: string): Uint8Array {
  return encoder.encode(value);
}

export function utf8ByteLength(value: string): number {
  return encoder.encode(value).byteLength;
}

export function decodeUtf8(bytes: Uint8Array, options: { fatal?: boolean } = {}): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: options.fatal ?? true }).decode(bytes);
  } catch {
    return null;
  }
}

export function snapshotPayload(
  bytes: Uint8Array,
  maxBytes = MAX_STORED_PAYLOAD_BYTES,
): PayloadSnapshot {
  const size = bytes.byteLength;
  if (size <= maxBytes) {
    return { bytes: new Uint8Array(bytes), size, truncated: false };
  }
  return {
    bytes: new Uint8Array(bytes.subarray(0, maxBytes)),
    size,
    truncated: true,
  };
}

export function getPayloadText(snapshot: PayloadSnapshot): string | null {
  // Si la vista está recortada puede cortar un carácter UTF-8: aceptamos
  // reemplazos para mostrar una previsualización legible.
  return decodeUtf8(snapshot.bytes, { fatal: !snapshot.truncated });
}

/**
 * Devuelve JSON formateado solo cuando el texto parece un objeto o array JSON.
 * Los escalares (números, booleanos, cadenas) se muestran como texto plano.
 */
export function getFormattedJson(text: string | null): string | null {
  if (text === null) return null;
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return null;
  }
}

export function formatHexDump(bytes: Uint8Array, maxBytes = 1024): string {
  const visible = bytes.subarray(0, maxBytes);
  const lines: string[] = [];

  for (let offset = 0; offset < visible.length; offset += 16) {
    const row = visible.subarray(offset, offset + 16);
    const hex = Array.from(row, (byte) => byte.toString(16).padStart(2, "0"))
      .join(" ")
      .padEnd(47, " ");
    const ascii = Array.from(row, (byte) => {
      return byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : ".";
    }).join("");
    lines.push(`${offset.toString(16).padStart(4, "0")}  ${hex}  |${ascii}|`);
  }

  if (bytes.byteLength > visible.byteLength) {
    lines.push(`… ${bytes.byteLength - visible.byteLength} bytes más sin mostrar`);
  }

  return lines.join("\n");
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kib = bytes / 1024;
    return `${Number.isInteger(kib) ? kib : kib.toFixed(1)} KB`;
  }
  const mib = bytes / (1024 * 1024);
  return `${Number.isInteger(mib) ? mib : mib.toFixed(1)} MB`;
}

export function isPayloadWithinLimit(bytes: Uint8Array): boolean {
  return bytes.byteLength <= MAX_PAYLOAD_BYTES;
}
