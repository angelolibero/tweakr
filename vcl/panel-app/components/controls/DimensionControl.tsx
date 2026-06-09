import type { AtomicTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Slider } from "../ui/slider";

export default function DimensionControl({ entry }: { entry: AtomicTweakEntry }) {
  const { sendEdit } = useBridge();
  const min = entry.meta?.min ?? 0;
  const max = entry.meta?.max ?? 64;
  const step = entry.meta?.step ?? 1;
  const unit = entry.meta?.unit ?? "";
  const value = Number(entry.currentValue);

  return (
    <div className="flex items-center gap-3">
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([v]) => sendEdit(entry.id, v)}
      />
      <div className="min-w-[2.75rem] shrink-0 text-right font-mono text-[11px] tabular-nums text-foreground/75">
        {value}
        <span className="text-muted-foreground/70">{unit}</span>
      </div>
    </div>
  );
}
