# Emberfall Duel — Ashes of the Four Courts

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/waz5211/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/waz5211/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A lane-duelling card game for the browser, built for the make.fun
"best card game" bounty. You face **The Cinder Warden** across three
courts. Every round she commits first — **face-up**, hand and all — so
the game is not guessing, it is counterplay: read her courts, spend
your 7 energy where her suits are weak, and commit.

- **Four courts (suits):** ▲ Ember burns ✿ Thorn, Thorn drinks ≈ Tide,
  Tide douses Ember (+2 power on advantage), and ☾ Moon is +1 against all.
- **16 original cards** with energy costs, power, and abilities:
  SURGE (+2 if second in a court), GUARD (shields 2 damage),
  DRAIN (heals 2 on a court win), RALLY (+1 to your other courts).
- **Win a court, deal the power difference** as damage. 20 life each,
  8 rounds — drop the Warden to zero or finish ahead.
- Mouse (click card → click court) or keyboard (1–5, Q/W/E, Enter, R).
  WebAudio card snaps and fanfares, no assets, no network requests.

Source layout: `game/src/cards.js` (catalogue and power maths),
`game/src/ai.js` (the Warden's readable brain), `game/src/render.js`
(DOM cards, courts, scoreboard), `game/src/audio.js` (synth sounds),
`game/src/main.js` (match flow and demo scenes).

## Run it

Serve the `game/` folder with any static HTTP server and open it:

```sh
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080
```

Demo scenes for screenshots: `?shot=title`, `?shot=table`,
`?shot=win`, `?shot=lose`.

To produce the make.fun hand-in (`game/`, `screenshots/`, `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=/tmp/card-out node main.ts
```
