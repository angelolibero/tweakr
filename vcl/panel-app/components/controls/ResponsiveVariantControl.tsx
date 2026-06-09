import { Smartphone, Tablet, Monitor } from "lucide-react";
import type { CompoundTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Input } from "../ui/input";

const FIELDS = [
  { key: "mobile", Icon: Smartphone, label: "Mobile" },
  { key: "tablet", Icon: Tablet, label: "Tablet" },
  { key: "desktop", Icon: Monitor, label: "Desktop" },
] as const;

export default function ResponsiveVariantControl({
  entry,
}: {
  entry: CompoundTweakEntry;
}) {
  const { sendEdit } = useBridge();

  return (
    <div className="grid grid-cols-3 gap-1">
      {FIELDS.map(({ key, Icon, label }) => (
        <div
          key={key}
          className="flex items-center gap-1 rounded-md border border-input bg-input/40 pl-1.5 pr-0.5 h-7"
          title={label}
        >
          <Icon className="size-3 text-muted-foreground shrink-0" />
          <Input
            type="number"
            aria-label={label}
            className="h-6 border-0 bg-transparent text-center px-0"
            value={Number(entry.fields[key]?.currentValue ?? 0)}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) sendEdit(entry.id, n, key);
            }}
          />
        </div>
      ))}
    </div>
  );
}
