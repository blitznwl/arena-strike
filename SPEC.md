# Arena Strike — Game Design Specification

**Genre:** FPS, team-based arena shooter (CS:GO / Battlefield-style vertical slice)
**Platform:** Browser (WebGL via Three.js), desktop + keyboard/mouse
**Camera:** First-person, pointer lock
**Perspective:** 3D, low-poly, competitive arena

## Core Gameplay Loop
1. Spawn into a team-based arena (Blue vs Red)
2. Eliminate enemy players/bots to earn kills
3. First team to reach the score limit (50 kills) or the team leading at the end of the time wins
4. On death, respawn after 5 seconds

## Match Rules
- Team Deathmatch: 5v5 (player + 4 AI allies vs 5 AI enemies)
- Score limit: 50 kills
- Round time: 5 minutes
- Respawn delay: 5 seconds
- Friendly fire: off

## Movement
- WASD movement, Shift to sprint (1.35x speed), Space to jump, Ctrl to crouch
- Mouse look, pointer lock
- Movement feels CS:GO-like: ground friction, acceleration, no bunny hopping
- Player height 1.7m, crouch lowers camera

## Weapons
| Weapon | Damage | Headshot | Fire Rate | Mag | Reserve | Reload | Mode |
|--------|--------|----------|-----------|-----|---------|--------|------|
| R-15 Carbine | 24 | x2.2 | 720 RPM | 30 | 90 | 2.2s | Auto |
| P9 Sidearm | 38 | x2.0 | 360 RPM | 12 | 60 | 1.5s | Semi |
| M24 Marksman | 110 | x2.0 | 45 RPM | 5 | 20 | 3.0s | Bolt |

- Hitscan raycast shooting with spread (increases when moving/firing)
- Recoil: upward pitch kick, recovery
- Hitboxes: head (small box), torso (box), legs (box); headshot multiplier, legs 0.8x
- Weapon switching: 1 rifle, 2 pistol, 3 sniper

## AI Bots
- State machine: patrol → engage (LOS raycast) → strafe + shoot → search for cover
- Aim error scales with distance; reaction delay 150-300ms
- Bots use carbine, damage slightly reduced for playability

## Map
- Symmetric arena 160x160m, outer walls, 2 central structures, cover walls
- Team spawn zones at opposite ends
- Low-poly boxes + Lambert materials + fog

## HUD
- Crosshair (dynamic spread), HP bar, ammo counter, kill feed, scoreboard (Tab), hit markers
- Round timer + team scores at top

## Audio
- WebAudio synthesized sounds: gunshot (noise burst), hit, death, reload click
- No external assets

## Controls
- Mouse: look / fire (LMB)
- W: forward, A: strafe left, S: backward, D: strafe right
- Space: jump, Shift: sprint, Ctrl: crouch
- R: reload, 1/2/3: weapon select, Tab: scoreboard, Esc: release pointer

## Technical Architecture
- Three.js (ES modules, vendored), no build step
- server.mjs: Node static server (zero dependencies)
- Modules: config.js, map.js, player.js, weapons.js, bot.js, audio.js, hud.js, main.js
- Fixed timestep game loop with dt clamp
- Collision: AABB solids, per-axis resolution

## Phase Plan
- Phase 1 (MVP): single-player vs bots, weapons, hitboxes, HUD, TDM scoring
- Phase 2: WebSocket multiplayer (authoritative server), netcode
- Phase 3: maps, cosmetics, loadouts, ranked

## Risks
- Pointer lock requires user gesture
- Performance on integrated GPUs: cap draw distance, fog

## Success Criteria (MVP)
- 60 FPS in browser with 10 bots
- Zero console errors
- Playable from spawn to round end