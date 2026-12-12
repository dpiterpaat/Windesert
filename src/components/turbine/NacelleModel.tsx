import { Fragment, useLayoutEffect, useMemo, useRef } from "react";
import { createPortal, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html, Line, useGLTF } from "@react-three/drei";
import {
  Box3,
  Color,
  DoubleSide,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Raycaster,
  Vector3,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  CONTEXT_EXPLODE,
  PART_BY_NODE,
  PARTS,
  type BreakdownMode,
  type NacellePart,
  type PartId,
  type Vec3,
} from "./parts";

export const MODEL_URL = "/models/turbine-parts.glb";

/** Brightness of parts that are not in focus */
const DIM_LEVEL = 0.2;
/** See-through shells: fill opacity and edge opacity. The cover also fades as it lifts off. */
const GHOSTS: Record<string, { fill: number; edges: number; fadeOnExplode: number }> = {
  Nacelle_Cover: { fill: 0.06, edges: 0.32, fadeOnExplode: 0.6 },
  Rotor: { fill: 0.05, edges: 0.14, fadeOnExplode: 0 },
};
/** Explode spring: critically damped, settles in about 0.7 s and keeps its speed when reversed */
const SPRING_STIFFNESS = 70;

export interface SceneColors {
  accent: Color;
  muted: Color;
  foreground: Color;
  /** Glow color per part when focused (main bearing uses the turbine's status color) */
  glow: Record<PartId, Color>;
}

interface MaterialTrack {
  material: MeshStandardMaterial | LineBasicMaterial;
  baseColor: Color;
  baseOpacity: number;
  kind: "solid" | "cover" | "edge";
}

interface PartTrack {
  object: Object3D;
  partId: PartId | null;
  basePosition: Vector3;
  explode: Vector3 | null;
  materials: MaterialTrack[];
  /** How much a ghost shell fades when fully exploded (0 to 1) */
  fadeOnExplode: number;
}

interface LabelSpot {
  part: NacellePart;
  object: Object3D;
  anchor: Vec3;
  label: Vec3;
}

function cloneMaterial(
  material: Material,
  kind: MaterialTrack["kind"],
  out: MaterialTrack[],
  fillOpacity = 1,
) {
  const clone = material.clone() as MeshStandardMaterial;
  if (kind === "cover") {
    clone.transparent = true;
    clone.opacity = fillOpacity;
    clone.depthWrite = false;
    clone.side = DoubleSide;
  }
  out.push({ material: clone, baseColor: clone.color.clone(), baseOpacity: clone.opacity, kind });
  return clone;
}

/** Finds where a ray from the given side first hits the part, in the part's own space. */
function findAnchor(object: Object3D, part: NacellePart, raycaster: Raycaster): Vec3 {
  const box = new Box3().setFromObject(object);
  const center = box.getCenter(new Vector3());
  const z = center.z + (part.anchorZ ?? 0);
  const origin =
    part.anchorFrom === "top"
      ? new Vector3(-0.15, box.max.y + 5, z)
      : new Vector3(box.max.x + 5, center.y, z);
  const direction = part.anchorFrom === "top" ? new Vector3(0, -1, 0) : new Vector3(-1, 0, 0);
  raycaster.set(origin, direction);
  const hit = raycaster.intersectObject(object, true)[0];
  const world = hit
    ? hit.point
    : part.anchorFrom === "top"
      ? new Vector3(0, box.max.y, z)
      : new Vector3(box.max.x, center.y, z);
  const local = object.worldToLocal(world.clone());
  return [local.x, local.y, local.z];
}

