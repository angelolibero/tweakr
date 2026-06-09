import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Crosshair, MousePointerClick, SlidersHorizontal, X } from "lucide-react";
import type { TweakEntry, TweakMap, TweakScope } from "../shared/types";
import { Button } from "./components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./components/ui/collapsible";
import { Label } from "./components/ui/label";
import { ScrollArea } from "./components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { cn } from "./lib/utils";
import { BridgeProvider } from "./context/bridge";
import { useTweakBridge, type BridgeStatus } from "./hooks/use-ws";
import { useInspect } from "./hooks/use-inspect";
import { ControlDispatch } from "./components/controls/ControlDispatch";

type ScopeKey = Extract<TweakScope, "component" | "token">;
type TabKey = "components" | "tokens";

// Compact controls (a single toggle or color well) read best as one row:
// label on the left, control on the right. Everything else stacks, with the
// label sitting above a full-width control.
const INLINE_KINDS = new Set(["boolean", "color"]);

const ACRONYMS: Record<string, string> = {
  cta: "CTA",
  url: "URL",
  id: "ID",
  api: "API",
  ui: "UI",
  ux: "UX",
  css: "CSS",
  html: "HTML",
  px: "px",
  rem: "rem",
};

// Turn a raw tweak key (`showBadge`, `paddingY`, `ctaLabel`, `--color-primary`)
// into a human, sentence-case label ("Show badge", "Padding Y", "CTA label").
function humanize(raw: string): string {
  const cleaned = raw
    .replace(/^--/, "")
    .replace(/^(color|text|spacing|radius)-/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  return words
    .map((word, i) => {
      const lower = word.toLowerCase();
      if (ACRONYMS[lower]) return ACRONYMS[lower];
      if (word.length === 1) return word.toUpperCase();
      if (i === 0) return lower.charAt(0).toUpperCase() + lower.slice(1);
      return lower;
    })
    .join(" ");
}

interface OwnerGroup {
  owner: string;
  entries: TweakEntry[];
}

function groupByOwner(map: TweakMap | null, scope: ScopeKey): OwnerGroup[] {
  if (!map) return [];
  const buckets = new Map<string, TweakEntry[]>();
  for (const entry of map.entries) {
    if (entry.scope !== scope) continue;
    const bucket = buckets.get(entry.owner);
    if (bucket) bucket.push(entry);
    else buckets.set(entry.owner, [entry]);
  }
  return Array.from(buckets, ([owner, entries]) => ({ owner, entries }));
}

function statusColor(status: BridgeStatus): string {
  if (status === "live") return "bg-emerald-400";
  if (status === "connecting") return "bg-amber-400";
  return "bg-red-400";
}

function statusLabel(status: BridgeStatus): string {
  if (status === "live") return "Live";
  if (status === "connecting") return "Connecting";
  if (status === "disconnected") return "Offline";
  return "Error";
}

function handleClose(): void {
  if (typeof window === "undefined" || !window.parent) return;
  window.parent.postMessage({ type: "vcl-close" }, "*");
}

interface ControlRowProps {
  entry: TweakEntry;
}

function ControlRow({ entry }: ControlRowProps) {
  const inline = INLINE_KINDS.has(entry.kind);
  const label = humanize(entry.name);
  if (inline) {
    return (
      <div className="flex min-h-[28px] items-center justify-between gap-3">
        <Label htmlFor={entry.id} className="mb-0 truncate">
          {label}
        </Label>
        <ControlDispatch entry={entry} />
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={entry.id}>{label}</Label>
      <ControlDispatch entry={entry} />
    </div>
  );
}

interface OwnerSectionProps {
  group: OwnerGroup;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  highlighted: boolean;
  onLocate: (owner: string) => void;
}

function OwnerSection({
  group,
  open,
  onOpenChange,
  highlighted,
  onLocate,
}: OwnerSectionProps) {
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      data-owner={group.owner}
      className={cn(
        "group/collapsible border-b border-border/70 transition-colors",
        highlighted && "bg-primary/[0.06]",
      )}
    >
      <CollapsibleTrigger
        className={cn(
          "flex w-full items-center justify-between px-4 py-2.5 cursor-pointer",
          "text-[10.5px] uppercase tracking-[0.09em] font-semibold text-muted-foreground",
          "transition-colors hover:text-foreground",
        )}
      >
        <span className="flex items-center gap-2">
          {humanize(group.owner)}
          <span className="rounded-full bg-white/[0.06] px-1.5 py-px text-[9px] font-medium tabular-nums text-muted-foreground/80 normal-case tracking-normal">
            {group.entries.length}
          </span>
        </span>
        <div className="flex items-center gap-1">
          <Button
            asChild
            variant="ghost"
            size="iconSm"
            className="size-6 -mr-1 opacity-0 transition-opacity group-hover/collapsible:opacity-100 focus-visible:opacity-100"
            aria-label={`Locate ${group.owner} in the page`}
            title="Show in page"
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              onLocate(group.owner);
            }}
          >
            <span role="button">
              <Crosshair />
            </span>
          </Button>
          <ChevronDown
            className={cn(
              "size-3.5 text-muted-foreground/70 transition-transform duration-200",
              "group-data-[state=closed]/collapsible:-rotate-90",
            )}
          />
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        <div className="space-y-3.5 px-4 pb-4 pt-0.5">
          {group.entries.map((entry) => (
            <ControlRow key={entry.id} entry={entry} />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

interface ScopePaneProps {
  groups: OwnerGroup[];
  emptyLabel: string;
  hasMap: boolean;
  openState: Record<string, boolean>;
  onOpenChange: (owner: string, open: boolean) => void;
  highlightedOwner: string | null;
  onLocate: (owner: string) => void;
}

function ScopePane(props: ScopePaneProps) {
  const { groups, emptyLabel, hasMap, openState, onOpenChange, highlightedOwner, onLocate } = props;
  if (!hasMap) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-xs">
        Connecting…
      </div>
    );
  }
  if (groups.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
        <p className="text-xs text-muted-foreground">{emptyLabel}</p>
      </div>
    );
  }
  return (
    <ScrollArea className="h-full">
      <div className="pb-4">
        {groups.map((group) => (
          <OwnerSection
            key={group.owner}
            group={group}
            open={openState[group.owner] ?? true}
            onOpenChange={(open) => onOpenChange(group.owner, open)}
            highlighted={highlightedOwner === group.owner}
            onLocate={onLocate}
          />
        ))}
      </div>
    </ScrollArea>
  );
}

export function App() {
  const bridge = useTweakBridge();
  const inspect = useInspect();
  const { map, status, errorMessage } = bridge;

  const componentGroups = useMemo(() => groupByOwner(map, "component"), [map]);
  const tokenGroups = useMemo(() => groupByOwner(map, "token"), [map]);

  const [openState, setOpenState] = useState<Record<string, boolean>>({});
  const [highlightedOwner, setHighlightedOwner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("components");
  const highlightTimerRef = useRef<number | null>(null);

  const setOwnerOpen = useCallback((owner: string, open: boolean) => {
    setOpenState((prev) => ({ ...prev, [owner]: open }));
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const owner = inspect.pickedOwner;
    if (!owner) return;
    const inComponents = componentGroups.some((g) => g.owner === owner);
    const inTokens = tokenGroups.some((g) => g.owner === owner);
    if (!inComponents && !inTokens) {
      inspect.consumePick();
      return;
    }
    setActiveTab(inComponents ? "components" : "tokens");
    setOpenState((prev) => (prev[owner] === true ? prev : { ...prev, [owner]: true }));
    const raf = window.requestAnimationFrame(() => {
      const el = document.querySelector(`[data-owner="${CSS.escape(owner)}"]`);
      if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
      setHighlightedOwner(owner);
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedOwner(null);
        highlightTimerRef.current = null;
      }, 1100);
    });
    inspect.consumePick();
    return () => window.cancelAnimationFrame(raf);
  }, [inspect, componentGroups, tokenGroups]);

  const showErrorBar =
    (status === "disconnected" || status === "error") && Boolean(errorMessage);

  return (
    <BridgeProvider value={bridge}>
      <div className="flex h-full flex-col bg-background text-foreground">
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-border/70 bg-card px-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-[22px] place-items-center rounded-[7px] bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_1px_2px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]">
              <SlidersHorizontal className="size-3" strokeWidth={2.4} />
            </span>
            <span className="text-[13.5px] font-semibold tracking-[-0.01em]">Tweakr</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="mr-0.5 flex items-center gap-1.5 rounded-full bg-white/[0.04] py-1 pl-2 pr-2.5 text-[10px] font-medium text-muted-foreground">
              <span
                className={cn("inline-block size-1.5 rounded-full", statusColor(status))}
                aria-hidden
              />
              <span>{statusLabel(status)}</span>
            </div>
            <Button
              variant="ghost"
              size="iconSm"
              aria-pressed={inspect.active}
              aria-label="Toggle inspect mode"
              title="Inspect (host overlay)"
              className={cn(
                "size-7 rounded-lg text-muted-foreground hover:text-foreground",
                inspect.active &&
                  "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
              )}
              onClick={inspect.toggle}
            >
              <MousePointerClick />
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              aria-label="Close panel"
              className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
              onClick={handleClose}
            >
              <X />
            </Button>
          </div>
        </header>

        {showErrorBar && (
          <div className="shrink-0 bg-destructive/90 text-destructive-foreground text-[10px] px-3.5 py-1.5 truncate">
            {errorMessage}
          </div>
        )}

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as TabKey)}
          className="flex flex-1 flex-col min-h-0"
        >
          <div className="shrink-0 border-b border-border/70 px-3 py-2.5">
            <TabsList className="w-full">
              <TabsTrigger value="components" className="flex-1">
                Components
              </TabsTrigger>
              <TabsTrigger value="tokens" className="flex-1">
                Tokens
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="components" className="flex-1 min-h-0 mt-0 outline-none">
            <ScopePane
              groups={componentGroups}
              emptyLabel="No component tweaks yet."
              hasMap={map !== null}
              openState={openState}
              onOpenChange={setOwnerOpen}
              highlightedOwner={highlightedOwner}
              onLocate={inspect.locate}
            />
          </TabsContent>
          <TabsContent value="tokens" className="flex-1 min-h-0 mt-0 outline-none">
            <ScopePane
              groups={tokenGroups}
              emptyLabel="No token tweaks yet."
              hasMap={map !== null}
              openState={openState}
              onOpenChange={setOwnerOpen}
              highlightedOwner={highlightedOwner}
              onLocate={inspect.locate}
            />
          </TabsContent>
        </Tabs>
      </div>
    </BridgeProvider>
  );
}
