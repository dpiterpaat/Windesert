import type { LayersList } from "@deck.gl/core";
import { ScatterplotLayer, TextLayer } from "@deck.gl/layers";
import { ScenegraphLayer, SimpleMeshLayer } from "@deck.gl/mesh-layers";
import type { Turbine } from "@/data/types";
import { ConstantPixelSizeExtension } from "./constant-pixel-size-extension";
import { createRotorMesh, createTowerMesh, FALLBACK_ROTOR_OFFSET } from "./fallback-meshes";
import {
  FALLBACK_ROTOR_RPM,
  LABEL_ALTITUDE_M,
  LABEL_FONT_FAMILY,
  MAP_COLORS,
  PULSE_PERIOD_MS,
  RING_RADIUS_M,
  rgba,
  TURBINE_MODEL_URL,
  TURBINE_SIZE,
  WIND_FROM_DEG,
} from "./map-config";

export type TurbineModelMode = "glb" | "fallback" | "none";

export interface TurbineGroups {
  all: Turbine[];
  operating: Turbine[];
  stopped: Turbine[];
  critical: Turbine[];
}

export interface TurbineLayerInput {
  groups: TurbineGroups;
  hoveredId: string | null;
  selectedId: string | null;
  model: TurbineModelMode;
  /** false under prefers-reduced-motion: rotors stand still, no pulse */
  motion: boolean;
  /** Label font is loaded, so the glyph atlas can be built */
  labelsReady: boolean;
}

// Props below are module constants on purpose: the layers are rebuilt every animation
// frame, and deck.gl compares object props by reference.
const SPIN_ALL = { "*": { speed: 1 } };
const NO_DEPTH = { depthWriteEnabled: false };
const ALWAYS_ON_TOP = { depthCompare: "always", depthWriteEnabled: false } as const;
const LABEL_FONT_SETTINGS = { sdf: true, fontSize: 64, buffer: 6 };
const RING_TRANSITIONS = { getFillColor: 120, getLineColor: 120, getLineWidth: 120, getRadius: 120 };
const FALLBACK_MATERIAL = { ambient: 0.5, diffuse: 0.6, shininess: 24, specularColor: [40, 44, 52] as [number, number, number] };

/**
 * Rotation for the glTF: roll 90 stands the Y-up model upright (Y becomes Z), yaw turns it.
 * After the roll, the glTF front (+Z) points south; yaw turns it to face WIND_FROM_DEG.
 */
const GLB_ORIENTATION: [number, number, number] = [0, 180 - WIND_FROM_DEG, 90];

/** Fallback mesh faces +X (east). Yaw turns it to face WIND_FROM_DEG. */
const FALLBACK_YAW = 90 - WIND_FROM_DEG;
const FALLBACK_TOWER_ORIENTATION: [number, number, number] = [0, FALLBACK_YAW, 0];
const FALLBACK_ROTOR_TRANSLATION: [number, number, number] = (() => {
  const yaw = (FALLBACK_YAW * Math.PI) / 180;
  const [x, , z] = FALLBACK_ROTOR_OFFSET;
  const s = TURBINE_SIZE.sizeScale;
  return [Math.cos(yaw) * x * s, Math.sin(yaw) * x * s, z * s];
})();

let towerMesh: ReturnType<typeof createTowerMesh> | null = null;
let rotorMesh: ReturnType<typeof createRotorMesh> | null = null;

// Label pill: text centered, a status dot in the wider left padding, whole pill centered on the turbine.
const LABEL_SIZE = 11;
const LABEL_CHARS = 5; // "WT-04"
const LABEL_TEXT_WIDTH = LABEL_CHARS * 0.6 * LABEL_SIZE; // mono font, 0.6em advance
const LABEL_PADDING: [number, number, number, number] = [17, 4, 8, 4]; // left, top, right, bottom
const LABEL_TEXT_OFFSET: [number, number] = [(LABEL_PADDING[0] - LABEL_PADDING[2]) / 2, 0];
const LABEL_DOT_OFFSET: [number, number] = [
  LABEL_TEXT_OFFSET[0] - LABEL_TEXT_WIDTH / 2 - LABEL_PADDING[0] / 2 - 1,
  0,
];
const DOT_CHARACTERS = ["●"];
const LABEL_EXTENSIONS = [new ConstantPixelSizeExtension()];

export const shortId = (turbine: Turbine) => turbine.id.toUpperCase();

