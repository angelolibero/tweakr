import type { CompoundTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const PRESETS: Array<{ label: string; w: number; h: number }> = [
  { label: "1:1", w: 1, h: 1 },
  { label: "4:3", w: 4, h: 3 },
  { label: "16:9", w: 16, h: 9 },
  { label: "21:9", w: 21, h: 9 },
];

export default function AspectRatioControl({
  entry,
}: {
  entry: CompoundTweakEntry;
}) {
  const { sendEdit } = useBridge();
  const w = Number(entry.fields.w?.currentValue ?? 1);
  const h = Number(entry.fields.h?.currentValue ?? 1);

  const set = (key: "w" | "h", n: number) => {
    if (Number.isFinite(n) && n > 0) sendEdit(entry.id, Math.round(n), key);
  };

  const matchedPreset = PRESETS.find((p) => p.w === w && p.h === h);

  const onPreset = (label: string) => {
    const p = PRESETS.find((x) => x.label === label);
    if (!p) return;
    sendEdit(entry.id, p.w, "w");
    sendEdit(entry.id, p.h, "h");
  };

  return (
    <div className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-1.5">
      <Input
        type="number"
        className="text-center h-7"
        min={1}
        value={w}
        onChange={(e) => set("w", Number(e.target.value))}
        aria-label="width"
      />
      <span className="text-[10px] text-muted-foreground">:</span>
      <Input
        type="number"
        className="text-center h-7"
        min={1}
        value={h}
        onChange={(e) => set("h", Number(e.target.value))}
        aria-label="height"
      />
      <Select value={matchedPreset?.label ?? ""} onValueChange={onPreset}>
        <SelectTrigger className="w-16 h-7">
          <SelectValue placeholder="—" />
        </SelectTrigger>
        <SelectContent>
          {PRESETS.map((p) => (
            <SelectItem key={p.label} value={p.label}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
