# Twilight Duel — Ember vs Frost

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/wl0502749-code/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/wl0502749-code/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original two-player fighting game that plays offline in a desktop browser
from its own static files. Ignis, the Ember Brawler, faces Nix, the Frost
Duelist, on a lantern-lit dojo rooftop at dusk: best of 3 rounds, 60 seconds
a round, first to 2 round wins takes the duel.

## Play it

```sh
node serve.ts --port 18201
# open http://localhost:18201
```

No build step, no network requests, no assets to download — everything is
drawn and synthesised in code.

## Controls

| | P1 — Ignis | P2 — Nix |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | hold S | hold ↓ |
| Punch | F | J |
| Kick | G | K |
| Special (50 meter) | H — fireball | L — ice shard |
| Sweep | C | N |

Enter starts, P pauses, M mutes, R rematches. The title screen buttons
work with the mouse too.

## Rules

- Punch (6 dmg, fast, short range), kick (10 dmg, long range, big
  knockback), sweep (8 dmg, low), special projectile (12 dmg, costs 50
  meter, two specials that meet cancel out).
- Blocking stops all but 1 chip damage. Meter builds when you hit, get hit,
  or block. Hitstun, knockback, hit-stop and screen shake on every clean hit.
- A round ends by K.O. or when the timer runs out — then the healthier
  fighter takes it. A draw replays the round.

## Screenshots

The four shots in `screenshots/` are real renders of the game's own code,
staged deterministically with `?shot=start|play|clash|end&seed=1` (see
`shots.json` and `game/src/shots.js`): title, mid-fight, the two specials
clashing, and the K.O. that ends a round.

## Layout

- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/`
  to the output and writes `dossier.json` with the vendored library.
- `game/index.html` — the page; `game/src/` holds one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `audio.js` (synthesised
  sound), `fighter.js` (fighters and moves), `world.js` (simulation and
  rounds), `input.js` (keyboard and mouse), `render.js` (all drawing),
  `shots.js` (staged screenshot scenes), `main.js` (screens and game loop).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny static server for local play-testing.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
