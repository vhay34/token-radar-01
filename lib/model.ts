// Token Radar v4.2 — "radar-4.2-tier-separation" (Gemini R19 spec, 2026-12-11).
//   Forensics first: the snapshot carries exactly 10 fields per protocol
//   (no FDV/supply, fees/revenue/volume, change_1m, TGE dates,
//   parentProtocol or forkedFrom), so R19 challengers V1/V3/V4 ran as
//   proxies. Every challenger failed strict admission and stays an
//   audit-only rejection: value V1 purity / V2 regime pooling (passes
//   grouped, fails walk-forward) / V3 TVL-avg proxy / V4 chain dominance /
//   V5 Huber; odds O1 survivor-conditioned cure (degenerate without TGE
//   dates — sensitivity label only) / O2 hygiene+parent-age / O3
//   archetype+chain+fork (gain is universe-construction leak) / O4 beta
//   calibration (fails WF). A post-hoc missing-listed-date feature is
//   BARRED, not adopted. Production engine unchanged from v4.1.
//   Cover tier separation: one emerald hero, matte proof strip with
//   grouped + walk-forward metrics side by side, anti-leak diagnostic
//   (naive-vs-grouped), 758 accounting + sha256 checksum. Default view
//   By $25K Yield (row 1 = hero card 1); board.json still ranks By EV.
//   Odds headline relabelled: peer_odds is the cross-sectional
//   peer-tokened share at current age, not a future ever-TGE probability;
//   survivor-conditioned sensitivity sits in the inspector.
//   Tiers display as CYCLE-FARM / WATCH / SKIP-DILUTED (enum unchanged).
//   Evidence-first cover; engine upgrades admitted only through strict
//   grouped-CV gates (AUC up AND Brier down for odds; log-RMSE AND median
//   multiplicative miss down for value). Value: size-only TVL power law —
//   category/growth/age/chains terms all failed the LOGO gate and were
//   dropped from production (stepwise table in the audit). Odds: + log
//   family size (structural, names only, no token labels) + winsorised 7d
//   TVL change; spline age, smaller EB m, chain features and the TVL x
//   category interaction were tested and rejected. Tiers (Option 1):
//   FAST-12M iff 12m-odds net > 0; CYCLE+ iff 1-cycle ever net > 0;
//   WATCH iff gross beats the T-bill but net <= 0; else SKIP.
//   Ranking: By EV (expected value = if-launched value x peer launch odds).
//   implied_value_usd in board.json IS the EV (the kit gate requires it
//   non-increasing with rank); if_launched_usd carries the conditional value.
//   Value: sublinear TVL power law on 128 live-token peers with mcap > 0
//   (ln(mcap) = alpha + beta ln TVL), size-only in production. LOGO median
//   multiplicative miss vs the flat-multiple baseline and nested conformal
//   band coverage are reported in the audit — the model ranks, it does not
//   price precisely.
//   Odds: L2 logistic (lambda = 0.25) on the 502 DeFi-eligible protocols
//   (306 with a token record / 196 pre-token), 6 features — ln TVL,
//   ln(1+age), its square, Empirical-Bayes category rate (m = 80, fit inside
//   each CV fold), log family size, winsorised 7d TVL change. Grouped 5x10
//   CV (parent families kept intact); admission stepwise + placebo in audit.
//   p = clamp(sigmoid(eta), 0, 1). p_12m is a clamped timing diagnostic:
//   (p(age+365) - p(age)) / max(1 - p(age), 1e-9), clamped to [0, 1]; it
//   gates the FAST-12M tier and the stress disclosure, never the EV.
//   Farm (one engine everywhere): deploy D = min($25k, 0.25% of TVL), idle
//   capital stays in T-bills; g = p * s * if-launched / TVL at s = 20% over
//   a 1-year campaign cycle; hr = D (g - 4.5%) / 12 vs a $25/hr reservation
//   wage; Net = D (g - 4.5%) - $300. Tiers per Option 1 above (SKIP - TVL
//   display variant at TVL >= $1B).
//   Board 200 = 40 watchlist + 18 off-list + 142 early, unified exclusion
//   filter; watchlist never dropped. Bootstrap joint refit B = 300.
// Determinism: seed 20261114, sorted JSON keys, no Math.random / Date.

import { createHash } from 'node:crypto';

export const MODEL_VERSION = 'radar-4.2-tier-separation';

export interface ProtocolRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface ModelFit {
  alpha: number;
  beta: number;
  k: number;
  median7d: number;
  medianAge: number;
  medianChains: number;
  deltas: Record<string, number>;
  n: number;
}

export interface OddsFit {
  p0: number;
  cat: Record<string, [number, number]>; // [with record, total]
  chain: Record<string, [number, number]>;
  arch: Record<string, [number, number]>;
  parentAge: Record<string, number>; // root -> max member age (train rows only)
  medAgeDays: number;
  mu: Record<string, number>;
  sd: Record<string, number>;
  m: number;
  lambda: number;
  features: string[];
}

export interface FarmEcon {
  ticketUsd: number;
  deployUsd: number;
  sBase: number;
  peerOdds: number;
  p12m: number;
  yDrop: number; // g: expected 1-cycle gross return on deployed capital
  eDepositorUsd: number; // D * g
  netUsd: number;
  usdPerHr: number; // implied hourly wage D (g - r_f) / 12, vs $25/hr
  sBreakeven: number;
  horizonYears: number;
  verdict: 'FAST-12M' | 'CYCLE+' | 'WATCH' | 'SKIP';
  tvlExitUsd: number;
}

export interface RankRange { lo: number; hi: number; tier: 'Stable' | 'Wide' }

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  mcap_usd: number | null; // null on the pre-token board; set on live rows
  // implied_value_usd IS the ranking key and equals EV (p x if-launched):
  // the kit gate requires implied_value_usd non-increasing with rank, and
  // the board ranks By EV. if_launched_usd is the conditional value.
  implied_value_usd: number;
  if_launched_usd: number;
  peer_odds: number;
  p_12m: number;
  p_raw: number;
  ev_usd: number;
  // Display tier: SKIP - TVL is a display variant of SKIP at TVL >= $1B
  // (dilution); it never overrides FAST-12M / CYCLE+ / WATCH.
  display_verdict: 'FAST-12M' | 'CYCLE+' | 'WATCH' | 'SKIP' | 'SKIP · TVL';
  verdict_reason: string | null;
  model: {
    base_usd: number; delta: number; m7d: number; mage: number;
    alpha: number; beta: number; k: number; loo_med_ape: number;
  };
  rank_lo: number; rank_hi: number; rank_tier: 'Stable' | 'Wide';
  tier: 'WATCHLIST' | 'OFF-LIST' | 'EARLY';
  watchlist_rank: number | null;
  farm_steps: string[];
  econ: FarmEcon;
}

export interface LivePeer { slug: string; name: string; category: string; tvl_usd: number; mcap_usd: number; implied_usd: number; miss_pct: number; ratio: number; cross_cat: boolean }

export interface RadarRow extends BoardRow {
  live_peers: LivePeer[];
  tvl_rank: number;
  // O1 survivor-conditioned sensitivity (cure model, audit-only): pi is the
  // cure ever-share, cond_* condition on still being pre-token at this age.
  cure_pi: number;
  cond_ever: number;
  cond_12m: number;
}

export interface ModelAudit {
  value: {
    alpha: number; beta: number; k: number; median_7d: number; median_age_days: number;
    loo_med_ape: number; loo_mean_ape: number; factor_error: number; spearman_loo: number;
    n_fit: number; n_excluded: number; starter_loo_med_ape: number;
    starter_factor_error: number; cat_median_loo_med_ape: number;
    loo_band: { p10: number; p25: number; p75: number; p90: number };
    excluded_slugs: string[];
    stepwise: { label: string; med_miss: number; log_rmse: number; med_ape: number; rho: number; within3: number; kept: boolean; wf_med_miss?: number | null; note?: string }[];
    flat_med_miss: number;
    coverage50: number; coverage80: number;
    logo_groups: number;
    walk_forward: { n: number; locked: number; starter: number };
    // R19 forensics: expanding-window WF (dated peers, test blocks at
    // cumulative quantiles 50-100%) + naive ungrouped 5-fold diagnostic.
    wf_expanding: { n: number; n_dated: number; med_miss: number; log_rmse: number; med_ape: number; flat_med_miss: number; blocks: { lo_q: number; n_test: number; med_miss: number }[] };
    naive_cv5: { med_miss: number; log_rmse: number };
    cv5: { wins: number; folds: { fold: number; locked: number; starter: number; win: boolean }[] };
  };
  odds: {
    weights: number[];
    lambda: number; m: number;
    n_odds: number; n_tokened: number; n_pretoken: number;
    cv: { label: string; auc: number; brier: number; bss: number; ece5: number }[];
    slice758: { auc: number; brier: number; bss: number; ece5: number };
    placebo: { auc_mean: number; bss_mean: number; n_perm: number };
    quintiles: { quintile: number; n: number; mean_pred: number; empirical_rate: number; n_pos: number }[];
    null_brier: number;
    clamped_p12: number;
    stepwise: { label: string; auc: number; brier: number; kept: boolean; ece5?: number; wf_brier?: number | null; note?: string }[];
    features: string[];
    // R19 forensics: expanding temporal WF + naive ungrouped anti-leak
    // diagnostic + grouped MedAE + O1 cure parameters (sensitivity only).
    wf: { n: number; n_dated: number; auc: number; brier: number; ece5: number; base_rate: number };
    naive: { auc: number; brier: number; ece5: number };
    medae: number;
    cure: { mu: number; sigma: number; g365: number };
  };
  bootstrap: { b: number; seed: number; top20_median_width: number; all_median_width: number; max_width: number; wide_count: number };
  farm: { s_base: number; ticket_usd: number; fast12: number; cycleplus: number; watch: number; skip: number; skip_tvl: number; net_positive: number; stress_max_g: number };
  accounting: {
    total: number; priced: number; symbol_only: number; gecko_symbol: number; pre_token: number;
    watchlist: number; off_list: number; dropped_off: number; above_cexver: number;
    early_sel: number; early_unselected: number; early_dropped: number;
    board: number; priced_fit: number; priced_excluded: number; unpriced_record: number;
    pretoken_excluded: number; excluded_category: number; excluded_versioned: number;
    excluded_sibling: number; excluded_name: number;
    never_ranked_top: { name: string; category: string; tvl_usd: number }[];
    // R19: deterministic sha256 over "bucket:sorted-slugs" lines + segment
    // tags (curator/allocator and stablecoin-core stay on the board, named;
    // watchlist rows are never filtered, exceptions listed explicitly).
    checksum: string;
    segments: {
      curator_board: number; curator_elig: number; stable_core_board: number;
      chain_board: number; watchlist_exceptions: string[];
    };
  };
  exclusions: { excluded_categories: string[]; sibling_rejected: string };
}

export interface RadarData {
  model_version: string;
  model: ModelFit;
  odds_fit: OddsFit;
  audit: ModelAudit;
  rows: RadarRow[];
  live: BoardRow[];
  accounting: ModelAudit['accounting'];
  // Every one of the 758 snapshot protocols with its ledger bucket:
  // [name, category, tvl_usd, bucket, reason] sorted by TVL desc.
  ledger: [string, string, number, string, string][];
}

const WATCHLIST = [
  'aave-v3', 'acryptos', 'adapt3r-digital', 'aevo', 'aera', 'avant-protocol',
  'babylon', 'bitlayer', 'bittensor-dtao', 'bridgesplit', 'cetus', 'cosmos-hub',
  'defi-saver', 'diva', 'ethena', 'euler', 'gauntlet', 'hyperliquid', 'hyperithm',
  'jito', 'kamino', 'layerzero', 'lightning-network', 'lido', 'morpho',
  'nonce-capital', 'non-fungible-apes', 'onre', 'pendle', 'renzo', 'rockawayx',
  'silo', 'steakhouse-financial', 'symbiotic', 'upshift', 'usdd', 'veda',
  'zircuit', 'zksync-era', 'zora',
];

// Categories that can never host a farmable launch: exchanges, chains,
// bridges, liquid-staking / wrapped / restaked wrappers. Applies to off-list
// AND early rows (D3). Watchlist rows are never filtered.
export const EXCLUDED_CATS = new Set([
  'CEX', 'Chain', 'Bridge', 'Canonical Bridge', 'Cross Chain Bridge',
  'Bridge Aggregator', 'Liquid Staking', 'CeDeFi', 'Stablecoin Wrapper',
  'Restaked BTC',
]);

// R19 macro-regimes for the V2 partial-pooling challenger and the O3
// archetype feature. Everything unlisted is Infra.
export const REGIME: Record<string, string> = {};
for (const c of ['Dexs', 'Derivatives', 'Basis Trading', 'Leveraged Farming', 'Farm', 'Launchpad',
  'Prediction Market', 'Options', 'Options Vault', 'Interest Rate Derivatives', 'Synthetics',
  'Governance Incentives']) REGIME[c] = 'Active-Flow';
