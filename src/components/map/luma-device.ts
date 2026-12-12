import { webgl2Adapter } from "@luma.gl/webgl";
import type { Map as MaplibreMap } from "maplibre-gl";

const attached = new WeakMap<WebGL2RenderingContext, Promise<unknown>>();

/**
 * Attach deck.gl's GPU device (luma.gl) to MapLibre's WebGL context ONCE, before the overlay
 * mounts. Without this, React StrictMode mounts the overlay twice, both Deck instances run the
 * async attach at the same time, and the second throws "WebGL context already attached".
 * When the device already exists, Deck's own attach simply reuses it.
 * Options match what Deck uses for attached contexts (shader + pipeline caching).
 */
export function attachDeckDevice(map: MaplibreMap): Promise<unknown> {
  const gl = map.getCanvas().getContext("webgl2");
  if (!gl) return Promise.resolve(null);
  let pending = attached.get(gl);
  if (!pending) {
    pending = webgl2Adapter.attach(gl, { _cacheShaders: true, _cachePipelines: true });
    attached.set(gl, pending);
  }
  return pending;
}
