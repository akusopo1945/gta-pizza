<div align="center">
  <img src="docs/banner.jpg" alt="GTA VI: HAP PIZZA — Malang Raya & Madura Open World" width="100%">

  <h1>GTA VI: HAP PIZZA — Malang Raya & Madura</h1>

  <p><strong>A full 3D open-world action game that runs in the browser — no engine, no bundler, no downloads.</strong></p>

  [![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla%20ES5-f7df1e?logo=javascript&logoColor=black)](#)
  [![three.js](https://img.shields.io/badge/three.js-r128-000000?logo=three.js&logoColor=white)](#)
  [![Build](https://img.shields.io/badge/build-none-brightgreen)](#)
  [![Assets](https://img.shields.io/badge/assets-procedural%20%2B%20WebAudio-ff4fa8)](#)
  [![Size](https://img.shields.io/badge/size-~4%20MB%20code-38e8ff)](#)
  [![License](https://img.shields.io/badge/license-fan%20project%20%C2%B7%20non--commercial-orange)](#disclaimer)

</div>

---

## Overview

**GTA VI: HAP PIZZA** is a fan-made open-world game set in a stylised **Malang Raya & Madura** archipelago. You play a HAP Pizza courier: ride the delivery scooter through neon streets, run courier shifts, build a pizza empire, outrun the police, tune the car radio and watch a 12-minute day/night cycle roll over the bay.

Everything runs from static files: **plain JavaScript + three.js r128**, all textures and audio generated at runtime. Clone it, start any static file server, and you are playing in seconds.

> **Zero build step · Zero external requests · ~4 MB total · 57 JS modules · ~50k lines**

---

## Screenshots

| Title screen | Day — Wagir boulevard | Night — neon & streetlights |
| :---: | :---: | :---: |
| ![Title screen](docs/screenshots/title.jpg) | ![Day street](docs/screenshots/day.jpg) | ![Night street](docs/screenshots/night.jpg) |

---

## Features

### 🌆 Open World
- **Malang Raya mainland + Madura island (Isla Verde)** connected by the Suramadu bridge, with a full road grid, blocks, pavements, landmarks and interiors
- **12-minute day/night cycle** with dawn, noon, sunset and night palettes, plus **weather**: rain, clouds, mist and lightning
- **Living streets**: traffic AI, pedestrians, gangs, streetlife events, sea life and ambient wildlife
- **Dynamic height model** — pavements are real raised surfaces (`city.walkY`), so characters stand on kerbs instead of sinking into them

### 🛵 Vehicles & Movement
- Cars, motorcycles, delivery scooters, boats, helicopters, planes, a gunship and a jetpack
- Arcade handling with drifting, handbrake, NOS boost, horn/siren and per-vehicle dimensions
- On-foot movement, sprint, jump, mantling, swimming, diving and scuba

### 🍕 Gameplay
- **Courier missions** with timers and best-run records, story intro and mission chains
- **Pizza Empire** business sim — buy outlets, upgrade tiers, collect the till
- **Malang Royale** battle-royale mode, **split-screen**, **co-op** and LAN-style multiplayer hooks
- Police wanted system with **GTA 6 star states** (responding / searching / active) and **hot crime scenes** that reopen when you return
- Army, heists, robberies, derby, races, local minigames
- Lucky Gull casino: Lucky Wheel, horse betting, plus **blackjack, American roulette and slots** with real table rules
- Shops, safehouses, wardrobe/outfits, weapon wheel, combat, pickups and cheats
- **Lost Tapes** collectibles — find all 30 to unlock the secret pirate radio station *TAPE DECK FM*
- **Photo mode**, map with route plotting, guide character (Lola), news herald, easter eggs

### 🎨 Graphics
- **Optional finishing pipeline** (`gfx-post.js`): hand-written multi-pass renderer — bloom, vignette, rain-on-lens, film grain, chromatic fringe, speed smear. Off by default so the authored colours stay intact; `HALUS` is barely there, `SINEMATIK` is the deliberate grade
- **Instanced contact shadows** (`gfx-ground.js`): one draw call for every car, bike and pedestrian shadow, with per-instance alpha, rotation and height fade
- **Procedural textures** (0 KB downloaded): asphalt grain, tyre-polished sheen + puddles, slab paving, facade windows, tower branding
- **Three quality tiers** (High / Medium / Low) and **adaptive crowd budget** that protects frame time

### 🔊 Audio — 100% Synthesized
- Complete **Web Audio graph** with buses, limiter, convolution reverb and spatial panning
- **Radio stations** with procedurally sequenced music, station jingles and DJ chatter (WAVE 84, RIVIERA FM, HAP BEATS 86, NIGHTFALL, TAPE DECK FM…)
- **Title pads**, city ambience (traffic bed, passers-by, surf, gulls, crickets), footsteps by surface, engine/skid/siren/rotor synthesis and UI sounds
- No audio files exist in the repository — every sound is built from oscillators, noise buffers and filters

### 🎮 Input & Accessibility
- Keyboard + mouse, **standard gamepad mapping** with rumble/haptics, and **touch controls** with floating or fixed joystick
- Remappable keys, mute (`M`), separate Music / SFX switches, camera-shake toggle, CRT filter (`T`), hide-hints toggle (`H`)
- **Save system** in `localStorage` with export/import share strings

---

## Quick Start

The game uses root-absolute asset paths (`/assets/...`, base `/gta/`), so serve the **repository root** and open `/gta/`.

```bash
# 1. Clone
git clone https://github.com/akusopo1945/gta-pizza.git
cd gta-pizza

# 2. Serve the repo root on port 8080
python -m http.server 8080 --bind 127.0.0.1
# (or: npx serve -l 8080 .   /   php -S 127.0.0.1:8080)
```

Open **http://127.0.0.1:8080/gta/** in a desktop browser (Chrome, Edge, Firefox).

> **Notes**
> - Opening `gta/index.html` directly via `file://` is not supported because of absolute asset paths.
> - Audio starts after your first click or key press (browser autoplay policy).
> - If you hear nothing, check **Pause → 🔊 SOUND** or press **M** — mute is saved with your game.

---

## Controls

### Keyboard & Mouse

| Action | Key |
| --- | --- |
| Move / steer | `W` `A` `S` `D` |
| Look / camera | Mouse |
| Attack / shoot | Left click |
| Aim lock | Right click (toggle `Tab`) |
| Jump · climb · handbrake | `Space` |
| Sprint · descend · NOS | `Shift` |
| Enter / exit vehicle | `F` |
| Start job (courier, cab, etc.) | `J` |
| Abandon mission (twice) | `X` |
| Weapon wheel (hold) / next weapon (tap) | `Z` |
| Target left / right · drive-by | `Q` / `E` |
| Horn · siren | `G` |
| Radio previous / next | `,` / `.` |
| Take photo / view last photo | `C` / `V` |
| Map · clear route | `P` / `C` (in map) |
| Call Lola (guide) | `L` |
| Mute | `M` |
| Hide hints | `H` |
| CRT filter | `T` |
| Retry after WASTED / BUSTED | `R` |
| Cheats | `` ` `` |
| Pause / back | `Esc` |

Gamepad mapping follows the GTA VI standard layout (RT/LT throttle & brake, stick steer/fly, A/X/Y face buttons, LB/RB target, Back map, Start pause) with optional rumble.

---

## Settings

Available from **Title → Pengaturan** and the **Pause menu**:

| Setting | Options |
| --- | --- |
| Graphics quality | `High` · `Medium` · `Low` (resolution, draw distance, crowd) |
| Cinematic finishing | `Off` · `Cinematic` · `Cinematic+` (bloom, grain, vignette, speed smear) |
| Audio | `Sound / Muted`, `Music ON/OFF`, `SFX ON/OFF` |
| Camera shake | `On` · `Off` |
| Mobile joystick | `Fixed (corner)` · `Dynamic (follow touch)` |
| Rumble | `On` · `Off` (where vibration hardware exists) |
| Time of day | Auto cycle · Day · Night |

All preferences are stored inside your save (`neonMayhemSave`).

---

## Project Structure

```text
gta-pizza/
├── docs/
│   ├── banner.jpg               # repo banner (1920×960)
│   ├── ARCHITECTURE.md          # deep dive: systems, pipeline, conventions
│   └── screenshots/             # title.jpg · day.jpg · night.jpg
├── assets/
│   ├── icons/favicon.ico
│   └── images/branding/hap-pizza-logo.png
├── gta/
│   ├── index.html               # single-page shell: HUD, menus, script tags
│   ├── media/shots/             # loading-screen art
│   └── js/
│       ├── lib/three.min.js     # three.js r128 (global build)
│       ├── main.js              # boot, loop, renderer, time of day, quality
│       ├── city.js              # world build, roads, blocks, textures, heights
│       ├── isla.js              # Madura island, bridge, coast
│       ├── player.js            # on-foot + vehicle seat logic, save/load
│       ├── vehicles.js          # traffic, handling, specs, AI
│       ├── peds.js              # pedestrians & crowds
│       ├── audio.js             # Web Audio graph, radio, SFX synth
│       ├── ambience.js          # dynamic city/sea/footstep beds
│       ├── dj.js · tapes.js     # radio personality & collectible station
│       ├── missions.js          # story + courier jobs
│       ├── pizzaempire.js       # business simulation
│       ├── shops.js · casino.js · interiors.js · landmarks.js
│       ├── police.js · army.js · gangs.js · combat.js · arsenal.js
│       ├── aircraft.js · aquatics.js · sealife.js
│       ├── weather.js           # rain, clouds, lightning, mist
│       ├── gfx-post.js          # cinematic post-processing pipeline
│       ├── gfx-ground.js        # instanced contact shadows
│       ├── hud.js · controls.js · touch.js · haptics.js
│       └── …                    # 57 gameplay & support modules
├── .gitignore
└── README.md
```

See **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for the full module map, render pipeline and audio graph.

---

## Technical Highlights

| Area | Implementation |
| --- | --- |
| Renderer | three.js **r128** global build, WebGL, no addons |
| Finishing | Custom 6-pass pipeline: scene RT → bright pass (¼ res) → blur H/V → composite (bloom, vignette, grain, chromatic fringe, radial smear, exposure) |
| Shadows | 1 instanced draw call, custom shader, per-instance size/rotation/alpha, surface-aware height probe |
| Textures | Generated on `<canvas>` at boot: asphalt, puddles, paving slabs, window lights |
| World geometry | Batched into large vertex-coloured buffers (`GeoBatch`) with world-space UVs |
| Audio | Fully synthesized Web Audio graph — buses → limiter → out, convolution reverb, panner per source |
| Performance | Quality tiers + adaptive crowd budget; post-FX auto-falls back to plain render on any GPU/driver failure |
| Save | Versionless JSON in `localStorage`, plus portable export/import string |

Measured on the reference build: **~270–295 draw calls**, **~179k triangles**, **47 textures**, **~27 shader programs**, **4.1 MB** on disk.

---

## Browser Support

| Browser | Status |
| --- | --- |
| Chrome / Edge (desktop) | ✅ Recommended |
| Firefox (desktop) | ✅ Supported |
| Safari (desktop) | ✅ Supported (audio requires a gesture) |
| Mobile Chrome / Safari | ✅ Touch controls, landscape recommended |

---

## Roadmap

- [x] Cinematic post-processing pipeline (bloom, grain, vignette, speed smear)
- [x] Instanced contact shadows + pavement height model
- [x] Procedural road & pavement textures
- [ ] Speed-driven FOV and trauma-based camera shake
- [ ] Directional sun shadows (High tier only)
- [ ] Sky dome with sun disc and parallax cloud layers
- [ ] Wet-road reflections during rain
- [ ] Dynamic resolution scaling on slow frames

---

## Contributing

1. Fork the repo and create a branch: `git checkout -b feat/my-feature`
2. Keep the **no-build** rule: plain ES5-compatible JS, no bundler, no npm runtime dependencies.
3. Modules attach to the global `GAME` namespace and are loaded with a `<script>` tag in `gta/index.html` (bump the `?v=` query to bust cache).
4. Test in Chrome with DevTools open — the console must stay clean.
5. Open a pull request describing what changed and how you verified it.

Small, focused PRs are welcome — bug fixes, visual polish, new radio stations, new missions, translations.

---

## Disclaimer

This is a **non-commercial fan project**. It is not affiliated with, endorsed by, or connected to Rockstar Games or Take-Two Interactive. *Grand Theft Auto* is a trademark of its respective owner. All code, procedural textures, synthesized audio and level design in this repository are original work; the project contains no third-party game assets.

Third-party software: [three.js](https://threejs.org/) r128 (MIT License), bundled unmodified in `gta/js/lib/three.min.js`.

---

<div align="center">
  <sub>Built with vanilla JavaScript, three.js and a lot of pizza. 🍕</sub>
</div>
