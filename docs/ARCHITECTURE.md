# Architecture

How GTA VI: HAP PIZZA is put together — the boot flow, the render pipeline, the audio graph, the module map and the conventions that keep a 57-module vanilla-JS game maintainable.

---

## 1. Design Constraints

| Constraint | Why |
| --- | --- |
| **No build step** | Every file is served as written. Edit → refresh. |
| **No runtime dependencies beyond three.js r128** | One vendored `three.min.js`; everything else is hand-written. |
| **No downloaded art or audio** | Textures are drawn on `<canvas>` at boot; audio is synthesized with Web Audio. |
| **Global `GAME` namespace** | Each `<script>` adds one property (`GAME.city`, `GAME.audio`, …) and reads others. |
| **ES5-compatible syntax** | `var`, `function`, no modules/imports — works in any browser that runs WebGL. |
| **Graceful degradation** | Post-processing, touch controls, haptics and optional subsystems all no-op when unsupported. |

Total payload: **~4 MB**, of which ~600 KB is three.js.

---

## 2. Boot Sequence

`gta/index.html` loads the scripts in dependency order (libraries → utils → world → gameplay → `gfx-*` → `main.js`). `main.js` then runs a staged boot with progress updates:

```
main.js
  ├─ create WebGLRenderer, scene, cameras, lights
  ├─ GAME.city.build(scene)        roads, blocks, buildings, textures, colliders, height model
  ├─ GAME.weather.build(scene)     sky, rain, clouds, lightning
  ├─ GAME.fx.init(scene)           particles / effects
  ├─ GAME.initPlayer()             avatar, spawn, save load
  ├─ GAME.combat.initPickups()
  ├─ GAME.missions.init()          story + courier jobs
  ├─ GAME.tapes.init(scene)        collectibles
  ├─ GAME.shops.init(scene)        shop interiors / doors
  ├─ GAME.interiors.build()
  ├─ GAME.landmarks.build()
  ├─ GAME.hud.init()               HUD, title menu, pause menu, settings restore
  ├─ GAME.controls.init()          keyboard, mouse, gamepad
  ├─ GAME.photo / herald / share / multiplayer / coop / cinematics / …
  ├─ GAME.initInput(canvas)
  ├─ shader warm-up render
  └─ GAME.hud.titleReady()         attract mode, title screen
```

Audio is **not** created at boot: `GAME.audio.init()` runs on the first pointer/key gesture (`titleGesture`) or on `GAME.startGame()`, which satisfies browser autoplay policy.

The frame loop is a fixed-timestep accumulator (`accumulator += dt`, step ≈ 1/60 s) with subsystems updated in a fixed order — physics/movement first, then world AI, then audio, then HUD:

```
setListener → advanceDayCycle → weather → city → vehicles → peds → updatePlayer
→ aircraft/combat/arsenal → police/army/sealife/streetlife/gangs/heist/business/
  missions/guide/exporter/rc → multiplayer/royale/coop/… → tapes/isla/shops/
  interiors/landmarks/robbery/derby/photo/cheats → fx → ambience.tick → herald →
  dj → headlight → touch → hud → clearPressed
```

---

## 3. Module Map

### Core
| File | Responsibility |
| --- | --- |
| `utils.js` | `GAME` root object, math helpers, RNG, `GeoBatch` geometry batcher, shared materials, sound RNG |
| `main.js` | Renderer, cameras, loop, input dispatch, time-of-day, quality tiers, post-FX hook, pause/blur handling |
| `controls.js` | Key rebinding, mouse look, sensitivity, FOV, gamepad mapping and prompts |
| `touch.js` | On-screen joystick (fixed/floating), touch buttons, fullscreen/orientation helpers |
| `haptics.js` | Vibration API wrapper with priority levels and persisted toggle |
| `hud.js` | HUD, minimap/radar, big map, title & pause menus, settings modals, message feed, radio popup |

### World & Rendering
| File | Responsibility |
| --- | --- |
| `city.js` | Road grid, blocks, buildings, pavement slabs, colliders, procedural textures, `groundY`/`paveY`/`walkY`, window lights |
| `isla.js` | Isla Verde (Madura): terrain, bridge, coast, gate unlock |
| `interiors.js` | Enterable interiors and sheltered-state tracking |
| `landmarks.js` | One landmark per district |
| `weather.js` | Sky/fog colour, rain, clouds, mist, lightning |
| `gfx-post.js` | 6-pass cinematic finishing pipeline (see §4) |
| `gfx-ground.js` | Instanced contact shadows (see §5) |

