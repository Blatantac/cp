# NEON DRIFT // ネオ東京

A browser-based cyberpunk driving game built with three.js. Drive a neon-striped car through an endless procedural Japanese city at night — wet reflective streets with neon gradient washes, deep fog, rain, bloom, roundabouts and T-junctions, varied non-rectangular skyscrapers, traffic AI, umbrella-carrying pedestrians, ramen stalls, conveyor-belt sushi shops, konbini, vending machines, torii gates, holographic billboards and glowing kanji signs.

One codebase runs on both Windows and macOS (and Linux) in any modern browser — no separate platform branches needed.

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
