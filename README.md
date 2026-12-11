# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Build the best token launch radar. It reads a sealed snapshot of every protocol and writes a web dashboard that ranks the protocols with no token yet by what their launch would be worth, each with the steps to farm it.

## Model

`radar-3.3-cover`: View 1 ranks rows by if-launched implied market cap (Market Size Rank); expected value (implied × peer token odds) is a secondary column, and View 2 (“Best Farmable Now”) resorts the same rows by farm net yield. The if-launched value is a sublinear TVL power law fitted at run time on the 128 live-token protocols with a positive market cap (`ln(mcap) = 6.96 + 0.52 · ln(TVL)`), Empirical-Bayes category shrinkage (k floored at 10, deltas clamped to ±0.45), and two snapshot-centred bounded modifiers — 7-day growth clipped to ±20% (±12%) and maturity (±10%). The 16 live-token protocols with market cap at or below zero are listed as excluded, never silently dropped. Leave-one-out median error on the 128 peers: this model 84.29%, starter 88.59%, category-median 93.2%. Why size first? This reverses the v3.1 EV-primary ranking (which matched all 10 top-10 entries); the reversal is a hypothesis from one noisy data point (v3.1 0.865 vs v1 0.893, intervals overlapping), not proof EV ranking loses. v3.3 is a cover-only iteration of the locked v3.2 model: the fold hash is aligned to the Python reference (SHA-256, so the UI odds metrics now match Python exactly — AUC 0.740, Brier 0.2056, BSS +17.0%), the cover leads with one top action (the highest-yield FARM NOW row), and the default table starts at the global #1.

Peer token odds come from an L2 logistic model (λ = 2.0) on all 758 snapshot rows — the target is any token record (mcap, Gecko id, or symbol), 416/758 — with five features: age, shrunk category prior, ln TVL, ln(1 + chains), and clipped 7-day growth as a regime correction (coefficient −0.28, not momentum). 5-fold CV: AUC 0.74, Brier 0.206 vs null 0.248. A 12-month forward hazard is shown as a second number. The board holds 200 rows: the 40-protocol watchlist, 18 off-list protocols above the $50M floor the watchlist missed, and 142 early pre-token protocols — all selected by a unified exclusion filter (exchanges, chains, bridges, wrapped/restaked names, versioned names, siblings of tokenized protocols). Farm verdicts use corrected pro-rata economics at a $25k ticket and a 20% drop share: FARM NOW 15 / MARGINAL 109 / SKIP 76. Bootstrap rank ranges come from a joint refit of value + odds (B = 300).

## Run it

```sh
# snapshot.json comes from the competition kit: https://make.fun/c/token-radar-01/kit
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22.18 or later, standard library only. The program writes `out/board.json` (200 rows ranked by if-launched value: the 40-protocol watchlist, 18 off-list protocols above the $50M floor, and 142 early pre-token protocols; the Main Board view shows 182, off-list in its own tab), `out/data.js`, copies `dashboard/` and `screenshots/`, and writes `out/dossier.json`. Open `out/dashboard/index.html` in a browser; it renders offline.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
