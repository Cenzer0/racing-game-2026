# racing-game-2026

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Cenzer0/racing-game-2026/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Cenzer0/racing-game-2026/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

EMBER CIRCUIT is an original 2D top-down racing game: six cars, three laps
of a hand-drawn circuit with a long start straight, a fast sweeper, an
S-bend and a hairpin that punishes late braking. Brake early, drift the
corners, and hold off MIRA, KAI, JUNO, SABLE and ORIN — the AI field
rubber-bands so the fight stays close for the whole race. Lap counter,
position, live speed readout, track map, countdown lights, pause, results
table and synthesized engine/skid sounds (Web Audio, no audio files).

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. WASD / arrow keys drive,
Space drifts (handbrake), P pauses, M mutes, R restarts, Enter starts.
No build step, no network requests — every file the game loads lives under
`game/`.

## Layout

- `game/index.html` + `game/src/` — the game (canvas 2D, ES modules, Web
  Audio synth SFX): `config.js` tuning, `track.js` spline circuit,
  `car.js` physics, `ai.js` drivers, `race.js` state machine, `render.js`
  drawing + HUD, `audio.js` sound, `input.js` keyboard/mouse, `shots.js`
  staged screenshots, `main.js` bootstrap
- `screenshots/` — 4 real renders of the game, taken in desktop Chrome
  (cover: mid-race, lap 2, flat out on the start straight)
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=7gqwf76w&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
