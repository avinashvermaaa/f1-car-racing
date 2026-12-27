# f1-car-racing
claude + opencode (deepseek free)

# Pixel GP: Formula Grand Prix

A 3D Formula racing game that runs in the browser. You start 8th on an 8-car grid and race your way forward, managing nitro, tyres and fuel.

## How to run

1. Keep these files in the same folder: `Pixel-GP_Claude.html`, `game.js` and `three.min.js`.
2. Double-click `Pixel-GP_Claude.html` to open it in a modern browser such as Chrome, Edge or Firefox.
3. Pick a circuit and team, then press **Enter** or **Start Race**.

No installation or build step is needed. An internet connection is only used to load the fonts.

## Features

- Four circuits, each with a preview in the main menu:
  - Velocità Park (classic GP)
  - Dune Harbor (desert speedway)
  - Alpine Ridge (technical forest)
  - Harbor Night (street, dusk)
- Eight team liveries
- Races of 3, 5 or 7 laps against 7 AI drivers
- Nitro boost and drifting
- Tyre wear, fuel use and pit stops
- Minimap, standings and lap times
- Coins and car upgrades
- Saved progress and records in your browser
- On-screen touch controls

## Controls

| Action | Keyboard | Touch button |
|---|---|---|
| Throttle | Up arrow or W | GO |
| Brake | Down arrow or S | BRK |
| Steer | Left / Right arrows or A / D | ◀ ▶ |
| Nitro | Space, Shift or N | NOS |
| Drift | X while steering | Not available |
| Pause | P or Esc | |
| Mute | M | |
| Fullscreen | F | |

## How to play

1. Wait for the start lights, then accelerate.
2. Brake before corners and follow the darker rubbered racing line.
3. Use nitro on the straights. It slowly recharges.
4. Stay off the grass, which slows you down and reduces grip.
5. Watch your tyre and fuel bars. Worn tyres reduce grip, and an empty tank leaves you crawling.
6. Finish as high as you can to earn coins.

### Drifting

At speeds above about 50 km/h, hold **X** while steering. Your line tightens and nitro recharges faster, but you lose some speed and wear the tyres more.

### Pit stops

Keep left into the pit lane. The car then drives itself: it applies the speed limiter, stops in your box, changes tyres, refuels and rejoins the track. You get control back at the pit exit.

## Garage upgrades

Each upgrade has five levels.

| Upgrade | Effect per level |
|---|---|
| Engine | +4 km/h top speed, +4% acceleration |
| Nitro | +0.45 s boost time, +6% boost power |
| Grip | +3.5% cornering grip, 8% less tyre wear |
| Pit crew | 0.8 s faster pit stop (starts at 6 s) |

## Project files

| File | Purpose |
|---|---|
| `Pixel-GP_Claude.html` | Page layout, styles and HUD |
| `game.js` | Game logic, tracks, physics, AI and menus |
| `three.min.js` | Three.js 3D graphics library |