for (const c of ['Lending', 'Yield', 'Yield Aggregator', 'Risk Curators', 'Onchain Capital Allocator',
  'CDP', 'CDP Manager', 'RWA', 'Staking Pool', 'Liquid Staking', 'Liquid Restaking', 'Restaking',
  'Liquidity Manager', 'Indexes', 'Uncollateralized Lending', 'Collateral Management',
  'Collateral Markets', 'Token Locker', 'Insurance']) REGIME[c] = 'Passive-Capital';
export function regimeOf(category: string | null): string {
  return REGIME[category ?? ''] ?? 'Infra';
}
export const CURATOR_CATS = new Set(['Risk Curators', 'Onchain Capital Allocator']);
export const STABLE_CORE_CATS = new Set([
  'Stablecoin Issuer', 'Dual-Token Stablecoin', 'Algo-Stables', 'Stablecoin Wrapper', 'Reserve Currency',
]);

const NAME_BAD = [
  'wrapped', 'bridged', 'bridge', 'custody', 'binance', 'coinbase', 'okx',
  'bybit', 'bitget', 'kraken', 'robinhood', 'paypal', 'tether', 'circle',
];
const VERSIONED_RE = /\s(v\d+|v\d+\.\d+|\d{4}|alpha|beta|testnet|mainnet|classic|legacy|deprecated|old|new)$/i;

export const FARM = {
  ticketUsd: 25000,
  capFrac: 0.0025,
  sBase: 0.20,
  tbillRate: 0.045,
  labourUsd: 300,
  labourHours: 12,
  reservationWage: 25,
};

export const SEED = 20261114;
const AS_OF = Date.UTC(2026, 10, 14);

export function fmtUsd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}
export function fmtPct(x: number): string {
  return `${(x * 100).toFixed(1)}%`;
}
export function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}
export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (n === 0) return 0;
  return n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
}
export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}
export function round4(x: number): number {
  return Math.round(x * 1e4) / 1e4;
}
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function resample<T>(xs: T[], rng: () => number): T[] {
  return xs.map(() => xs[Math.floor(rng() * xs.length)]!);
}
export function shuffled<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
export function slugHash(s: string): number {
  // SHA-256 first 8 hex digits, matching the Python reference
  // (int(hashlib.sha256(slug.encode()).hexdigest()[:8], 16)). Aligned in
  // v3.3 (W1): the TS odds CV now computes exactly the Python numbers
  // (AUC 0.740 / Brier 0.2056 / BSS +17.0%), so the UI shows the model's
  // own computed metrics, never hardcoded Python values.
  return parseInt(createHash('sha256').update(s).digest('hex').slice(0, 8), 16);
}
export function stratifiedFolds<T>(rows: T[], label: (r: T) => number, slug: (r: T) => string, k = 5): T[][] {
  const pos = rows.filter((r) => label(r) === 1).sort((a, b) => slugHash(slug(a)) - slugHash(slug(b)));
  const neg = rows.filter((r) => label(r) === 0).sort((a, b) => slugHash(slug(a)) - slugHash(slug(b)));
  const folds: T[][] = Array.from({ length: k }, () => []);
  pos.forEach((r, i) => folds[i % k]!.push(r));
  neg.forEach((r, i) => folds[i % k]!.push(r));
  return folds;
}
export function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    [M[c], M[piv]] = [M[piv]!, M[c]!];
    const d = M[c]![c]!;
    if (Math.abs(d) < 1e-12) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / d;
      for (let j = c; j <= n; j++) M[r]![j]! -= f * M[c]![j]!;
    }
  }
  return M.map((row, i) => (Math.abs(row[i]!) < 1e-12 ? 0 : row[n]! / row[i]!));
}
export function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-clamp(z, -30, 30)));
}
export function ageDays(p: ProtocolRow): number | null {
  if (!p.listed_at) return null;
  const [y, m, d] = p.listed_at.slice(0, 10).split('-').map(Number);
  return Math.floor((AS_OF - Date.UTC(y!, m! - 1, d!)) / 86400000);
}
export function hasRecord(p: ProtocolRow): boolean {
  return p.mcap_usd !== null || p.gecko_id !== null || p.symbol !== null;
}
export function isPreToken(p: ProtocolRow): boolean {
  return !hasRecord(p);
}
export function rootOf(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s(v\d+|v\d+\.\d+|\d{4}|alpha|beta|testnet|mainnet|classic|legacy|deprecated|old|new)$/i, '')
    .replace(/[^a-z0-9]+/g, '');
}
export function exclusionReason(p: ProtocolRow, tokenizedRoots: Set<string>): string | null {
  if (EXCLUDED_CATS.has(p.category ?? '')) return `category ${p.category} is set aside`;
  if (VERSIONED_RE.test(p.name)) return 'versioned name';
  if (tokenizedRoots.has(rootOf(p.name))) return 'sibling of a tokenized protocol';
  const hay = `${p.name} ${p.slug}`.toLowerCase();
  if (NAME_BAD.some((w) => hay.includes(w))) return 'custody/bridge/wrapped name';
  return null;
}
export function parseSnapshot(text: string): { protocols: ProtocolRow[]; watchlist: string[] } {
  const raw = JSON.parse(text) as {
    protocols: Record<string, unknown>[];
    watchlist: string[];
  };
  const protocols = raw.protocols.map((r) => ({
    slug: String(r.slug),
    name: String(r.name),
    category: (r.category as string | null) ?? null,
    chains: Array.isArray(r.chains) ? (r.chains as string[]) : [],
    tvl_usd: Number(r.tvl_usd),
    change_7d: r.change_7d === null ? null : Number(r.change_7d),
    mcap_usd: r.mcap_usd === null ? null : Number(r.mcap_usd),
    listed_at: (r.listed_at as string | null) ?? null,
    gecko_id: (r.gecko_id as string | null) ?? null,
    symbol: (r.symbol as string | null) ?? null,
  }));
  return { protocols, watchlist: raw.watchlist };
}
export function stringifyJSON(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stringifyJSON).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${stringifyJSON(v)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

// ---------------------------------------------------------------- value model
export function olsFit(xs: number[], ys: number[]): { alpha: number; beta: number } {
  const n = xs.length;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) ** 2;
  }
  const beta = sxy / sxx;
  return { alpha: my - beta * mx, beta };
}
export function categoryDeltas(peers: ProtocolRow[], alpha: number, beta: number): { deltas: Record<string, number>; k: number } {
  const by: Record<string, number[]> = {};
  for (const p of peers) {
    const r = Math.log(p.mcap_usd!) - (alpha + beta * Math.log(p.tvl_usd));
    (by[p.category ?? 'Unknown'] ??= []).push(r);
  }
  const cats = Object.keys(by);
  const withinList = cats
    .map((c) => by[c]!)
    .filter((v) => v.length > 1)
    .map((v) => {
      const m = v.reduce((s, x) => s + x, 0) / v.length;
      return v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1);
    });
  const within = withinList.length ? withinList.reduce((s, v) => s + v, 0) / withinList.length : 0;
  const means = cats.map((c) => by[c]!.reduce((s, x) => s + x, 0) / by[c]!.length);
  const mMean = means.reduce((s, v) => s + v, 0) / means.length;
  const between = means.length > 1
    ? means.reduce((s, v) => s + (v - mMean) ** 2, 0) / (means.length - 1)
    : 0;
  const k = Math.max(between > 0 ? within / between : 1e9, 10);
  const deltas: Record<string, number> = {};
  for (const c of cats) {
    const v = by[c]!;
    const m = v.reduce((s, x) => s + x, 0) / v.length;
    deltas[c] = clamp((v.length / (v.length + k)) * m, -0.45, 0.45);
  }
  return { deltas, k };
}
export function fitModel(peers: ProtocolRow[]): ModelFit {
  const xs = peers.map((p) => Math.log(p.tvl_usd));
  const ys = peers.map((p) => Math.log(p.mcap_usd!));
  const { alpha, beta } = olsFit(xs, ys);
  const { deltas, k } = categoryDeltas(peers, alpha, beta);
  const g7 = peers.filter((p) => p.change_7d !== null).map((p) => p.change_7d!);
  const ages = peers.map(ageDays).filter((a): a is number => a !== null);
  return { alpha, beta, k, median7d: median(g7), medianAge: median(ages), medianChains: median(peers.map((p) => Math.log1p(p.chains.length))), deltas, n: peers.length };
}
export interface ValuePredOpts { useCat: boolean; useM7d: boolean; useMage: boolean; useChains?: boolean; clip7: boolean }
// Production value model is size-only: every extra term failed the strict
// LOGO admission gate (log-RMSE and median miss both down) — see auditModel.
export const LOCKED_VALUE_OPTS: ValuePredOpts = { useCat: false, useM7d: false, useMage: false, useChains: false, clip7: true };
export function valuePred(p: ProtocolRow, fit: ModelFit, opts: ValuePredOpts = LOCKED_VALUE_OPTS): number {
  const age = ageDays(p);
  const d = opts.useCat ? fit.deltas[p.category ?? 'Unknown'] ?? 0 : 0;
  let m7d = 1;
  if (opts.useM7d && p.change_7d !== null) {
    const c7 = opts.clip7 ? clamp(p.change_7d, -20, 20) : p.change_7d;
    m7d = 1 + 0.12 * clamp((c7 - fit.median7d) / 30, -1, 1);
  }
  let mage = 1;
  if (opts.useMage && age !== null && Math.log1p(fit.medianAge) !== 0) {
    mage = 1 + 0.10 * clamp((Math.log1p(age) - Math.log1p(fit.medianAge)) / Math.log1p(fit.medianAge), -1, 1);
  }
  let mch = 1;
  if (opts.useChains) {
    mch = 1 + 0.10 * clamp(Math.log1p(p.chains.length) - fit.medianChains, -1, 1);
  }
  return Math.max(1, Math.round(Math.exp(fit.alpha + fit.beta * Math.log(p.tvl_usd)) * Math.exp(d) * m7d * mage * mch));
}
export function impliedValue(p: ProtocolRow, fit: ModelFit): number {
  return valuePred(p, fit, LOCKED_VALUE_OPTS);
}
export function valueParts(p: ProtocolRow, fit: ModelFit): { base: number; delta: number; m7d: number; mage: number } {
  // Production is size-only, so the waterfall is a single step: base is the
  // if-launched value and every rejected modifier is exactly neutral.
  const base = Math.exp(fit.alpha + fit.beta * Math.log(p.tvl_usd));
  return { base, delta: 0, m7d: 1, mage: 1 };
}
export function starterPred(p: ProtocolRow): number {
  const age = ageDays(p) ?? 365;
  const g = clamp(p.change_7d ?? 0, -60, 120);
  return Math.max(1, Math.round(p.tvl_usd * 0.25 * (1 + (g / 100) * 0.5) * (0.6 + (Math.min(Math.max(age, 0), 1095) / 1095) * 0.4)));
}
function looErrors(peers: ProtocolRow[], opts: ValuePredOpts, target?: (p: ProtocolRow) => number): { errs: number[]; res: number[]; preds: number[] } {
  const errs: number[] = [];
  const res: number[] = [];
  const preds: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const held = peers[i]!;
    const tr = peers.filter((_, j) => j !== i);
    const f = fitModel(tr);
    const pred = valuePred(held, f, opts);
    const actual = target ? target(held) : held.mcap_usd!;
    errs.push(Math.abs(pred - actual) / actual);
    res.push(Math.log(actual / pred));
    preds.push(pred);
  }
  return { errs, res, preds };
}
export function spearman(xs: number[], ys: number[]): number {
  const rank = (v: number[]): number[] => {
    const order = v.map((x, i) => i).sort((a, b) => v[a]! - v[b]!);
    const r = new Array(v.length).fill(0);
    order.forEach((idx, pos) => { r[idx] = pos + 1; });
    return r;
  };
  const rx = rank(xs);
  const ry = rank(ys);
  const mx = meanOf(rx);
  const my = meanOf(ry);
  let num = 0; let dx = 0; let dy = 0;
  for (let i = 0; i < xs.length; i++) { num += (rx[i]! - mx) * (ry[i]! - my); dx += (rx[i]! - mx) ** 2; dy += (ry[i]! - my) ** 2; }
  return num / Math.sqrt(dx * dy);
}

