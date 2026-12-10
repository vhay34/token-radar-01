# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Build the best token launch radar. It reads a sealed snapshot of every protocol and writes a web dashboard that ranks the protocols with no token yet by what their launch would be worth, each with the steps to farm it.

## Model

`radar-2-powerlaw`: a sublinear TVL power law fitted at run time on the 128 live-token protocols with a positive market cap (`ln(mcap) = 6.96 + 0.52 · ln(TVL)`), Empirical-Bayes category shrinkage (k floored at 10, deltas clamped to ±0.45), and two snapshot-centred bounded modifiers — 7-day momentum (±12%) and maturity (±10%). The 16 live-token protocols with market cap at or below zero are listed as excluded, never silently dropped. Leave-one-out median error on the 128 peers: this model 84.3%, starter 88.6%, category-median 93.2%.

## Run it

```sh
# snapshot.json comes from the competition kit: https://make.fun/c/token-radar-01/kit
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22.18 or later, standard library only. The program writes `out/board.json` (200 rows: the 40-protocol watchlist plus the 160 early pre-token protocols by implied value), `out/data.js`, copies `dashboard/` and `screenshots/`, and writes `out/dossier.json`. Open `out/dashboard/index.html` in a browser; it renders offline.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
