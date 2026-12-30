# f1-car-racing
claude + opencode (deepseek free)

# f1gpbrowser: Formula Grand Prix

A 3D Formula racing game that runs in the browser. You start 8th on an 8-car grid and race your way forward, managing nitro, tyres and fuel.

## How to run

1. Keep these files in the same folder: `index.html`, `game.js` and `three.min.js`.
2. Double-click `index.html` to open it in a modern browser such as Chrome, Edge or Firefox.
3. Pick a circuit, race distance and weather, then press **Enter** or **Start Race**.

No installation or build step is needed. An internet connection is only used to load the fonts.

## Features

- Four circuits, each with a preview in the main menu:
  - Velocità Park (classic GP)
  - Dune Harbor (desert speedway)
  - Alpine Ridge (technical forest)
  - Harbor Night (street, dusk)
- Real F1 team names and diagonal aero liveries, body and tyre colours (3D slick tyres with colour-matched spokes & rim lips), driver name and number
- Aero and brake setup, 12 team-matched helmet designs and unlockable engine sounds
- Dry, cloudy and rainy weather; rain lowers grip and adds reflections, tuned for clear visibility on Harbor Night
- Car shadows and a generated HDR-style sky
- Racing line with braking zones
- Animated pit crews, finish banner, podium and celebrations (donuts, burnout, victory)
- Races of 3, 5 or 7 laps against 7 AI drivers
- Nitro boost and automatic drifting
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
| Racing line | L | Settings menu |
| Pause | P or Esc | |
| Mute | M | |
| Fullscreen | F | |

## How to play

1. Wait for the start lights, then accelerate.
2. Follow the racing line: green means go, yellow ease off, red brake.
3. Use nitro on the straights. It slowly recharges.
4. Stay off the grass, which slows you down and reduces grip.
5. Watch your tyre and fuel bars. Worn tyres reduce grip, and an empty tank leaves you crawling.
6. Finish as high as you can to earn coins.

### Drifting

There is no drift button. Turn left or right with **A** / **D**, the arrow keys or the touch buttons. Above about 50 km/h the car drifts by itself, turns more sharply and recharges a little nitro. Still brake for tight corners.

### Pit stops

Keep left at the pit entry. The car then drives itself: it applies the speed limiter, stops in your box, changes tyres, refuels and rejoins the track. You get control back at the pit exit.

## Settings

Turn the racing line and sound on or off.

## Garage setup

| Option | What it does |
|---|---|
| Front and rear wing | More wing adds grip but slows acceleration |
| Brake power and balance | Changes stopping force and turning under braking |
| Helmet | 12 team-matched F1 designs |
| Tyre colour | 8 compound colours (updates 3D spokes, rim lip and sidewall stencil) |
| Engine sound | V6 Turbo (free), V8 Growl (200), V10 Scream (400), Electric (300 coins) |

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
| `index.html` | Page layout, styles and HUD |
| `game.js` | Game logic, tracks, physics, AI and menus |
| `three.min.js` | Three.js 3D graphics library |
| `AGENT.md` | Code map for AI coding tools |

## Note

Team names belong to their owners. This is an unofficial fan project.