function ridgeSolve(X: number[][], y: number[], lam: number, wts?: number[]): number[] {
  const d = X[0]!.length;
  const mu = new Array(d).fill(0); const sd = new Array(d).fill(1);
  for (let j = 1; j < d; j++) {
    const col = X.map((r) => r[j]!);
    mu[j] = meanOf(col); sd[j] = popSd(col);
  }
  const Xs = X.map((r) => r.map((v, j) => (j === 0 ? v : (v - mu[j]) / sd[j])));
  const A: number[][] = Array.from({ length: d }, () => new Array(d).fill(0));
  const b = new Array(d).fill(0);
  Xs.forEach((row, i) => {
    const w = wts ? wts[i]! : 1;
    for (let j = 0; j < d; j++) {
      b[j] += w * row[j]! * y[i]!;
      for (let k = 0; k < d; k++) A[j]![k]! += w * row[j]! * row[k]!;
    }
  });
  for (let j = 1; j < d; j++) A[j]![j]! += lam;
  const wz = solveLinear(A, b);
  // back to raw space
  const w = new Array(d).fill(0);
  w[0] = wz[0];
  for (let j = 1; j < d; j++) { w[j] = wz[j] / sd[j]; w[0] -= (wz[j] * mu[j]) / sd[j]; }
  return w;
}
// R19 value challengers V1-V5 (audit-only, strict admission: LOGO miss
// -0.05x AND log-RMSE no worse AND coverage in band AND expanding-WF miss
// no worse than production WF + 0.10x). Snapshot has no FDV / change_1m /
// fees fields, so V1/V3/V4 are the proxies named in their labels.
type ValPred = (tr: ProtocolRow[], te: ProtocolRow[]) => number[];
function olsPred(rows: (q: ProtocolRow) => number[], tr: ProtocolRow[], te: ProtocolRow[], lam = 0): number[] {
  const X = tr.map(rows);
  const y = tr.map((q) => Math.log(q.mcap_usd!));
  const w = ridgeSolve(X, y, lam);
  return te.map((q) => Math.exp(rows(q).reduce((a, v, j) => a + v * w[j]!, 0)));
}
function valPredictor(kind: string, chainTvl: Map<string, number>): ValPred {
  const lt = (q: ProtocolRow) => Math.log(q.tvl_usd);
  if (kind === 'base') return (tr, te) => olsPred((q) => [1, lt(q)], tr, te);
  if (kind === 'flat') return (tr, te) => {
    const med = median(tr.map((q) => Math.log(q.mcap_usd!) - lt(q)));
    return te.map((q) => q.tvl_usd * Math.exp(med));
  };
  if (kind === 'v1purity') return (tr, te) => {
    const keep = tr.filter((q) => !EXCLUDED_CATS.has(q.category ?? ''));
    return olsPred((q) => [1, lt(q)], keep, te);
  };
  if (kind === 'v2regime') return (tr, te) => {
    const { alpha, beta } = olsFit(tr.map(lt), tr.map((q) => Math.log(q.mcap_usd!)));
    const by = new Map<string, number[]>();
    for (const q of tr) {
      const r = regimeOf(q.category);
      (by.get(r) ?? by.set(r, []).get(r)!).push(Math.log(q.mcap_usd!) - (alpha + beta * lt(q)));
    }
    const delta = new Map([...by].map(([r, v]) => [r, (v.length / (v.length + 10)) * meanOf(v)]));
    return te.map((q) => Math.exp(alpha + beta * lt(q) + (delta.get(regimeOf(q.category)) ?? 0)));
  };
  if (kind === 'v3avg') {
    const x = (q: ProtocolRow) => lt(q) - 0.5 * Math.log1p(clamp(q.change_7d ?? 0, -50, 100) / 100);
    return (tr, te) => olsPred((q) => [1, x(q)], tr, te);
  }
  if (kind === 'v4dom') return (tr, te) => {
    const ages = tr.map(ageDays).filter((a): a is number => a !== null);
    const medAge = median(ages);
    const row = (q: ProtocolRow) => {
      const ch = q.chains[0] ?? 'None';
      const dom = Math.log(q.tvl_usd / (chainTvl.get(ch) ?? q.tvl_usd));
      const a = ageDays(q);
      return [1, lt(q), dom, Math.log1p(q.chains.length), Math.log1p(a ?? medAge)];
    };
    return olsPred(row, tr, te, 1);
  };
  if (kind === 'v5huber') return (tr, te) => {
    const X = tr.map((q) => [1, lt(q)]);
    const y = tr.map((q) => Math.log(q.mcap_usd!));
    let w = ridgeSolve(X, y, 0);
    for (let it = 0; it < 100; it++) {
      const wts = tr.map((q, t) => {
        const r = Math.abs(y[t]! - X[t]!.reduce((a, v, j) => a + v * w[j]!, 0));
        return r <= 1.25 ? 1 : 1.25 / Math.max(r, 1e-9);
      });
      const w2 = ridgeSolve(X, y, 0, wts);
      const d = Math.max(...w2.map((v, j) => Math.abs(v - w[j]!)));
      w = w2;
      if (d < 1e-10) break;
    }
    return te.map((q) => Math.exp(w[0]! + w[1]! * lt(q)));
  };
  throw new Error(`unknown val kind ${kind}`);
}
function logoPreds(kind: string, peers: ProtocolRow[], chainTvl: Map<string, number>): number[] {
  const f = valPredictor(kind, chainTvl);
  const groups = new Map<string, number[]>();
  peers.forEach((q, i) => {
    const r = rootOf(q.name);
    (groups.get(r) ?? groups.set(r, []).get(r)!).push(i);
  });
  const out = new Array(peers.length).fill(0);
  for (const idxs of groups.values()) {
    const held = new Set(idxs);
    const tr = peers.filter((_, j) => !held.has(j));
    const pr = f(tr, idxs.map((i) => peers[i]!));
    idxs.forEach((idx, t) => { out[idx] = pr[t]!; });
  }
  return out;
}
function wfValPreds(kind: string, peers: ProtocolRow[], chainTvl: Map<string, number>):
  { preds: number[]; test: ProtocolRow[]; blocks: { lo_q: number; n_test: number; med_miss: number }[]; n_dated: number } {
  const dated = peers.filter((q) => q.listed_at)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const f = valPredictor(kind, chainTvl);
  const preds: number[] = [];
  const test: ProtocolRow[] = [];
  const blocks: { lo_q: number; n_test: number; med_miss: number }[] = [];
  const n = dated.length;
  for (const [loQ, hiQ] of [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 1.0]] as const) {
    const lo = Math.floor(n * loQ);
    const hi = hiQ < 1 ? Math.floor(n * hiQ) : n;
    const tr = dated.slice(0, lo);
    const te = dated.slice(lo, hi);
    const pr = f(tr, te);
    preds.push(...pr);
    test.push(...te);
    blocks.push({
      lo_q: loQ, n_test: te.length,
      med_miss: median(te.map((q, i) => Math.exp(Math.abs(Math.log(q.mcap_usd! / pr[i]!))))),
    });
  }
  return { preds, test, blocks, n_dated: n };
}

export function auditModel(peers: ProtocolRow[], prots: ProtocolRow[] = peers): ModelAudit['value'] {
  const fit = fitModel(peers);
  const { errs, res, preds } = looErrors(peers, LOCKED_VALUE_OPTS);
  const looMed = median(errs);
  const looMean = errs.reduce((s, v) => s + v, 0) / errs.length;
  const factors = res.map((r) => Math.exp(Math.abs(r)));
  const sRes = [...res].sort((a, b) => a - b);
  const looBand = {
    p10: Math.exp(quantile(sRes, 0.1)),
    p25: Math.exp(quantile(sRes, 0.25)),
    p75: Math.exp(quantile(sRes, 0.75)),
    p90: Math.exp(quantile(sRes, 0.9)),
  };
  const sPreds = peers.map((p) => starterPred(p));
  const sErr = peers.map((p, i) => Math.abs(sPreds[i]! - p.mcap_usd!) / p.mcap_usd!);
  const sResLog = peers.map((p, i) => Math.log(p.mcap_usd! / sPreds[i]!));
  // Category-median baseline (same rule as the Python reference): predict each
  // peer by the median mcap/TVL of its category's other peers; with fewer than
  // 2 same-category peers, fall back to the global median ratio.
  const catErrs: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const held = peers[i]!;
    const same = peers.filter((q, j) => j !== i && (q.category ?? 'Unknown') === (held.category ?? 'Unknown'));
    const ratio = same.length >= 2
      ? median(same.map((q) => q.mcap_usd! / q.tvl_usd))
      : median(peers.filter((_, j) => j !== i).map((q) => q.mcap_usd! / q.tvl_usd));
    catErrs.push(Math.abs(held.tvl_usd * ratio - held.mcap_usd!) / held.mcap_usd!);
  }
  // Stepwise LOGO admission (parent groups are singletons among the 128
  // priced peers, so LOGO = LOO here; group count reported). A term is kept
  // only if BOTH log-RMSE and median multiplicative miss fall vs the
  // production size-only model. Only size itself survives vs the flat
  // baseline; category / growth / age / chains and the shuffled-growth
  // placebo are all rejected and stay out of production.
  const valMetrics = (preds: number[]) => {
    const r = peers.map((q, i) => Math.log(q.mcap_usd! / preds[i]!));
    const miss = r.map((x) => Math.exp(Math.abs(x)));
    return {
      med_miss: median(miss),
      log_rmse: Math.sqrt(r.reduce((a, x) => a + x * x, 0) / r.length),
      med_ape: median(peers.map((q, i) => Math.abs(preds[i]! - q.mcap_usd!) / q.mcap_usd!)),
      rho: spearman(preds, peers.map((q) => q.mcap_usd!)),
      within3: miss.filter((m) => m <= 3).length / miss.length,
    };
  };
  const flatPreds = peers.map((q, i) => {
    const tr = peers.filter((_, j) => j !== i);
    return q.tvl_usd * Math.exp(median(tr.map((t) => Math.log(t.mcap_usd! / t.tvl_usd))));
  });
  const sizeOpts: ValuePredOpts = { useCat: false, useM7d: false, useMage: false, useChains: false, clip7: true };
  const stepSpecs: { label: string; opts: ValuePredOpts }[] = [
    { label: '+ size power law (production)', opts: sizeOpts },
    { label: '+ shrunk category', opts: { ...sizeOpts, useCat: true } },
    { label: '+ 7d growth modifier', opts: { ...sizeOpts, useM7d: true } },
    { label: '+ age modifier', opts: { ...sizeOpts, useMage: true } },
    { label: '+ chain-count modifier', opts: { ...sizeOpts, useChains: true } },
  ];
  const flatM = valMetrics(flatPreds);
  const sizeM = valMetrics(looErrors(peers, sizeOpts).preds);
  const stepwise = [
    { label: 'Flat median multiple (baseline)', ...flatM, kept: false },
    ...stepSpecs.map(({ label, opts }) => {
      const m = valMetrics(looErrors(peers, opts).preds);
      const kept = label.startsWith('+ size')
        ? m.med_miss < flatM.med_miss && m.log_rmse < flatM.log_rmse
        : m.med_miss < sizeM.med_miss && m.log_rmse < sizeM.log_rmse;
      return { label, ...m, kept };
    }),
  ];
  // R19 challengers V1-V5 with expanding-WF gate. Production WF first.
  const chainTvl = new Map<string, number>();
  for (const q of prots) {
    const ch = q.chains[0] ?? 'None';
    chainTvl.set(ch, (chainTvl.get(ch) ?? 0) + q.tvl_usd);
  }
  const wfBase = wfValPreds('base', peers, chainTvl);
  const wfBaseM = (() => {
    const r = wfBase.test.map((q, i) => Math.log(q.mcap_usd! / wfBase.preds[i]!));
    return {
      med_miss: median(r.map((x) => Math.exp(Math.abs(x)))),
      log_rmse: Math.sqrt(r.reduce((a, x) => a + x * x, 0) / r.length),
      med_ape: median(wfBase.test.map((q, i) => Math.abs(wfBase.preds[i]! - q.mcap_usd!) / q.mcap_usd!)),
    };
  })();
  stepwise[1]!.wf_med_miss = wfBaseM.med_miss;
  stepwise[0]!.wf_med_miss = null;
  const wfFlat = wfValPreds('flat', peers, chainTvl);
  const wfFlatMiss = median(wfFlat.test.map((q, i) => Math.exp(Math.abs(Math.log(q.mcap_usd! / wfFlat.preds[i]!)))));
  stepwise[0]!.wf_med_miss = wfFlatMiss;
  const r19Val: { label: string; kind: string; note: string }[] = [
    { label: 'V1 comp purity (no FDV field)', kind: 'v1purity', note: 'FDV/supply absent from snapshot; purity-only proxy' },
    { label: 'V2 regime pooling m=10', kind: 'v2regime', note: 'passes grouped, must also pass WF' },
    { label: 'V3 TVL-avg proxy (no change_1m)', kind: 'v3avg', note: 'change_1m absent; change_7d proxy' },
    { label: 'V4 chain dominance+chains+age', kind: 'v4dom', note: 'fees/revenue absent; dominance part only' },
    { label: 'V5 Huber δ1.25', kind: 'v5huber', note: 'robust loss' },
  ];
  for (const { label, kind, note } of r19Val) {
    const m = valMetrics(logoPreds(kind, peers, chainTvl));
    const wf = wfValPreds(kind, peers, chainTvl);
    const wfMiss = median(wf.test.map((q, i) => Math.exp(Math.abs(Math.log(q.mcap_usd! / wf.preds[i]!)))));
    const kept = m.med_miss < sizeM.med_miss - 0.05 && m.log_rmse <= sizeM.log_rmse
      && wfMiss <= wfBaseM.med_miss + 0.10;
    stepwise.push({ label, ...m, kept, wf_med_miss: wfMiss, note });
  }
  // Naive ungrouped 5-fold x20 diagnostic (anti-leak bridge): smaller train
  // folds, no parent grouping. Grouped LOGO above is the headline.
  const naiveMs: { med_miss: number; log_rmse: number }[] = [];
  for (let rep = 0; rep < 20; rep++) {
    const rngN = mulberry32(SEED + rep * 104729);
    const idx = shuffled(peers.map((_, i) => i), rngN);
    const folds: number[][] = Array.from({ length: 5 }, () => []);
    idx.forEach((v, i) => folds[i % 5]!.push(v));
    const pr = new Array(peers.length).fill(0);
    const fBase = valPredictor('base', chainTvl);
    for (const fo of folds) {
      const held = new Set(fo);
      const tr = peers.filter((_, j) => !held.has(j));
      const out = fBase(tr, fo.map((i) => peers[i]!));
      fo.forEach((v, t) => { pr[v] = out[t]!; });
    }
    const m = valMetrics(pr);
    naiveMs.push({ med_miss: m.med_miss, log_rmse: m.log_rmse });
  }
  const naiveCv5 = {
    med_miss: meanOf(naiveMs.map((m) => m.med_miss)),
    log_rmse: meanOf(naiveMs.map((m) => m.log_rmse)),
  };
  const rng = mulberry32(SEED + 4242);
  const shuffled7 = shuffled(peers.map((q) => q.change_7d), rng);
  const placeboPeers = peers.map((q, i) => ({ ...q, change_7d: shuffled7[i]! }));
  const placeboPreds = placeboPeers.map((q, i) =>
    valuePred(q, fitModel(placeboPeers.filter((_, j) => j !== i)), { ...sizeOpts, useM7d: true }));
  const placeboM = valMetrics(placeboPreds);
  stepwise.push({
    label: 'Placebo: shuffled 7d growth', ...placeboM,
    kept: placeboM.med_miss < sizeM.med_miss && placeboM.log_rmse < sizeM.log_rmse,
  });
  // Nested conformal coverage of the production size-only model: each peer's
  // band comes from the other peers' LOGO residuals.
  let cov50 = 0;
  let cov80 = 0;
  for (let i = 0; i < peers.length; i++) {
    const other = res.filter((_, j) => j !== i).sort((a, b) => a - b);
    if (res[i]! >= quantile(other, 0.25) && res[i]! <= quantile(other, 0.75)) cov50++;
    if (res[i]! >= quantile(other, 0.10) && res[i]! <= quantile(other, 0.90)) cov80++;
  }
  const logoGroups = new Set(peers.map((q) => rootOf(q.name))).size;
  // Temporal walk-forward diagnostic: train on the oldest 70% by listed_at
  // (largest age in days), test on the newest 30%.
  const dated = peers.filter((p) => ageDays(p) !== null).sort((a, b) => ageDays(b)! - ageDays(a)!);
  const cut = Math.floor(dated.length * 0.7);
  const trW = dated.slice(0, cut);
  const teW = dated.slice(cut);
  const fW = fitModel(trW);
  const wfLocked = median(teW.map((p) => Math.abs(valuePred(p, fW, LOCKED_VALUE_OPTS) - p.mcap_usd!) / p.mcap_usd!));
  const wfStarter = median(teW.map((p) => Math.abs(starterPred(p) - p.mcap_usd!) / p.mcap_usd!));
  // 5-fold slug-hash stratified vs starter.
  const folds = stratifiedFolds(peers, () => 1, (p) => p.slug, 5);
  let wins = 0;
  const foldRows = folds.map((te, f) => {
    const tr = folds.flatMap((fd, j) => (j === f ? [] : fd));
    const fv = fitModel(tr);
    const e1 = median(te.map((p) => Math.abs(valuePred(p, fv, LOCKED_VALUE_OPTS) - p.mcap_usd!) / p.mcap_usd!));
    const e0 = median(te.map((p) => Math.abs(starterPred(p) - p.mcap_usd!) / p.mcap_usd!));
    if (e1 < e0) wins++;
    return { fold: f, locked: e1, starter: e0, win: e1 < e0 };
  });
  return {
    alpha: fit.alpha, beta: fit.beta, k: fit.k, median_7d: fit.median7d, median_age_days: fit.medianAge,
    loo_med_ape: looMed, loo_mean_ape: looMean, factor_error: median(factors),
    spearman_loo: spearman(preds, peers.map((p) => p.mcap_usd!)),
    n_fit: peers.length, n_excluded: 16,
    starter_loo_med_ape: median(sErr),
    starter_factor_error: median(sResLog.map((r) => Math.exp(Math.abs(r)))),
    cat_median_loo_med_ape: median(catErrs),
    loo_band: looBand,
    excluded_slugs: [],
    stepwise,
    flat_med_miss: flatM.med_miss,
    coverage50: cov50 / peers.length,
    coverage80: cov80 / peers.length,
    logo_groups: logoGroups,
    walk_forward: { n: teW.length, locked: wfLocked, starter: wfStarter },
    wf_expanding: {
      n: wfBase.test.length, n_dated: wfBase.n_dated,
      med_miss: wfBaseM.med_miss, log_rmse: wfBaseM.log_rmse, med_ape: wfBaseM.med_ape,
      flat_med_miss: wfFlatMiss, blocks: wfBase.blocks,
    },
    naive_cv5: naiveCv5,
    cv5: { wins, folds: foldRows },
  };
}

