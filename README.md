# NEON DRIFT // ネオ東京

A browser-based cyberpunk driving game built with three.js. Drive a neon-striped car through an endless procedural Japanese city at night — wet reflective streets with neon gradient washes, deep fog, rain, bloom, roundabouts and T-junctions, varied non-rectangular skyscrapers, traffic AI, umbrella-carrying pedestrians, ramen stalls, conveyor-belt sushi shops, konbini, vending machines, torii gates, holographic billboards and glowing kanji signs.

One codebase runs on both Windows and macOS (and Linux) in any modern browser — no separate platform branches needed.

## Visual overhaul (experimental branch)

The rendering pipeline on this branch uses real PBR assets, HDR lighting, soft shadows, custom GLSL shaders and a cinematic post-processing stack:

- **Assets** — Poly Haven CC0 assets downloaded locally into `assets/`: *Shanghai Bund* night HDRI (PMREM environment lighting/reflections), PBR road/pavement/metal texture sets (base colour, normal, roughness, AO maps) and a GLTF street-lamp model replacing primitive poles. See `ATTRIBUTIONS.md`.
- **Renderer** — ACES filmic tone mapping (via postprocessing), sRGB output, PCF soft shadow maps (1536px directional shadow camera following the car), physically based light falloff.
- **Lighting** — HDR environment lighting, soft directional moon/city-rim light casting dynamic shadows from buildings, vehicles and street props, hemisphere fill, real car headlights, emissive neon, volumetric light cones under street lamps and contact grounding.
- **Post-processing (pmndrs `postprocessing`)** — HDR effect composer with mipmap bloom, SMAA (high preset), radial chromatic aberration, subtle film grain, vignette, gentle hue/contrast grade and ACES tone mapping. All passes tuned conservatively; grain and chromatic aberration are adjustable in the settings menu.
- **Custom GLSL shaders** (`src/shaders/`) — animated river water (vertex waves, Fresnel, procedural neon reflections, fog), gradient sky dome with clouds/stars/horizon glow, volumetric lamp light cones, drifting neon motes particle system, plus the existing GPU rain and batched glow-point shader.
- **Animation** — GSAP drives settings menu transitions and the loading-screen fade.
- **Cyberpunk 2K PBR everything** — buildings are clad in metallic *factory wall*, ribbed *painted metal shutter* and *blue metal plate* PBR sets (2K diffuse/normal/roughness/AO) with emissive window/ribbon/fin maps and high env reflection; street-level props use dark metal plate, bronze metal and fabric PBR; vehicles use metallic paint with normal/roughness maps; wet asphalt road, pavement and bridge decks use 2K PBR; the Poly Haven GLTF street lamp replaces primitive lamps.
- **Holographic trees & neon city dressing** — park trees are now high-res circuit-pattern holographic foliage clusters on neon-ringed metal trunks; storefronts glow in saturated neon palettes; a shared 384px-tile runtime sign atlas (vertex-colour tinted) renders all kanji signage crisp; billboards upgraded to 1024×1280 with six designs; window/band/fin maps doubled to 512×1024; vending/storefront textures doubled; signs, holo panels, overhead lantern cables, parked hoverbikes, neon road arches, props (2–4 per block), pedestrians (88) and traffic (32) add street density.
- **Volumetric depth** — multi-shell volumetric lamp cones with drifting dust and view-angle softening, volumetric headlight beams on the player car, double-shell turbulent searchlights, layered animated ground-mist sheets, and building-mounted volumetrics: rooftop holographic projector shafts and facade uplight cones (merged per block, animated with scanlines/turbulence), plus horizontal light-spill cones from every storefront and kiosk.
- **Bustling plazas, parks & stores** — plazas host 3 modeled night-market kiosks and parks 2 (ramen, sushi, takoyaki, izakaya, tech and konbini variants) with detailed geometry: counters, stools, shelves, cooking pots, registers, crates, lanterns, awning, neon trim, sneeze glass and high-res canvas shop interiors (shelves, products, lamps, kitchen silhouettes, kanji). Every kiosk and ramen/sushi/konbini store spawns an animated **vendor** (stirring/chopping/serving behind the counter) and nearby **customers** walk in from the street, pause to order with a buying animation, then leave and pick another store.
- **Sky life & atmosphere** — instanced flying traffic glides through sky lanes around the player (2 draw calls total) and sweeping volumetric searchlights rise from the skyline; drifting neon motes, rain, fog, sky dome and light cones complete the look.
- **Performance optimisations** — static geometry merged per material per block/node/prop/vehicle/pedestrian (`src/merge-utils.js`); sign atlas collapses signage into one draw call per block; GLTF lamp merged to a single mesh; lamp glows batched into block GPU glow points; static matrices frozen; glow points frustum-culled; streaming update early-outs and only rescans on cell change; HUD/minimap updates throttled. Result: ~2,100–2,600 draw calls and **~75–90 FPS** at 1650×1050 with full post-processing + shadows on an RX 9070 XT (up from ~43 FPS before optimisation).
- **Settings** — new `Film grain` and `Chromatic aberration` sliders; render scale / fog / bloom / rain still control quality for performance. Raise Render scale toward 1.5× on fast GPUs for extra sharpness/GPU utilisation (browser frame rate is capped by rAF/monitor refresh).

