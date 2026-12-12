# Token Radar — evidence map (read this first)

A pre-token launch radar over the sealed 2026-11-14 snapshot: 758 protocols
with at least $5M TVL. The board ranks 200 pre-token protocols by expected
value (if-launched value x peer launch odds), shows what a $25K ticket
actually earns farming each one, and states its own error bars on the cover.
Every number is computed at runtime from the snapshot; nothing is
hard-coded per protocol, and screenshots render the same data (cover
strip shows the bucket sum; checksum in Model Audit).

## 1. A working radar — full accounting, watchlist covered

All 758 snapshot protocols land in exactly one bucket, shown in the
758 Ledger tab and checksummed (sha256 over bucket:sorted-slugs):

- 200 ranked board = 40 watchlist (every watchlist name, no exceptions)
  + 18 off-list pre-token protocols above a $50M floor the watchlist missed
  + 142 early selections. Every eligible pre-token protocol is on the board;
  eligible-but-unselected is 0.
- 128 priced peers fit the value model; 16 priced peers are excluded from
  the fit (mcap <= 0) and named in the ledger.
- 272 unpriced token-record protocols (symbol and/or Gecko id present) are
  record only, never ranked as pre-token.
- 142 pre-token protocols are excluded by rule (131 category: CEX, bridges,
  liquid staking, wrappers and kin; 11 versioned duplicates). The largest
  never-ranked names (Binance CEX $116.1B TVL, OKX, Lido) are printed on the
  cover so the exclusion is auditable, not silent.

Tabs: Radar, 758 Ledger, Live Comps (144 peers, actual vs estimated),
Model Audit (gates, calibration, walk-forward, challengers, leakage).

## 2. The model — value and odds, validated out-of-sample

**If-launched value** is a size-only power law fitted on the 128 priced
peers: ln(mcap) = 6.96 + 0.52 x ln(TVL). Sublinear on purpose: a protocol
100x larger is worth about 11x more, not 100x. Leave-one-group-out (LOGO,
128 singleton parent groups) median miss is **x3.40** versus x5.07 for a
flat median multiple; Spearman rho 0.40, 42% of peers inside a factor of 3.
Stepwise admission (kept only if median miss AND log-RMSE both fall):
shrunk category x3.74, 7d growth x3.44, age x3.41, chain count x3.67 and a
shuffled-growth placebo x3.43 were all rejected — size is the only term
that earns its place. Conformal bands from LOGO residuals: target 50/80 bands achieve
49/80 coverage — 49% of peers in the 50% band (P25-P75 = 0.31x-4.20x)
and 80% in the 80% band: the intervals are wide and honest, and the board draws
them as range bars. The model ranks; it does not price.

**Launch odds** are an L2 logistic model (lambda 0.25) on 502 DeFi-eligible
protocols (306 token-record, 196 pre-token), features lnTVL, age, age^2,
empirical-Bayes category (m=80), log family size, winsorised 7d change.
Grouped 5x10 cross-validation keeps parent/fork families intact so a
sibling can never leak across folds: **AUC 0.793, Brier 0.177** versus a
0.238 base rate (BSS +25.4%), ECE 0.026, placebo AUC 0.488 over 200 label
permutations. Stepwise: base 0.767 -> +family 0.786 -> +7d 0.793; EB m=10,
age spline, chain HHI, EB chain and interactions were rejected.
Calibration quintiles track closely (predicted 0.21/0.46/0.64/0.79/0.94 vs
empirical 0.23/0.48/0.64/0.79/0.90). The 12-month figure beside the
ever-odds is a labelled heuristic timing split, not a calibrated clock,
and the cover always shows 12m first.

**Leakage is barred, not tuned.** Gecko id, symbol, mcap presence,
sibling-token flags and the watchlist flag read the answer and are never
features. Missing listing date is median-imputed and its missingness
indicator is barred as a metadata artifact, even though it would raise
AUC. Log family size counts names only, carries no token status, and
passed the grouped gate.

**Temporal walk-forward is disclosed, not hidden.** Training on earlier
listings and testing on later blocks: value median miss x2.94 (n=48),
odds AUC 0.715 / Brier 0.208 (n=218) versus grouped-CV 0.793 / 0.177.
Age censoring makes walk-forward the harsher read; both numbers are on the
cover KPI sub-lines and in Model Audit. Challengers under a strict
pre-registered gate (value: LOGO miss -0.05, log-RMSE no worse, WF within
+0.10; odds: AUC +0.003, Brier -0.002, ECE <= 0.030) were all rejected:
L1/quantile x3.69, 1-knot piecewise x3.55, similarity comp median x3.80;
lnTVL x lnAge interaction AUC 0.797 (Brier gain too small), single-chain
0.794, combo ECE 0.031, OOF logistic+GBDT stack no grouped gain.