// ---------------------------------------------------------------- odds model
// Model B (R12 locked): L2 logistic, lambda = 0.25, on the DeFi-eligible
// sample (tokened rows kept unless excluded-category / bad-name; pre-token
// rows pass the full board eligibility filter — a tokened row is never its
// own sibling). Features: ln TVL, ln(1+age), ln(1+age)^2 (all standardised
// on the training fold) + Empirical-Bayes category rate (m = 80, counts fit
// inside each fold). Population std (ddof = 0) matches the Python prototype.
export const ODDS_LAMBDA = 0.25;
export const ODDS_M = 80;

export function nameBad(p: ProtocolRow): boolean {
  const hay = `${p.name} ${p.slug}`.toLowerCase();
  return NAME_BAD.some((w) => hay.includes(w));
}
export function oddsEligible(prots: ProtocolRow[]): ProtocolRow[] {
  const tokenizedRoots = new Set(prots.filter(hasRecord).map((p) => rootOf(p.name)));
  return prots.filter((p) => {
    if (hasRecord(p)) return !EXCLUDED_CATS.has(p.category ?? '') && !nameBad(p);
    return exclusionReason(p, tokenizedRoots) === null;
  });
}
function popSd(xs: number[]): number {
  const mu = xs.reduce((s, v) => s + v, 0) / xs.length;
  const v = xs.reduce((s, x) => s + (x - mu) ** 2, 0) / xs.length;
  return Math.sqrt(v) || 1;
}
const meanOf = (xs: number[]): number => xs.reduce((s, v) => s + v, 0) / xs.length;

export interface OddsSpec { features: string[]; mCat: number }
// Production spec: base four + log family size + winsorised 7d change, the
// only additions that passed the strict grouped-CV admission gate.
export const ODDS_SPEC: OddsSpec = {
  features: ['logTvl', 'age', 'age2', 'catEB', 'logFam', 'wins7'],
  mCat: ODDS_M,
};
export const ODDS_BASE_SPEC: OddsSpec = {
  features: ['logTvl', 'age', 'age2', 'catEB'],
  mCat: ODDS_M,
};

/** Family sizes from names only (no token labels): root -> member count. */
export function familyCounts(prots: ProtocolRow[]): Map<string, number> {
  const fam = new Map<string, number>();
  for (const p of prots) {
    const r = rootOf(p.name);
    fam.set(r, (fam.get(r) ?? 0) + 1);
  }
  return fam;
}

function ebZ(cnt: Record<string, [number, number]>, key: string, m: number, p0: number): number {
  const [k, n] = cnt[key] ?? [0, 0];
  const pc = clamp((k + m * p0) / (n + m), 1e-6, 1 - 1e-6);
  const p0c = clamp(p0, 1e-6, 1 - 1e-6);
  return Math.log(pc / (1 - pc)) - Math.log(p0c / (1 - p0c));
}

/** Raw (unstandardised) feature values; every input is snapshot-observable
 *  before any token exists — no mcap/gecko/symbol/sibling-token fields. */
function oddsRawFeatures(
  p: ProtocolRow, fit: OddsFit, famOf: Map<string, number>, mCat: number, ageOverride?: number,
): Record<string, number> {
  const age = ageOverride ?? ageDays(p) ?? fit.medAgeDays;
  const la = Math.log1p(Math.max(age, 0));
  return {
    logTvl: Math.log(p.tvl_usd),
    age: la,
    age2: la * la,
    sp1: la,
    sp2: Math.max(0, la - Math.log1p(180)),
    sp3: Math.max(0, la - Math.log1p(720)),
    sp4: Math.max(0, la - Math.log1p(1800)),
    catEB: ebZ(fit.cat, p.category ?? 'Unknown', mCat, fit.p0),
    chainEB: ebZ(fit.chain, p.chains[0] ?? 'None', 20, fit.p0),
    chainHHI: p.chains.length ? 1 / p.chains.length : 1,
    logFam: Math.log(famOf.get(rootOf(p.name)) ?? 1),
    wins7: clamp(p.change_7d ?? 0, -30, 30) / 30,
    excessAge: Math.max(0, age / 365 - 3),
    logTvlPerChain: Math.log(p.tvl_usd) - Math.log(Math.max(1, p.chains.length)),
    // R19 challenger features (audit-only; forkProxy/missAge barred from
    // production — see auditOdds notes).
    archEB: ebZ(fit.arch, regimeOf(p.category), 80, fit.p0),
    archActive: regimeOf(p.category) === 'Active-Flow' ? 1 : 0,
    archPassive: regimeOf(p.category) === 'Passive-Capital' ? 1 : 0,
    forkProxy: VERSIONED_RE.test(p.name) ? 1 : 0,
    missAge: p.listed_at ? 0 : 1,
    page: Math.log1p(Math.max(fit.parentAge[rootOf(p.name)] ?? age, 0)),
    page2: Math.log1p(Math.max(fit.parentAge[rootOf(p.name)] ?? age, 0)) ** 2,
  };
}

export function oddsFitParams(
  rows: ProtocolRow[], labels: number[] | undefined, famOf: Map<string, number>, spec: OddsSpec = ODDS_SPEC,
): OddsFit {
  const y = labels ?? rows.map((p) => (hasRecord(p) ? 1 : 0));
  const cat: Record<string, [number, number]> = {};
  const chain: Record<string, [number, number]> = {};
  const arch: Record<string, [number, number]> = {};
  const parentAge: Record<string, number> = {};
  rows.forEach((p, i) => {
    const c = p.category ?? 'Unknown';
    cat[c] ??= [0, 0];
    cat[c]![0] += y[i]!;
    cat[c]![1] += 1;
    const ch = p.chains[0] ?? 'None';
    chain[ch] ??= [0, 0];
    chain[ch]![0] += y[i]!;
    chain[ch]![1] += 1;
    const ar = regimeOf(p.category);
    arch[ar] ??= [0, 0];
    arch[ar]![0] += y[i]!;
    arch[ar]![1] += 1;
    const a = ageDays(p);
    if (a !== null) {
      const r = rootOf(p.name);
      parentAge[r] = Math.max(parentAge[r] ?? 0, a);
    }
  });
  const ages = rows.map(ageDays).filter((a): a is number => a !== null);
  const fit: OddsFit = {
    p0: meanOf(y), cat, chain, arch, parentAge, medAgeDays: median(ages),
    mu: {}, sd: {}, m: spec.mCat, lambda: ODDS_LAMBDA, features: spec.features,
  };
  const raws = rows.map((p) => oddsRawFeatures(p, fit, famOf, spec.mCat));
  for (const name of spec.features) {
    if (name === 'interTvlCat' || name === 'tvlWins') continue;
    const col = raws.map((r) => r[name]!);
    fit.mu[name] = meanOf(col);
    fit.sd[name] = popSd(col);
  }
  return fit;
}

export function oddsFeatures(
  p: ProtocolRow, fit: OddsFit, famOf: Map<string, number>, ageOverride?: number,
): number[] {
  const raw = oddsRawFeatures(p, fit, famOf, fit.m, ageOverride);
  const z: Record<string, number> = {};
  for (const name of fit.features) {
    if (name === 'interTvlCat' || name === 'tvlWins') continue;
    z[name] = (raw[name]! - fit.mu[name]!) / fit.sd[name]!;
  }
  return [1, ...fit.features.map((name) =>
    name === 'interTvlCat' ? (z.logTvl ?? 0) * (z.catEB ?? 0)
      : name === 'tvlWins' ? (z.logTvl ?? 0) * raw.wins7!
        : z[name]!)];
}

function fitLogreg(X: number[][], y: number[], lam: number): number[] {
  const d = X[0]!.length;
  const w = new Array(d).fill(0);
  for (let it = 0; it < 30; it++) {
    const grad = new Array(d).fill(0);
    const hess: number[][] = Array.from({ length: d }, () => new Array(d).fill(0));
    for (let i = 0; i < X.length; i++) {
      const xi = X[i]!;
      let eta = 0;
      for (let j = 0; j < d; j++) eta += xi[j]! * w[j]!;
      const pr = sigmoid(eta);
      const r = pr - y[i]!;
      const v = Math.max(pr * (1 - pr), 1e-9);
      for (let j = 0; j < d; j++) {
        grad[j]! += xi[j]! * r;
        const xv = xi[j]! * v;
        for (let k2 = 0; k2 < d; k2++) hess[j]![k2]! += xv * xi[k2]!;
      }
    }
    for (let j = 1; j < d; j++) { grad[j]! += lam * w[j]!; hess[j]![j]! += lam; }
    hess[0]![0]! += 1e-8;
    const step = solveLinear(hess, grad);
    let maxStep = 0;
    for (let j = 0; j < d; j++) { w[j]! -= step[j]!; maxStep = Math.max(maxStep, Math.abs(step[j]!)); }
    if (maxStep < 1e-8) break;
  }
  return w;
}