No Node/npm is required: all libraries are vendored under `vendor/` and assets under `assets/`.

## Run

No build step and no install. three.js and the postprocessing addons are vendored locally in `vendor/`, so the game also works offline. You only need a local static server (ES modules do not load from `file://`).

**Windows**

```
cd D:\cp
py -m http.server 8080
```

(or `python -m http.server 8080`)

**macOS**

```
cd cp
python3 -m http.server 8080
```

Then open <http://localhost:8080> in Chrome, Edge, Firefox or Safari.

## Controls (keyboard only)

| Key | Action |
| --- | --- |
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / reverse |
| `A` `D` / `←` `→` | Steer |
| `Space` | Handbrake (drift) |
| `Shift` | Boost (regenerating meter) |
| `R` | Reset car to the nearest intersection |
| `Tab` / `Esc` | Open / close settings (pauses the game) |
| `M` | Mute / unmute synthwave radio |

## Settings (Tab / Esc)

Navigate with `↑` `↓`, adjust with `←` `→`, toggle booleans with `Enter`. Changes apply instantly and are saved to `localStorage`.

- Neon bloom on/off and strength
- Rain intensity
- Fog density
- Render scale (0.5x – 1.5x)
- Camera FOV
- Synthwave radio on/off, music volume, engine volume

## Gameplay features

