"use client";

/* oxlint-disable react/set-state-in-effect -- la hidratación única desde localStorage y el temporizador de simulación son efectos externos legítimos */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  advanceSensorSeries,
  createInitialSensorSeries,
  createSeededRandom,
  createSensorPublishBatch,
  getDeviceTopics,
  getLatestSensorReading,
  publishLightCommand,
  publishLightState,
  type DeviceInterval,
  type DeviceTopics,
  type LightState,
  type SensorSeries,
} from "@/lib/devices";
import { createDefaultPreferences, generateClientId } from "@/lib/mqtt/config";
import { MAX_LOGS, MAX_MESSAGES, MAX_PAYLOAD_BYTES, MAX_SUBSCRIPTIONS } from "@/lib/mqtt/constants";
import { DemoBroker } from "@/lib/mqtt/demo-broker";
import { DemoTransport } from "@/lib/mqtt/demo-transport";
import { MqttJsTransport } from "@/lib/mqtt/mqtt-transport";
import { snapshotPayload } from "@/lib/mqtt/payload";
import { loadPreferences, savePreferences } from "@/lib/mqtt/prefs";
import {
  clientIdSchema,
  deviceIntervalSchema,
  lastWillSchema,
  preferencesSchema,
  realConnectionConfigSchema,
  subscriptionSchema,
  type Preferences,
} from "@/lib/mqtt/schemas";
import { getTopicNameError } from "@/lib/mqtt/topics";
import type {
  ConnectionMode,
  ConnectionStatus,
  LogEntry,
  LogLevel,
  MqttMessage,
  MqttStats,
  MqttTransport,
  PublishInput,
  QoS,
  RealConnectionConfig,
  Subscription,
} from "@/lib/mqtt/types";

export type RealConfigPreferences = Preferences["realConfig"];

export interface ConnectionInfo {
  mode: ConnectionMode;
  label: string;
  clientId: string;
  url?: string;
  protocolVersion?: 4 | 5;
}

interface FeedState {
  messages: MqttMessage[];
  stats: MqttStats;
}

interface MqttContextValue {
  hydrated: boolean;
  preferences: Preferences;
  mode: ConnectionMode;
  status: ConnectionStatus;
  error: string | null;
  connectionInfo: ConnectionInfo | null;
  subscriptions: Subscription[];
  messages: MqttMessage[];
  logs: LogEntry[];
  stats: MqttStats;
  canSimulateDrop: boolean;
  setMode: (mode: ConnectionMode) => void;
  updateRealConfig: (config: RealConfigPreferences) => void;
  regenerateClientId: () => void;
  connectDemo: () => Promise<void>;
  connectReal: (config: RealConnectionConfig) => Promise<void>;
  disconnect: () => Promise<void>;
  subscribe: (filter: string, qos: QoS) => Promise<void>;
  unsubscribe: (filter: string) => Promise<void>;
  publish: (input: PublishInput) => Promise<void>;
  clearMessages: () => void;
  simulateDrop: () => void;
  deviceRunning: boolean;
  sensorSeries: SensorSeries;
  lightState: LightState;
  deviceTopics: DeviceTopics;
  deviceIntervalMs: DeviceInterval;
  setDeviceInterval: (interval: DeviceInterval) => void;
  startDevices: () => void;
  pauseDevices: () => void;
  updateLight: (patch: Partial<LightState>) => void;
}

const MqttContext = createContext<MqttContextValue | null>(null);

let idCounter = 0;

function createId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

function createEmptyStats(): MqttStats {
  return {
    received: 0,
    published: 0,
    bytesReceived: 0,
    bytesPublished: 0,
    dropped: 0,
  };
}