export function fitOdds(
  rows: ProtocolRow[], labels: number[] | undefined, famOf: Map<string, number>, spec: OddsSpec = ODDS_SPEC,
): { fit: OddsFit; w: number[] } {
  const fit = oddsFitParams(rows, labels, famOf, spec);
  const X = rows.map((p) => oddsFeatures(p, fit, famOf));
  const y = labels ?? rows.map((p) => (hasRecord(p) ? 1 : 0));
  return { fit, w: fitLogreg(X, y, ODDS_LAMBDA) };
}
export function oddsRaw(
  p: ProtocolRow, fit: OddsFit, w: number[], famOf: Map<string, number>, ageOverride?: number,
): number {
  const feats = oddsFeatures(p, fit, famOf, ageOverride);
  let eta = 0;
  for (let j = 0; j < w.length; j++) eta += feats[j]! * w[j]!;
  return sigmoid(clamp(eta, -30, 30));
}
export function peerOdds(p: ProtocolRow, fit: OddsFit, w: number[], famOf: Map<string, number>): number {
  return clamp(oddsRaw(p, fit, w, famOf), 0, 1);
}
export function peerOdds12mRaw(p: ProtocolRow, fit: OddsFit, w: number[], famOf: Map<string, number>): number {
  const aEff = ageDays(p) ?? fit.medAgeDays;
  const p1 = oddsRaw(p, fit, w, famOf, aEff);
  const p2 = oddsRaw(p, fit, w, famOf, aEff + 365);
  return (p2 - p1) / Math.max(1 - p1, 1e-9);
}
export function peerOdds12m(p: ProtocolRow, fit: OddsFit, w: number[], famOf: Map<string, number>): number {
  return clamp(peerOdds12mRaw(p, fit, w, famOf), 0, 1);
}
export function aucMetric(labels: number[], scores: number[]): number {
  const pos = scores.filter((_, i) => labels[i] === 1);
  const neg = scores.filter((_, i) => labels[i] === 0);
  let win = 0;
  let tie = 0;
  for (const p of pos) for (const n of neg) { if (p > n) win++; else if (p === n) tie++; }
  return (win + 0.5 * tie) / (pos.length * neg.length);
}
export function brierMetric(labels: number[], scores: number[]): number {
  return scores.reduce((s, v, i) => s + (v - labels[i]!) ** 2, 0) / scores.length;
}
export function ece5Metric(labels: number[], scores: number[]): number {
  let tot = 0;
  for (let b = 0; b < 5; b++) {
    const lo = b / 5;
    const hi = (b + 1) / 5;
    const idx = scores.map((s, i) => (s >= lo && (b < 4 ? s < hi : s <= hi) ? i : -1)).filter((i) => i >= 0);
    if (idx.length) {
      const emp = idx.reduce((s, i) => s + labels[i]!, 0) / idx.length;
      const mp = idx.reduce((s, i) => s + scores[i]!, 0) / idx.length;
      tot += (idx.length / scores.length) * Math.abs(emp - mp);
    }
  }
  return tot;
}
export interface OddsCvOut { label: string; auc: number; brier: number; bss: number; ece5: number }
function cvMetrics(labels: number[], scores: number[]): Omit<OddsCvOut, 'label'> {
  const pbar = meanOf(labels);
  const brier = brierMetric(labels, scores);
  return { auc: aucMetric(labels, scores), brier, bss: 1 - brier / (pbar * (1 - pbar)), ece5: ece5Metric(labels, scores) };
}
// Grouped stratified folds: parent families (rootOf name) kept intact,
// greedy balancing of positives then negatives — mirrors the prototype.
export function groupedFolds(rows: ProtocolRow[], k: number, seed: number): number[][] {
  const rng = mulberry32(seed);
  const fams = new Map<string, number[]>();
  rows.forEach((p, i) => {
    const r = rootOf(p.name);
    if (!fams.has(r)) fams.set(r, []);
    fams.get(r)!.push(i);
  });
  const famList = shuffled([...fams.values()], rng).sort((a, b) => b.length - a.length);
  const folds: number[][] = Array.from({ length: k }, () => []);
  const posC = new Array(k).fill(0);
  const negC = new Array(k).fill(0);
  for (const idxs of famList) {
    const pos = idxs.filter((i) => hasRecord(rows[i]!)).length;
    const neg = idxs.length - pos;
    let best = 0;
    for (let j = 1; j < k; j++) {
      const better = pos > 0
        ? posC[j]! < posC[best]! || (posC[j] === posC[best] && negC[j]! < negC[best]!)
        : negC[j]! < negC[best]! || (negC[j] === negC[best] && posC[j]! < posC[best]!);
      if (better) best = j;
    }
    folds[best]!.push(...idxs);
    posC[best] += pos;
    negC[best] += neg;
  }
  return folds;
}
function runGroupedCv(
  rows: ProtocolRow[], repeats: number, famOf: Map<string, number>,
  spec: OddsSpec = ODDS_SPEC, labelsOverride?: number[],
): { agg: Omit<OddsCvOut, 'label'>; oof: number[]; labels: number[] } {
  const y = labelsOverride ?? rows.map((p) => (hasRecord(p) ? 1 : 0));
  const perRep: Omit<OddsCvOut, 'label'>[] = [];
  let oof: number[] = new Array(rows.length).fill(0);
  for (let rep = 0; rep < repeats; rep++) {
    const folds = groupedFolds(rows, 10, SEED + rep * 7919);
    oof = new Array(rows.length).fill(0);
    for (let f = 0; f < 10; f++) {
      const te = folds[f]!;
      const trIdx = folds.flatMap((fd, j) => (j === f ? [] : fd));
      const trRows = trIdx.map((i) => rows[i]!);
      const { fit, w } = fitOdds(trRows, trIdx.map((i) => y[i]!), famOf, spec);
      for (const i of te) oof[i] = clamp(oddsRaw(rows[i]!, fit, w, famOf), 0, 1);
    }
    perRep.push(cvMetrics(y, oof));
  }
  const agg = {
    auc: meanOf(perRep.map((r) => r.auc)),
    brier: meanOf(perRep.map((r) => r.brier)),
    bss: meanOf(perRep.map((r) => r.bss)),
    ece5: meanOf(perRep.map((r) => r.ece5)),
  };
  return { agg, oof, labels: y };
}

// ---- R19 odds forensics: generic CV (grouped / naive / train-filter /
// beta-calibrated / cure), expanding temporal WF, survivor-conditioned cure.
export interface CureModel { fit: OddsFit; beta: number[]; mu: number; sigma: number }
const CURE_SPEC: OddsSpec = { features: ['logTvl', 'catEB', 'logFam', 'wins7'], mCat: ODDS_M };
export function fitCure(rows: ProtocolRow[], labels: number[], famOf: Map<string, number>): CureModel {
  // P(y=1|x,a) = pi(x) * G(a); pi has no age term, G is a logistic CDF in
  // ln(1+a). Deterministic Adam, 1500 steps. Without TGE dates pi and G are
  // weakly identified — audit sensitivity only, never production.
  const fit = oddsFitParams(rows, labels, famOf, CURE_SPEC);
  const X = rows.map((q) => oddsFeatures(q, fit, famOf));
  const la = rows.map((q) => Math.log1p(Math.max(ageDays(q) ?? fit.medAgeDays, 0)));
  const d = X[0]!.length;
  const theta = new Array(d + 2).fill(0);
  theta[d] = median(la);
  const mA = new Array(d + 2).fill(0);
  const vA = new Array(d + 2).fill(0);
  const n = rows.length;
  for (let it = 1; it <= 1500; it++) {
    const beta = theta.slice(0, d);
    const mu = theta[d]!;
    const sig = Math.exp(theta[d + 1]!);
    const grad = new Array(d + 2).fill(0);
    for (let i = 0; i < n; i++) {
      const eta = X[i]!.reduce((a, v, j) => a + v * beta[j]!, 0);
      const pi = sigmoid(eta);
      const G = sigmoid((la[i]! - mu) / sig);
      const pr = clamp(pi * G, 1e-9, 1 - 1e-9);
      const dll = labels[i]! / pr - (1 - labels[i]!) / (1 - pr);
      const dpi = dll * G * pi * (1 - pi);
      const dG = dll * pi * G * (1 - G);
      for (let j = 0; j < d; j++) grad[j] += X[i]![j]! * dpi;
      grad[d] += dG * (-1 / sig);
      grad[d + 1] += dG * (-(la[i]! - mu) / sig);
    }
    for (let j = 1; j < d; j++) grad[j] -= 0.25 * beta[j]!;
    for (let j = 0; j < d + 2; j++) {
      const g = -grad[j]! / n;
      mA[j] = 0.9 * mA[j]! + 0.1 * g;
      vA[j] = 0.999 * vA[j]! + 0.001 * g * g;
      theta[j] -= 0.05 * (mA[j]! / (1 - 0.9 ** it)) / (Math.sqrt(vA[j]! / (1 - 0.999 ** it)) + 1e-8);
    }
  }
  return { fit, beta: theta.slice(0, d), mu: theta[d]!, sigma: Math.exp(theta[d + 1]!) };
}
export function cureParts(model: CureModel, p: ProtocolRow, famOf: Map<string, number>):
  { pi: number; g: number; age: number; condEver: number; cond12m: number } {
  const age = ageDays(p) ?? model.fit.medAgeDays;
  const x = oddsFeatures(p, model.fit, famOf);
  const pi = sigmoid(x.reduce((a, v, j) => a + v * model.beta[j]!, 0));
  const G = (a: number) => sigmoid((Math.log1p(Math.max(a, 0)) - model.mu) / model.sigma);
  const g = G(age);
  const denom = Math.max(1 - pi * g, 1e-9);
  return {
    pi, g, age,
    condEver: (pi * (1 - g)) / denom,
    cond12m: (pi * (G(age + 365) - g)) / denom,
  };
}
interface CvOpts {
  spec?: OddsSpec; mode?: 'grouped' | 'naive';
  trainFilter?: (p: ProtocolRow) => boolean;
  betaCal?: boolean; cure?: boolean; reps?: number;
}
function runCvGeneric(rows: ProtocolRow[], famOf: Map<string, number>, opts: CvOpts = {}):
  { agg: Omit<OddsCvOut, 'label'> & { medae: number }; oof: number[]; labels: number[] } {
  const y = rows.map((q) => (hasRecord(q) ? 1 : 0));
  const reps = opts.reps ?? 5;
  const per: (Omit<OddsCvOut, 'label'> & { medae: number })[] = [];
  let oof = new Array(rows.length).fill(0);
  for (let rep = 0; rep < reps; rep++) {
    let folds: number[][];
    if (opts.mode === 'naive') {
      const rng = mulberry32(SEED + rep * 7919);
      const pos = shuffled(rows.map((_, i) => i).filter((i) => y[i] === 1), rng);
      const neg = shuffled(rows.map((_, i) => i).filter((i) => y[i] === 0), rng);
      folds = Array.from({ length: 10 }, () => []);
      pos.forEach((v, i) => folds[i % 10]!.push(v));
      neg.forEach((v, i) => folds[i % 10]!.push(v));
    } else {
      folds = groupedFolds(rows, 10, SEED + rep * 7919);
    }
    oof = new Array(rows.length).fill(0);
    for (let f = 0; f < 10; f++) {
      const te = folds[f]!;
      let trIdx = folds.flatMap((fd, j) => (j === f ? [] : fd));
      if (opts.trainFilter) trIdx = trIdx.filter((i) => opts.trainFilter!(rows[i]!));
      const trRows = trIdx.map((i) => rows[i]!);
      const yTr = trIdx.map((i) => y[i]!);
      if (opts.cure) {
        const model = fitCure(trRows, yTr, famOf);
        for (const i of te) {
          const c = cureParts(model, rows[i]!, famOf);
          oof[i] = clamp(c.pi * c.g, 0, 1);
        }
        continue;
      }
      const spec = opts.spec ?? ODDS_SPEC;
      const { fit, w } = fitOdds(trRows, yTr, famOf, spec);
      const raw = te.map((i) => clamp(oddsRaw(rows[i]!, fit, w, famOf), 0, 1));
      if (opts.betaCal) {
        const inner = groupedFolds(trRows, 5, SEED + rep * 131 + f);
        const ioof = new Array(trRows.length).fill(0);
        for (let gI = 0; gI < 5; gI++) {
          const ite = inner[gI]!;
          const itr = inner.flatMap((fd, j) => (j === gI ? [] : fd));
          const iRows = itr.map((i) => trRows[i]!);
          const innerFit = fitOdds(iRows, itr.map((i) => yTr[i]!), famOf, spec);
          for (const i of ite) ioof[i] = clamp(oddsRaw(trRows[i]!, innerFit.fit, innerFit.w, famOf), 0, 1);
        }
        const Z = ioof.map((v) => {
          const pc = clamp(v, 1e-6, 1 - 1e-6);
          return [1, Math.log(pc), Math.log(1 - pc)];
        });
        const cw = fitLogreg(Z, yTr, 1e-6);
        te.forEach((idx, t) => {
          const rc = clamp(raw[t]!, 1e-6, 1 - 1e-6);
          oof[idx] = sigmoid(cw[0]! + cw[1]! * Math.log(rc) + cw[2]! * Math.log(1 - rc));
        });
      } else {
        te.forEach((idx, t) => { oof[idx] = raw[t]!; });
      }
    }
    per.push({ ...cvMetrics(y, oof), medae: median(oof.map((v, i) => Math.abs(v - y[i]!))) });
  }
  const agg = {
    auc: meanOf(per.map((r) => r.auc)), brier: meanOf(per.map((r) => r.brier)),
    bss: meanOf(per.map((r) => r.bss)), ece5: meanOf(per.map((r) => r.ece5)),
    medae: meanOf(per.map((r) => r.medae)),
  };
  return { agg, oof, labels: y };
}
function wfOdds(rows: ProtocolRow[], famOf: Map<string, number>, opts: CvOpts = {}):
  { auc: number; brier: number; ece5: number; n: number; n_dated: number; base_rate: number } {
  const dated = rows.filter((q) => q.listed_at)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const n = dated.length;
  const preds: number[] = [];
  const ys: number[] = [];
  for (const [loQ, hiQ] of [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 1.0]] as const) {
    const lo = Math.floor(n * loQ);
    const hi = hiQ < 1 ? Math.floor(n * hiQ) : n;
    let tr = dated.slice(0, lo);
    const te = dated.slice(lo, hi);
    if (opts.trainFilter) tr = tr.filter(opts.trainFilter);
    const yTr = tr.map((q) => (hasRecord(q) ? 1 : 0));
    if (opts.cure) {
      const model = fitCure(tr, yTr, famOf);
      for (const q of te) {
        const c = cureParts(model, q, famOf);
        preds.push(clamp(c.pi * c.g, 0, 1));
      }
    } else {
      const spec = opts.spec ?? ODDS_SPEC;
      const { fit, w } = fitOdds(tr, yTr, famOf, spec);
      let pr = te.map((q) => clamp(oddsRaw(q, fit, w, famOf), 0, 1));
      if (opts.betaCal) {
        const pc = tr.map((q) => clamp(oddsRaw(q, fit, w, famOf), 1e-6, 1 - 1e-6));
        const Z = pc.map((v) => [1, Math.log(v), Math.log(1 - v)]);
        const cw = fitLogreg(Z, yTr, 1e-6);
        pr = pr.map((v) => {
          const rc = clamp(v, 1e-6, 1 - 1e-6);
          return sigmoid(cw[0]! + cw[1]! * Math.log(rc) + cw[2]! * Math.log(1 - rc));
        });
      }
      preds.push(...pr);
    }
    ys.push(...te.map((q) => (hasRecord(q) ? 1 : 0)));
  }
  const m = cvMetrics(ys, preds);
  return { auc: m.auc, brier: m.brier, ece5: m.ece5, n: ys.length, n_dated: n, base_rate: meanOf(ys) };
}

