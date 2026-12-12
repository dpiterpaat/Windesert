import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import { MathUtils, Vector3 } from "three";
import type { HealthStatus } from "@/data/types";
import { NacelleModel, type SceneColors } from "./NacelleModel";
import { readThemeColor } from "./theme-color";
import type { BreakdownMode, PartId } from "./parts";

const FOV = 30;
/** Scene size to keep in frame (meters, with labels), per mode */
const FRAME: Record<BreakdownMode, { width: number; height: number }> = {
  assembled: { width: 21, height: 13 },
  exploded: { width: 31, height: 18 },
};
const TARGET = new Vector3(0, 0, 0);

/** Moves the camera in or out along its current direction so the model fits the canvas. */
function CameraRig({ mode, reducedMotion }: { mode: BreakdownMode; reducedMotion: boolean }) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(s.size.height, 1));
  const direction = useRef(new Vector3());

  useFrame((_, delta) => {
    const { width, height } = FRAME[mode];
    const tan = Math.tan(MathUtils.degToRad(FOV / 2));
    // On narrow (phone) canvases, let the ghosted hub crop so the drivetrain stays large.
    const fitWidth = aspect < 1.2 ? width * 0.72 : width;
    const wanted = Math.max(fitWidth / 2 / (tan * aspect), height / 2 / tan);
    const current = camera.position.distanceTo(TARGET);
    if (Math.abs(current - wanted) < 0.01) return;
    const next = reducedMotion ? wanted : MathUtils.damp(current, wanted, 4, Math.min(delta, 1 / 30));
    direction.current.copy(camera.position).sub(TARGET).normalize();
    camera.position.copy(TARGET).addScaledVector(direction.current, next);
  });
  return null;
}

interface NacelleCanvasProps {
  focus: PartId | null;
  selected: PartId | null;
  mode: BreakdownMode;
  status: HealthStatus;
  reducedMotion: boolean;
  onHover: (id: PartId | null) => void;
  onSelect: (id: PartId | null) => void;
}

export default function NacelleCanvas({
  focus,
  selected,
  mode,
  status,
  reducedMotion,
  onHover,
  onSelect,
}: NacelleCanvasProps) {
  const colors = useMemo<SceneColors>(() => {
    const accent = readThemeColor("--primary");
    return {
      accent,
      muted: readThemeColor("--muted-foreground"),
      foreground: readThemeColor("--foreground"),
      glow: {
        "main-bearing": readThemeColor(`--status-${status}`),
        "main-shaft": accent,
        gearbox: accent,
        generator: accent,
      },
    };
  }, [status]);

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [24, 9, 14], fov: FOV, near: 0.5, far: 500 }}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => onSelect(null)}
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[14, 20, 12]} intensity={2.2} />
      <directionalLight position={[-16, 6, -14]} intensity={0.7} />
      {/* Procedural studio lighting: no HDR download, so it works offline */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[20, 8, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[12, 2, 6]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[-12, 2, -6]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="ring" intensity={1.2} position={[0, 3, 14]} scale={6} />
      </Environment>

      <Suspense
        fallback={
          <Html center>
            <span className="text-xs whitespace-nowrap text-muted-foreground">Loading 3D model…</span>
          </Html>
        }
      >
        {/* Shaft axis at y = 0, drivetrain centered on the target */}
        <group position={[0, -2, -1]}>
          <NacelleModel
            focus={focus}
            selected={selected}
            mode={mode}
            reducedMotion={reducedMotion}
            colors={colors}
            onHover={onHover}
            onSelect={onSelect}
          />
        </group>
      </Suspense>

      <CameraRig mode={mode} reducedMotion={reducedMotion} />
      <OrbitControls
        makeDefault
        target={[0, 0, 0]}
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.6}
        minPolarAngle={0.7}
        maxPolarAngle={1.7}
        minAzimuthAngle={0.1}
        maxAzimuthAngle={2.8}
      />
    </Canvas>
  );
}