function appendMessage(feed: FeedState, message: MqttMessage, direction: "in" | "out"): FeedState {
  const withMessage = [...feed.messages, message];
  const overflow = Math.max(0, withMessage.length - MAX_MESSAGES);
  const messages = overflow > 0 ? withMessage.slice(overflow) : withMessage;
  const payloadSize = message.payload.size;
  const stats =
    direction === "in"
      ? {
          ...feed.stats,
          received: feed.stats.received + 1,
          bytesReceived: feed.stats.bytesReceived + payloadSize,
          dropped: feed.stats.dropped + overflow,
        }
      : {
          ...feed.stats,
          published: feed.stats.published + 1,
          bytesPublished: feed.stats.bytesPublished + payloadSize,
          dropped: feed.stats.dropped + overflow,
        };
  return { messages, stats };
}

function describeError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.length > 0) return error;
  return fallback;
}

function isBusyStatus(status: ConnectionStatus): boolean {
  return (
    status === "connected" ||
    status === "connecting" ||
    status === "reconnecting" ||
    status === "disconnecting"
  );
}

export function MqttProvider({ children }: { children: ReactNode }) {
  const [demoBroker] = useState(() => new DemoBroker());

  // Estado inicial determinista para que servidor y cliente rendericen igual.
  // Tras montar se carga localStorage o se genera un identificador real.
  const [preferences, setPreferences] = useState<Preferences>(() =>
    createDefaultPreferences("mqttlab-00000000"),
  );
  const [hydrated, setHydrated] = useState(false);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const subscriptionsRef = useRef<Subscription[]>([]);

  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [error, setError] = useState<string | null>(null);
  const [connectionInfo, setConnectionInfo] = useState<ConnectionInfo | null>(null);
  const [feed, setFeed] = useState<FeedState>(() => ({
    messages: [],
    stats: createEmptyStats(),
  }));
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const [deviceRunning, setDeviceRunning] = useState(false);
  const [sensorSeries, setSensorSeries] = useState<SensorSeries>(() => createInitialSensorSeries());
  const [lightState, setLightState] = useState<LightState>({
    on: false,
    brightness: 70,
  });

  const transportRef = useRef<MqttTransport | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const operationRef = useRef(0);
  const seriesRef = useRef(sensorSeries);
  const lightStateRef = useRef(lightState);
  const randomRef = useRef(createSeededRandom(2026));
  const statusRef = useRef<ConnectionStatus>("disconnected");

  const mode = preferences.mode;
  const deviceTopics = useMemo(
    () => getDeviceTopics(preferences.realConfig.clientId),
    [preferences.realConfig.clientId],
  );

  const addLog = useCallback((level: LogLevel, message: string) => {
    setLogs((previous) => {
      const entry: LogEntry = {
        id: createId("log"),
        timestamp: Date.now(),
        level,
        message,
      };
      const next = [...previous, entry];
      return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
    });
  }, []);

  const updateStatus = useCallback((nextStatus: ConnectionStatus) => {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }, []);

  const detachListeners = useCallback(() => {
    const cleanup = cleanupListenersRef.current;
    cleanupListenersRef.current = null;
    cleanup?.();
  }, []);

  const updateGrantedQos = useCallback((updates: Map<string, QoS | undefined>) => {
    if (updates.size === 0) return;
    const next = subscriptionsRef.current.map((subscription) =>
      updates.has(subscription.filter)
        ? { ...subscription, grantedQos: updates.get(subscription.filter) }
        : subscription,
    );
    subscriptionsRef.current = next;
    setSubscriptions(next);
  }, []);

  const applySubscriptions = useCallback((next: Subscription[]) => {
    subscriptionsRef.current = next;
    setSubscriptions(next);
    setPreferences((previous) => ({
      ...previous,
      subscriptions: next.map((subscription) => ({
        filter: subscription.filter,
        qos: subscription.qos,
      })),
    }));
  }, []);

  // Hidratación de preferencias y tema tras montar.
  useEffect(() => {
    const stored = loadPreferences();
    const initial = stored ?? createDefaultPreferences();
    setPreferences(initial);
    const initialSubscriptions = initial.subscriptions.map((subscription) => ({
      id: createId("sub"),
      filter: subscription.filter,
      qos: subscription.qos,
    }));
    subscriptionsRef.current = initialSubscriptions;
    setSubscriptions(initialSubscriptions);
    setHydrated(true);
    // Solo debe ejecutarse una vez al montar.
  }, []);

  // Persistencia tolerante: si el borrador del formulario no es válido, se
  // conserva la última versión válida guardada.
  useEffect(() => {
    if (!hydrated) return;
    const parsed = preferencesSchema.safeParse(preferences);
    if (parsed.success) savePreferences(parsed.data);
  }, [hydrated, preferences]);

  const attachTransportListeners = (transport: MqttTransport) => {
    detachListeners();

    const offState = transport.on("state", (event) => {
      if (transportRef.current !== transport) return;
      updateStatus(event.status);
      setError(event.error ?? null);
      if (event.status !== "connected" && event.status !== "reconnecting") {
        setDeviceRunning(false);
      }
    });

    const offMessage = transport.on("message", (event) => {
      if (transportRef.current !== transport) return;
      const message: MqttMessage = {
        id: createId("msg"),
        direction: "in",
        topic: event.topic,
        payload: snapshotPayload(event.payload),
        timestamp: Date.now(),
        qos: event.qos,
        retain: event.retain,
        dup: event.dup,
      };
      setFeed((previous) => appendMessage(previous, message, "in"));
    });

    const offLog = transport.on("log", (event) => {
      if (transportRef.current !== transport) return;
      addLog(event.level, event.message);
    });

    cleanupListenersRef.current = () => {
      offState();
      offMessage();
      offLog();
    };
  };

  const runConnection = async (transport: MqttTransport, info: ConnectionInfo) => {
    const operation = operationRef.current + 1;
    operationRef.current = operation;

    detachListeners();
    transportRef.current = transport;
    setConnectionInfo(info);
    setError(null);
    setFeed({ messages: [], stats: createEmptyStats() });
    attachTransportListeners(transport);

    try {
      await transport.connect();
    } catch (caught) {
      if (operationRef.current !== operation) return;
      detachListeners();
      transportRef.current = null;
      setConnectionInfo(null);
      updateGrantedQos(
        new Map(subscriptionsRef.current.map((subscription) => [subscription.filter, undefined])),
      );
      const message = describeError(caught, "No se pudo establecer la conexión.");
      updateStatus("error");
      setError(message);
      addLog("error", message);
      return;
    }

    if (operationRef.current !== operation) return;

    for (const subscription of [...subscriptionsRef.current]) {
      if (operationRef.current !== operation) return;
      try {
        const result = await transport.subscribe(subscription.filter, subscription.qos);
        if (operationRef.current !== operation) return;
        updateGrantedQos(new Map([[subscription.filter, result.grantedQos]]));
      } catch (caught) {
        const message = describeError(caught, "No se pudo aplicar la suscripción.");
        addLog("error", `No se pudo aplicar la suscripción «${subscription.filter}»: ${message}`);
      }
    }
  };

  const cleanupPreviousTransport = async () => {
    const previous = transportRef.current;
    if (!previous) return;
    operationRef.current += 1;
    detachListeners();
    transportRef.current = null;
    try {
      await previous.disconnect();
    } catch {
      // El transporte anterior ya estaba cerrado.
    }
  };

  async function connectDemo(): Promise<void> {
    const currentStatus = statusRef.current;
    if (currentStatus !== "disconnected" && currentStatus !== "error") return;

    const parsedClientId = clientIdSchema.safeParse(preferences.realConfig.clientId);
    if (!parsedClientId.success) {
      const message =
        parsedClientId.error.issues[0]?.message ?? "El identificador de sesión no es válido.";
      setError(message);
      addLog("error", message);
      return;
    }

    const will = preferences.realConfig.will;
    if (will?.enabled) {
      const parsedWill = lastWillSchema.safeParse(will);
      if (!parsedWill.success) {
        const message =
          parsedWill.error.issues[0]?.message ?? "La configuración del Last Will no es válida.";
        setError(message);
        addLog("error", message);
        return;
      }
    }

    await cleanupPreviousTransport();
    setPreferences((previous) =>
      previous.mode === "demo" ? previous : { ...previous, mode: "demo" },
    );

    const transport = new DemoTransport({
      broker: demoBroker,
      clientId: parsedClientId.data,
      will,
    });
    await runConnection(transport, {
      mode: "demo",
      label: "Entorno demo local",
      clientId: parsedClientId.data,
    });
  }

  async function connectReal(config: RealConnectionConfig): Promise<void> {
    const currentStatus = statusRef.current;
    if (currentStatus !== "disconnected" && currentStatus !== "error") return;

    const parsed = realConnectionConfigSchema.safeParse(config);
    if (!parsed.success) {
      const message =
        parsed.error.issues[0]?.message ?? "La configuración del broker no es válida.";
      setError(message);
      addLog("error", message);
      return;
    }

    await cleanupPreviousTransport();
    const { password: _password, ...sanitized } = parsed.data;
    setPreferences((previous) => ({
      ...previous,
      mode: "real",
      realConfig: sanitized,
    }));

    const transport = new MqttJsTransport(parsed.data);
    await runConnection(transport, {
      mode: "real",
      label: parsed.data.url,
      clientId: parsed.data.clientId,
      url: parsed.data.url,
      protocolVersion: parsed.data.protocolVersion,
    });
  }

  async function disconnect(): Promise<void> {
    const transport = transportRef.current;
    const operation = operationRef.current + 1;
    operationRef.current = operation;

    detachListeners();
    transportRef.current = null;
    setDeviceRunning(false);

    if (!transport) {
      updateStatus("disconnected");
      setError(null);
      setConnectionInfo(null);
      updateGrantedQos(
        new Map(subscriptionsRef.current.map((subscription) => [subscription.filter, undefined])),
      );
      return;
    }

    updateStatus("disconnecting");
    addLog("info", "Desconectando…");
    try {
      await transport.disconnect();
    } catch {
      // El cierre local continúa aunque el cliente remoto falle.
    }

    if (operationRef.current !== operation) return;
    updateStatus("disconnected");
    setError(null);
    setConnectionInfo(null);
    addLog("info", "Desconectado.");
    updateGrantedQos(
      new Map(subscriptionsRef.current.map((subscription) => [subscription.filter, undefined])),
    );
  }

  async function subscribe(filter: string, qos: QoS): Promise<void> {
    const parsed = subscriptionSchema.safeParse({ filter, qos });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "La suscripción no es válida.");
    }
    const normalized = parsed.data;
    const existing = subscriptionsRef.current.find(
      (subscription) => subscription.filter === normalized.filter,
    );

    if (!existing && subscriptionsRef.current.length >= MAX_SUBSCRIPTIONS) {
      throw new Error(`Puedes guardar como máximo ${MAX_SUBSCRIPTIONS} suscripciones.`);
    }

    const currentStatus = statusRef.current;
    if (
      currentStatus === "connecting" ||
      currentStatus === "reconnecting" ||
      currentStatus === "disconnecting"
    ) {
      throw new Error("Espera a que termine la operación de conexión.");
    }

    const transport = transportRef.current;
    if (currentStatus === "connected" && transport) {
      const result = await transport.subscribe(normalized.filter, normalized.qos);
      if (transportRef.current !== transport) return;

      const next = existing
        ? subscriptionsRef.current.map((subscription) =>
            subscription.filter === normalized.filter
              ? {
                  ...subscription,
                  qos: normalized.qos,
                  grantedQos: result.grantedQos,
                }
              : subscription,
          )
        : [
            ...subscriptionsRef.current,
            {
              id: createId("sub"),
              filter: normalized.filter,
              qos: normalized.qos,
              grantedQos: result.grantedQos,
            },
          ];
      applySubscriptions(next);
      return;
    }

    const next = existing
      ? subscriptionsRef.current.map((subscription) =>
          subscription.filter === normalized.filter
            ? { ...subscription, qos: normalized.qos, grantedQos: undefined }
            : subscription,
        )
      : [
          ...subscriptionsRef.current,
          {
            id: createId("sub"),
            filter: normalized.filter,
            qos: normalized.qos,
          },
        ];
    applySubscriptions(next);
  }

  async function unsubscribe(filter: string): Promise<void> {
    const existing = subscriptionsRef.current.find(
      (subscription) => subscription.filter === filter,
    );
    if (!existing) return;

    const currentStatus = statusRef.current;
    if (
      currentStatus === "connecting" ||
      currentStatus === "reconnecting" ||
      currentStatus === "disconnecting"
    ) {
      throw new Error("Espera a que termine la operación de conexión.");
    }

    const transport = transportRef.current;
    if (currentStatus === "connected" && transport) {
      try {
        await transport.unsubscribe(filter);
      } catch (caught) {
        const message = describeError(caught, "No se pudo eliminar la suscripción.");
        addLog("error", `No se pudo eliminar «${filter}»: ${message}`);
        throw new Error(message);
      }
      if (transportRef.current !== transport) return;
    }

    applySubscriptions(
      subscriptionsRef.current.filter((subscription) => subscription.filter !== filter),
    );
  }

  async function publish(input: PublishInput): Promise<void> {
    const transport = transportRef.current;
    if (statusRef.current !== "connected" || !transport) {
      throw new Error("Conecta a un broker antes de publicar.");
    }

    const topicError = getTopicNameError(input.topic);
    if (topicError) throw new Error(topicError);
    if (input.payload.byteLength > MAX_PAYLOAD_BYTES) {
      throw new Error("El payload no puede superar los 64 KB (65 536 bytes).");
    }

    try {
      await transport.publish(input);
    } catch (caught) {
      const message = describeError(caught, "No se pudo publicar el mensaje.");
      addLog("error", message);
      throw new Error(message);
    }

    if (transportRef.current !== transport) return;

    const message: MqttMessage = {
      id: createId("msg"),
      direction: "out",
      topic: input.topic,
      payload: snapshotPayload(input.payload),
      timestamp: Date.now(),
      qos: input.qos,
      retain: input.retain,
      dup: false,
    };
    setFeed((previous) => appendMessage(previous, message, "out"));
  }

  function clearMessages(): void {
    setFeed((previous) => ({
      messages: [],
      stats: { ...previous.stats, dropped: 0 },
    }));
  }

  function simulateDrop(): void {
    const transport = transportRef.current;
    if (!(transport instanceof DemoTransport) || statusRef.current !== "connected") {
      throw new Error("El corte simulado solo está disponible en el entorno demo conectado.");
    }
    transport.simulateDrop();
  }

  function setMode(nextMode: ConnectionMode): void {
    if (statusRef.current !== "disconnected") return;
    setError(null);
    setPreferences((previous) =>
      previous.mode === nextMode ? previous : { ...previous, mode: nextMode },
    );
  }

  function updateRealConfig(config: RealConfigPreferences): void {
    setError(null);
    setPreferences((previous) => ({
      ...previous,
      realConfig: config,
    }));
  }

  function regenerateClientId(): void {
    if (isBusyStatus(statusRef.current)) return;
    const nextId = generateClientId();
    setPreferences((previous) => {
      const previousPrefix = `mqtt-lab/${previous.realConfig.clientId}/`;
      const nextWill = previous.realConfig.will
        ? {
            ...previous.realConfig.will,
            topic: previous.realConfig.will.topic.startsWith(previousPrefix)
              ? previous.realConfig.will.topic.replace(previousPrefix, `mqtt-lab/${nextId}/`)
              : previous.realConfig.will.topic,
          }
        : undefined;
      return {
        ...previous,
        realConfig: {
          ...previous.realConfig,
          clientId: nextId,
          will: nextWill,
        },
      };
    });
    setError(null);
  }

  function setDeviceInterval(interval: DeviceInterval): void {
    const parsed = deviceIntervalSchema.safeParse(interval);
    if (!parsed.success) return;
    setPreferences((previous) => ({
      ...previous,
      deviceIntervalMs: parsed.data,
    }));
  }

  const publishDemoSensorReading = useCallback(
    (timestamp: number) => {
      const reading = getLatestSensorReading(seriesRef.current);
      const batch = createSensorPublishBatch(deviceTopics, reading, timestamp);
      for (const item of batch) {
        demoBroker.publishVirtual(item.topic, item.payload, {
          qos: item.qos,
          retain: item.retain,
        });
      }
    },
    [demoBroker, deviceTopics],
  );

  function startDevices(): void {
    if (!(transportRef.current instanceof DemoTransport) || statusRef.current !== "connected") {
      return;
    }
    try {
      publishLightState(demoBroker, deviceTopics, lightStateRef.current, Date.now());
      publishDemoSensorReading(Date.now());
    } catch (caught) {
      addLog(
        "error",
        `No se pudo iniciar la simulación: ${describeError(caught, "error desconocido")}`,
      );
      return;
    }
    setDeviceRunning(true);
  }

  function pauseDevices(): void {
    setDeviceRunning(false);
  }

  function updateLight(patch: Partial<LightState>): void {
    if (!(transportRef.current instanceof DemoTransport) || statusRef.current !== "connected") {
      return;
    }
    const next: LightState = {
      ...lightStateRef.current,
      ...patch,
    };
    next.brightness = Math.min(100, Math.max(0, Math.round(next.brightness)));
    lightStateRef.current = next;
    setLightState(next);

    const timestamp = Date.now();
    try {
      publishLightCommand(demoBroker, deviceTopics, next, timestamp);
      publishLightState(demoBroker, deviceTopics, next, timestamp);
    } catch (caught) {
      addLog(
        "error",
        `No se pudo publicar el estado de la luz: ${describeError(caught, "error desconocido")}`,
      );
    }
  }

  // Temporizador de telemetría simulada.
  useEffect(() => {
    if (!deviceRunning || mode !== "demo" || status !== "connected") return;

    const timer = setInterval(() => {
      const nextSeries = advanceSensorSeries(seriesRef.current, randomRef.current);
      seriesRef.current = nextSeries;
      setSensorSeries(nextSeries);

      try {
        publishDemoSensorReading(Date.now());
      } catch (caught) {
        addLog(
          "error",
          `No se pudo publicar la telemetría: ${describeError(caught, "error desconocido")}`,
        );
      }
    }, preferences.deviceIntervalMs);

    return () => clearInterval(timer);
  }, [deviceRunning, mode, status, preferences.deviceIntervalMs, addLog, publishDemoSensorReading]);

  // Limpieza al desmontar el proveedor.
  useEffect(() => {
    return () => {
      operationRef.current += 1;
      const cleanup = cleanupListenersRef.current;
      cleanupListenersRef.current = null;
      cleanup?.();
      const transport = transportRef.current;
      transportRef.current = null;
      if (transport) {
        void transport.disconnect().catch(() => undefined);
      }
    };
  }, []);

  const value: MqttContextValue = {
    hydrated,
    preferences,
    mode,
    status,
    error,
    connectionInfo,
    subscriptions,
    messages: feed.messages,
    logs,
    stats: feed.stats,
    canSimulateDrop: mode === "demo" && status === "connected",
    setMode,
    updateRealConfig,
    regenerateClientId,
    connectDemo,
    connectReal,
    disconnect,
    subscribe,
    unsubscribe,
    publish,
    clearMessages,
    simulateDrop,
    deviceRunning,
    sensorSeries,
    lightState,
    deviceTopics,
    deviceIntervalMs: preferences.deviceIntervalMs,
    setDeviceInterval,
    startDevices,
    pauseDevices,
    updateLight,
  };

  return <MqttContext.Provider value={value}>{children}</MqttContext.Provider>;
}

export function useMqtt(): MqttContextValue {
  const context = useContext(MqttContext);
  if (!context) {
    throw new Error("useMqtt debe usarse dentro de <MqttProvider>.");
  }
  return context;
}
