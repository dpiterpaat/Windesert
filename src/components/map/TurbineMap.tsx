import { lazy, Suspense } from "react";
import type { Turbine } from "@/data/types";
import { cn } from "@/lib/utils";

export interface TurbineMapProps {
  turbines: Turbine[];
  selectedId?: string | null;
  /** Called after the camera has flown to the clicked turbine */
  onSelect: (turbine: Turbine) => void;
  className?: string;
}

// MapLibre + deck.gl are large. Load them in their own chunk so other pages stay light.
const TurbineMapCanvas = lazy(() => import("./TurbineMapCanvas"));

/**
 * Hero map: dark tilted basemap with the 3D turbines, colored by main bearing health.
 * Fills its parent. Keep the top ~80px free for overlays; map controls sit at the bottom.
 */
export function TurbineMap(props: TurbineMapProps) {
  return (
    <Suspense fallback={<div aria-busy="true" className={cn("h-full w-full bg-background", props.className)} />}>
      <TurbineMapCanvas {...props} />
    </Suspense>
  );
}

export default TurbineMap;
