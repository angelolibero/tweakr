import { HexColorPicker } from "react-colorful";
import type { CompoundTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Input } from "../ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";

const NUM_FIELDS = ["x", "y", "blur", "spread"] as const;

export default function ShadowControl({
  entry,
}: {
  entry: CompoundTweakEntry;
}) {
  const { sendEdit } = useBridge();
  const color = String(entry.fields.color?.currentValue ?? "#000000");

  const setN = (key: string, n: number) => sendEdit(entry.id, n, key);
  const setColor = (next: string) => {
    if (/^#[0-9a-fA-F]{6}$/.test(next)) sendEdit(entry.id, next, "color");
  };

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-4 gap-1">
        {NUM_FIELDS.map((f) => (
          <div key={f} className="relative">
            <Input
              type="number"
              className="pr-6 text-center h-7"
              value={Number(entry.fields[f]?.currentValue ?? 0)}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) setN(f, n);
              }}
            />
            <span className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[9px] text-muted-foreground">
              {f}
            </span>
          </div>
        ))}
      </div>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Shadow color"
            className="h-6 w-full rounded-md border border-border ring-offset-background focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            style={{ background: color }}
          />
        </PopoverTrigger>
        <PopoverContent className="w-auto p-2 space-y-2">
          <HexColorPicker color={color} onChange={setColor} />
          <Input
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-6 text-center uppercase"
            maxLength={7}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
