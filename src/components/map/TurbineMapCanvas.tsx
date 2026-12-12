import "maplibre-gl/dist/maplibre-gl.css";
import "./turbine-map.css";
// MapLibre finds its worker next to its own file, which breaks when Vite pre-bundles it.
// Hand it the worker URL directly (works in dev and in the production build).
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import type { Layer, PickingInfo } from "@deck.gl/core";
import type { Map as MaplibreMap } from "maplibre-gl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Map as MapGL, type MapRef } from "react-map-gl/maplibre";
import type { Turbine } from "@/data/types";
import { cn } from "@/lib/utils";
import { DeckOverlay } from "./DeckOverlay";
import { attachDeckDevice } from "./luma-device";
import { useFontReady, useLatest, useModelAvailability, usePrefersReducedMotion } from "./hooks";
import {
  CAMERA,
  easeMove,
  INITIAL_VIEW_STATE,
  LABEL_FONT_PROBE,
  MAP_COLORS,
  MAP_STYLE_URL,
  MAX_PITCH,
  rgbString,
  TURBINE_MODEL_URL,
} from "./map-config";
import { MapControls } from "./MapControls";
import { MapLegend } from "./MapLegend";
import { buildTurbineLayers, type TurbineGroups, type TurbineModelMode } from "./turbine-layers";
import type { TurbineMapProps } from "./TurbineMap";
import { TurbineTooltip } from "./TurbineTooltip";

const LAND_LAYERS = ["landcover", "park_national_park", "park_nature_reserve", "landuse"];
const TOOLTIP_GAP = 14;
const EDGE = 8;

/** Blend the CARTO dark style with the app background. */
function tintBasemap(map: MaplibreMap) {
  const land = rgbString(MAP_COLORS.background);
  const paint = (id: string, property: "background-color" | "fill-color", value: string) => {
    if (map.getLayer(id)) map.setPaintProperty(id, property, value);
  };
  paint("background", "background-color", land);
  for (const id of LAND_LAYERS) paint(id, "fill-color", land);
  paint("water", "fill-color", rgbString(MAP_COLORS.water));
}

function pickTurbine(info: PickingInfo, turbines: Turbine[]): Turbine | null {
  const object = info.object as Turbine | undefined;
  return object && turbines.includes(object) ? object : null;
}

