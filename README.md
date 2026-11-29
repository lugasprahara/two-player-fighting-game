# two-player-fighting-game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/lugasprahara/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/lugasprahara/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Stormforge Duel** is a complete two-player fighting game for one keyboard, written in plain JavaScript and drawn entirely with canvas shapes — no build step, no assets, no network. Two original fighters duel on a rooftop forge-temple at dusk: **Kael, the Gale Monk**, tall and lean in teal, all jabs, high roundhouse kicks and a crescent of wind he can throw across the arena; and **Bruna, the Ember Smith**, shorter and twice as wide, who hooks with iron gauntlets, drops both fists like an anvil, and charges shoulder-first through anything in her way.

Every move has its own reach, startup and recovery, and a height: high strikes sail over a crouching opponent, low strikes slip under a standing guard and must be blocked crouching, and blocking is holding away — so rounds reward reading the other player. Hits land with hitstop, sparks, screen shake and floating damage; a spirit meter fills as you fight and spends on each fighter's special. A match is best of three 60-second rounds, with a title screen, round banners, a pause, a K.O. finish and a winner's screen with a rematch.

**Player 1 (Kael):** A/D move · W jump · S crouch · F light (Gale Jab) · G heavy (Tempest Roundhouse) · F+G together: Gale Crescent
**Player 2 (Bruna):** Arrow keys move/jump/crouch · K light (Forge Hook) · L heavy (Anvil Drop) · K+L together: Ember Rush
**Either:** P pauses · Enter starts and rematches

The source is split one job per file under `game/src/`: `config.js` (stage, physics and the move table), `input.js` (two players' keyboard controls, with the light+heavy chord for specials), `audio.js` (every sound synthesized with WebAudio — no audio files), `effects.js` (sparks, shake, hitstop), `stage.js` (the layered parallax arena), `fighter.js` (each fighter's state machine), `render.js` (the procedural character art), `hud.js` (health bars, clock, banners and screens), `match.js` (the referee: phases, strike resolution, rounds) and `shots.js` (the staged scenes behind the screenshots). `main.ts` hands the entry in: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library in `vendor/`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser — press Enter and fight.
# To hand the entry in instead:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=aes5np1n&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