function prepareNacelle(scene: Object3D) {
  const source = scene.getObjectByName("Nacelle");
  if (!source) throw new Error(`No "Nacelle" node in ${MODEL_URL}`);
  const root = source.clone(true);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);

  const tracks: PartTrack[] = [];
  for (const child of root.children) {
    const part = PART_BY_NODE.get(child.name);
    // The cover and the rotor hub are drawn as see-through shells so the drivetrain stays visible.
    const ghost = GHOSTS[child.name];
    const isCover = Boolean(ghost);
    const materials: MaterialTrack[] = [];

    child.traverse((node) => {
      if (node.name.startsWith("Blade")) {
        node.visible = false;
        return;
      }
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      const kind = isCover ? "cover" : "solid";
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((m) => cloneMaterial(m, kind, materials, ghost?.fill))
        : cloneMaterial(mesh.material, kind, materials, ghost?.fill);
      // Only the four named parts react to the pointer; everything else lets it pass through.
      if (!part) mesh.raycast = () => {};
      if (ghost) {
        const edgeMaterial = new LineBasicMaterial({
          transparent: true,
          opacity: ghost.edges,
          depthWrite: false,
        });
        materials.push({
          material: edgeMaterial,
          baseColor: new Color(1, 1, 1),
          baseOpacity: ghost.edges,
          kind: "edge",
        });
        const edges = new LineSegments(new EdgesGeometry(mesh.geometry, 35), edgeMaterial);
        edges.raycast = () => {};
        mesh.add(edges);
      }
    });

    const explode = part?.explode ?? CONTEXT_EXPLODE[child.name];
    tracks.push({
      object: child,
      partId: part?.id ?? null,
      basePosition: child.position.clone(),
      explode: explode ? new Vector3(...explode) : null,
      materials,
      fadeOnExplode: ghost?.fadeOnExplode ?? 0,
    });
  }

  const raycaster = new Raycaster();
  const labels: LabelSpot[] = [];
  for (const part of PARTS) {
    const object = root.getObjectByName(part.node);
    if (!object) continue;
    const anchor = findAnchor(object, part, raycaster);
    const label: Vec3 = [
      anchor[0] + part.labelOffset[0],
      anchor[1] + part.labelOffset[1],
      anchor[2] + part.labelOffset[2],
    ];
    labels.push({ part, object, anchor, label });
  }

  return { root, tracks, labels };
}

function partFromObject(object: Object3D | null): PartId | null {
  for (let node = object; node; node = node.parent) {
    const part = PART_BY_NODE.get(node.name);
    if (part) return part.id;
  }
  return null;
}

interface NacelleModelProps {
  focus: PartId | null;
  selected: PartId | null;
  mode: BreakdownMode;
  reducedMotion: boolean;
  colors: SceneColors;
  onHover: (id: PartId | null) => void;
  onSelect: (id: PartId | null) => void;
}

