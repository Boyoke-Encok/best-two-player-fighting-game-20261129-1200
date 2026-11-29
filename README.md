# Ember Clash — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Boyoke-Encok/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Boyoke-Encok/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An entry for the [make.fun bounty "Make the best two-player fighting game"](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

Two original fighters, Kira (Ember Fist) and Bram (Storm Guard), meet on a sunset
arena for a best-of-three match: 60-second rounds, health bars, a special meter,
and a K.O. — or a time-up decision — in every round.

## How to play

Serve the game (any static server works) and open it in a desktop browser:

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network requests, no assets to download: everything is drawn
and synthesized in code.

### Player 1 (Kira)

| Key | Action |
| --- | ------ |
| A / D | Walk left / right |
| W | Jump |
| S | Block (hold) |
| F | Punch — fast, short reach |
| G | Kick — slower, longer reach, more damage |
| H | Special — Ember Rush, needs a full meter |

### Player 2 (Bram)

| Key | Action |
| --- | ------ |
| ← / → | Walk left / right |
| ↑ | Jump |
| ↓ | Block (hold) |
| , | Punch |
| . | Kick |
| / | Special — Storm Rush, needs a full meter |

Mouse: click the menu buttons on the title screen (Fight 2P, Fight the CPU,
CPU vs CPU demo) and Rematch / Back to Title at the end of a match.
`1`, `2`, `3` pick the same modes from the keyboard; `R` rematches, `Esc`
returns to the title, `P` pauses, `M` mutes the sound.

## Rules

- First to win **2 rounds** takes the match.
- A round ends by K.O. (health reaches zero) or when the 60-second timer runs
  out (the fighter with more health wins the round; equal health is a draw).
- Landing hits fills your special meter; taking hits fills it a little too.
  A full meter lights your fighter up — spend it on a special.
- Blocking stops almost all damage (1 chip damage) but not the pushback.
- Hits freeze the action for a few frames (hitstop) and throw sparks and a
  damage number; a K.O. plays out in slow motion.

## Modes

- **Fight 2P** — two players, one keyboard.
- **Fight the CPU** — you are Kira, Bram is driven by the CPU.
- **CPU vs CPU demo** — attract mode; the two CPU fighters play each other.

## Files

- `game/index.html` — the page; `game/src/main.js` — loop, input, screens.
- `game/src/config.js` — arena, moves, fighters, keys.
- `game/src/fighter.js` — one fighter's state machine and physics.
- `game/src/combat.js` — the match: rounds, timer, hit resolution, particles.
- `game/src/ai.js` — the CPU brain.
- `game/src/render.js` — stage, fighters, HUD, effects, title and end screens.
- `game/src/audio.js` — synthesized sound effects (WebAudio, no files).
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=title|fight|ko`).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output`
  and writes `/output/dossier.json`.
- `screenshots/` — 3 real renders of the game (title, mid-fight hit, K.O.).

## License

MIT — see `LICENSE`.
