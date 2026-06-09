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
          className="group flex h-7 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] pl-1.5 pr-2.5 transition-colors hover:bg-white/[0.06] hover:border-white/15 focus-visible:outline-none focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/25"
        >
          <span
            className="size-4 rounded-[5px] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.25),0_1px_1px_rgba(0,0,0,0.2)]"
            style={{ backgroundColor: swatch }}
          />
          <span className="font-mono text-[11px] uppercase tabular-nums text-muted-foreground transition-colors group-hover:text-foreground">
            {current}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto rounded-xl border-white/10 p-2.5">
        <div className="flex flex-col gap-2.5">
          <HexColorPicker color={swatch} onChange={onPickerChange} />
          <Input
            type="text"
            value={hexDraft}
            spellCheck={false}
            className="font-mono uppercase"
            onChange={(e) => onHexInput(e.target.value)}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
