import type { AtomicTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

export default function FontWeightControl({ entry }: { entry: AtomicTweakEntry }) {
  const { sendEdit } = useBridge();
  const options = entry.meta?.options ?? [];
  const value = String(entry.currentValue);

  return (
    <Select value={value} onValueChange={(v) => sendEdit(entry.id, v)}>
      <SelectTrigger>
        <SelectValue placeholder="Weight…" />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt} value={opt} style={{ fontWeight: opt }}>
            {opt}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