### Vehicles & Characters
| File | Responsibility |
| --- | --- |
| `player.js` | Player state, on-foot movement, vehicle enter/exit (`sitIn`), camera, save/load |
| `vehicles.js` | Vehicle specs, traffic spawning/AI, arcade handling, boats, helicopters, planes |
| `aircraft.js` | Plane/gunship flight, rockets, parachute |
| `peds.js` | Pedestrian spawning, walking, avoidance, pavement-aware ground placement |
| `jetpack.js` | Jetpack propulsion system |
| `aquatics.js` | Fishing, 3D diving, shipwreck, treasure |
| `sealife.js` | Ambient boats, jet skis, marine life |

### Gameplay
| File | Responsibility |
| --- | --- |
| `missions.js` | Story missions, courier jobs, best-run records, stunt jumps |
| `pizzaempire.js` | Outlet ownership, tiers, tills, vault, dashboard |
| `shops.js` | Shops, purchases, doors |
| `casino.js` | Pure blackjack/roulette/slots rules (ported from LEONIDA) + Lucky Gull table overlay |
| `combat.js` | Weapons table, shooting/melee, pickups, damage |
| `arsenal.js` | Weapon wheel, icons, ammo |
| `police.js` | Wanted stars with responding/searching/active states, hot crime scenes, pursuit AI, roadblocks |
| `army.js` | Six-star military response |
| `gangs.js` | Faction street presence |
| `heist.js` | Endgame heist chain |
| `robbery.js` | Shop hold-ups |
| `derby.js` | Horse racing screens |
| `minigames.js` | Street races and 1v1 duels |
| `royale.js` | Malang Royale battle-royale mode |
| `coop.js` / `splitscreen.js` / `multiplayer.js` | Local co-op, dynamic split-screen, multiplayer hooks |
| `strangers.js` | Side favours from strangers |
| `streetlife.js` | Ambient city events |
| `business.js` | Passive businesses that pay |
| `export.js` | Car export crane |
| `rc.js` | RC toy-car side job |
| `cheats.js` | Cheat codes |
| `tapes.js` | 30 lost-tape collectibles → unlocks TAPE DECK FM |
| `easteregg.js` | Hidden interiors and easter eggs |
| `cinematics.js` / `scenes.js` | Camera cutscenes and dialogue scenes |
| `photo.js` | Photo mode (film SLR framing, gallery) |
| `share.js` | Result cards for sharing |
| `guide.js` / `lola.js` / `cast.js` | Tutorial flow, guide character, cast faces/voices |
| `herald.js` | Newspaper-style event feed |
| `analytics.js` | Optional anonymous GoatCounter visit counting (no-op offline) |

### Audio
| File | Responsibility |
| --- | --- |
| `audio.js` | Web Audio graph, buses, synth primitives, radio stations, title pads, SFX |
| `ambience.js` | Dynamic beds: city roar, passing cars, crowd, surf, gulls, crickets, footsteps, swimming |
| `dj.js` | Station personalities, jingles, DJ talk, ads, ducking |
| `tapes.js` | (also audio-adjacent) unlocks the secret station |

**POI placement contract.** `city.js` keeps a `reserved` list of lots that ordinary blocks may not build on. Every doorway in `shops.js` is named there; a missing lot lets a random tower take the plot, and the shop's outward spiral hunt either moves the door a block away or leaves a doormat with no building behind it. `shop.testPlacement()` must return `[]` — any entry is a silent placement failure. The Kayutangan Heritage Suite had no reserved lot and lost its building to a 39 m tower; the lot and the guard both come from that bug.

---

## 4. Render Pipeline

three.js r128 has no addon `EffectComposer` bundled, so `gfx-post.js` implements its own minimal post stack on raw `WebGLRenderTarget`s and `ShaderMaterial`s.

