import type { TransportEventMap, TransportListener } from "./types";

type AnyTransportListener = (payload: never) => void;

export class TransportEmitter {
  private readonly listeners = new Map<keyof TransportEventMap, Set<AnyTransportListener>>();

  on<K extends keyof TransportEventMap>(event: K, listener: TransportListener<K>): () => void {
    const typedListener = listener as unknown as AnyTransportListener;
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(typedListener);
    return () => {
      set?.delete(typedListener);
    };
  }

  emit<K extends keyof TransportEventMap>(event: K, payload: TransportEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of [...set]) {
      (listener as unknown as TransportListener<K>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
