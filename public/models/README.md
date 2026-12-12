# Turbine models

| File | Size | Use |
| --- | --- | --- |
| `turbine.glb` | 66.6 KB (66,580 bytes) | Map view (deck.gl ScenegraphLayer), spinning rotor |
| `turbine-parts.glb` | 1.31 MB (1,313,848 bytes) | Turbine detail page, exploded view of the nacelle |

Source: `assets/blender/turbine.blend` (scene `Windesert_Turbine`). No textures, no Draco, Principled BSDF materials only.

## Units and axes (both files)

- Units: **meters, real scale.** A ~4 MW turbine: hub height 110 m, rotor diameter 136 m (blade 66 m), tip height 178 m. Tower is 4.4 m wide at the base and 2.8 m at the top. Nacelle is 12 x 4 x 4 m.
- Up axis: **+Y** (standard glTF). Ground is at y = 0. The origin is the tower base center.
- The rotor faces **+Z** (glTF "front"). The main shaft runs along Z at y = 110, and the hub center is at (0, 110, 6.5). The nacelle extends back toward -Z.
- The rotor spins clockwise when you look at it from the front (from +Z).

## turbine.glb

```
Turbine
├─ Foundation
├─ Tower
└─ Nacelle                 (translation 0, 108, 0)
   └─ Rotor                (pivot on the shaft axis at the hub center, 0, 2, 6.5 relative to Nacelle)
      ├─ Hub
      ├─ Blade_1
      ├─ Blade_2
      └─ Blade_3
```

Animation: **`RotorSpin`**. It targets the `Rotor` node's rotation and runs from 0 to **4.0 s**: one full turn (15 rpm), 97 LINEAR keys, and it loops seamlessly. Play it in a loop. To change the rpm, scale the speed: `speed = rpm / 15`.

Materials: `Turbine_White` (0.86, 0.87, 0.89, roughness 0.55), `Turbine_Joint_Gray` (hub joint ring, blade root collars, mast), `Foundation_Concrete`.

### deck.gl ScenegraphLayer

```ts
new ScenegraphLayer({
  id: 'turbines',
  data: turbines,
  scenegraph: '/models/turbine.glb',
  getPosition: d => [d.lng, d.lat, 0],
  // roll 90 stands the Y-up glTF upright; with yaw 0 the rotor faces SOUTH
  getOrientation: d => [0, 180 - d.rotorBearingDeg, 90],
  sizeScale: 1,            // 1 = real size in meters; raise it (or use sizeMinPixels) to see turbines at city zoom
  _animations: { RotorSpin: { speed: 1 } },  // or { '*': { speed: 1 } }
  _lighting: 'pbr',        // use pbr so the glTF materials are used
});
```

`rotorBearingDeg` is the compass bearing the rotor should face (0 = north, 90 = east, clockwise). That is usually the direction the wind comes from. In deck.gl 9.4, `getOrientation` is `[pitch, yaw, roll]` in degrees. With roll 90, the model's front (+Z) points to (sin yaw, -cos yaw) in (east, north). So `yaw = 180 - bearing`.

## turbine-parts.glb

Same turbine, same axes, with the nacelle internals as separate meshes. It has no animation.

```
Turbine
├─ Foundation
├─ Tower
└─ Nacelle                      (empty, translation 0, 108, 0)
   ├─ Nacelle_Cover             (own material Nacelle_Cover_White, so you can hide it or make it transparent)
   │  └─ Sensor_Nacelle_Anemometer
   ├─ Main_Shaft                (forged hollow shaft: rotor flange + bolts, taper, shrink disc at the gearbox)
   ├─ Main_Bearing              (3 primitives: Bearing_Housing, Bearing_Races, Bearing_Rollers)
   │  ├─ Sensor_MainBearing_Vibration
   │  └─ Sensor_MainBearing_Temperature
   ├─ Gearbox                   (2 primitives: Gearbox_Steel, Steel_Shaft)
   │  └─ Sensor_Gearbox_Vibration
   ├─ Generator                 (3 primitives: Generator_Steel, Steel_Shaft, Bedplate_Cast)
   │  └─ Sensor_Generator_Temperature
   ├─ Bedplate
   ├─ Yaw_System
   └─ Rotor                     (empty at the hub center)
      ├─ Hub
      ├─ Blade_1
      ├─ Blade_2
      └─ Blade_3
```

