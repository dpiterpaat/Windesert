// Simple procedural wind turbine, used only while /models/turbine.glb is missing.
// Units are meters. Local frame: +X = rotor axis (points into the wind), +Z = up.

import { TURBINE_SIZE } from "./map-config";

type Vec3 = [number, number, number];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Vec3): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

class TriangleSoup {
  private positions: number[] = [];
  private normals: number[] = [];

  vertex(p: Vec3, n: Vec3) {
    this.positions.push(p[0], p[1], p[2]);
    this.normals.push(n[0], n[1], n[2]);
  }

  /** Flat quad with its normal turned away from `inside`. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, inside: Vec3) {
    let n = normalize(cross(sub(b, a), sub(c, a)));
    const center = scale(add(add(a, b), add(c, d)), 0.25);
    if (dot(n, sub(center, inside)) < 0) n = scale(n, -1);
    for (const p of [a, b, c, a, c, d]) this.vertex(p, n);
  }

  /** Closed six-sided solid from a bottom ring and a top ring of 4 corners each. */
  hexahedron(bottom: Vec3[], top: Vec3[]) {
    const inside = scale([...bottom, ...top].reduce(add, [0, 0, 0]), 1 / 8);
    this.quad(bottom[0], bottom[1], bottom[2], bottom[3], inside);
    this.quad(top[0], top[1], top[2], top[3], inside);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(bottom[i], bottom[j], top[j], top[i], inside);
    }
  }

  box(min: Vec3, max: Vec3) {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    this.hexahedron(
      [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
    );
  }

  /**
   * Smooth cone or tapered cylinder along an axis. `map` turns (radial x, radial y, axial)
   * into mesh coordinates, so the same code builds the tower (Z axis) and the spinner (X axis).
   */
  frustum(r0: number, r1: number, h0: number, h1: number, segments: number, map: (v: Vec3) => Vec3) {
    const slope = (r0 - r1) / (h1 - h0);
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const ring = (a: number, r: number, h: number): Vec3 => map([Math.cos(a) * r, Math.sin(a) * r, h]);
      const normal = (a: number): Vec3 => map(normalize([Math.cos(a), Math.sin(a), slope]));
      const p00 = ring(a0, r0, h0);
      const p10 = ring(a1, r0, h0);
      const p01 = ring(a0, r1, h1);
      const p11 = ring(a1, r1, h1);
      const n0 = normal(a0);
      const n1 = normal(a1);
      this.vertex(p00, n0);
      this.vertex(p10, n1);
      this.vertex(p11, n1);
      this.vertex(p00, n0);
      this.vertex(p11, n1);
      this.vertex(p01, n0);
    }
  }

  toMesh() {
    return {
      attributes: {
        positions: { value: new Float32Array(this.positions), size: 3 },
        normals: { value: new Float32Array(this.normals), size: 3 },
      },
    };
  }
}

const HUB_Z = TURBINE_SIZE.hubHeightM;

/** Where the rotor attaches, in the local frame (meters, before sizeScale). */
export const FALLBACK_ROTOR_OFFSET: Vec3 = [3.4, 0, HUB_Z];

/** Tower + nacelle. Static: only turns with the wind direction. */
export function createTowerMesh() {
  const soup = new TriangleSoup();
  soup.frustum(2.3, 1.5, 0, HUB_Z - 2.2, 20, (v) => v);
  soup.box([-8.5, -2.1, HUB_Z - 2.4], [3.2, 2.1, HUB_Z + 2.1]);
  return soup.toMesh();
}

/** Spinner + 3 blades, centered on the hub. Spins around its local X axis. */
export function createRotorMesh() {
  const soup = new TriangleSoup();
  const alongX = (v: Vec3): Vec3 => [v[2], v[0], v[1]];
  soup.frustum(1.7, 0.25, 0, 3.4, 16, alongX);

  const bladeX = 1.2;
  // [radius, half chord, half thickness] along the blade, root to tip.
  const sections: Vec3[] = [
    [1.3, 1.2, 0.5],
    [11, 2.0, 0.35],
    [TURBINE_SIZE.rotorRadiusM - 2, 0.35, 0.1],
  ];
  for (let k = 0; k < 3; k++) {
    const angle = (k / 3) * Math.PI * 2;
    const dir: Vec3 = [0, Math.sin(angle), Math.cos(angle)];
    const tangent: Vec3 = [0, Math.cos(angle), -Math.sin(angle)];
    const ring = ([r, chord, thick]: Vec3): Vec3[] => {
      const center = add([bladeX, 0, 0], scale(dir, r));
      const t = scale(tangent, chord);
      const x: Vec3 = [thick, 0, 0];
      return [add(add(center, t), x), add(sub(center, t), x), sub(sub(center, t), x), sub(add(center, t), x)];
    };
    for (let s = 0; s < sections.length - 1; s++) {
      soup.hexahedron(ring(sections[s]), ring(sections[s + 1]));
    }
  }
  return soup.toMesh();
}