```
scene ──► sceneRT (full res, RGBA8)
             │
             ├─► brightRT (¼ res, threshold pass)
             │      └─► blurH ─► blurV (2 separable Gaussian passes, ¼ res)
             │
             └─► composite (fullscreen quad to screen)
                   • base scene + bloom add
                   • radial speed smear (strength from car.speed / moveSpeed)
                   • chromatic fringe at screen edges
                   • vignette
                   • animated film grain
                   • rain-on-lens beads / tails (uniform from weather.rain)
                   • exposure + contrast
```

The post chain runs for the single-player view. `splitscreen.js` takes over only when a second viewport is actually active; its mere presence no longer bypasses post-FX.

- **Modes:** `off` → plain `renderer.render`; `fx` → bloom + vignette + grain; `cinematic` → adds chromatic fringe, smear and stronger grade.
- **Presets** live in `PRESET` inside `gfx-post.js`.
- **Failure safety:** if render targets or shaders fail to compile, `active()` flips to false and `main.js` falls back to the plain render path on the same frame.
- **Hooks:** `GAME.post.tick(dt, speed)` feeds speed; `GAME.post.punch()` is available for impact reactions; `GAME.post.setMode(mode)` / `cycle()` are wired to the settings row `#topt-post` and persisted as `GAME.prefs.post`.
- Default mode is `fx` on desktop and `off` on touch devices.

The scene itself stays cheap: geometry is merged into large vertex-coloured batches (`GeoBatch.addBox` / `addGroundQuad`), so the whole city draws in a few hundred calls.

---

## 5. Contact Shadows

`gfx-ground.js` replaces a shadow map with one instanced draw call:

- `InstancedBufferGeometry` + custom `ShaderMaterial`, with our own instanced attributes: `aPos` (vec3) and `aMisc` (vec4 = size, stretch, rotation, fade).
- **Why not `InstancedMesh`:** it cannot carry per-instance alpha. A car mid-jump and a pedestrian standing still must not share one darkness.
- **Budget:** 192 instances; reach 92 m desktop / 48 m touch. The player is placed first, so the budget trims the far end first.
- **Height fade:** `1 - gap/8` — a jumping car loses its shadow as it lifts.
- **Surface-aware offset:** `groundUnder(x, z, y)` queries `city.groundY` and `city.paveY`. A pavement stands 18 cm proud of the road; a shadow laid at street level under a pedestrian on the kerb would be buried inside the slab. Offsets are per surface (+0.045 over asphalt, +0.014 over pavement) with `polygonOffset` to avoid distant z-fighting.
- Car blobs rotate to `car.heading` and stretch to `spec.l / spec.w`.

Related fix in `city.js` / `peds.js`: pavements are indexed at build time into a 16 m bucket grid (`city.paveY(x, z)`), and `city.walkY(x, z)` returns the higher of road and pavement — pedestrians now stand *on* kerbs instead of sinking into them.

---

## 6. Procedural Textures

All created in `city.js` with `document.createElement('canvas')`, uploaded once, then released:

| Texture | Size | Contents |
| --- | --- | --- |
| `asphaltCanvas()` | 512² | fine grain, coarse chips, tar patches, wandering cracks |
| `roadSheenCanvas()` | 256² | tyre-polished lanes + puddles (used as `specularMap`) |
| `pavingCanvas()` | 256² | 4×4 slab grid, per-slab shade, grain, joints |
| window/facade maps | small | lit/unlit window patterns; window-light shader ramps with time of day |

Rain darkens the road material and sharpens its `specular`/`shininess` in `main.js applyTimeOfDay`; the puddle mask stays in `roadSheenCanvas`, so wetness costs no extra texture upload. Lamp halos brighten with the rain and feed the bloom pass.

