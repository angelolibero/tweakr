import { useCallback, useEffect, useRef, useState } from "react";

export interface InspectController {
  active: boolean;
  toggle: () => void;
  pickedOwner: string | null;
  /** Clear the pickedOwner after acting on it. */
  consumePick: () => void;
  /** Ask the host to scroll + flash the given owner. */
  locate: (owner: string) => void;
}

interface InspectPickMessage {
  type: "tweakr-inspect-pick";
  owner: string;
}

function isInspectPick(value: unknown): value is InspectPickMessage {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as { type?: unknown; owner?: unknown };
  return obj.type === "tweakr-inspect-pick" && typeof obj.owner === "string";
}

function postToParent(payload: unknown): void {
  if (typeof window === "undefined" || !window.parent) return;
  try {
    window.parent.postMessage(payload, window.location.origin);
  } catch {
    // ignore
  }
}

/**
 * Owns the inspect-mode handshake with the host page via postMessage.
 *
 * - `toggle()` flips state and notifies the host with tweakr-inspect-on/off.
 * - `locate(owner)` asks the host to scroll + flash that owner in the page.
 * - Listens for tweakr-inspect-pick from the host (origin-checked) and exposes
 *   the picked owner until the consumer calls consumePick().
 * - On unmount, removes the listener and tells the host to leave inspect mode.
 */
export function useInspect(): InspectController {
  const [active, setActive] = useState(false);
  const [pickedOwner, setPickedOwner] = useState<string | null>(null);
  const activeRef = useRef(false);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const toggle = useCallback(() => {
    setActive((prev) => {
      const next = !prev;
      postToParent({ type: next ? "tweakr-inspect-on" : "tweakr-inspect-off" });
      return next;
    });
  }, []);

  const locate = useCallback((owner: string) => {
    postToParent({ type: "tweakr-locate", owner });
  }, []);

  const consumePick = useCallback(() => {
    setPickedOwner(null);
  }, []);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      if (!isInspectPick(ev.data)) return;
      setPickedOwner(ev.data.owner);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (activeRef.current) {
        postToParent({ type: "tweakr-inspect-off" });
      }
    };
  }, []);

  return { active, toggle, pickedOwner, consumePick, locate };
}
