import { useState } from "react";
import { Link2, Link2Off } from "lucide-react";
import type { CompoundTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Input } from "../ui/input";
import { Button } from "../ui/button";

const FIELDS = ["tl", "tr", "br", "bl"] as const;
const LABELS: Record<(typeof FIELDS)[number], string> = {
  tl: "TL",
  tr: "TR",
  br: "BR",
  bl: "BL",
};

export default function CornerRadiiControl({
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
          <div key={f} className="relative">
            <Input
              type="number"
              className="pr-5 text-center h-7"
              value={Number(entry.fields[f]?.currentValue ?? 0)}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) set(f, n);
              }}
            />
            <span className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[9px] text-muted-foreground">
              {LABELS[f]}
            </span>
          </div>
        ))}
      </div>
      <Button
        variant="ghost"
        size="iconSm"
        aria-label={linked ? "Unlink corners" : "Link corners"}
        title={linked ? "Unlink corners" : "Link corners"}
        onClick={() => setLinked((v) => !v)}
      >
        {linked ? <Link2 /> : <Link2Off />}
      </Button>
    </div>
  );
}
