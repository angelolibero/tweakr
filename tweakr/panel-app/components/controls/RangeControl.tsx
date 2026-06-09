import type { CompoundTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Input } from "../ui/input";

export default function RangeControl({
  entry,
}: {
  entry: CompoundTweakEntry;
}) {
  const { sendEdit } = useBridge();
  const min = Number(entry.fields.min?.currentValue ?? 0);
  const max = Number(entry.fields.max?.currentValue ?? 0);

  const setMin = (n: number) => {
    if (!Number.isFinite(n)) return;
    const clamped = Math.min(n, max);
    sendEdit(entry.id, clamped, "min");
  };
  const setMax = (n: number) => {
    if (!Number.isFinite(n)) return;
    const clamped = Math.max(n, min);
    sendEdit(entry.id, clamped, "max");
  };

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
      <Input
        type="number"
        className="text-center h-7"
        value={min}
        onChange={(e) => setMin(Number(e.target.value))}
        aria-label="min"
      />
      <span className="text-[10px] text-muted-foreground">–</span>
      <Input
        type="number"
        className="text-center h-7"
        value={max}
        onChange={(e) => setMax(Number(e.target.value))}
        aria-label="max"
      />
    </div>
  );
}