- **Endless city** — deterministic streamed world (detailed blocks out to radius 5, lightweight skyline out to radius 7) seeded per grid cell. Block corners round off around roundabouts; blocks are a mix of tower clusters, dense low-rise market blocks, neon parks and hologram plazas.
- **Irregular road network** — not a plain grid: 4-way crossings, T-junctions whose missing arm is sealed by a corner building with signage, and roundabouts with a neon-ringed central island, billboard pylon and lantern posts. Lane markings adapt to each road type.
- **Building variety & Cyberpunk styling** — 16 facade materials (window grids, ribbon-window office bands, vertical light fins) across many architectural forms: plain and stepped/tiered towers, twisted rotating tiers, hexagonal/octagonal/cylindrical towers, spire skyscrapers, chamfered octagonal-plan and tapered wedge prisms (extruded shapes with mapped window UVs), podium + tower(s), hollow courtyard megablocks, L-shaped complexes, plus skybridges, floor ledges, parapets, facade ribs, rooftop antennas/water tanks/beacons, glowing crown/tier bands, storefronts, blade signs and stacked kanji signage; buildings are clipped around roundabout corners.
- **Player car** — rebuilt low-poly wedge supercar: extruded sculpted body with glass canopy, fender flares, side skirts, rear wing, splitter, diffuser, mirrors, detailed LED head/tail lighting, glowing rims and underglow. Arcade drift physics with handbrake, boost (with recharge lock), body roll/pitch and headlight spotlight.
- **Chase camera** — smoothed 3rd-person camera with speed-based FOV and pull-back.
- **Traffic AI & collisions** — cars follow lanes, choose turns at 4-ways and T-junctions, circle roundabouts via waypoint arcs and exit, and keep distance from each other and the player. Car-vs-car collision uses two-circle hulls (front/rear) with relative-velocity impulse and sub-stepped physics, so cars collide cleanly without tunnelling or clipping through each other. Pedestrians walk rounded sidewalk outlines (following roundabout corners), many carrying glowing umbrellas.
- **Street props** — ramen stalls with lanterns and steam, conveyor-belt sushi shops, konbini, vending machines, torii gates, holographic billboards, streetlights and traffic signals.
- **Atmosphere** — exponential fog, additive+bloom neon, wet-road environment reflections with world-fixed seamless puddle pattern, colored reflection streaks and two-color neon gradient washes along roads, GPU rain streaks, procedural canvas textures for every sign/billboard/window/vending machine, and batched GPU glow points for every light source.
- **Procedural audio** — WebAudio synthwave loop (bass, pads, arp, drums) plus a speed-reactive engine hum. Starts on your first keypress.
- **Rivers & bridges** — a neon canal runs north–south every 10 blocks: reflective water with gradient light washes, glowing quay walls, buoys, and neon-railed bridges with portal gantries at every cross street (plus driver collision so you can't drive into the water).
- **Crosswalks & road-spanning skybridges** — zebra crossings at every arm of every intersection/roundabout/T-junction, and lit pedestrian skybridges crossing over roads between blocks.
- **Destructible physics props & NPCs** — vending machines, ramen stalls, sushi shops, konbini, billboards, street lamps, traffic signals, bridge lamps, park trees, park torii, crate stacks and sidewalk sign boards are solid until you hit them fast enough; they burst into physical debris cubes that tumble, bounce and fade (destroyed objects persist for the session). Pedestrians struck above walking speed are launched ragdoll-style with gravity/spin/bounce and respawn afterwards.
- **Detailed traffic** — every NPC car is now a multi-part vehicle (sedan, coupe, van, kei truck, taxi) with extruded bodywork, glass, bumpers, headlights/tail lights, spinning wheels and roof lamps/cargo.
- **Detailed pedestrians** — articulated limbs with walk-cycle animation, jackets/coats, hairstyles, glowing visors, backpacks, antennas and umbrellas; 76 NPCs roam the sidewalks (including joggers).
- **HUD** — speedometer, boost meter, live FPS counter (top-left), circular minimap showing roads, shops and traffic.
- **Walkways & parks are drivable** — collisions are per building/prop footprint (rectangle or circle), the car mounts sidewalk curbs smoothly and can drive under torii gates or into open plazas/parks; it starts on an open 4-way intersection.

## Project layout

```
index.html            import map + HUD/settings markup
styles.css            HUD and settings menu styling
src/main.js           renderer, bloom composer, environment map, loop, input
src/city.js           endless block generator, buildings, signs, props
src/car.js            player car model, physics, chase camera
src/traffic.js        traffic AI and pedestrians
src/rain.js           GPU rain shader
src/audio.js          procedural music + engine sound
src/textures.js       canvas-generated textures (neon signs, billboards, windows, ...)
src/ui.js             settings menu + HUD/minimap
vendor/               three.js r160 + postprocessing addons (local copy)
```

Tuning tips: `TILE`, `DETAIL_RADIUS`, `STREAM_RADIUS`, `ROUNDABOUT_RING` and `BLOCK_HALF` in `src/city.js` control city scale, road features and view distance (`nodeInfo` sets the roundabout/T-junction frequency); top speed / acceleration / grip are in `src/car.js`; defaults for all settings (including fog density `0.0055`) are in `src/ui.js` (`DEFAULT_SETTINGS`).
