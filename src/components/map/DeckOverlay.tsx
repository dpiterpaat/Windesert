import type { Layer, LayersList, PickingInfo } from "@deck.gl/core";
import type { Map as MaplibreMap } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { useEffect } from "react";
import { useControl } from "react-map-gl/maplibre";

interface DeckOverlayProps {
  /** Builds the layers for a moment in time (ms, same clock as requestAnimationFrame) */
  getLayers: (timeMs: number) => LayersList;
  /** Rebuild the layers every frame (pulse ring, fallback rotor spin) */
  animate: boolean;
  onHover: (info: PickingInfo) => void;
  onClick: (info: PickingInfo) => void;
  onError: (error: Error, layer?: Layer | null) => void;
}

const getCursor = ({ isHovering }: { isHovering: boolean }) => (isHovering ? "pointer" : "");

/**
 * Compatibility patch: @deck.gl/mapbox 9.4 reads `map.transform.height` to scale the near/far
 * clip planes, but MapLibre 6 no longer exposes `map.transform`. Give deck the map height
 * (CSS pixels, same as the old transform.height). `_nearZ`, `_farZ` and `elevation` stay
 * undefined, which makes deck use its own defaults. Remove when deck.gl supports MapLibre 6.
 */
function patchMapForDeck(map: MaplibreMap) {
  const target = map as unknown as { transform?: unknown };
  if (target.transform !== undefined) return;
  Object.defineProperty(target, "transform", {
    configurable: true,
    get: () => ({ height: map.getContainer().clientHeight }),
  });
}

/**
 * deck.gl drawn inside MapLibre's own WebGL context (interleaved), so 3D models and the
 * basemap share one depth buffer. Must be rendered as a child of react-map-gl's <Map>.
 */
export function DeckOverlay({ getLayers, animate, onHover, onClick, onError }: DeckOverlayProps) {
  const overlay = useControl<MapboxOverlay>(({ map }) => {
    patchMapForDeck(map.getMap());
    return new MapboxOverlay({ interleaved: true, getCursor });
  });

  useEffect(() => {
    overlay.setProps({ onHover, onClick, onError });
  }, [overlay, onHover, onClick, onError]);

  useEffect(() => {
    overlay.setProps({ layers: getLayers(performance.now()) });
    if (!animate) return;
    let frame = requestAnimationFrame(function tick(now) {
      overlay.setProps({ layers: getLayers(now) });
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [overlay, getLayers, animate]);

  return null;
}
