# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Build the best token launch radar. It reads a sealed snapshot of every protocol and writes a web dashboard that ranks the protocols with no token yet by what their launch would be worth, each with the steps to farm it.

## Model

`radar-3.5-ev-odds`: the board ranks By EV — expected value = if-launched value × peer launch odds (`implied_value_usd` in board.json is that EV; `if_launched_usd` is the conditional value). By Yield resorts by net farm yield and By Size by TVL, client-side. The if-launched value is a sublinear TVL power law fitted at run time on the 128 live-token protocols with a positive market cap (`ln(mcap) = 6.96 + 0.52 · ln(TVL)`), Empirical-Bayes category shrinkage (k floored at 10, deltas clamped to ±0.45), and two snapshot-centred bounded modifiers — 7-day growth clipped to ±20% (±12%) and maturity (±10%). Leave-one-out median error on the 128 peers: 84.29% (Spearman ρ 0.41), vs starter 88.59% and category-median 93.2%. The 16 live-token protocols with market cap at or below zero are listed as excluded, never silently dropped.

Peer launch odds (Model B) come from an L2 logistic model (λ = 0.25) on the 502 DeFi-eligible protocols (306 with a token record / 196 pre-token) with four features: ln TVL, ln(1+age), its square, and an Empirical-Bayes category rate (m = 80) refit inside every fold. Grouped 5×10 cross-validation (parent families kept intact): AUC 0.768, Brier 0.186, BSS +22.0%, ECE5 0.036; full-758 slice AUC 0.752; 200× label-permutation placebo AUC 0.485. 7-day growth (negative coefficient) and chain count (no lift) were tested and rejected, as was any sibling/family-token feature (leakage). A clamped 12-month timing estimate is shown as a second number and never drives the farm engine. The board holds 200 rows: the 40-protocol watchlist, 18 off-list protocols above the $50M floor the watchlist missed, and 142 early pre-token protocols — all selected by a unified exclusion filter (exchanges, chains, bridges, wrapped/restaked names, versioned names, siblings of tokenized protocols).

Farm verdicts use one engine everywhere: deploy min($25k, 0.25% of TVL) with idle capital in T-bills, a 20% drop share over a 1-year campaign cycle, a 4.5% T-bill hurdle and $300/yr labour (12 hrs @ $25/hr). FARM NOW 14 / MARGINAL 22 / SKIP 164 (5 display as SKIP · TVL at TVL ≥ $1B). The Model Audit tab discloses the p_12m stress split (0/5/195), the $10M yield kink from the cap, and the grouped-CV/placebo evidence. Bootstrap rank ranges come from a joint refit of value + odds (B = 300).

## Run it

```sh
# snapshot.json comes from the competition kit: https://make.fun/c/token-radar-01/kit
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22.18 or later, standard library only. The program writes `out/board.json` (200 rows ranked by expected value: the 40-protocol watchlist, 18 off-list protocols above the $50M floor, and 142 early pre-token protocols; the dashboard filters show All 200 / Watchlist 40 / Off-List 18 / Early 142), `out/data.js`, copies `dashboard/` and `screenshots/`, and writes `out/dossier.json`. Open `out/dashboard/index.html` in a browser; it renders offline.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
