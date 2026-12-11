# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Which pre-token protocol is worth farming next — and what exactly to do with $25k today. Token Radar screens 200 pre-token protocols from the 758 with at least $5M TVL on the sealed 14 Nov 2026 snapshot and ranks them by expected launch value, each with a farm verdict: **14 FARM NOW, 22 MARGINAL, 164 SKIP**.

Actionable $25K Allocation (Sealed 2026-11-14 Snapshot): Deploy $18.0K into MetalX Swap (+$1,011 1-cycle net (+$84/h net after 4.5% T-bill & 12h×$25/h labor; $109/h pre-labor wage vs $25/h hurdle); breakeven hold ≤1.88 yrs) and park the remaining $7.0K in 4.5% T-bills under the 0.25% TVL liquidity cap. Across the 200-protocol EV-ranked board, 14 pass FARM NOW, 22 are MARGINAL, and 164 are SKIP. The dashboard's default view is By Yield, so the five hero action cards are the first five table rows; board.json stays ranked By EV and every row shows both ranks.

Validation highlights: out-of-sample grouped-CV launch odds AUC 0.768, BSS +22.0%, ECE 0.036 (N=502), 0 leakage hits, placebo PASS (200× label permutation, mean AUC 0.485), exact Python/JS parity (diff = 0).

## Methodology & decision hurdle

### Why 1-cycle ever-TGE economics (not annualized)

The snapshot contains no historical TGE dates, so only ever-launch peer probability `p` is out-of-sample calibrated (grouped-CV AUC 0.768, BSS +22.0%, ECE 0.036, N=502, 0 leak hits). The 12-month figure `p_12m` is an uncalibrated age-difference heuristic; plugging `p_12m` into the farm engine produces 0/200 FARM NOW rows (max 12m gross 5.58% < 5.70% hurdle). Rather than fabricate survival hazards from cross-sectional data — or disguise ever-launch payouts as annual rates — every dollar return is explicitly scoped as 1-cycle expected net at ever-TGE odds minus 1 year of T-bill + 12h labor carry, paired with two exact timing checks: (1) Breakeven Wait `T_BE` (how long compounded 4.5% T-bill + $300/yr labor can accrue before net hits $0; 1.88 yrs for MetalX Swap, dropping to -$134 at 2 years) and (2) 12-month & drop-share stress (-$496 under uncalibrated `p_12m`; -$49 at 10% drop share). Because cross-sectional peer odds do not fit a survival hazard, older tokenless protocols (e.g., 4.6y age) carry higher survivor-delay uncertainty and wide rank CIs ([44–110], peer valuation IQR 0.30×–4.18×) — treat headline cycle nets as disciplined capital-allocation screens, not point forecasts, and use the live Hold-Horizon / Drop-Share sliders to stress any pick.

`radar-3.5-ev-odds`: expected value = if-launched value × peer launch odds (`implied_value_usd` in board.json is that EV; `if_launched_usd` is the conditional value). By Yield resorts by net farm yield and By Size by TVL, client-side. The if-launched value is a sublinear TVL power law fitted at run time on the 128 live-token protocols with a positive market cap (`ln(mcap) = 6.96 + 0.52 · ln(TVL)`), Empirical-Bayes category shrinkage (k floored at 10, deltas clamped to ±0.45), and two snapshot-centred bounded modifiers — 7-day growth clipped to ±20% (±12%) and maturity (±10%).

Peer launch odds (Model B) come from an L2 logistic model (λ = 0.25) on the 502 DeFi-eligible protocols (306 with a token record / 196 pre-token) with four features: ln TVL, ln(1+age), its square, and an Empirical-Bayes category rate (m = 80) refit inside every fold. Grouped 5×10 cross-validation (parent families kept intact): AUC 0.768, Brier 0.186, BSS +22.0%, ECE5 0.036; full-758 slice AUC 0.752. 7-day growth (negative coefficient) and chain count (no lift) were tested and rejected, as was any sibling/family-token feature (leakage). Odds `p` is the category peer launch rate (ever); the clamped 12-month timing estimate `p_12m` is shown first in the UI as the near-term probability and never drives the farm engine. The board holds 200 rows: the 40-protocol watchlist, 18 off-list protocols above the $50M floor the watchlist missed, and 142 early pre-token protocols — all selected by a unified exclusion filter (exchanges, chains, bridges, wrapped/restaked names, versioned names, siblings of tokenized protocols).

Farm verdicts use one engine everywhere: gross `g = p·V·s/TVL` with drop share s = 20% over a 1-year campaign cycle; deploy `D = min($25k, 0.25% of TVL)` with idle capital in T-bills; 1-cycle net `Net = D·(g − 4.5%) − $300` labour (12 hrs @ $25/hr), so the 1-cycle hurdle is 4.5% + 12h ($300) and cycle nets are never annualized. FARM NOW 14 / MARGINAL 22 / SKIP 164 (5 display as TVL DILUTED at TVL ≥ $1B, where dilution alone blocks the farm). Each dossier adds deterministic timing diagnostics computed from the same fields — breakeven wait `T_BE` (40-step bisection of `D·(1.045^T − 1) + 300T = D·g`), breakeven 1yr odds, and 2yr-hold / 12m-odds / 10%-drop stress nets — plus a Hold-Horizon What-If slider (0.5–3.0y) that compounds carry and labor live. The Model Audit tab discloses the p_12m stress split (0/5/195), the $10M yield kink from the cap, and the grouped-CV/placebo evidence. Bootstrap rank ranges come from a joint refit of value + odds (B = 300).

## Valuation calibration & known limitations

Leave-one-out median error on the 128 live-token peers: MedAPE 84.29% (Spearman ρ 0.41), vs starter 88.59% and category-median 93.2%. That error is the honest scale of the problem: live DeFi market caps span more than 100× at a given TVL, peers land 0.30×–4.18× of the TVL estimate (IQR), and any TVL-based estimate is order-of-magnitude. The model is built to rank, not to price — ordinal EV ranking stays robust under that dispersion, which is why the board leads with rank ranges and verdicts rather than point prices. The 16 live-token protocols with market cap at or below zero are listed as excluded, never silently dropped.

## Run it

```sh
# snapshot.json comes from the competition kit: https://make.fun/c/token-radar-01/kit
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22.18 or later, standard library only. The program writes `out/board.json` (200 rows ranked by expected value: the 40-protocol watchlist, 18 off-list protocols above the $50M floor, and 142 early pre-token protocols), `out/data.js`, copies `dashboard/` and `screenshots/`, and writes `out/dossier.json`. Open `out/dashboard/index.html` in a browser; it renders offline.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
