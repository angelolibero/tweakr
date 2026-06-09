import { useEffect, useRef } from "react";
import type { AtomicTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Textarea } from "../ui/textarea";

const DEBOUNCE_MS = 200;

export default function TextareaControl({ entry }: { entry: AtomicTweakEntry }) {
  const { sendEdit } = useBridge();
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const onChange = (next: string) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      sendEdit(entry.id, next);
    }, DEBOUNCE_MS);
  };

  return (
    <Textarea
      defaultValue={String(entry.currentValue)}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