## 3. Farm decisions — one engine, honest horizons

Deploy D = min($25K, 0.25% of TVL); gross = p x 20% drop share x V / TVL;
Conditional multi-year cycle net = gross - 4.5% 1yr T-bill carry -
12h x $25 labour ($300), charged once; never annualised, not a 1Y return. Tiers: FARM (12M) needs a positive net at 12-month odds —
**0 of 200 pass**, because the best 12m gross on the board is 4.35% against
a 5.70% break-even at a full ticket; CONDITIONAL needs a 2-year carry
survival (0); MARGINAL beats the T-bill on capital (32, of which 19 are
net-positive at ever-odds); SKIP fails the hurdle (168, incl. 5 TVL-diluted
giants). The cover verdict is strict-12m first: no deploy, 0/200 pass, $25K stays in
T-bills. Below it, as a labelled optional multi-year cycle (not 12m), the top
conditional cycle net, MARGINAL - CYCLE by a uniform rule (cycle-positive,
12m-negative): $18.7K Katana DEX plus $6.3K T-bills, ~+$750 cycle net at 92%
ever-TGE odds. Stress beside it: 2yr ~-$420, 12m ~-$680 (22% odds;
only a launch within 12m priced in), 10% drop ~-$190. Horizons never averaged. The live What-If holds ever p fixed: its hold slider only lengthens carry/labour wait, so "ever-odds net (1.0y)" is the same ever-odds scenario, not a 1Y return; break-even wait <= 1.6y,
Protocol EV (not a $25K return) band P25-P75 $1.2M-$15.9M around
$3.8M EV. The EV leader (Veda, $44.3M EV on $1.56B TVL) is shown beside it
and marked TVL DILUTED at $25K: biggest expected value is not the best
farm, and the page says so. Runners-up SyncSwap, MetalX Swap and FstSwap
carry the same horizon labels. Every one of the 200 rows carries an
8-step farm plan with cost and time per step (inspector, "Farm plan");
the top action's plan in full:

1. Confirm Katana DEX still records no token (no mcap, no Gecko id, no
   symbol); Dexs, 1 chain, 1833d old. A token before deposit voids the
   plan. Cost $0.00, time 10 min.
2. Size the ticket $18.7K = min($25K, 0.25% of $7.5M TVL); keep idle
   $6.3K in T-bills; split into 2 tranches on Ronin. Cost $0.20, 3 min.
3. Provide liquidity in the deepest pool, hold the LP through the snapshot
   window — the category-native action for Dexs. Cost $0.20, 15 min.
4. Audit carry: expected gross 10.14% conditional on ever-TGE over a
   multi-year cycle at 20% drop share ($1.9K); conditional cycle net
   after 4.5% 1yr carry + $300 labour charged once ~+$750 (not a 1Y
   return; per-labor-hour detail, $25 per labor hour reservation wage, stays in the inspector).
   Cost $0.00, 15 min.
5. Maintain to TGE or break-even wait (<=1.6y), monthly checks inside
   the $300 labour budget; log TVL, 7d, token news. Cost $0.00.
6. Watch dilution: break-even drop share is 12.0% vs the assumed 20%; if
   TVL growth pushes break-even well past that, halve or stop. 10 min/wk.
7. Hard exit if 7d <= -35%, TVL < $2M, or no TGE by break-even wait.
   Cost $0.20, 10 min.
8. At TGE, benchmark launch mcap against the 80% band $0.25M-$35.5M; scale
   out above the 75th percentile $17.3M, keep at most 25%. $0.20, 20 min.

## 4. The page — sortable, filterable, inspectable

Sort By EV / By Yield / By Size; filter by scope (all, marginal, skip,
watchlist, off-list, early), category, chain and search. Each row shows
rank with a bootstrap 90% rank interval (joint value+odds refit, B=300;
top-20 median width 8, full-board median 28 — the tail is direction, not
precise rank), TVL and 7d change, 12m/ever odds, EV with P25-P75 range
bar, conditional cycle net, yield rank and verdict. The inspector recomputes economics
live in a What-If (drop share, TVL shock, hold horizon) with the same
closed form as the model code — parity diff 0 — and shows peer calibration,
conformal EV range, stress nets and the farm plan. Deep links pin scope,
sort, row and tab.

## 5. Made, and honest about its limits

Static page, no framework/network; rebuilds byte-identical. Limits:
ever-odds have no launch clock, value bands span an order of magnitude,
walk-forward odds are weaker than grouped-CV, no protocol clears a
strict 12-month farm. Claims are narrower and checkable: complete
758 accounting, leak-free ranking with OOS-measured error bars, farm
arithmetic showing its horizon instead of annualising it away.
