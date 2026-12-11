# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vhay34/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Which pre-token protocol is worth farming next — and what exactly to do with $25k today. Token Radar screens 200 pre-token protocols from the 758 with at least $5M TVL on the sealed 14 Nov 2026 snapshot, ranks them by expected launch value, and shows its out-of-sample evidence on the cover before any recommendation.

**Evidence first (all out-of-sample, strict admission gates):** valuation LOGO median miss **×3.40** vs flat-multiple baseline ×5.07 (ρ 0.40, N=128 priced peers); conformal range bands measure **49%/80%** inside their stated 50/80 bands; launch-odds grouped-CV **AUC 0.793, Brier 0.177** (base 0.238, BSS +25.4%, ECE 0.026, N=502), placebo AUC 0.488, 0 leakage hits, exact Python/JS parity (diff = 0). Every model term survived a strict gate — odds terms only if AUC rose **and** Brier fell in grouped-by-parent CV; value terms only if log-RMSE **and** median miss fell in LOGO. Category, growth, age and chain-count value terms failed and were dropped; spline age, smaller EB shrinkage, chain features and interactions failed on the odds side. The full stepwise tables, including every rejection, are in the Model Audit tab.

**Accounting:** 758 = 200 board (40 watchlist + 18 off-list + 142 early) + 128 priced fit peers + 16 priced excluded (mcap ≤ 0) + 272 unpriced token record + 142 pre-token excluded (131 set-aside category — CEX, bridges, liquid staking, chains — plus 11 versioned names). Every eligible pre-token protocol is on the board; the 758 Ledger tab lists each protocol with its bucket and reason. Never ranked, by design: Binance CEX ($116B), OKX, Lido, LayerZero V2, Bybit, Bitfinex.

**Allocation:** the EV leader is **Veda** (EV $44.3M, rank CI [1–3], ever-odds 66%) but at $25K it is honestly **TVL DILUTED** (1-cycle net -$1,283) — yield lives in small TVL. Deploy **$18.7K into Katana DEX** (+$754 1-cycle net, +$63/h net after 4.5% T-bill & 12h×$25/h labor; $88/h pre-labor wage vs $25/h hurdle; breakeven hold ≤1.64 yrs) and park the remaining **$6.3K in 4.5% T-bills** under the 0.25% TVL liquidity cap. Tier verdicts are strict: **0 FARM (12M), 0 CONDITIONAL, 32 MARGINAL, 168 SKIP** — no board row clears a positive 12-month-odds stress net (max 12m gross 4.35% vs the 5.70% minimum break-even) or survives a 2-year carry, so the 19 net-positive ever-odds rows are labelled MARGINAL with their breakeven clocks shown, not oversold.

## Methodology & decision hurdle

### Why 1-cycle ever-TGE economics (not annualized)

The snapshot contains no historical TGE dates, so only ever-launch peer probability `p` is out-of-sample calibrated (grouped-CV AUC 0.793, Brier 0.177, BSS +25.4%, ECE 0.026, N=502, 0 leak hits). The 12-month figure `p_12m` is an uncalibrated age-difference heuristic. Rather than fabricate survival hazards from cross-sectional data — or disguise ever-launch payouts as annual rates — every dollar return is scoped as 1-cycle expected net at ever-TGE odds minus 1 year of T-bill + 12h labor carry, paired with exact timing checks: breakeven wait `T_BE` (1.64 yrs for Katana DEX; 2-year carry net -$424), 12-month stress (-$677 under uncalibrated `p_12m`) and 10%-drop stress (-$193). Tiers encode the same discipline: FARM (12M) requires the 12m stress net itself to be positive; CONDITIONAL requires surviving the 2-year carry; MARGINAL merely beats the T-bill on gross. Because cross-sectional peer odds do not fit a survival hazard, older tokenless protocols carry survivor-delay uncertainty — treat headline cycle nets as disciplined capital-allocation screens, not point forecasts, and use the live Hold-Horizon / Drop-Share sliders to stress any pick.