export function auditOdds(prots: ProtocolRow[]): ModelAudit['odds'] {
  const elig = oddsEligible(prots);
  const famOf = familyCounts(prots);
  const { w } = fitOdds(elig, undefined, famOf);
  const main = runGroupedCv(elig, 5, famOf);
  const slice = runGroupedCv(prots, 5, famOf);
  // Stepwise admission audit: each step must raise AUC and lower Brier in
  // grouped-by-parent CV. Base -> +logFam -> +wins7 (production). The
  // rejected variants are tested against the production spec.
  const step = (label: string, spec: OddsSpec, ref: { auc: number; brier: number } | null) => {
    const r = runGroupedCv(elig, 5, famOf, spec).agg;
    return { label, auc: r.auc, brier: r.brier, kept: ref !== null && r.auc > ref.auc && r.brier < ref.brier, agg: r };
  };
  const baseStep = step('Base: lnTVL + age + age² + EB category (m=80)', ODDS_BASE_SPEC, null);
  const famSpec: OddsSpec = { features: [...ODDS_BASE_SPEC.features, 'logFam'], mCat: ODDS_M };
  const famStep = step('+ log family size (structural)', famSpec, baseStep.agg);
  const finalStep = {
    label: '+ winsorised 7d TVL change (production)',
    auc: main.agg.auc, brier: main.agg.brier,
    kept: main.agg.auc > famStep.agg.auc && main.agg.brier < famStep.agg.brier,
  };
  // R19 challengers O1-O4 + barred post-hoc feature. Admission: AUC
  // +>=0.003 AND Brier ->=0.002 AND ECE <=0.030 AND WF Brier no worse
  // than production WF +0.002 AND no definition leak. None admitted.
  const wfProd = wfOdds(elig, famOf);
  const naive = runCvGeneric(elig, famOf, { mode: 'naive' }).agg;
  const hygieneDrop = new Set([...CURATOR_CATS, ...STABLE_CORE_CATS]);
  const r19Odds: { label: string; opts: CvOpts; note: string; barred?: boolean }[] = [
    { label: 'O1 survivor-conditioned cure π·G', opts: { cure: true },
      note: 'degenerate without TGE dates; sensitivity label only' },
    { label: 'O2 hygiene + parent-inception age',
      opts: { spec: { features: ['logTvl', 'page', 'page2', 'catEB', 'logFam', 'wins7'], mCat: ODDS_M },
        trainFilter: (q) => !hygieneDrop.has(q.category ?? '') },
      note: 'curator/stable train-drop + family-max age' },
    { label: 'O3 archetype + chainEB m=20 + fork proxy',
      opts: { spec: { features: [...ODDS_SPEC.features, 'archActive', 'archPassive', 'chainEB', 'forkProxy'], mCat: ODDS_M } },
      note: 'forkProxy gain is universe-construction leak (versioned pre-token excluded)' },
    { label: 'O3-diag fork proxy alone (leak check)',
      opts: { spec: { features: [...ODDS_SPEC.features, 'forkProxy'], mCat: ODDS_M } },
      note: 'diagnostic: isolates the leak; never admissible', barred: true },
    { label: 'O4 beta calibration (nested)', opts: { betaCal: true },
      note: 'ECE improves, WF must not worsen' },
    { label: 'BARRED missing listed-date (post-hoc)',
      opts: { spec: { features: [...ODDS_SPEC.features, 'missAge'], mCat: ODDS_M } },
      note: 'metadata missingness artifact; barred, not adopted', barred: true },
  ];
  const stepwise = [
    { label: baseStep.label, auc: baseStep.auc, brier: baseStep.brier, kept: false },
    { label: famStep.label, auc: famStep.auc, brier: famStep.brier, kept: famStep.kept },
    { ...finalStep, wf_brier: wfProd.brier },
    ...r19Odds.map(({ label, opts, note, barred }) => {
      const r = runCvGeneric(elig, famOf, opts).agg;
      const wf = wfOdds(elig, famOf, opts);
      const kept = !barred && r.auc >= main.agg.auc + 0.003 && r.brier <= main.agg.brier - 0.002
        && r.ece5 <= 0.030 && wf.brier <= wfProd.brier + 0.002;
      return { label, auc: r.auc, brier: r.brier, kept, ece5: r.ece5, wf_brier: wf.brier, note };
    }),
  ];
  const cureFull = fitCure(elig, elig.map((q) => (hasRecord(q) ? 1 : 0)), famOf);
  // Strict placebo: 200 label permutations threaded into the fit labels AND
  // the EB category prior inside every fold (3 repeats, locked lambda/m).
  const rng = mulberry32(SEED + 999983);
  const y0 = elig.map((p) => (hasRecord(p) ? 1 : 0));
  let aucSum = 0;
  let bssSum = 0;
  const nPerm = 200;
  for (let perm = 0; perm < nPerm; perm++) {
    const yPerm = shuffled(y0, rng);
    const res = runGroupedCv(elig, 3, famOf, ODDS_SPEC, yPerm);
    aucSum += res.agg.auc;
    bssSum += res.agg.bss;
  }
  const order = main.oof.map((s, i) => i).sort((a, b) => main.oof[a]! - main.oof[b]!);
  const quintiles = [];
  for (let q = 0; q < 5; q++) {
    const lo = Math.floor((q * order.length) / 5);
    const hi = Math.floor(((q + 1) * order.length) / 5);
    const idx = order.slice(lo, hi);
    quintiles.push({
      quintile: q + 1, n: idx.length,
      mean_pred: idx.reduce((s, i) => s + main.oof[i]!, 0) / idx.length,
      empirical_rate: idx.reduce((s, i) => s + main.labels[i]!, 0) / idx.length,
      n_pos: idx.reduce((s, i) => s + main.labels[i]!, 0),
    });
  }
  const pbar = meanOf(main.labels);
  return {
    weights: w, lambda: ODDS_LAMBDA, m: ODDS_M,
    n_odds: elig.length,
    n_tokened: elig.filter(hasRecord).length,
    n_pretoken: elig.filter((p) => !hasRecord(p)).length,
    cv: [{ label: 'Production grouped 5x10 CV (locked lambda/m)', ...main.agg }],
    slice758: slice.agg,
    placebo: { auc_mean: aucSum / nPerm, bss_mean: bssSum / nPerm, n_perm: nPerm },
    quintiles,
    null_brier: pbar * (1 - pbar),
    clamped_p12: 0, // filled by buildRadar from the board rows
    stepwise,
    features: ODDS_SPEC.features,
    wf: wfProd,
    naive: { auc: naive.auc, brier: naive.brier, ece5: naive.ece5 },
    medae: median(main.oof.map((v, i) => Math.abs(v - main.labels[i]!))),
    cure: {
      mu: cureFull.mu, sigma: cureFull.sigma,
      g365: sigmoid((Math.log1p(365) - cureFull.mu) / cureFull.sigma),
    },
  };
}

