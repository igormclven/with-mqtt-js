export type ConnectionMode = "demo" | "real";

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnecting"
  | "error";

export type QoS = 0 | 1 | 2;

export type ProtocolVersion = 4 | 5;

export interface LastWillConfig {
  enabled: boolean;
  topic: string;
  payload: string;
  qos: QoS;
  retain: boolean;
}

export interface RealConnectionConfig {
  url: string;
  clientId: string;
  username?: string;
  password?: string;
  protocolVersion: ProtocolVersion;
  clean: boolean;
  keepalive: number;
  reconnectPeriod: number;
  connectTimeout: number;
  will?: LastWillConfig;
}

export interface DemoConnectionConfig {
  clientId: string;
  will?: LastWillConfig;
}

export interface PayloadSnapshot {
  bytes: Uint8Array;
  /** Tamaño original del payload en bytes, aunque se haya recortado. */
  size: number;
  truncated: boolean;
}

export interface MqttMessage {
  id: string;
  direction: "in" | "out";
  topic: string;
  payload: PayloadSnapshot;
  timestamp: number;
  qos: QoS;
  retain: boolean;
  dup: boolean;
}

export interface Subscription {
  id: string;
  filter: string;
  qos: QoS;
  grantedQos?: QoS;
}

export interface PublishInput {
  topic: string;
  payload: Uint8Array;
  qos: QoS;
  retain: boolean;
}

export type LogLevel = "info" | "success" | "warning" | "error";

export interface LogEntry {
  id: string;
  timestamp: number;
  level: LogLevel;
  message: string;
}

export interface MqttStats {
  received: number;
  published: number;
  bytesReceived: number;
  bytesPublished: number;
  dropped: number;
}

export interface TransportStateEvent {
  status: ConnectionStatus;
  error?: string;
}

export interface IncomingMessageEvent {
  topic: string;
  payload: Uint8Array;
  qos: QoS;
  retain: boolean;
  dup: boolean;
}

export interface TransportLogEvent {
  level: LogLevel;
  message: string;
}

export interface SubscribeResult {
  filter: string;
  qos: QoS;
  grantedQos: QoS;
}

export interface TransportEventMap {
  state: TransportStateEvent;
  message: IncomingMessageEvent;
  log: TransportLogEvent;
}

export type TransportListener<K extends keyof TransportEventMap> = (
  payload: TransportEventMap[K],
) => void;

export interface MqttTransport {
  on<K extends keyof TransportEventMap>(event: K, listener: TransportListener<K>): () => void;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(filter: string, qos: QoS): Promise<SubscribeResult>;
  unsubscribe(filter: string): Promise<void>;
  publish(input: PublishInput): Promise<void>;
}
