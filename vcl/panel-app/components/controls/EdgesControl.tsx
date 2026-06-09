import { useState } from "react";
import { Link2, Link2Off } from "lucide-react";
import type { CompoundTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Input } from "../ui/input";
import { Button } from "../ui/button";

const FIELDS = ["top", "right", "bottom", "left"] as const;

export default function EdgesControl({
  entry,
}: {
  entry: CompoundTweakEntry;
}) {
  const { sendEdit } = useBridge();
  const [linked, setLinked] = useState(false);

  const set = (key: string, n: number) => {
    if (linked) {
      for (const f of FIELDS) sendEdit(entry.id, n, f);
    } else {
      sendEdit(entry.id, n, key);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <div className="grid grid-cols-4 gap-1 flex-1">
        {FIELDS.map((f) => (
          <Field
            key={f}
            label={f[0].toUpperCase()}
            value={Number(entry.fields[f]?.currentValue ?? 0)}
            onChange={(n) => set(f, n)}
          />
        ))}
      </div>
      <Button
        variant="ghost"
        size="iconSm"
        aria-label={linked ? "Unlink edges" : "Link edges"}
        title={linked ? "Unlink edges" : "Link edges"}
        onClick={() => setLinked((v) => !v)}
      >
        {linked ? <Link2 /> : <Link2Off />}
      </Button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="relative">
      <Input
        type="number"
        className="pr-4 text-center h-7"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(n);
        }}
      />
      <span className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[9px] text-muted-foreground">
        {label}
      </span>
    </div>
  );
}
