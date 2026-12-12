import { House, Minus, Navigation2, Plus } from "lucide-react";
import { useEffect, useState, type ReactElement } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { CAMERA, easeMove, INITIAL_VIEW_STATE } from "./map-config";
import { GLASS } from "./status-classes";

interface MapControlsProps {
  map: MapRef | null;
  reducedMotion: boolean;
  className?: string;
}

// Press feedback: scale to exactly 0.96, only `scale` is transitioned.
const BUTTON_CLASS = cn(
  GLASS,
  "size-9 rounded-xl text-foreground hover:bg-accent",
  "transition-[scale] duration-150 ease-snappy active:scale-[0.96] active:not-aria-[haspopup]:translate-y-0",
);

function ControlButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="secondary"
            size="icon"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            className={BUTTON_CLASS}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}

/** Zoom, reset view and compass. Sits at the bottom right, above the map attribution. */
export function MapControls({ map, reducedMotion, className }: MapControlsProps) {
  const [bearing, setBearing] = useState(INITIAL_VIEW_STATE.bearing);

  useEffect(() => {
    if (!map) return;
    const instance = map.getMap();
    const update = () => setBearing(instance.getBearing());
    update();
    instance.on("rotate", update);
    return () => {
      instance.off("rotate", update);
    };
  }, [map]);

  const duration = (ms: number) => (reducedMotion ? 0 : ms);
  const disabled = !map;

  const zoomIn = () => map?.getMap().zoomIn({ duration: duration(CAMERA.controlDurationMs) });
  const zoomOut = () => map?.getMap().zoomOut({ duration: duration(CAMERA.controlDurationMs) });
  const resetView = () =>
    map?.getMap().easeTo({
      center: [INITIAL_VIEW_STATE.longitude, INITIAL_VIEW_STATE.latitude],
      zoom: INITIAL_VIEW_STATE.zoom,
      pitch: INITIAL_VIEW_STATE.pitch,
      bearing: INITIAL_VIEW_STATE.bearing,
      duration: duration(CAMERA.flyDurationMs),
      easing: easeMove,
    });
  const resetNorth = () =>
    map?.getMap().resetNorth({ duration: duration(CAMERA.flyDurationMs * 0.6), easing: easeMove });

  const rounded = Math.round(((bearing % 360) + 360) % 360);

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <ControlButton label="Zoom in" onClick={zoomIn} disabled={disabled}>
        <Plus aria-hidden strokeWidth={1.75} />
      </ControlButton>
      <ControlButton label="Zoom out" onClick={zoomOut} disabled={disabled}>
        <Minus aria-hidden strokeWidth={1.75} />
      </ControlButton>
      <ControlButton label="Reset view" onClick={resetView} disabled={disabled}>
        <House aria-hidden strokeWidth={1.75} />
      </ControlButton>
      <ControlButton label={`Reset north (bearing ${rounded}°)`} onClick={resetNorth} disabled={disabled}>
        <Navigation2
          aria-hidden
          strokeWidth={1.75}
          className="fill-foreground/20"
          style={{ transform: `rotate(${-bearing}deg)` }}
        />
      </ControlButton>
    </div>
  );
}
