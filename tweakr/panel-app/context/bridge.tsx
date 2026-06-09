import { createContext, useContext, type ReactNode } from "react";
import type { TweakBridge } from "../hooks/use-ws";

const BridgeContext = createContext<TweakBridge | null>(null);

export interface BridgeProviderProps {
  value: TweakBridge;
  children: ReactNode;
}

/**
 * Provides the WebSocket-backed TweakBridge to descendants so deeply nested
 * control components can call `useBridge().sendEdit(...)` without prop
 * drilling.
 */
export function BridgeProvider({
  value,
  children,
}: BridgeProviderProps) {
  return (
    <BridgeContext.Provider value={value}>{children}</BridgeContext.Provider>
  );
}

export function useBridge(): TweakBridge {
  const ctx = useContext(BridgeContext);
  if (!ctx) {
    throw new Error("useBridge must be used within a <BridgeProvider>");
  }
  return ctx;
}
