import { useCallback, useEffect, useRef, useState } from "react";
import type {
  EditMessage,
  ServerMessage,
  TweakMap,
} from "../../shared/types";

export type BridgeStatus =
  | "connecting"
  | "live"
  | "disconnected"
  | "error";

export interface TweakBridge {
  map: TweakMap | null;
  status: BridgeStatus;
  errorMessage: string | null;
  sendEdit: (
    id: string,
    newValue: string | number | boolean,
    subKey?: string,
  ) => void;
}

const WS_PATH = "/__tweakr";
const NUMBER_THROTTLE_MS = 60;
const MAX_BACKOFF_MS = 10_000;
const INITIAL_BACKOFF_MS = 500;

function buildUrl(): string {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${location.host}${WS_PATH}`;
}

function isServerMessage(value: unknown): value is ServerMessage {
  if (typeof value !== "object" || value === null) return false;
  const t = (value as { type?: unknown }).type;
  return t === "tweakMap" || t === "error";
}

/**
 * Owns the WebSocket connection to the dev bridge at `/__tweakr`.
 *
 * - Auto-reconnects with exponential backoff (capped at 10s).
 * - Stores the latest TweakMap and surfaces server errors.
 * - Numeric edits per id are throttled to one send per 60ms; other types
 *   send immediately.
 */
export function useTweakBridge(): TweakBridge {
  const [map, setMap] = useState<TweakMap | null>(null);
  const [status, setStatus] = useState<BridgeStatus>("connecting");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const backoffRef = useRef<number>(INITIAL_BACKOFF_MS);
  const numericTimersRef = useRef<Map<string, number>>(new Map());
  const lastNumericSentAtRef = useRef<Map<string, number>>(new Map());
  const unmountedRef = useRef(false);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const scheduleReconnect = useCallback(
    (connect: () => void) => {
      clearReconnectTimer();
      const delay = backoffRef.current;
      backoffRef.current = Math.min(delay * 2, MAX_BACKOFF_MS);
      reconnectTimerRef.current = window.setTimeout(() => {
        reconnectTimerRef.current = null;
        if (!unmountedRef.current) connect();
      }, delay);
    },
    [clearReconnectTimer],
  );

  useEffect(() => {
    unmountedRef.current = false;

    const connect = (): void => {
      if (unmountedRef.current) return;
      setStatus("connecting");
      let ws: WebSocket;
      try {
        ws = new WebSocket(buildUrl());
      } catch {
        setStatus("error");
        scheduleReconnect(connect);
        return;
      }
      socketRef.current = ws;

      ws.addEventListener("open", () => {
        backoffRef.current = INITIAL_BACKOFF_MS;
        setStatus("live");
        setErrorMessage(null);
      });

      ws.addEventListener("message", (event) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(String(event.data));
        } catch {
          return;
        }
        if (!isServerMessage(parsed)) return;
        if (parsed.type === "tweakMap") {
          setMap(parsed.map);
          setErrorMessage(null);
        } else if (parsed.type === "error") {
          setErrorMessage(parsed.message);
        }
      });

      ws.addEventListener("error", () => {
        setStatus("error");
      });

      ws.addEventListener("close", () => {
        socketRef.current = null;
        if (unmountedRef.current) return;
        setStatus("disconnected");
        scheduleReconnect(connect);
      });
    };

    connect();

    return () => {
      unmountedRef.current = true;
      clearReconnectTimer();
      for (const handle of numericTimersRef.current.values()) {
        window.clearTimeout(handle);
      }
      numericTimersRef.current.clear();
      lastNumericSentAtRef.current.clear();
      const ws = socketRef.current;
      socketRef.current = null;
      if (ws && ws.readyState <= WebSocket.OPEN) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, [clearReconnectTimer, scheduleReconnect]);

  const sendRaw = useCallback(
    (id: string, newValue: string | number | boolean, subKey?: string) => {
      const ws = socketRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const payload: EditMessage =
        subKey !== undefined
          ? { type: "edit", id, subKey, newValue }
          : { type: "edit", id, newValue };
      try {
        ws.send(JSON.stringify(payload));
      } catch {
        // ignore; close handler will reconnect
      }
    },
    [],
  );

  const sendEdit = useCallback(
    (id: string, newValue: string | number | boolean, subKey?: string) => {
      // Throttle key scopes throttling per (id, subKey) so concurrent edits
      // on different sub-fields of the same compound don't throttle each other.
      const key = subKey !== undefined ? `${id}.${subKey}` : id;
      if (typeof newValue !== "number") {
        // Cancel any in-flight throttled numeric send for this key.
        const pending = numericTimersRef.current.get(key);
        if (pending !== undefined) {
          window.clearTimeout(pending);
          numericTimersRef.current.delete(key);
        }
        lastNumericSentAtRef.current.delete(key);
        sendRaw(id, newValue, subKey);
        return;
      }
      const now = performance.now();
      const last = lastNumericSentAtRef.current.get(key) ?? -Infinity;
      const elapsed = now - last;
      const existing = numericTimersRef.current.get(key);
      if (existing !== undefined) {
        window.clearTimeout(existing);
        numericTimersRef.current.delete(key);
      }
      if (elapsed >= NUMBER_THROTTLE_MS) {
        lastNumericSentAtRef.current.set(key, now);
        sendRaw(id, newValue, subKey);
        return;
      }
      const delay = NUMBER_THROTTLE_MS - elapsed;
      const handle = window.setTimeout(() => {
        numericTimersRef.current.delete(key);
        lastNumericSentAtRef.current.set(key, performance.now());
        sendRaw(id, newValue, subKey);
      }, delay);
      numericTimersRef.current.set(key, handle);
    },
    [sendRaw],
  );

  return { map, status, errorMessage, sendEdit };
}
