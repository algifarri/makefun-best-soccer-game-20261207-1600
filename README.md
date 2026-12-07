# Solstice Strikers — five-a-side soccer

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/algifarri/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/algifarri/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original five-a-side soccer game for the [make.fun bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). Azure against Ember under the lights: a striped pitch, two goals, a live crowd, a scoreboard and a clock, and ninety minutes that always reach full time.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) — the game runs fully offline, no network requests, no libraries.

|  | Key |
|---|---|
| Run | WASD / arrow keys |
| Shoot | Space (toward the goal) or click (toward the mouse) |
| Pass | X |
| Sprint | Shift (drains stamina) |
| Pause | P or Esc |
| Mute | M |
| Play again | R |

You control Azure, attacking the right-hand goal; the ringed player with the YOU tag is yours, and control switches to the Azure player nearest the ball. Passing, pressing, shooting and stamina reward shaping a move rather than chasing the ball: sprint too much and your player runs dry, a shot from distance rises and dips, and the keeper dives at anything hit hard on target. A goal stops play for the celebration — confetti, a roaring crowd, the scoreboard updated — then the conceding team kicks off again. At 90:00 the whistle blows twice and the results table shows shots, passes and possession.

## Layout

- `game/index.html` — the page; `game/src/main.js` — the boot, the frame loop, the screenshot scenes
- `game/src/config.js` — every tuning number in one place: the arena, the teams, the ball
- `game/src/physics.js` — ball and player movement: friction, bounces, rising shots, kicks, tackles
- `game/src/ai.js` — the brains: formation shape, pressing, keeper positioning and dives, shooting decisions
- `game/src/match.js` — the match: kickoff, the clock, goals, full time, stats
- `game/src/render.js` — everything you see: the stands and crowd, the pitch, the kits, the HUD
- `game/src/audio.js` — synthesized WebAudio sounds: whistle, kick, crowd cheer, goal jingle
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — staged screenshot scenes that play the real rules forward
- `game/src/random.js` — the seeded RNG behind the deterministic scenes
