// The four drivetrain parts shown in the 3D breakdown.
// `node` is the glTF node name in public/models/turbine-parts.glb (see public/models/README.md).
// Vectors are in nacelle space, meters: +Y up, +Z toward the rotor.

export type PartId = "main-bearing" | "main-shaft" | "gearbox" | "generator";

export type Vec3 = [number, number, number];

export interface NacellePart {
  id: PartId;
  letter: "A" | "B" | "C" | "D";
  name: string;
  node: string;
  /** Short line for the list */
  role: string;
  /** One or two sentences for the detail card */
  description: string;
  /** Sensor names, as fitted in the model */
  sensors: string[];
  /** Where the leader line starts: found by casting a ray at the part from this side */
  anchorFrom: "top" | "front";
  /** Optional shift of the anchor ray along the shaft, from the part center */
  anchorZ?: number;
  /** Label position relative to the anchor */
  labelOffset: Vec3;
  /** How far the part moves in the exploded view */
  explode: Vec3;
}

export const PARTS: NacellePart[] = [
  {
    id: "main-bearing",
    letter: "A",
    name: "Main bearing",
    node: "Main_Bearing",
    role: "Carries the rotor's weight and wind thrust",
    description:
      "A spherical roller bearing in a cast housing. It holds the main shaft and takes the full weight of the rotor plus the push of the wind. This is the part Windesert diagnoses.",
    sensors: ["Vibration (top of housing)", "Temperature (side of housing)"],
    anchorFrom: "top",
    labelOffset: [0, 3.0, 1.4],
    explode: [0, 2.8, 1.5],
  },
  {
    id: "main-shaft",
    letter: "B",
    name: "Main shaft",
    node: "Main_Shaft",
    role: "Carries torque from the rotor to the gearbox",
    description:
      "A forged steel shaft bolted to the hub. It turns with the rotor at about 10 to 15 rpm and passes the torque back to the gearbox.",
    sensors: [],
    anchorFrom: "front",
    anchorZ: -1.1,
    labelOffset: [0, -3.6, 0.6],
    explode: [0, 0, 1.5],
  },
  {
    id: "gearbox",
    letter: "C",
    name: "Gearbox",
    node: "Gearbox",
    role: "Speeds the slow shaft up for the generator",
    description:
      "Planetary and parallel gear stages that turn the slow rotor speed into about 1,500 rpm. Torque arms on each side hold it to the bedplate.",
    sensors: ["Vibration (top of housing)"],
    anchorFrom: "top",
    labelOffset: [0, 2.6, -0.2],
    explode: [0, 0, -2.2],
  },
  {
    id: "generator",
    letter: "D",
    name: "Generator",
    node: "Generator",
    role: "Turns rotation into electricity",
    description:
      "Converts the fast shaft's rotation into electricity, which goes down the tower to the grid. A brake disc and coupling sit between it and the gearbox.",
    sensors: ["Temperature (top of housing)"],
    anchorFrom: "front",
    labelOffset: [0, -3.4, -0.8],
    explode: [0, 0.2, -4.6],
  },
];

export const PART_BY_NODE = new Map(PARTS.map((p) => [p.node, p]));
export const PART_BY_ID = new Map(PARTS.map((p) => [p.id, p]));

/** Context parts: not hoverable, but they move or fade in the exploded view. */
export const CONTEXT_EXPLODE: Record<string, Vec3> = {
  Rotor: [0, 0, 4],
  Nacelle_Cover: [0, 4.5, 0],
};

export type BreakdownMode = "assembled" | "exploded";
