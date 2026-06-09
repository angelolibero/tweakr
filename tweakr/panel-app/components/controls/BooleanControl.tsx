import type { AtomicTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import { Switch } from "../ui/switch";

export default function BooleanControl({ entry }: { entry: AtomicTweakEntry }) {
  const { sendEdit } = useBridge();
  const checked = Boolean(entry.currentValue);

  return (
    <Switch
      checked={checked}
      onCheckedChange={(v) => sendEdit(entry.id, v)}
    />
  );
}