`GeoBatch.addGroundQuad(cx, y, cz, sx, sz, rotY, color, tile)` writes **world-space UVs** (`tile` = metres per repeat) so an 800 m road tiles correctly. `GeoBatch.addBox(..., uvScale, shift, topToo)` collapses top/bottom faces to one texel for buildings (roofs shouldn't print windows), while `topToo = true` keeps UVs on a pavement's top face.

---

## 7. Audio Graph

Everything is synthesized — there are no audio files.

```
oscillators / noise buffers / convolver
        │
   ┌────┴─────────────────────────────┐
   │                                  │
 sfxBus (0.72)                  radioBus (radioVol)
   │                                  │
   │                          musicDuck (DJ ducking)
   │                                  │
   │                             talkBus (DJ voice)
   └──────────┬───────────────────────┘
         sfxSwitch / musicSwitch        (MUSIC / SFX toggles)
                   │
                master (0.8, 0 when muted)
                   │
          DynamicsCompressor (limiter)
                   │
              destination
```

- **Spatialisation:** `panAt(x, z)` projects world positions onto the camera's right vector; `spatialBus(x, z, life)` creates a `StereoPannerNode` that disconnects after `life + 0.3 s` so the graph does not grow.
- **Radio:** `audio.js` holds the station definitions (chords, bass, melody, per-step `play()` callbacks). A 90 ms scheduler looks 0.25 s ahead and schedules steps onto `radioBus` / `verb`. `dj.js` supplies jingles, DJ talk and ducking.
- **Title pads:** slow detuned sine chords through `musicSwitch`, started on the first gesture and faded out when the game starts.
- **Ambience:** `ambience.js` builds a persistent voice graph lazily on first tick — brown-noise city bed, passing-car oscillators, crowd band, surf, gulls, crickets, footstep one-shots chosen by surface.
- **Mute semantics:** `muted` (master), `musicOn` (radio + pads), `sfxOn` (everything else). All three are persisted in `GAME.prefs` and restored in `hud.init()`.

---

## 8. Input Model

All devices feed the same action codes (`KeyW`, `KeyF`, `Space`, …):

- **Keyboard:** `main.js` `keydown` → `GAME.onKeyDown(code)` → gameplay handlers; `controls.js` handles remapping and labels.
- **Mouse:** pointer lock for look; `mousedown` → combat/aim.
- **Gamepad:** `controls.js` polls `navigator.getGamepads()` and translates buttons/axes into the same codes and prompts (`promptOnPad()` swaps key hints for pad hints).
- **Touch:** `touch.js` renders a virtual joystick and action buttons, dispatching the same codes.

---

## 9. Save System

- Key: `localStorage['neonMayhemSave']`.
- Shape (all fields optional, read defensively):

```json
{
  "cash": 225915,
  "bests": { "courier0": 22.9, "hit0": 31.0 },
  "prefs": {
    "safehouses": ["sitirejo"], "outfit": { }, "quality": "high",
    "post": "fx", "muted": false, "musicOff": false, "sfxOff": false,
    "noShake": false, "timeMode": "auto", "tapes": { }
  },
  "health": 100, "armor": 0,
  "loadout": { "bat": 1, "pistol": 24 },
  "currentWeapon": "pistol"
}
```

- `player.js` `loadSave()` restores state; `GAME.save()` writes it (called by purchases, settings toggles, autosave heartbeat every ~10 s and on key events).
- `export.js` / `share.js` add a portable export/import string that copies `GAME.SAVE_KEYS`.
- Mute state is saved too — if the game starts silent, check **Pause → 🔊 SOUND**, press **M**, or look at **Pengaturan → Audio**.

---

## 10. Casino & Wanted States

- **Casino rules** live in `casino.js` as pure ES5: a 6-deck shoe (reshuffle at 25 %), dealer stands on soft 17, natural pays 3:2, one split, double on two cards; American roulette with `0` and `00` and the real pocket order; weighted three-reel slots at ~92 % RTP. Every random source is injected, so the rules are deterministic under test. The Lucky Gull overlay calls `GAME.addCash`, so cash, HUD and save update through one path.
- **Wanted states** are a separate channel from the star count. `police.status` returns `respond` (report dispatched), `search` (lost sight, hunting the last known spot) or `active` (a unit has eyes on you); `hud.wantedStatus` paints them outlined white / white / red. The count still comes from `heat`.
- **Hot crime scenes** are stored with a timestamp and an `armed` flag. Cooling the stars does not erase them; returning within 22 m after six seconds reopens a one-star case. They fade off both maps after 180 s.

---

## 11. Mission Markers on the Map

- **One gold marker, not a checklist.** `missions.js` used to hide any job whose prerequisite was unfinished, so a fresh save showed a single gold ring and ten missing ones. The first fix put all eleven on the map — which turned the map into a task list and killed the sense of a city to wander. The rule now: the map and the radar carry **only the one main job you can actually walk into**, drawn as a single pulsing gold ring with its act badge (`★ A1`). Locked and finished jobs are not on the map at all.
- **`nextMain()`** is the story's forward edge — the first unfinished main job that `defAvailable()` accepts. When it advances, the marker moves; when the story is over, the map carries no main marker at all.
- **No permanent route.** `getObjectivePoint()` and `getRoutePoints()` deliberately do *not* fall back to the next main job. A line drawn to every objective would be a leash; the player is expected to navigate. Asking Lola on the pager (`lola.js` → *"Tandai di peta saya"*) is how you request a route.
- **Locked rings are still in the world.** They turn dull bronze (`0x8a7340`) instead of disappearing, so a player who wanders finds them, and standing near one says only *"BELUM WAKTUNYA — bukan sekarang"*. They cannot be started, and they are never named.
- **The map is a pause screen**, so `GAME.frame` stops while it is open. `hud.js` runs a small `requestAnimationFrame` loop of its own (`startMapLoop`, ~15 fps) and pulses every marker from wall-clock `uiT()` rather than `GAME.time`, which would otherwise freeze mid-beat.
- **`testMapObjectives()`** is the regression guard: a fresh save must report `main: 11`, `blips: 1` and one `next`.
- **Labels yield to the job.** A main job starts on a business's doorstep, so the business name and the mission name land on the same pixels. The mission name is drawn in a last pass, on its own dark plate above the ring, and `nameBlocked()` suppresses the name of any outlet or landmark within 26 m of the active ring — the badge stays, so the place is still findable.

---

## 12. Performance & Quality

- **Quality tiers** (`main.js` `QUALITY`): `high` (res 1.0, fog 1.0, crowd 1.0, far 500), `medium` (0.8 / 0.85 / 0.75 / 340), `low` (0.55 / 0.65 / 0.45 / 180).
- **Adaptive crowd budget:** `GAME.perf` tracks frame time and trims traffic/pedestrian budgets before dropping visual quality.
- **Adaptive resolution:** once the crowd budget reaches its floor and frames still exceed ~25 ms, `GAME.perf` steps `GAME.renderScale` down (floor 0.72) with a 3 s cooldown; it climbs back only below ~17 ms. Changes go through `GAME.handleResize`, so post-FX render targets follow the drawing buffer.
- **Renderer:** one `GAME.renderDpr()` helper combines device cap, quality tier and adaptive scale; resize no longer resets the tier's resolution. `powerPreference: 'high-performance'`.
- **Hit-stop:** a rising `GAME.cameraShake` above 0.45 holds the sim for 35–90 ms while rendering, HUD and audio continue. A cooldown is implicit — the held clock gives the shake no new samples to retrigger on. Skipped with `SHAKE: OFF`.
- **Post-FX** degrades to plain rendering on failure and now defaults to `off` everywhere; the authored palette is what you see until a player opts in. `fx` is a near-invisible `HALUS` pass, `cinematic` is the full grade. A save carrying the old implicit `fx` is migrated off once.
- **Reference numbers** (desktop, 1280×720): 270–295 draw calls, ~179k triangles, 47 textures, 27 programs, 961 geometries.

---

## 13. Conventions for Contributors

1. **One file = one subsystem.** Attach to `GAME.<name>`; return a public object with getters for state and explicit functions for mutations.
2. **Read `GAME.prefs` defensively:** `GAME.prefs = GAME.prefs || {}` before writing.
3. **Never assume the HUD exists** during boot — guard with `if (GAME.hud && GAME.hud.message)`.
4. **World coordinates:** +x east toward the ocean, +z south; y up. Roads on a grid in `city.js`; the player's focus point is `GAME.focus()`.
5. **Geometry:** batch static meshes through `GeoBatch`; avoid one `Mesh` per box.
6. **Scripts:** add `<script src="js/yourfile.js?v=YYYYMMDDx"></script>` in `gta/index.html` before `main.js`; bump the query when editing to bypass browser cache.
7. **Frame budget:** anything running every frame must be allocation-free or heavily throttled (use timers / squared distances / bucket grids).
8. **Testing:** `node --check <file>.js` for syntax; run the game in Chrome and keep the console clean. The only expected console error offline is the dead `/api/gta-ws` WebSocket endpoint.
