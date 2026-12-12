import { Suspense, lazy, useCallback, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Hand, MousePointerClick } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { usePrefersReducedMotion } from "@/components/map/hooks";
import { FAILURE_MODE_LABELS, STATUS_META } from "@/data/turbines";
import type { Turbine } from "@/data/types";
import { STATUS_CLASSES, alarmComponent, formatPercent, topFailureMode } from "@/lib/format";
import { cn } from "@/lib/utils";
import { NacelleDiagram } from "./NacelleDiagram";
import { PARTS, PART_BY_ID, type BreakdownMode, type NacellePart, type PartId } from "./parts";

// three.js is large: load the canvas only when this tab is shown.
const NacelleCanvas = lazy(() => import("./NacelleCanvas"));

interface Fact {
  label: string;
  value: string;
  className?: string;
  /** Long values take the full row */
  wide?: boolean;
}

function partFacts(part: NacellePart, turbine: Turbine): Fact[] {
  switch (part.id) {
    case "main-bearing": {
      const top = topFailureMode(turbine);
      return [
        {
          label: "Health index",
          value: `${turbine.bearingHealth}/100`,
          className: alarmComponent(turbine) === "main-bearing" ? STATUS_CLASSES[turbine.status].text : undefined,
        },
        { label: "Temperature", value: `${turbine.bearingTemperatureC.toFixed(1)} °C` },
        { label: "Vibration", value: `${turbine.vibrationRmsMmS.toFixed(1)} mm/s` },
        {
          label: "Top failure mode",
          value: `${FAILURE_MODE_LABELS[top.mode]} ${formatPercent(top.probability)}`,
          wide: true,
        },
      ];
    }
    case "main-shaft":
      return [{ label: "Rotor", value: turbine.operating ? "Turning" : "Stopped" }];
    case "gearbox": {
      const check = turbine.vibrationCheck;
      const ratio = { label: "Input to output", value: "about 1 : 100" };
      if (!check) return [ratio];
      return [
        {
          label: "Vibration model",
          value: STATUS_META[check.status].label,
          className: STATUS_CLASSES[check.status].text,
        },
        { label: "Fused alarm", value: `${formatPercent(check.share.fused)} of ${check.seconds} s` },
        ratio,
      ];
    }
    case "generator":
      return [
        {
          label: "Power output",
          value: `${turbine.powerOutputMW.toFixed(1)} / ${turbine.ratedPowerMW} MW`,
        },
      ];
  }
}

