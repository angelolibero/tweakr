import type { AtomicTweakEntry } from "../../../shared/types";
import { useBridge } from "../../context/bridge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

export default function TokenRefControl({
  entry,
}: {
  entry: AtomicTweakEntry;
}) {
  const { sendEdit, map } = useBridge();
  const prefix = entry.meta?.tokenPrefix ?? "colors";
  const value = String(entry.currentValue);

  const tokens =
    map?.entries.filter(
      (e) => e.scope === "token" && e.owner === prefix,
    ) ?? [];

  if (tokens.length === 0) {
    return (
      <Select disabled value="">
        <SelectTrigger>
          <SelectValue placeholder={`(no ${prefix} tokens)`} />
        </SelectTrigger>
        <SelectContent />
      </Select>
    );
  }

  return (
    <Select value={value} onValueChange={(v) => sendEdit(entry.id, v)}>
      <SelectTrigger>
        <SelectValue placeholder={`Pick ${prefix}…`} />
      </SelectTrigger>
      <SelectContent>
        {tokens.map((t) => (
          <SelectItem key={t.name} value={t.name}>
            <span className="flex items-center gap-2">
              {prefix === "colors" && (
                <span
                  className="size-3 rounded-sm border border-border"
                  style={{ background: `var(--color-${t.name})` }}
                />
              )}
              <span>{t.name}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