- Each part's origin is at its own center. The drivetrain parts are centered on the shaft axis. This makes it easy to offset them for an exploded view: move drivetrain parts along Z (the shaft axis) and lift `Nacelle_Cover` along +Y.
- Each sensor empty is a **child of the part it measures**, so it moves with that part in the exploded view. Use the empty's world position for markers or labels.

What the drivetrain parts show (a geared ~4 MW drivetrain with a 3-point mount):

- `Main_Bearing`: a spherical roller bearing (two rows of 28 gold barrel rollers, inner ring, spherical outer ring) in a split plummer-block housing with feet bolted to the bedplate and seal covers on both faces. **Cutaway:** the quadrant facing +X and up (model x > 0, y > 110) is removed from the housing, seal covers and outer ring, so the rollers and inner ring show from a camera at +X, in front (+Z) and above. The inner ring and all rollers are complete.
- `Main_Shaft`: rotor flange (24 bolts) at the hub end, taper from 1.4 m to 0.85 m diameter, shrink disc where it enters the gearbox.
- `Gearbox`: ribbed first planetary stage (3.24 m diameter) with two torque arms and elastomer bushings resting on the bedplate brackets (x = ±1.58), second planetary stage, parallel helical stage, high-speed output 0.3 m above the main axis.
- `Generator`: finned doubly-fed induction generator with end shields, slip-ring housing, air-to-air cooler and fan on top, terminal box on the +X side, support frame. The brake disc, brake caliper and composite coupling between the gearbox output and the generator belong to this node.

Model-space positions (glTF, meters) in the assembled state:

| Node | Position (x, y, z) |
| --- | --- |
| Main_Bearing (center) | 0, 110.0, 2.4 |
| Main_Shaft (center) | 0, 110.0, 1.0 |
| Gearbox (center) | 0, 110.0, -3.1 |
| Generator (center) | 0, 110.3, -6.45 |
| Bedplate | 0, 108.3, -1.5 |
| Yaw_System | 0, 108.0, 0 |
| Nacelle_Cover (center) | 0, 110.0, -2.0 |
| Rotor / Hub center | 0, 110.0, 6.5 |
| Sensor_MainBearing_Vibration | -0.27, 111.56, 2.4 (top of the bearing housing, just left of the cutaway) |
| Sensor_MainBearing_Temperature | 1.49, 109.46, 2.4 (+X side of the housing, below the cutaway) |
| Sensor_Gearbox_Vibration | 0, 111.68, -2.45 (top of the first planetary stage) |
| Sensor_Generator_Temperature | 0, 111.33, -6.0 |
| Sensor_Nacelle_Anemometer | 0, 113.45, -7.0 (top of the mast on the cover) |

Materials: `Steel_Shaft` (bright steel), `Bearing_Housing` (dark graphite), `Bearing_Races` (bright steel), `Bearing_Rollers` (gold, metallic 0.8), `Gearbox_Steel` (steel blue), `Generator_Steel` (gray), `Bedplate_Cast`, `Yaw_Steel`, `Nacelle_Cover_White`, plus the three materials from `turbine.glb`. All materials are double-sided. Vertex count is about 40k (POSITION and NORMAL only, no UVs).

To re-export from Blender: scene `Windesert_Turbine`, select only the `Parts_Turbine` hierarchy, temporarily move `Parts_Turbine` to the origin and strip the `Parts_` prefix from object and mesh names (rename the map objects first), then export glTF binary with `use_selection`, `use_active_scene`, +Y up, apply modifiers, no animations.

## Notes for three.js / react-three-fiber

- A node whose mesh has several materials (`Main_Bearing`, `Gearbox`, `Hub`, `Nacelle_Cover`, and `Nacelle` in turbine.glb) loads as a `Group` with child meshes. To highlight a part, use `traverse()` on it.
- The three blades share one mesh and material. Clone the material before you recolor a single blade.
- Some part materials are slightly metallic (0.3 to 0.6). They look best with an environment map (for example drei `<Environment preset="city" />`).
- Hub, Main_Shaft and Main_Bearing in the parts file are not animated. If you want to spin them, rotate `Rotor` (and optionally `Main_Shaft`) around the local Z axis.