// ---------------------------------------------------------------- farm
export function chainCost(p: ProtocolRow): { gas: number; minutes: number; chain: string } {
  // Cheapest chain the protocol runs on. Ethereum is the expensive fallback.
  const eth = p.chains.some((c) => c.toLowerCase() === 'ethereum');
  const cheap = p.chains.find((c) => c.toLowerCase() !== 'ethereum');
  if (cheap) return { gas: 0.2, minutes: 3, chain: cheap };
  if (eth) return { gas: 8, minutes: 12, chain: 'Ethereum' };
  return { gas: 0.2, minutes: 3, chain: p.chains[0] ?? 'cheapest chain' };
}
export function categoryPlaybook(category: string): { action: string; minutes: number } {
  const table: Record<string, { action: string; minutes: number }> = {
    'Risk Curators': { action: 'Deposit into the curator vault and keep the receipt hash — vault shares are the airdrop ledger', minutes: 20 },
    'RWA': { action: 'Complete KYC (20-45 min, $0) first, then deposit into the tokenised-asset vault', minutes: 35 },
    'Onchain Capital Allocator': { action: 'Allocate into the fund vault and record the deposit transaction hash for the points program', minutes: 20 },
    'Yield': { action: 'Deposit into the highest-TVL yield vault and enable auto-compound if the points program rewards it', minutes: 15 },
    'Lending': { action: 'Supply the accepted collateral asset and borrow a small amount to register activity on both sides', minutes: 20 },
    'Dexs': { action: 'Provide liquidity in the deepest pool and hold the LP position through the snapshot window', minutes: 15 },
    'Derivatives': { action: 'Open a small hedged position on the perps market to register as an active trader', minutes: 20 },
    'Liquid Staking': { action: 'Stake through the liquid-staking contract and hold the receipt token', minutes: 10 },
    'Bridge': { action: 'Bridge a small amount through the canonical bridge and keep the receipt', minutes: 15 },
    'Staking Pool': { action: 'Stake into the pool and delegate to an active validator set', minutes: 10 },
  };
  return table[category] ?? { action: 'Use the protocol once a week — deposit, vote, or interact — and keep every receipt hash', minutes: 15 };
}
export function ageCadence(age: number | null): string {
  if (age === null) return 'biweekly for 60 days (listing date unknown)';
  if (age < 180) return 'weekly for 8-12 weeks';
  if (age < 540) return 'biweekly for 60-90 days';
  return 'monthly for 90-180 days';
}
export function farmEcon(p: ProtocolRow, implied: number, peerOdds: number, p12m: number, sBase: number): FarmEcon {
  // One engine everywhere (R12 §1C): deploy D = min($25k, 0.25% of TVL);
  // idle capital stays in T-bills (zero excess); g is the expected 1-cycle
  // gross return at a 20% drop share; Net after 4.5% hurdle + $300 labour.
  const deploy = Math.min(FARM.ticketUsd, FARM.capFrac * p.tvl_usd);
  const g = (peerOdds * sBase * implied) / p.tvl_usd;
  const net = deploy * (g - FARM.tbillRate) - FARM.labourUsd;
  const hr = (deploy * (g - FARM.tbillRate)) / FARM.labourHours;
  const sBe = ((FARM.tbillRate + FARM.labourUsd / deploy) * p.tvl_usd) / (peerOdds * implied);
  // Tiers v4.1: FAST-12M iff the 12m-odds stress net is positive; CYCLE+
  // iff the 1-cycle ever-odds net is positive; WATCH iff gross beats the
  // T-bill but net does not clear labour; else SKIP.
  const g12 = peerOdds > 0 ? g * (p12m / peerOdds) : 0;
  const net12 = deploy * (g12 - FARM.tbillRate) - FARM.labourUsd;
  const net2 = deploy * g - deploy * (Math.pow(1 + FARM.tbillRate, 2) - 1) - 2 * FARM.labourUsd;
  void net2;
  const verdict: FarmEcon['verdict'] =
    net12 > 0 ? 'FAST-12M' : net > 0 ? 'CYCLE+' : g > FARM.tbillRate ? 'WATCH' : 'SKIP';
  return {
    ticketUsd: FARM.ticketUsd, deployUsd: deploy, sBase, peerOdds, p12m,
    yDrop: g, eDepositorUsd: deploy * g, netUsd: net, usdPerHr: hr,
    sBreakeven: sBe, horizonYears: 1, verdict, tvlExitUsd: 2_000_000,
  };
}
export type DisplayVerdict = 'FAST-12M' | 'CYCLE+' | 'WATCH' | 'SKIP' | 'SKIP · TVL';
export function displayVerdict(tvlUsd: number, verdict: FarmEcon['verdict']): DisplayVerdict {
  if (verdict === 'SKIP' && tvlUsd >= 1_000_000_000) return 'SKIP · TVL';
  return verdict;
}
export function verdictReason(p: ProtocolRow, peerOdds: number, g: number, verdict: FarmEcon['verdict']): string | null {
  if (verdict === 'FAST-12M') return null;
  if (verdict === 'CYCLE+') {
    return `Cycle-positive at cross-sectional peer-tokened odds, but the strict 12-month-odds stress net is not positive — horizon risk is real; check the breakeven clock and stress line.`;
  }
  if (verdict === 'WATCH') {
    return `Beats the 4.5% T-bill on capital (gross ${(g * 100).toFixed(2)}%) but the 1-cycle net does not clear 12h labour at a capped ticket — watch, don't farm yet.`;
  }
  if (p.tvl_usd >= 1_000_000_000) {
    return `Diluted: ${fmtUsd(p.tvl_usd)} TVL spreads a 20% drop so thin that gross ${(g * 100).toFixed(2)}% cannot clear the 4.5% T-bill, whatever the odds.`;
  }
  return `Gross ${(g * 100).toFixed(2)}% at peer-tokened share ${(peerOdds * 100).toFixed(1)}% does not clear the 4.5% T-bill hurdle on capital alone.`;
}
export function farmSteps(p: ProtocolRow, implied: number, econ: FarmEcon, band: { p10: number; p25: number; p75: number; p90: number }, tierLabel: string): string[] {
  const age = ageDays(p);
  const cost = chainCost(p);
  const play = categoryPlaybook(p.category ?? 'Unknown');
  const ageText = age === null ? 'listing date unknown' : `${age}d old`;
  const lo80 = implied * band.p10;
  const hi80 = implied * band.p90;
  const p75 = implied * band.p75;
  const idle = FARM.ticketUsd - econ.deployUsd;
  const step = (text: string, costUsd: number, time: string): string =>
    `${text} Cost: $${costUsd.toFixed(2)}. Time: ${time}.`;
  const steps: string[] = [];
  steps.push(step(
    `Confirm ${p.name} still records no token (no mcap, no Gecko id, no symbol) and note its ${tierLabel} cohort: ${p.category ?? 'Unknown'}, ${p.chains.length} chain(s), ${ageText}. A token appearing before you deposit voids this plan`,
    0, '10 min'));
  steps.push(step(
    `Size the ticket at ${fmtUsd(econ.deployUsd)} — min($25k, 0.25% of ${fmtUsd(p.tvl_usd)} TVL)${idle > 0 ? `; keep the idle ${fmtUsd(idle)} in T-bills` : ''} — split into 2 tranches on the cheapest chain (${cost.chain}) so one deposit never dominates the pool`,
    cost.gas, `${cost.minutes} min`));
  steps.push(step(
    `${play.action} on ${cost.chain}. This is the category-native action for ${p.category ?? 'Unknown'} — generic deposits earn fewer points than the native path`,
    cost.gas, `${play.minutes} min`));
  steps.push(step(
    `Audit carry: expected gross is ${(econ.yDrop * 100).toFixed(2)}% over a 1-year cycle at a ${Math.round(econ.sBase * 100)}% drop share (${fmtUsd(econ.eDepositorUsd)} on the ticket); 1-cycle net after the 4.5% T-bill and $300 labour is ${econ.netUsd < 0 ? '-' : ''}${fmtUsd(Math.abs(econ.netUsd))}, an implied $${econ.usdPerHr.toFixed(0)}/hr against a $25/hr reservation wage`,
    0, '15 min'));
  steps.push(step(
    `Maintain for 1 year on a ${ageCadence(age)} cadence inside the $300 labour budget (12 hrs @ $25/hr); log TVL, 7d and any token announcement each check`,
    0, ageCadence(age)));
  steps.push(step(
    `Watch TVL dilution: gross yield falls as TVL rises; the break-even drop share today is ${(econ.sBreakeven * 100).toFixed(1)}% against the assumed ${Math.round(econ.sBase * 100)}% — if TVL growth pushes break-even well past that, halve the position or stop adding`,
    0, '10 min/week'));
  steps.push(step(
    `Hard exit: withdraw everything if 7d falls to -35% or below, if TVL drops under $2M, or if no token announcement arrives within 1 year — do not average down into a dead farm`,
    cost.gas, '10 min'));
  steps.push(step(
    `At TGE, benchmark the launch MCap against the model 80% band ${fmtUsd(lo80)}-${fmtUsd(hi80)}; scale out above the 75th percentile ${fmtUsd(p75)} and keep at most 25% for a second listing wave`,
    cost.gas, '20 min'));
  return steps;
}

// ---------------------------------------------------------------- bootstrap
export interface ScoredCand { p: ProtocolRow; tier: 'WATCHLIST' | 'OFF-LIST' | 'EARLY'; implied: number; pToken: number; ev: number }
export function scoreCandidates(
  cands: { p: ProtocolRow; tier: 'WATCHLIST' | 'OFF-LIST' | 'EARLY' }[],
  vFit: ModelFit, oFit: OddsFit, oW: number[], famOf: Map<string, number>,
): ScoredCand[] {
  return cands.map(({ p, tier }) => {
    const implied = impliedValue(p, vFit);
    const pToken = peerOdds(p, oFit, oW, famOf);
    return { p, tier, implied, pToken, ev: implied * pToken };
  });
}
export function selectBoard(scored: ScoredCand[], needEarly: number): ScoredCand[] {
  const wl = scored.filter((s) => s.tier === 'WATCHLIST');
  const off = scored.filter((s) => s.tier === 'OFF-LIST');
  // By EV: rank by expected value (implied x peer odds) desc.
  const early = scored.filter((s) => s.tier === 'EARLY').sort((a, b) => b.ev - a.ev || (a.p.slug < b.p.slug ? -1 : 1));
  const board = [...wl, ...off, ...early.slice(0, needEarly)];
  board.sort((a, b) => b.ev - a.ev || (a.p.slug < b.p.slug ? -1 : 1));
  return board;
}
export function bootstrapRanges(
  cands: { p: ProtocolRow; tier: 'WATCHLIST' | 'OFF-LIST' | 'EARLY' }[],
  fitPeers: ProtocolRow[], prots: ProtocolRow[], needEarly: number,
  pointRank: Map<string, number>, famOf: Map<string, number>,
): Map<string, RankRange> {
  const rng = mulberry32(SEED);
  const ranks = new Map<string, number[]>();
  for (const slug of pointRank.keys()) ranks.set(slug, []);
  for (let b = 0; b < 300; b++) {
    const bootV = resample(fitPeers, rng);
    const fV = fitModel(bootV.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0));
    const bootO = resample(oddsEligible(prots), rng);
    const { fit: fO, w: wO } = fitOdds(bootO, undefined, famOf);
    const scored = scoreCandidates(cands, fV, fO, wO, famOf);
    const drawBoard = selectBoard(scored, needEarly);
    const pos = new Map(drawBoard.map((s, i) => [s.p.slug, i + 1]));
    for (const [slug, arr] of ranks) arr.push(pos.get(slug) ?? 201);
  }
  const out = new Map<string, RankRange>();
  for (const [slug, arr] of ranks) {
    const s = [...arr].sort((a, b) => a - b);
    const pr = pointRank.get(slug)!;
    const lo = Math.min(s[14]!, pr);
    const hi = Math.max(s[284]!, pr);
    out.set(slug, { lo, hi, tier: hi - lo <= 35 ? 'Stable' : 'Wide' });
  }
  return out;
}