export function NacelleModel({
  focus,
  selected,
  mode,
  reducedMotion,
  colors,
  onHover,
  onSelect,
}: NacelleModelProps) {
  const { scene } = useGLTF(MODEL_URL, false);
  const { root, tracks, labels } = useMemo(() => prepareNacelle(scene), [scene]);

  const state = useRef({
    focus,
    mode,
    reducedMotion,
    explode: 0,
    velocity: 0,
    hover: null as PartId | null,
    /** Per track: brightness (0 to 1) and focus glow (0 to 1), animated every frame */
    levels: [] as { level: number; glow: number }[],
  });
  useLayoutEffect(() => {
    state.current.focus = focus;
    state.current.mode = mode;
    state.current.reducedMotion = reducedMotion;
  }, [focus, mode, reducedMotion]);

  // Edges of the ghosted cover follow the foreground token.
  useLayoutEffect(() => {
    for (const track of tracks)
      for (const m of track.materials) if (m.kind === "edge") m.baseColor.copy(colors.foreground);
  }, [tracks, colors]);

  useFrame((_, delta) => {
    const s = state.current;
    const dt = Math.min(delta, 1 / 30);
    const target = s.mode === "exploded" ? 1 : 0;

    if (s.reducedMotion) {
      s.explode = target;
      s.velocity = 0;
    } else {
      const damping = 2 * Math.sqrt(SPRING_STIFFNESS);
      s.velocity += (SPRING_STIFFNESS * (target - s.explode) - damping * s.velocity) * dt;
      s.explode += s.velocity * dt;
    }

    tracks.forEach((track, i) => {
      const anim = (s.levels[i] ??= { level: 0, glow: 0 });
      const inFocus = s.focus === null || track.partId === s.focus;
      anim.level = MathUtils.damp(anim.level, inFocus ? 1 : DIM_LEVEL, 12, dt);
      const glowTarget = s.focus !== null && track.partId === s.focus ? 1 : 0;
      anim.glow = MathUtils.damp(anim.glow, glowTarget, 12, dt);

      if (track.explode) {
        track.object.position.copy(track.basePosition).addScaledVector(track.explode, s.explode);
      }

      for (const m of track.materials) {
        if (m.kind === "solid") {
          const material = m.material as MeshStandardMaterial;
          material.color.copy(m.baseColor).multiplyScalar(anim.level);
          if (track.partId) {
            material.emissive.copy(colors.glow[track.partId]).multiplyScalar(0.1 * anim.glow);
          }
        } else {
          // Cover and its edges fade (instead of darkening) so the inside stays readable.
          m.material.color.copy(m.baseColor);
          m.material.opacity =
            m.baseOpacity *
            (0.35 + 0.65 * anim.level) *
            (1 - track.fadeOnExplode * MathUtils.clamp(s.explode, 0, 1));
        }
      }
    });
  });

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const id = partFromObject(e.object);
    if (id !== state.current.hover) {
      state.current.hover = id;
      onHover(id);
    }
  };
  const handleOut = () => {
    state.current.hover = null;
    onHover(null);
  };
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(partFromObject(e.object));
  };

  return (
    <>
      <primitive
        object={root}
        onPointerMove={handleMove}
        onPointerOut={handleOut}
        onClick={handleClick}
      />
      {labels.map((spot) => (
        <Fragment key={spot.part.id}>
          {createPortal(
            <PartLabel
            spot={spot}
            active={focus === spot.part.id}
            pinned={selected === spot.part.id}
            dimmed={focus !== null && focus !== spot.part.id}
            colors={colors}
            onHover={onHover}
            onSelect={onSelect}
            />,
            spot.object,
          )}
        </Fragment>
      ))}
    </>
  );
}

interface PartLabelProps {
  spot: LabelSpot;
  active: boolean;
  pinned: boolean;
  dimmed: boolean;
  colors: SceneColors;
  onHover: (id: PartId | null) => void;
  onSelect: (id: PartId | null) => void;
}

function PartLabel({ spot, active, pinned, dimmed, colors, onHover, onSelect }: PartLabelProps) {
  const { part, anchor, label } = spot;
  return (
    <>
      <Line
        points={[anchor, label]}
        color={active ? colors.accent : colors.muted}
        lineWidth={1}
        transparent
        opacity={dimmed ? 0.15 : active ? 0.9 : 0.5}
        raycast={() => {}}
      />
      <Html position={anchor} center zIndexRange={[20, 10]} style={{ pointerEvents: "none" }}>
        <span
          aria-hidden
          className={cn(
            "block size-2.5 rounded-full border-2 border-primary bg-background transition-opacity duration-150",
            dimmed && "opacity-30",
          )}
        />
      </Html>
      <Html position={label} center zIndexRange={[40, 21]}>
        <Button
          variant="outline"
          aria-pressed={pinned}
          aria-label={`${part.letter}: ${part.name}`}
          onPointerEnter={() => onHover(part.id)}
          onPointerLeave={() => onHover(null)}
          onFocus={() => onHover(part.id)}
          onBlur={() => onHover(null)}
          onClick={() => onSelect(part.id)}
          className={cn(
            "h-8 gap-2 rounded-full border-border bg-background/75 px-3 text-[13px] whitespace-nowrap shadow-lg backdrop-blur-md transition-[opacity,border-color,background-color,scale] dark:bg-background/75",
            active && "border-primary/50 text-foreground dark:border-primary/50",
            dimmed && "opacity-40",
          )}
        >
          <span className="font-mono text-[11px] text-primary">{part.letter}</span>
          <span className="hidden sm:inline">{part.name}</span>
        </Button>
      </Html>
    </>
  );
}

useGLTF.preload(MODEL_URL, false);