export function TurbineBreakdown({ turbine, view }: { turbine: Turbine; view: "3d" | "2d" }) {
  const [hovered, setHovered] = useState<PartId | null>(null);
  const [selected, setSelected] = useState<PartId | null>(null);
  const [mode, setMode] = useState<BreakdownMode>("assembled");
  const reducedMotion = usePrefersReducedMotion();

  const focus = hovered ?? selected;
  const focusPart = focus ? PART_BY_ID.get(focus) : undefined;

  // Clicking the pinned part again unpins it.
  const select = useCallback(
    (id: PartId | null) => setSelected((current) => (id !== null && current === id ? null : id)),
    [],
  );

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setSelected(null);
      setHovered(null);
    }
  };

  return (
    <div
      onKeyDown={onKeyDown}
      className="grid gap-4 lg:grid-cols-[minmax(300px,360px)_1fr] lg:grid-rows-[auto_1fr]"
    >
      {/* View switch */}
      <div className="enter-up flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
        <ToggleGroup
          aria-label="Model view"
          value={[mode]}
          onValueChange={(value) => {
            const next = value[0] as BreakdownMode | undefined;
            if (next) setMode(next);
          }}
          spacing={1}
          className="rounded-full border border-border bg-card/60 p-1"
        >
          {(["assembled", "exploded"] as const).map((value) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="h-9 rounded-full px-5 text-[13px] text-muted-foreground capitalize transition-[color,background-color,scale] duration-150 ease-out enabled:active:scale-[0.96] aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground"
            >
              {value}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {/* Stage: 3D model or 2D SCADA diagram */}
      <section
        aria-label={`${view === "3d" ? "3D model" : "2D diagram"} of the nacelle of ${turbine.name}`}
        style={{ "--enter-delay": "80ms" } as CSSProperties}
        className={cn(
          "enter-up relative overflow-hidden rounded-2xl border border-border bg-surface lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[620px]",
          view === "3d" ? "h-[360px] sm:h-[500px]" : "flex flex-col",
          hovered && "cursor-pointer",
        )}
      >
        {view === "3d" ? (
          <>
        {/* Backdrop: soft accent glow and a thin arc, as in the reference */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_55%_45%,color-mix(in_oklch,var(--primary)_9%,transparent),transparent_62%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute top-[-38%] left-[22%] aspect-square w-[92%] rounded-full border border-primary/20"
        />
        <Suspense fallback={<Skeleton className="absolute inset-6 rounded-xl" />}>
          <NacelleCanvas
            focus={focus}
            selected={selected}
            mode={mode}
            status={alarmComponent(turbine) === "main-bearing" ? turbine.status : "healthy"}
            reducedMotion={reducedMotion}
            onHover={setHovered}
            onSelect={select}
          />
        </Suspense>
          </>
        ) : (
          <NacelleDiagram
            turbine={turbine}
            focus={focus}
            mode={mode}
            reducedMotion={reducedMotion}
            onHover={setHovered}
            onSelect={select}
          />
        )}
        {/* Desktop: details float in the stage so they stay in view while you hover */}
        {focusPart ? (
          <PartDetail
            part={focusPart}
            turbine={turbine}
            className={cn("absolute left-3 hidden w-[320px] bg-background/80 backdrop-blur-md lg:flex", view === "3d" ? "bottom-3" : "bottom-11")}
          />
        ) : view === "2d" ? null : (
          <p
            className={cn(
              "pointer-events-none absolute bottom-3 left-4 flex items-center gap-3 text-[11px] text-muted-foreground",
            )}
          >
            <span className="flex items-center gap-1">
              <Hand className="size-3.5" strokeWidth={1.75} /> Drag to turn
            </span>
            <span className="flex items-center gap-1">
              <MousePointerClick className="size-3.5" strokeWidth={1.75} /> Click a part to pin it
            </span>
          </p>
        )}
      </section>

      {/* Parts list and detail */}
      <div
        style={{ "--enter-delay": "160ms" } as CSSProperties}
        className="enter-up flex flex-col gap-3 lg:col-start-1 lg:row-start-2"
      >
        <section aria-label="Parts" className="rounded-2xl border border-border bg-card/60 p-2.5">
          <ul className="flex flex-col gap-1">
            {PARTS.map((part) => {
              const active = focus === part.id;
              return (
                <li key={part.id}>
                  <Button
                    variant="ghost"
                    aria-pressed={selected === part.id}
                    onPointerEnter={() => setHovered(part.id)}
                    onPointerLeave={() => setHovered(null)}
                    onFocus={() => setHovered(part.id)}
                    onBlur={() => setHovered(null)}
                    onClick={() => select(part.id)}
                    className={cn(
                      "h-auto w-full justify-start gap-3 rounded-md px-2.5 py-2 text-left whitespace-normal",
                      active && "bg-accent dark:bg-accent",
                      selected === part.id && "ring-1 ring-primary/30",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] transition-colors duration-150",
                        active
                          ? "border-primary/60 text-primary"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {part.letter}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-[13px] font-medium">{part.name}</span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {part.role}
                      </span>
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Mobile and tablet: details below the list */}
        <PartDetail part={focusPart} turbine={turbine} className="lg:hidden" />
      </div>
    </div>
  );
}

function PartDetail({
  part,
  turbine,
  className,
}: {
  part?: NacellePart;
  turbine: Turbine;
  className?: string;
}) {
  if (!part) {
    return (
      <div
        className={cn(
          "flex min-h-[188px] flex-col justify-center rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground",
          className,
        )}
      >
        Select a part to isolate it on the turbine.
      </div>
    );
  }

  const showsStatus = part.id === alarmComponent(turbine);
  return (
    <section
      aria-live="polite"
      aria-label={`${part.name} details`}
      className={cn(
        "flex min-h-[188px] flex-col gap-3 rounded-2xl border border-border bg-card/60 p-4",
        className,
      )}
    >
      <header className="flex items-center gap-2">
        <span className="font-mono text-[11px] text-primary">{part.letter}</span>
        <h3 className="text-sm font-medium">{part.name}</h3>
        {showsStatus && (
          <span
            className={cn(
              "ml-auto rounded-full border px-2 py-0.5 text-[11px] font-medium",
              STATUS_CLASSES[turbine.status].border,
              STATUS_CLASSES[turbine.status].text,
            )}
          >
            {STATUS_META[turbine.status].label}
          </span>
        )}
      </header>
      <p className="text-xs text-pretty text-muted-foreground">{part.description}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {partFacts(part, turbine).map((fact) => (
          <div key={fact.label} className={cn("min-w-0", fact.wide && "col-span-2")}>
            <dt className="text-[11px] text-muted-foreground">{fact.label}</dt>
            <dd className={cn("truncate font-mono text-[13px] tabular-nums", fact.className)}>
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-[11px] text-muted-foreground">
        Sensors: {part.sensors.length ? part.sensors.join(", ") : "none on this part"}
      </p>
    </section>
  );
}
