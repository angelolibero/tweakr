import type { ComponentType } from "react";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
} from "lucide-react";
import type { AtomicTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  left: AlignLeft,
  center: AlignCenter,
  right: AlignRight,
  justify: AlignJustify,
  top: AlignStartVertical,
  middle: AlignCenterVertical,
  bottom: AlignEndVertical,
};

export default function AlignmentControl({ entry }: { entry: AtomicTweakEntry }) {
  const { sendEdit } = useBridge();
  const options = entry.meta?.options ?? [];
  const value = String(entry.currentValue);

  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => v && sendEdit(entry.id, v)}
    >
      {options.map((opt) => {
        const Icon = ICONS[opt];
        return (
          <ToggleGroupItem
            key={opt}
            value={opt}
            size={Icon ? "icon" : "default"}
            aria-label={opt}
          >
            {Icon ? <Icon /> : <span className="text-[10px]">{opt}</span>}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
