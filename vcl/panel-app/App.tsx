import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Crosshair, MousePointerClick, X } from "lucide-react";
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
  if (status === "live") return "bg-primary";
  if (status === "connecting") return "bg-muted-foreground";
  return "bg-destructive";
}

function statusLabel(status: BridgeStatus): string {
  if (status === "live") return "live";
  if (status === "connecting") return "connecting";
  if (status === "disconnected") return "offline";
  return "error";
}

function handleClose(): void {
  if (typeof window === "undefined" || !window.parent) return;
  window.parent.postMessage({ type: "vcl-close" }, "*");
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
        "group/collapsible border-b last:border-b-0 transition-shadow",
        highlighted && "ring-2 ring-primary ring-inset",
      )}
    >
      <CollapsibleTrigger
        className={cn(
          "flex w-full items-center justify-between px-3 py-2 hover:bg-accent/40 cursor-pointer",
          "text-[10px] uppercase tracking-wider font-semibold text-muted-foreground",
        )}
      >
        <span>{group.owner}</span>
        <div className="flex items-center gap-1">
          <Button
            asChild
            variant="ghost"
            size="iconSm"
            className="size-5 -mr-1"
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
              "size-3 transition-transform duration-150",
              "group-data-[state=closed]/collapsible:-rotate-90",
            )}
          />
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent className="px-3 py-2 space-y-2.5">
        {group.entries.map((entry) => (
          <div key={entry.id} className="space-y-1">
            <Label htmlFor={entry.id} className="text-[10px]">
              {entry.name}
            </Label>
            <ControlDispatch entry={entry} />
          </div>
        ))}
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
      <div className="flex h-full items-center justify-center text-muted-foreground text-xs">
        {emptyLabel}
      </div>
    );
  }
  return (
    <ScrollArea className="h-full">
      <div>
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
      }, 800);
    });
    inspect.consumePick();
    return () => window.cancelAnimationFrame(raf);
  }, [inspect, componentGroups, tokenGroups]);

  const showErrorBar =
    (status === "disconnected" || status === "error") && Boolean(errorMessage);

  return (
    <BridgeProvider value={bridge}>
      <div className="flex h-full flex-col bg-background text-foreground">
        <header className={cn("h-9 px-3 flex items-center justify-between", "border-b bg-card")}>
          <div className="text-[12px] font-bold">Tweakr</div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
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
              onClick={handleClose}
            >
              <X />
            </Button>
          </div>
        </header>

        {showErrorBar && (
          <div className="bg-destructive/90 text-destructive-foreground text-[10px] px-3 py-1 truncate">
            {errorMessage}
          </div>
        )}

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as TabKey)}
          className="flex flex-1 flex-col min-h-0"
        >
          <div className="h-9 px-2 border-b flex items-center">
            <TabsList className="h-7">
              <TabsTrigger value="components">Components</TabsTrigger>
              <TabsTrigger value="tokens">Tokens</TabsTrigger>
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