`radar-4.0-evidence`: expected value = if-launched value × peer launch odds (`implied_value_usd` in board.json is that EV; `if_launched_usd` is the conditional value). The board ranks By EV; By Yield and By TVL are client-side resorts, and every row shows its EV rank, rank CI, conformal P25–P75 range bar and yield rank. The if-launched value is a **size-only** sublinear TVL power law fitted at run time on the 128 live-token protocols with a positive market cap (`ln(mcap) = 6.96 + 0.52 · ln(TVL)`). Empirical-Bayes category shrinkage, 7-day growth, age and chain-count modifiers were each tested under LOGO and rejected by the strict gate (median miss ×3.74/×3.44/×3.41/×3.67 vs size-only ×3.40; shuffled-growth placebo ×3.43), so production carries none of them.

Peer launch odds come from an L2 logistic model (λ = 0.25) on the 502 DeFi-eligible protocols (306 with a token record / 196 pre-token) with six features: ln TVL, ln(1+age), its square, an Empirical-Bayes category rate (m = 80) refit inside every fold, **log family size** (structural, from names only — no token status read) and **winsorised 7-day TVL change**. Admission was stepwise under grouped-by-parent 5×10 CV: base AUC 0.767/Brier 0.186 → +family size 0.786/0.180 → +7d change **0.793/0.177**; EB m=10, spline age, chain HHI, EB primary chain and the TVL×category interaction were tested against the production spec and rejected. Sibling-token and watchlist flags are barred as label/list leakage; gecko id, symbol and mcap are barred because their presence is the answer. The board holds 200 rows: the 40-protocol watchlist, 18 off-list protocols above the $50M floor the watchlist missed, and 142 early pre-token protocols — all selected by a unified exclusion filter (exchanges, chains, bridges, wrapped/restaked names, versioned names, siblings of tokenized protocols).

Farm verdicts use one engine everywhere: gross `g = p·V·s/TVL` with drop share s = 20% over a 1-year campaign cycle; deploy `D = min($25k, 0.25% of TVL)` with idle capital in T-bills; 1-cycle net `Net = D·(g − 4.5%) − $300` labour (12 hrs @ $25/hr), never annualized. Each dossier adds deterministic timing diagnostics — breakeven wait `T_BE` (40-step bisection of `D·(1.045^T − 1) + 300T = D·g`), breakeven 1yr odds, and 2yr-hold / 12m-odds / 10%-drop stress nets — plus a Hold-Horizon What-If slider (0.5–3.0y) that compounds carry and labor live. Bootstrap rank ranges come from a joint refit of value + odds (B = 300; median 90% width 8 in the top 20, 28 across the board).

## Valuation calibration & known limitations

LOGO median multiplicative miss on the 128 live-token peers: **×3.40** (Spearman ρ 0.40, 42% within ×3), vs flat-multiple baseline ×5.07. That error is the honest scale of the problem: live DeFi market caps span more than 100× at a given TVL, peers land 0.31×–4.20× of the estimate (P25–P75), and any TVL-based estimate is order-of-magnitude. Nested conformal coverage measures 49% inside the stated 50% band and 80% inside the 80% band, so the range bars mean what they say. The model is built to rank, not to price — ordinal EV ranking stays robust under that dispersion, which is why the board leads with rank ranges and verdicts rather than point prices. The 16 live-token protocols with market cap at or below zero are listed as excluded, never silently dropped.

## Run it

```sh
# snapshot.json comes from the competition kit: https://make.fun/c/token-radar-01/kit
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22.18 or later, standard library only. The program writes `out/board.json` (200 rows ranked by expected value: the 40-protocol watchlist, 18 off-list protocols above the $50M floor, and 142 early pre-token protocols), `out/data.js`, copies `dashboard/` and `screenshots/`, and writes `out/dossier.json`. Open `out/dashboard/index.html` in a browser; it renders offline.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
