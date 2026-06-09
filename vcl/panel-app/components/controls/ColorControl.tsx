import { useEffect, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";
import type { AtomicTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Input } from "../ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const DEBOUNCE_MS = 200;

export default function ColorControl({ entry }: { entry: AtomicTweakEntry }) {
  const { sendEdit } = useBridge();
  const current = String(entry.currentValue);
  const [hexDraft, setHexDraft] = useState(current);
  const lastSeenRef = useRef(current);
  const hexTimerRef = useRef<number | null>(null);

  // Sync local hex draft when the upstream value changes (e.g. broadcast).
  useEffect(() => {
    if (current !== lastSeenRef.current) {
      lastSeenRef.current = current;
      setHexDraft(current);
    }
  }, [current]);

  useEffect(() => {
    return () => {
      if (hexTimerRef.current !== null) window.clearTimeout(hexTimerRef.current);
    };
  }, []);

  const send = (c: string) => {
    if (HEX_RE.test(c)) sendEdit(entry.id, c);
  };

  const onPickerChange = (c: string) => {
    setHexDraft(c);
    send(c);
  };

  const onHexInput = (next: string) => {
    setHexDraft(next);
    if (hexTimerRef.current !== null) window.clearTimeout(hexTimerRef.current);
    hexTimerRef.current = window.setTimeout(() => {
      hexTimerRef.current = null;
      send(next);
    }, DEBOUNCE_MS);
  };

  const swatch = HEX_RE.test(current) ? current : "#000000";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Edit ${entry.name} color`}
          className="size-6 rounded border border-input shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          style={{ backgroundColor: swatch }}
        />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2">
        <div className="flex flex-col gap-2">
          <HexColorPicker color={swatch} onChange={onPickerChange} />
          <Input
            type="text"
            value={hexDraft}
            spellCheck={false}
            onChange={(e) => onHexInput(e.target.value)}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
