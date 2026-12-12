import type { HealthStatus } from "@/data/types";
import { WIND_FARM } from "@/data/turbines";
import { cubicBezier } from "./cubic-bezier";

/** Free CARTO basemap, no API key. Its attribution must stay visible. */
export const MAP_STYLE_URL = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

/** Made by the Blender agent: meters, Y-up glTF, base at origin, looping "RotorSpin" animation. */
export const TURBINE_MODEL_URL = "/models/turbine.glb";

export const INITIAL_VIEW_STATE = {
  longitude: WIND_FARM.center[0],
  latitude: WIND_FARM.center[1],
  zoom: 14.6,
  pitch: 60,
  bearing: -20,
};

export const MAX_PITCH = 75;

export const CAMERA = {
  focusZoom: 16.3,
  focusPitch: 65,
  flyDurationMs: 900,
  /** Zoom buttons and reset north */
  controlDurationMs: 300,
};

/** Same curve as the --ease-move token in index.css. */
export const easeMove = cubicBezier(0.77, 0, 0.175, 1);

export type RGB = [number, number, number];

/**
 * The ONLY place with raw colors. deck.gl and MapLibre paint need RGB values, not CSS tokens.
 * Each value is the sRGB version of the theme token named in the comment (index.css, .dark).
 */
export const MAP_COLORS = {
  status: {
    healthy: [122, 122, 122], // --status-healthy oklch(0.58 0 0)
    monitor: [171, 171, 171], // --status-monitor oklch(0.74 0 0)
    warning: [251, 182, 27], // --status-warning oklch(0.82 0.165 80)
    critical: [243, 65, 60], // --status-critical oklch(0.64 0.215 27)
  } satisfies Record<HealthStatus, RGB>,
  background: [23, 23, 23] as RGB, // --background oklch(0.205 0 0)
  water: [28, 32, 35] as RGB, // --background with a little blue, for lakes and sea
  labelText: [232, 232, 232] as RGB, // --foreground oklch(0.93 0 0)
  labelBackground: [34, 34, 34] as RGB, // --popover oklch(0.25 0 0)
  labelBorder: [255, 255, 255] as RGB, // --border is white at 11%
  model: [200, 200, 200] as RGB, // neutral light gray for the fallback turbine mesh
};

export const rgba = (rgb: RGB, alpha = 255): [number, number, number, number] => [rgb[0], rgb[1], rgb[2], alpha];
export const rgbString = (rgb: RGB) => `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

/** Turbine geometry in meters (V136-4.2 MW class). Used by the fallback mesh and label height. */
export const TURBINE_SIZE = {
  hubHeightM: 110,
  rotorRadiusM: 68, // tip at 178 m, same as the glb
  /** Draw the models a bit larger than real life so they read well at farm zoom. */
  sizeScale: 1.35,
};

/** Rotors face the prevailing south-southwest wind, which also turns them toward the default camera. */
export const WIND_FROM_DEG = 200;

/** Rotor speed for the fallback mesh (real V136 rotors turn at about 12 rpm). */
export const FALLBACK_ROTOR_RPM = 12;

export const RING_RADIUS_M = 70;
export const PULSE_PERIOD_MS = 1600;

/** Label floats just above the blade tips of the (scaled) model. */
export const LABEL_ALTITUDE_M =
  (TURBINE_SIZE.hubHeightM + TURBINE_SIZE.rotorRadiusM) * TURBINE_SIZE.sizeScale + 30;

/** Theme mono font. Loaded before the label layer builds its glyph atlas. */
export const LABEL_FONT_FAMILY = '"Geist Mono Variable", ui-monospace, monospace';
export const LABEL_FONT_PROBE = '600 11px "Geist Mono Variable"';
