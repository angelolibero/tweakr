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
    <div className="flex items-center gap-2">
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([v]) => sendEdit(entry.id, v)}
      />
      <div className="w-12 text-right font-mono text-[11px] text-muted-foreground">
        {value}
        {unit}
      </div>
    </div>
  );
}