export default function TurbineMapCanvas({ turbines, selectedId = null, onSelect, className }: TurbineMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapRef>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const movingRef = useRef(false);
  const cancelFlightRef = useRef<(() => void) | null>(null);

  const [map, setMap] = useState<MapRef | null>(null);
  const [hovered, setHovered] = useState<Turbine | null>(null);
  const [modelFailed, setModelFailed] = useState(false);
  // The overlay mounts only after its GPU device is attached (see luma-device.ts).
  const [deckReady, setDeckReady] = useState(false);

  const reducedMotion = usePrefersReducedMotion();
  const modelStatus = useModelAvailability(TURBINE_MODEL_URL);
  const labelsReady = useFontReady(LABEL_FONT_PROBE);

  const turbinesRef = useLatest(turbines);
  const onSelectRef = useLatest(onSelect);
  const reducedMotionRef = useLatest(reducedMotion);

  const groups = useMemo<TurbineGroups>(
    () => ({
      all: turbines,
      operating: turbines.filter((t) => t.operating),
      stopped: turbines.filter((t) => !t.operating),
      critical: turbines.filter((t) => t.status === "critical"),
    }),
    [turbines],
  );

  const model: TurbineModelMode = modelFailed
    ? "fallback"
    : modelStatus === "ready"
      ? "glb"
      : modelStatus === "missing"
        ? "fallback"
        : "none";
  const motion = !reducedMotion;
  const hoveredId = hovered?.id ?? null;

  const getLayers = useCallback(
    (timeMs: number) =>
      buildTurbineLayers({ groups, hoveredId, selectedId, model, motion, labelsReady }, timeMs),
    [groups, hoveredId, selectedId, model, motion, labelsReady],
  );
  // The glb spins by itself (deck.gl animation). Frame updates are only for the pulse and the fallback rotors.
  const animate =
    motion && (groups.critical.length > 0 || (model === "fallback" && groups.operating.length > 0));

  // Tooltip follows the pointer through a transform: no React render per pointer move.
  const positionTooltip = useCallback(() => {
    const el = tooltipRef.current;
    const box = containerRef.current;
    if (!el || !box) return;
    const { x, y } = pointerRef.current;
    const maxLeft = box.clientWidth - el.offsetWidth - EDGE;
    const maxTop = box.clientHeight - el.offsetHeight - EDGE;
    let left = x + TOOLTIP_GAP;
    let top = y + TOOLTIP_GAP;
    if (left > maxLeft) left = x - TOOLTIP_GAP - el.offsetWidth;
    if (top > maxTop) top = y - TOOLTIP_GAP - el.offsetHeight;
    left = Math.min(Math.max(left, EDGE), Math.max(maxLeft, EDGE));
    top = Math.min(Math.max(top, EDGE), Math.max(maxTop, EDGE));
    el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }, []);

  // New content can change the card size, so place it again after it renders.
  useLayoutEffect(() => {
    if (hovered) positionTooltip();
  }, [hovered, positionTooltip]);

  const handleHover = useCallback(
    (info: PickingInfo) => {
      const turbine = movingRef.current ? null : pickTurbine(info, turbinesRef.current);
      pointerRef.current = { x: info.x, y: info.y };
      setHovered((previous) => (previous === turbine ? previous : turbine));
      if (turbine) positionTooltip();
    },
    [positionTooltip, turbinesRef],
  );

  const handleClick = useCallback(
    (info: PickingInfo) => {
      const turbine = pickTurbine(info, turbinesRef.current);
      if (!turbine) return;
      setHovered(null);
      cancelFlightRef.current?.();

      const instance = mapRef.current?.getMap();
      if (!instance || reducedMotionRef.current) {
        onSelectRef.current(turbine);
        return;
      }

      const [lng, lat] = turbine.position;
      instance.easeTo({
        center: [lng, lat],
        zoom: CAMERA.focusZoom,
        pitch: CAMERA.focusPitch,
        bearing: instance.getBearing(),
        duration: CAMERA.flyDurationMs,
        easing: easeMove,
        essential: true,
      });

      // moveend also fires when the user (or a new click) interrupts the flight.
      // Only open the detail page if the camera really arrived.
      function stop() {
        instance?.off("moveend", handleArrival);
        cancelFlightRef.current = null;
      }
      function handleArrival() {
        stop();
        if (!instance) return;
        const center = instance.getCenter();
        const arrived =
          Math.abs(center.lng - lng) < 1e-5 &&
          Math.abs(center.lat - lat) < 1e-5 &&
          Math.abs(instance.getZoom() - CAMERA.focusZoom) < 0.01;
        if (arrived) onSelectRef.current(turbine!);
      }
      instance.on("moveend", handleArrival);
      cancelFlightRef.current = stop;
    },
    [onSelectRef, reducedMotionRef, turbinesRef],
  );

  useEffect(() => () => cancelFlightRef.current?.(), []);

  const handleError = useCallback((error: Error, layer?: Layer | null) => {
    if (layer?.id.startsWith("turbine-models")) {
      console.warn("[TurbineMap] Could not load /models/turbine.glb, showing the fallback turbine.", error);
      setModelFailed(true);
      return;
    }
    console.error(error);
  }, []);

  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const handleLoad = useCallback(() => {
    const instance = mapRef.current?.getMap();
    if (!instance) return;
    tintBasemap(instance);
    setMap(mapRef.current);
    const ready = () => {
      if (aliveRef.current) setDeckReady(true);
    };
    attachDeckDevice(instance).then(ready, (error: unknown) => {
      console.error(error);
      ready();
    });
  }, []);

  const handleMoveStart = useCallback(() => {
    movingRef.current = true;
    setHovered(null);
  }, []);

  const handleMoveEnd = useCallback(() => {
    movingRef.current = false;
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn("windesert-map relative h-full w-full overflow-hidden bg-background", className)}
    >
      <MapGL
        ref={mapRef}
        initialViewState={INITIAL_VIEW_STATE}
        mapStyle={MAP_STYLE_URL}
        workerUrl={maplibreWorkerUrl}
        maxPitch={MAX_PITCH}
        attributionControl={{ compact: true }}
        canvasContextAttributes={{ antialias: true }}
        onLoad={handleLoad}
        onMoveStart={handleMoveStart}
        onMoveEnd={handleMoveEnd}
      >
        {deckReady && (
          <DeckOverlay
            getLayers={getLayers}
            animate={animate}
            onHover={handleHover}
            onClick={handleClick}
            onError={handleError}
          />
        )}
      </MapGL>

      <TurbineTooltip ref={tooltipRef} turbine={hovered} />
      <MapLegend turbines={turbines} className="absolute bottom-3 left-3 z-10" />
      <MapControls map={map} reducedMotion={reducedMotion} className="absolute right-3 bottom-12 z-10" />
    </div>
  );
}