export function buildTurbineLayers(input: TurbineLayerInput, timeMs: number): LayersList {
  const { groups, hoveredId, selectedId, model, motion, labelsReady } = input;
  const isActive = (t: Turbine) => t.id === hoveredId || t.id === selectedId;
  const activeTrigger = `${hoveredId}|${selectedId}`;
  const statusColor = (t: Turbine) => MAP_COLORS.status[t.status];
  const isAlarm = (t: Turbine) => t.status === "critical" || t.status === "warning";
  const layers: LayersList = [];

  // 1. Health ring on the ground
  layers.push(
    new ScatterplotLayer<Turbine>({
      id: "turbine-rings",
      data: groups.all,
      getPosition: (t) => t.position,
      radiusUnits: "meters",
      getRadius: (t) => (isActive(t) ? RING_RADIUS_M * 1.12 : RING_RADIUS_M),
      filled: true,
      stroked: true,
      // Only alarms get a filled ring; normal turbines get a thin gray outline.
      getFillColor: (t) =>
        rgba(statusColor(t), isAlarm(t) ? (isActive(t) ? 110 : 70) : isActive(t) ? 40 : 0),
      getLineColor: (t) => rgba(statusColor(t), isActive(t) || isAlarm(t) ? 255 : 140),
      lineWidthUnits: "pixels",
      getLineWidth: (t) => (isActive(t) ? 3 : 1.5),
      pickable: true,
      parameters: NO_DEPTH,
      transitions: motion ? RING_TRANSITIONS : undefined,
      updateTriggers: {
        getRadius: activeTrigger,
        getFillColor: activeTrigger,
        getLineColor: activeTrigger,
        getLineWidth: activeTrigger,
      },
    }),
  );

  // 2. Slow pulse under critical turbines (motion only; the red ring is the static cue)
  if (motion && groups.critical.length > 0) {
    const phase = (timeMs % PULSE_PERIOD_MS) / PULSE_PERIOD_MS;
    const grow = 1 - (1 - phase) ** 3;
    layers.push(
      new ScatterplotLayer<Turbine>({
        id: "turbine-pulse",
        data: groups.critical,
        getPosition: (t) => t.position,
        radiusUnits: "meters",
        getRadius: RING_RADIUS_M,
        radiusScale: 1 + 0.7 * grow,
        filled: false,
        stroked: true,
        getLineColor: rgba(MAP_COLORS.status.critical),
        lineWidthUnits: "pixels",
        getLineWidth: 2,
        opacity: 0.7 * (1 - phase),
        parameters: NO_DEPTH,
      }),
    );
  }

  // 3. Turbine models
  if (model === "glb") {
    const sceneProps = {
      scenegraph: TURBINE_MODEL_URL,
      getPosition: (t: Turbine) => t.position,
      getOrientation: GLB_ORIENTATION,
      sizeScale: TURBINE_SIZE.sizeScale,
      _lighting: "pbr" as const,
      pickable: true,
    };
    if (groups.operating.length > 0) {
      layers.push(
        new ScenegraphLayer<Turbine>({
          ...sceneProps,
          id: "turbine-models-operating",
          data: groups.operating,
          _animations: motion ? SPIN_ALL : null,
        }),
      );
    }
    if (groups.stopped.length > 0) {
      layers.push(
        new ScenegraphLayer<Turbine>({
          ...sceneProps,
          id: "turbine-models-stopped",
          data: groups.stopped,
          _animations: null,
        }),
      );
    }
  } else if (model === "fallback") {
    towerMesh ??= createTowerMesh();
    rotorMesh ??= createRotorMesh();
    const degPerMs = (FALLBACK_ROTOR_RPM * 360) / 60_000;
    const spin = motion ? timeMs * degPerMs : 0;
    const indexOf = (t: Turbine) => groups.all.indexOf(t);
    // Clockwise seen from the front: negative roll around the rotor axis.
    const rotorRoll = (t: Turbine) => {
      const rest = indexOf(t) * 37;
      return t.operating ? -(spin + rest) : rest;
    };
    const meshProps = {
      data: groups.all,
      getPosition: (t: Turbine) => t.position,
      getColor: rgba(MAP_COLORS.model),
      sizeScale: TURBINE_SIZE.sizeScale,
      material: FALLBACK_MATERIAL,
      pickable: true,
    };
    layers.push(
      new SimpleMeshLayer<Turbine>({
        ...meshProps,
        id: "turbine-fallback-towers",
        mesh: towerMesh,
        getOrientation: FALLBACK_TOWER_ORIENTATION,
      }),
      new SimpleMeshLayer<Turbine>({
        ...meshProps,
        id: "turbine-fallback-rotors",
        mesh: rotorMesh,
        getOrientation: (t) => [0, FALLBACK_YAW, rotorRoll(t)],
        getTranslation: FALLBACK_ROTOR_TRANSLATION,
        updateTriggers: { getOrientation: spin },
      }),
    );
  }

  // 4. Floating labels: dark pill with the short id, status dot on the left
  if (labelsReady) {
    const labelPosition = (t: Turbine): [number, number, number] => [t.position[0], t.position[1], LABEL_ALTITUDE_M];
    layers.push(
      new TextLayer<Turbine>({
        id: "turbine-labels",
        data: groups.all,
        getPosition: labelPosition,
        getText: shortId,
        getSize: LABEL_SIZE,
        fontFamily: LABEL_FONT_FAMILY,
        fontWeight: 600,
        fontSettings: LABEL_FONT_SETTINGS,
        getColor: rgba(MAP_COLORS.labelText),
        getTextAnchor: "middle",
        getAlignmentBaseline: "center",
        getPixelOffset: LABEL_TEXT_OFFSET,
        background: true,
        backgroundPadding: LABEL_PADDING,
        backgroundBorderRadius: 6,
        getBackgroundColor: (t) => rgba(MAP_COLORS.labelBackground, isActive(t) ? 245 : 215),
        getBorderColor: (t) => (isActive(t) ? rgba(statusColor(t), 220) : rgba(MAP_COLORS.labelBorder, 30)),
        getBorderWidth: 1,
        billboard: true,
        pickable: true,
        parameters: ALWAYS_ON_TOP,
        extensions: LABEL_EXTENSIONS,
        updateTriggers: { getBackgroundColor: activeTrigger, getBorderColor: activeTrigger },
      }),
      new TextLayer<Turbine>({
        id: "turbine-label-dots",
        data: groups.all,
        getPosition: labelPosition,
        getText: () => DOT_CHARACTERS[0],
        characterSet: DOT_CHARACTERS,
        getSize: 8,
        fontSettings: LABEL_FONT_SETTINGS,
        getColor: (t) => rgba(statusColor(t)),
        getTextAnchor: "middle",
        getAlignmentBaseline: "center",
        getPixelOffset: LABEL_DOT_OFFSET,
        billboard: true,
        parameters: ALWAYS_ON_TOP,
        extensions: LABEL_EXTENSIONS,
      }),
    );
  }

  return layers;
}