// ---------------------------------------------------------------- build
export interface BuildResult { data: RadarData; board: BoardRow[]; sBase: number }
export function buildRadar(prots: ProtocolRow[], watchlist: string[]): BuildResult {
  const wlSet = new Set(watchlist);
  const fitPeers = prots.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0);
  const valueFit = fitModel(fitPeers);
  const valueAudit = auditModel(fitPeers, prots);
  const elig = oddsEligible(prots);
  const famOf = familyCounts(prots);
  const { fit: oddsFit, w: oddsW } = fitOdds(elig, undefined, famOf);
  const oddsAudit = auditOdds(prots);
  const cureModel = fitCure(elig, elig.map((q) => (hasRecord(q) ? 1 : 0)), famOf);
  const tokenizedRoots = new Set(prots.filter(hasRecord).map((p) => rootOf(p.name)));
  const wlProts = prots.filter((p) => wlSet.has(p.slug));
  const aboveFloor = prots.filter((p) => isPreToken(p) && !wlSet.has(p.slug) && p.tvl_usd >= 50_000_000);
  const keptOff: ProtocolRow[] = [];
  const droppedOff: { p: ProtocolRow; reason: string }[] = [];
  let aboveCexVer = 0;
  for (const p of aboveFloor) {
    // Mirror the reference accounting: CEX / versioned names are counted in
    // above_cexver, not in dropped_off.
    if (p.category === 'CEX' || VERSIONED_RE.test(p.name)) { aboveCexVer++; continue; }
    const r = exclusionReason(p, tokenizedRoots);
    if (r) droppedOff.push({ p, reason: r });
    else keptOff.push(p);
  }
  const belowFloor = prots.filter((p) => isPreToken(p) && !wlSet.has(p.slug) && p.tvl_usd < 50_000_000);
  const earlyElig: ProtocolRow[] = [];
  const earlyDropped: { p: ProtocolRow; reason: string }[] = [];
  for (const p of belowFloor) {
    const r = exclusionReason(p, tokenizedRoots);
    if (r) earlyDropped.push({ p, reason: r });
    else earlyElig.push(p);
  }
  const K = keptOff.length;
  const needEarly = 160 - K;
  const cands: { p: ProtocolRow; tier: 'WATCHLIST' | 'OFF-LIST' | 'EARLY' }[] = [
    ...wlProts.map((p) => ({ p, tier: 'WATCHLIST' as const })),
    ...keptOff.map((p) => ({ p, tier: 'OFF-LIST' as const })),
    ...earlyElig.map((p) => ({ p, tier: 'EARLY' as const })),
  ];
  const scored = scoreCandidates(cands, valueFit, oddsFit, oddsW, famOf);
  const boardScored = selectBoard(scored, needEarly);
  const sBase = FARM.sBase;
  const counts = { fast12: 0, cycleplus: 0, watch: 0, skip: 0, netPositive: 0 };
  for (const sc of boardScored) {
    const e = farmEcon(sc.p, sc.implied, sc.pToken, peerOdds12m(sc.p, oddsFit, oddsW, famOf), sBase);
    if (e.verdict === 'FAST-12M') counts.fast12++;
    else if (e.verdict === 'CYCLE+') counts.cycleplus++;
    else if (e.verdict === 'WATCH') counts.watch++;
    else counts.skip++;
    if (e.netUsd > 0) counts.netPositive++;
  }
  const band = valueAudit.loo_band;
  const tvlSorted = [...prots].sort((a, b) => b.tvl_usd - a.tvl_usd);
  const tvlRank = new Map(tvlSorted.map((p, i) => [p.slug, i + 1]));
  const wlRank = new Map<string, number>();
  [...boardScored]
    .filter((s) => s.tier === 'WATCHLIST')
    .sort((a, b) => b.ev - a.ev || (a.p.slug < b.p.slug ? -1 : 1))
    .forEach((s, i) => wlRank.set(s.p.slug, i + 1));
  const pointRank = new Map(boardScored.map((s, i) => [s.p.slug, i + 1]));
  const ranges = bootstrapRanges(cands, fitPeers, prots, needEarly, pointRank, famOf);
  const rows: RadarRow[] = boardScored.map((sc, i) => {
    const p = sc.p;
    const p12m = peerOdds12m(p, oddsFit, oddsW, famOf);
    const pRaw = oddsRaw(p, oddsFit, oddsW, famOf);
    const econ = farmEcon(p, sc.implied, sc.pToken, p12m, sBase);
    const range = ranges.get(p.slug)!;
    const parts = valueParts(p, valueFit);
    // Category-first nearest live peers: same category inside the symmetric
    // 1/6x-6x TVL band first (nearest log-TVL), then cross-category backfill.
    const lnT = Math.log(p.tvl_usd);
    const peerCand = fitPeers.map((q) => ({ q, d: Math.abs(Math.log(q.tvl_usd) - lnT) }));
    const sameCat = peerCand
      .filter(({ q, d }) => (q.category ?? 'Unknown') === (p.category ?? 'Unknown') && d <= Math.log(6))
      .sort((a, b) => a.d - b.d);
    const crossCat = peerCand
      .filter(({ q }) => (q.category ?? 'Unknown') !== (p.category ?? 'Unknown'))
      .sort((a, b) => a.d - b.d);
    const chosen = [
      ...sameCat.slice(0, 3).map((c) => ({ ...c, cross: false })),
      ...crossCat.slice(0, Math.max(0, 3 - sameCat.length)).map((c) => ({ ...c, cross: true })),
    ].slice(0, 3);
    const livePeers: LivePeer[] = chosen.map(({ q, cross }) => {
      const imp = impliedValue(q, valueFit);
      return {
        slug: q.slug, name: q.name, category: q.category ?? 'Unknown',
        tvl_usd: q.tvl_usd, mcap_usd: q.mcap_usd!,
        implied_usd: imp, miss_pct: ((imp - q.mcap_usd!) / q.mcap_usd!) * 100,
        ratio: q.mcap_usd! / imp, cross_cat: cross,
      };
    });
    const ev = Math.max(1, Math.round(sc.ev));
    const row: RadarRow = {
      rank: i + 1, slug: p.slug, name: p.name, category: p.category ?? 'Unknown',
      chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d,
      age_days: ageDays(p), mcap_usd: null,
      implied_value_usd: ev, if_launched_usd: sc.implied,
      peer_odds: sc.pToken, p_12m: p12m, p_raw: pRaw, ev_usd: ev,
      display_verdict: displayVerdict(p.tvl_usd, econ.verdict),
      verdict_reason: verdictReason(p, sc.pToken, econ.yDrop, econ.verdict),
      model: {
        base_usd: parts.base, delta: parts.delta, m7d: parts.m7d, mage: parts.mage,
        alpha: valueFit.alpha, beta: valueFit.beta, k: valueFit.k,
        loo_med_ape: valueAudit.loo_med_ape,
      },
      rank_lo: range.lo, rank_hi: range.hi, rank_tier: range.tier,
      tier: sc.tier, watchlist_rank: wlRank.get(p.slug) ?? null,
      farm_steps: farmSteps(p, sc.implied, econ, band, sc.tier === 'WATCHLIST' ? 'WATCHLIST' : sc.tier === 'OFF-LIST' ? 'OFF-LIST' : 'EARLY'),
      econ, live_peers: livePeers, tvl_rank: tvlRank.get(p.slug)!,
      ...(() => {
        const c = cureParts(cureModel, p, famOf);
        return { cure_pi: c.pi, cond_ever: c.condEver, cond_12m: c.cond12m };
      })(),
    };
    return row;
  });
  // Live-token rows (144 with mcap !== null) for the Live Comps tab.
  const live: BoardRow[] = prots
    .filter((p) => p.mcap_usd !== null)
    .sort((a, b) => b.mcap_usd! - a.mcap_usd!)
    .map((p, i) => {
      const implied = impliedValue(p, valueFit);
      const pToken = peerOdds(p, oddsFit, oddsW, famOf);
      const p12m = peerOdds12m(p, oddsFit, oddsW, famOf);
      const pRaw = oddsRaw(p, oddsFit, oddsW, famOf);
      const econ = farmEcon(p, implied, pToken, p12m, sBase);
      const parts = valueParts(p, valueFit);
      const ev = Math.max(1, Math.round(implied * pToken));
      return {
        rank: i + 1, slug: p.slug, name: p.name, category: p.category ?? 'Unknown',
        chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d,
        age_days: ageDays(p), mcap_usd: p.mcap_usd,
        implied_value_usd: ev, if_launched_usd: implied,
        peer_odds: pToken, p_12m: p12m, p_raw: pRaw, ev_usd: ev,
        display_verdict: displayVerdict(p.tvl_usd, econ.verdict),
        verdict_reason: verdictReason(p, pToken, econ.yDrop, econ.verdict),
        model: {
          base_usd: parts.base, delta: parts.delta, m7d: parts.m7d, mage: parts.mage,
          alpha: valueFit.alpha, beta: valueFit.beta, k: valueFit.k,
          loo_med_ape: valueAudit.loo_med_ape,
        },
        rank_lo: 0, rank_hi: 0, rank_tier: 'Wide' as const,
        tier: 'EARLY' as const, watchlist_rank: null,
        farm_steps: farmSteps(p, implied, econ, band, 'LIVE'),
        econ,
      };
    });
  const widths = rows.map((r) => r.rank_hi - r.rank_lo);
  const top20Widths = widths.slice(0, 20);
  const priced = prots.filter((p) => p.mcap_usd !== null).length;
  const symbolOnly = prots.filter((p) => p.mcap_usd === null && p.symbol !== null && p.gecko_id === null).length;
  const geckoSymbol = prots.filter((p) => p.mcap_usd === null && p.symbol !== null && p.gecko_id !== null).length;
  const preToken = prots.filter(isPreToken).length;
  // Full 758 ledger: every protocol lands in exactly one bucket.
  const boardSlugs = new Set(rows.map((r) => r.slug));
  const ledgerOf = (p: ProtocolRow): [string, string] => {
    if (boardSlugs.has(p.slug)) {
      const row = rows.find((r) => r.slug === p.slug)!;
      return ['Board', `${row.tier.toLowerCase()} #${row.rank} EV`];
    }
    if (p.mcap_usd !== null && p.mcap_usd > 0) return ['Priced', 'value-fit peer'];
    if (p.mcap_usd !== null) return ['Priced excluded', 'mcap \u2264 0, no log fit'];
    if (hasRecord(p)) return ['Unpriced record', p.gecko_id !== null ? 'gecko+symbol, no mcap' : 'symbol only, no mcap'];
    const r = exclusionReason(p, tokenizedRoots);
    if (r) return ['Excluded', r];
    return ['Eligible unselected', 'below board cut'];
  };
  const ledger: RadarData['ledger'] = [...prots]
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1))
    .map((p) => {
      const [bucket, reason] = ledgerOf(p);
      return [p.name, p.category ?? 'Unknown', p.tvl_usd, bucket, reason];
    });
  const bucketCount = (b: string) => ledger.filter((l) => l[3] === b).length;
  const exclReasonCount = (prefix: string) =>
    ledger.filter((l) => l[3] === 'Excluded' && l[4].startsWith(prefix)).length;
  const neverRankedTop = prots
    .filter((p) => !boardSlugs.has(p.slug) && EXCLUDED_CATS.has(p.category ?? ''))
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .slice(0, 6)
    .map((p) => ({ name: p.name, category: p.category ?? 'Unknown', tvl_usd: p.tvl_usd }));
  const accounting: ModelAudit['accounting'] = {
    total: prots.length, priced, symbol_only: symbolOnly, gecko_symbol: geckoSymbol, pre_token: preToken,
    watchlist: wlProts.length, off_list: K, dropped_off: droppedOff.length,
    above_cexver: aboveCexVer, early_sel: needEarly,
    early_unselected: earlyElig.length - needEarly, early_dropped: earlyDropped.length,
    board: bucketCount('Board'),
    priced_fit: bucketCount('Priced'),
    priced_excluded: bucketCount('Priced excluded'),
    unpriced_record: bucketCount('Unpriced record'),
    pretoken_excluded: bucketCount('Excluded'),
    excluded_category: exclReasonCount('category'),
    excluded_versioned: exclReasonCount('versioned'),
    excluded_sibling: exclReasonCount('sibling'),
    excluded_name: exclReasonCount('custody'),
    never_ranked_top: neverRankedTop,
    checksum: (() => {
      const buckets = new Map<string, string[]>();
      for (const q of prots) {
        const b = boardSlugs.has(q.slug) ? 'Board'
          : q.mcap_usd !== null && q.mcap_usd > 0 ? 'Priced fit'
          : q.mcap_usd !== null ? 'Priced excluded mcap<=0'
          : hasRecord(q) ? 'Unpriced record'
          : exclusionReason(q, tokenizedRoots) ? 'Excluded pretoken'
          : 'Eligible unselected';
        (buckets.get(b) ?? buckets.set(b, []).get(b)!).push(q.slug);
      }
      const canon = [...buckets.keys()].sort()
        .map((b) => `${b}:${buckets.get(b)!.slice().sort().join(',')}`).join('\n');
      return createHash('sha256').update(canon).digest('hex');
    })(),
    segments: {
      curator_board: rows.filter((r) => CURATOR_CATS.has(r.category)).length,
      curator_elig: elig.filter((q) => CURATOR_CATS.has(q.category ?? '')).length,
      stable_core_board: rows.filter((r) => STABLE_CORE_CATS.has(r.category)).length,
      chain_board: rows.filter((r) => r.category === 'Chain').length,
      watchlist_exceptions: wlProts
        .filter((q) => exclusionReason(q, tokenizedRoots) !== null)
        .map((q) => `${q.name} (${q.category ?? 'Unknown'})`).sort(),
    },
  };
  const audit: ModelAudit = {
    value: {
      ...valueAudit,
      n_excluded: prots.filter((p) => p.mcap_usd !== null && p.mcap_usd <= 0).length,
      excluded_slugs: prots.filter((p) => p.mcap_usd !== null && p.mcap_usd <= 0).map((p) => p.slug).sort(),
    },
    odds: { ...oddsAudit, clamped_p12: rows.filter((r) => { const raw = peerOdds12mRaw(prots.find((q) => q.slug === r.slug)!, oddsFit, oddsW, famOf); return raw < 0 || raw > 1; }).length },
    bootstrap: {
      b: 300, seed: SEED,
      top20_median_width: median(top20Widths),
      all_median_width: median(widths),
      max_width: Math.max(...widths),
      wide_count: widths.filter((w) => w > 35).length,
    },
    farm: (() => {
      // Max 12m-odds gross across the board (stress ceiling disclosure).
      let maxG = 0;
      for (const r of rows) {
        const e = farmEcon(prots.find((q) => q.slug === r.slug)!, r.if_launched_usd, r.p_12m, r.p_12m, sBase);
        if (e.yDrop > maxG) maxG = e.yDrop;
      }
      return {
        s_base: sBase, ticket_usd: FARM.ticketUsd,
        fast12: counts.fast12, cycleplus: counts.cycleplus,
        watch: counts.watch, skip: counts.skip,
        skip_tvl: rows.filter((r) => r.display_verdict === 'SKIP · TVL').length,
        net_positive: counts.netPositive, stress_max_g: maxG,
      };
    })(),
    accounting,
    exclusions: {
      excluded_categories: [...EXCLUDED_CATS].sort(),
      sibling_rejected: 'Sibling-token / watchlist flags | BARRED | They read the label or the list construction. Structural log family size (names only, no token status) passed the grouped gate and is used instead.',
    },
  };
  const data: RadarData = {
    model_version: MODEL_VERSION,
    model: valueFit,
    odds_fit: oddsFit,
    audit,
    rows,
    live,
    accounting,
    ledger,
  };
  return { data, board: rows, sBase };
}

export function boardIssue(board: BoardRow[], watchlist: string[]): string | null {
  if (board.length < 100 || board.length > 4000) return `board has ${board.length} rows, need 100-4000`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `ranks are not exactly 1..${board.length}`;
  for (let i = 1; i < board.length; i++) {
    if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) {
      return `row ${i + 1} outranks row ${i} on implied value (EV)`;
    }
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  const wl = new Set(watchlist);
  const covered = board.filter((r) => wl.has(r.slug)).length;
  if (covered !== watchlist.length) return `watchlist coverage ${covered}/${watchlist.length}`;
  const nonWl = board.length - covered;
  if (nonWl < 60) return `only ${nonWl} rows outside the watchlist, need at least 60`;
  for (const r of board) {
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 1e14) {
      return `${r.slug} has implied value ${r.implied_value_usd}`;
    }
    if (r.peer_odds < 0 || r.peer_odds > 1) return `${r.slug} has peer odds ${r.peer_odds} outside [0, 1]`;
    if (r.p_12m < 0 || r.p_12m > 1) return `${r.slug} has p_12m ${r.p_12m} outside [0, 1]`;
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps, need 3-12`;
    for (const s of r.farm_steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `${r.slug} farm step of ${t.length} chars, need 20-600`;
      if (!t.includes('Cost:') || !t.includes('$') || !t.includes('Time:')) return `${r.slug} farm step missing Cost/Time`;
    }
  }
  return null;
}

// ---------------------------------------------------------------- data script
export function dataScript(data: RadarData, boardSha8: string): string {
  const withSha = { ...data, board_sha8: boardSha8 };
  return `window.TOKEN_RADAR = ${stringifyJSON(withSha)};\n`;
}
