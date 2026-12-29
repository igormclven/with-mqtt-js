import { z } from "zod";

import { MAX_CLIENT_ID_LENGTH, MAX_PAYLOAD_BYTES, MAX_SUBSCRIPTIONS } from "./constants";
import { utf8ByteLength } from "./payload";
import { getTopicFilterError, getTopicNameError } from "./topics";

export type BrokerUrlParseResult = { ok: true; url: URL } | { ok: false; error: string };

export function parseBrokerUrl(value: string): BrokerUrlParseResult {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return {
      ok: false,
      error: "Escribe una URL WebSocket válida, por ejemplo wss://broker:8084/mqtt.",
    };
  }

  if (url.protocol !== "ws:" && url.protocol !== "wss:") {
    return {
      ok: false,
      error: "La URL del broker debe empezar por ws:// o wss://.",
    };
  }

  if (url.username || url.password) {
    return {
      ok: false,
      error:
        "No incluyas credenciales (usuario ni contraseña) en la URL; usa los campos correspondientes.",
    };
  }

  if (!url.hostname) {
    return { ok: false, error: "La URL del broker debe incluir un host." };
  }

  return { ok: true, url };
}

export const qosSchema = z.union([z.literal(0), z.literal(1), z.literal(2)], {
  error: "Selecciona un QoS válido (0, 1 o 2).",
});

export const protocolVersionSchema = z.union([z.literal(4), z.literal(5)], {
  error: "Selecciona MQTT 3.1.1 o MQTT 5.0.",
});

export const deviceIntervalSchema = z.union([z.literal(1000), z.literal(2000), z.literal(5000)], {
  error: "Selecciona un intervalo de simulación válido.",
});

export const brokerUrlSchema = z
  .string()
  .trim()
  .min(1, "Escribe la URL del broker.")
  .max(2048, "La URL del broker es demasiado larga.")
  .superRefine((value, ctx) => {
    const result = parseBrokerUrl(value);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", message: result.error });
    }
  });

export const clientIdSchema = z
  .string()
  .trim()
  .min(1, "El identificador de cliente no puede estar vacío.")
  .max(
    MAX_CLIENT_ID_LENGTH,
    `El identificador no puede superar ${MAX_CLIENT_ID_LENGTH} caracteres.`,
  )
  .regex(/^[A-Za-z0-9_-]+$/, "Usa solo letras, números, guiones o guiones bajos.");

const optionalCredential = (label: string) =>
  z
    .string()
    .max(1024, `${label} es demasiado largo.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const lastWillSchema = z
  .object({
    enabled: z.boolean(),
    topic: z.string(),
    payload: z.string(),
    qos: qosSchema,
    retain: z.boolean(),
  })
  .superRefine((will, ctx) => {
    if (!will.enabled) return;

    const topicError = getTopicNameError(will.topic);
    if (topicError) {
      ctx.addIssue({ code: "custom", path: ["topic"], message: topicError });
    }

    if (utf8ByteLength(will.payload) > MAX_PAYLOAD_BYTES) {
      ctx.addIssue({
        code: "custom",
        path: ["payload"],
        message: "El payload del testamento no puede superar los 64 KB (65 536 bytes).",
      });
    }
  });

export const realConnectionConfigSchema = z.object({
  url: brokerUrlSchema,
  clientId: clientIdSchema,
  username: optionalCredential("El usuario"),
  password: optionalCredential("La contraseña"),
  protocolVersion: protocolVersionSchema,
  clean: z.boolean(),
  keepalive: z
    .number({ error: "El keepalive debe ser un número." })
    .int({ error: "El keepalive debe ser un número entero." })
    .min(0, { error: "El keepalive no puede ser negativo." })
    .max(65_535, { error: "El keepalive máximo es 65 535 segundos." }),
  reconnectPeriod: z
    .number({ error: "La reconexión debe ser un número." })
    .int({ error: "La reconexión debe ser un número entero." })
    .min(0, { error: "La reconexión no puede ser negativa." })
    .max(600_000, { error: "La reconexión máxima es 600 000 ms." }),
  connectTimeout: z
    .number({ error: "El timeout debe ser un número." })
    .int({ error: "El timeout debe ser un número entero." })
    .min(1000, { error: "El timeout mínimo es 1000 ms." })
    .max(120_000, { error: "El timeout máximo es 120 000 ms." }),
  will: lastWillSchema.optional(),
});

export const subscriptionSchema = z
  .object({
    filter: z.string(),
    qos: qosSchema,
  })
  .superRefine((subscription, ctx) => {
    const filterError = getTopicFilterError(subscription.filter);
    if (filterError) {
      ctx.addIssue({
        code: "custom",
        path: ["filter"],
        message: filterError,
      });
    }
  });

export const publishTextSchema = z
  .object({
    topic: z.string(),
    payload: z.string(),
    qos: qosSchema,
    retain: z.boolean(),
  })
  .superRefine((input, ctx) => {
    const topicError = getTopicNameError(input.topic);
    if (topicError) {
      ctx.addIssue({ code: "custom", path: ["topic"], message: topicError });
    }
    if (utf8ByteLength(input.payload) > MAX_PAYLOAD_BYTES) {
      ctx.addIssue({
        code: "custom",
        path: ["payload"],
        message: "El payload no puede superar los 64 KB (65 536 bytes) en esta plantilla.",
      });
    }
  });

export const connectionModeSchema = z.enum(["demo", "real"], {
  error: "Selecciona un modo de conexión válido.",
});

export const realPreferencesSchema = realConnectionConfigSchema.omit({
  password: true,
});

export const preferencesSchema = z
  .object({
    version: z.literal(1),
    mode: connectionModeSchema,
    realConfig: realPreferencesSchema,
    subscriptions: z.array(subscriptionSchema).max(MAX_SUBSCRIPTIONS, {
      error: `Puedes guardar como máximo ${MAX_SUBSCRIPTIONS} suscripciones.`,
    }),
    deviceIntervalMs: deviceIntervalSchema,
  })
  .superRefine((preferences, ctx) => {
    const seen = new Set<string>();
    preferences.subscriptions.forEach((subscription, index) => {
      if (seen.has(subscription.filter)) {
        ctx.addIssue({
          code: "custom",
          path: ["subscriptions", index, "filter"],
          message: "Hay una suscripción duplicada.",
        });
      }
      seen.add(subscription.filter);
    });
  });

export type RealConnectionConfigInput = z.input<typeof realConnectionConfigSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;

export function getFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!(key in errors)) {
      errors[key] = issue.message;
    }
  }
  return errors;
}
