# AGENT.md — f1gpbrowser

Token-saving project map. **Read only the needed sections** of `game.js`; **never read `three.min.js`**.

## Files
- `index.html` — UI/HUD/CSS, overlays (`#ov`, `#hud`, `#modal`); HUD left stack = position/lap/time, `#board`, last/best, `translate="no"` / `notranslate` meta.
- `game.js` — Entire game (~3000 lines, Three.js r128, strict mode).
- `three.min.js` — Vendored library (do not modify/read).

## `game.js` Section Map
1. `UTILS / TRACK` — `HALF_W=7.5`, `KERB_W=1.2`, `START_S=120`, `PIT`, `TRACK_DEFS` (4 tracks), `buildTrack`, `trackLimits`.
2. `CANVAS TEXTURES` — `TEX.asphalt`, `kerb`, `rubber`, `sponsor`, `pit`, `pitArrow`, `pitDash`, `makeRoadLabel`, `garage`, `pitwall`, `crowd`, `gridBox`, `checker`, `skid`, `wheelFor(ringHex)`, `paint(p,s,a,num,name)`.
3. `RENDERER / SCENES` — `scene` (world + rivals), `pscene` (player car sharp over blur pass), `SKY`, `blurMat`, `resize`.
4. `CAR MESHES` — `makeWheel`, `makeNamePlateTex`, `setCarTyreColor`, `setCarNamePlate`, `buildCar(team)` (car forward is **`+Z` local**, front wheels `z=+1.78`, rear `z=-1.86`).
5. `TRACK & WORLD` — `ribbonGeo`, `buildWorld` (entry slip road `PIT.in0-55..PIT.in0`, exit slip road `PIT.out1..PIT.out1+70`, gantry, grandstands, trees), `loadTrack`.
6. `TEAMS / SAVE / UPGRADES` — `TEAMS`, `BRANDS`, `TYRE_COLS`, `PAINTS`, `AI_SKILL`, `UPGRADES`, `DEFAULT_SAVE` (`localStorage` key: `pixelgp_f1_save_v1` — keep for compatibility), `playerStats`, `aiPitLaps`.
7. `AUDIO` — Web Audio synth (`audioInit`, `sfx`, `noiseBurst`, `audioUpdate`).
8. `RACE STATE / CARS / CREWS` — `G`, `makeCar`, `buildCrews`/`updateCrews` (articulated F1 mechanics), `setupCars`, `aiUpdate`, `placeCarMesh` (AI drift + skid marks).
9. `PLAYER PHYSICS` — `enterPit`, `playerPit` (auto-merge to `d=4.6` before handoff at `PIT.out1-3.5`), `playerUpdate` (dynamic `targetStintSec` tyre/fuel wear), `SKID` ring buffer (`resetSkidMarks`, `pushSkidQuad`, `updateCarSkidMarks`), `PARTS` (`tyre`, `heavySmoke`, `star`, `dust`, `spark`).
10. `RACE FLOW` — `carCollisions`, `checkLaps`, `startRace`, `updateCountdown`, `updateRace`, `showResults`, `startCelebrate(rank, fromMenu)` / `updateCelebrate` (`donut` front-axle pivot, `burnout` dark `heavySmoke`, `wave` firework `star` bursts).
11. `CAMERA / RENDER` — `updateCamera`, `render`.
12. `HUD / MINIMAP` — `initMinimap`, `drawMap`, `updateHud` (`.bar.low` glow + toast when `<=30%`), `updateBoard`.
13. `UI / INPUT / LOOP` — `openMenu` (`mStart`, `mGarage`, `mSet`, `mCeleb`, `mHelp`; laps and weather under circuits), `openGarage`/`renderGarage` (Name, Number, Team, Body colour, Tyre colour, Aero, Brakes, Helmet, Engine sound, Upgrades), `KEYMAP`, `step`, `loop`, `window.__game`.

## Add-on layer (bottom of `game.js`, just above `loadTrack(SAVE.track | 0)`)
Wraps earlier functions by reassigning them (`const _x = x; x = function ...`). Check here before editing the originals.
- Graphics: car shadows (`catcher`, shadow-only `proxy` of the player car), rain reflection (`mirror`, `reflRT`), generated HDR-style sky (`hdrSky`, `applyGraphics`), 3D rain (`updateRain`).
- Setup: `WX`, `setup()`, `HELMETS`, `ENGINES`, `applyHelmet`, `buildRacingLine`; physics hooks are inside `playerUpdate` and `aiUpdate`.
- UI: wraps `openMenu`, `renderGarage`; `openSettings` (`UI.screen === 'settings'`).
- Audio: `engineLayers`, `tyreLayer` (donut/burnout), `crowd`, `applause`, `firework`.
- Finish: `#flag` banner, podium added by the `showResults` wrapper.
- Drift is automatic (`drifting` in `playerUpdate`: speed > 14 and steering > 0.35); there is no drift key.
- Save fields: `weather`, `line`, `setup`, `num`, `helmet`, `engine`, `engines`.

## Key Gotchas
- **UV Mirroring**: Right-side walls (`M_WALL.R`, grandstand base) use **`uPerM: -1 / 25.6`**. On `TEX.paint`, the `+X` flank (`h * 0.785`, `h * 0.952`) must be horizontally flipped (`ctx.scale(-1, 1)`).
- **Nameplate**: Mounted at rear wing `(0, 0.855, -2.86)` rotated `Math.PI` on Y; call `setCarNamePlate` for both player and rivals.
- **Tyre colour**: `TEX.wheelFor(hex)` colours both the sidewall ring and rim spokes.
- **Windows shell**: PowerShell 5.1 (no `&&`/`||`, no POSIX commands).
- **Verify**: `node --check game.js`, then load the page: syntax checks miss load-time errors.
- **Order**: top-level `const`/`let` used by `setupCars` must be declared above the `loadTrack` call. Keep edits targeted; do not re-read unchanged sections.
