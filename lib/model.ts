// Token Radar v3.3 — "radar-3.3-cover" (locked model of v3.2, cover iteration
// from Gemini R8, verified W1-W8, 2026-12-11, Neon Tinggi).
//   v3.3 changes (cover only, model parameters UNCHANGED): fold hash aligned
//   to the Python reference (SHA-256, so UI odds metrics now match Python
//   exactly: AUC 0.740 / Brier 0.2056 / BSS +17.0%); verdict-reason branch
//   order aligned to the dashboard skipReason (drop-yield first); cover
//   hierarchy fixed (telemetry strip visible, single top action, dossier
//   defaults to the top farm pick, table starts at #1 global).
//
// Ranking (DUAL-TRACK, reversal of the R5 EV-primary decision — see note below):
//   View 1 (primary, board.json order): If-Launched Implied Value desc.
//   implied = exp(alpha + beta * ln TVL) * exp(clamp(delta_cat_EB, +-0.45)) * M7d * Mage
//   alpha = 6.9646, beta = 0.5223 (full-128 OLS fit; D7 CleanComps REJECTED).
//   View 2 ("Best Farmable Now") is a client-side resort by farm net yield —
//   it does not change board.json. EV = implied x p_token is a secondary
//   column, never the ranking key.
//   REVERSAL NOTE (honest): R5 chose EV ranking because 10/10 top-10 entries
//   rank by EV. R7 reverses that to if-launched on optics (mega-caps back on
//   top) after ONE data point — v3.1 (0.865) scored below v1 (0.893), a gap
//   inside noise (intervals overlap fully). The reversal is a hypothesis, NOT
//   proof that EV ranking loses. The cover must say so in one sentence and
//   point at where EV lives (column + View 2).
//   LOO MedAPE 84.29%, value 5-fold 3/5 vs starter. Empirical residual bands
//   (LOO, ln(actual/pred)): 50% band factor 13.83x, 80% band factor 121.69x —
//   wide, shown honestly; the model ranks, it does not price precisely.
// Odds (D2): y = 1 iff the protocol has ANY token record (mcap OR gecko_id OR
//   symbol), 416/758. L2 logistic lambda = 2.0, 5 features, fitted deterministically
//   in this file (Newton-Raphson, same optimum as the Python reference):
//   age z(ln(max(age,1)/365.25)), category EB m=10 logit-centred, TVL z(ln TVL),
//   chains z(ln(1+chains)), 7d = clip(change_7d, -20%, +20%) standardised
//   (missing -> 0%). Null age -> fold median, NO null indicator.
//   p_token = clamp(sigmoid(eta), 0.08, 0.88). Verified (Python, 5-fold, SHA folds):
//   AUC 0.740, Brier 0.2056, BSS +17.0%, ECE5 0.017. 7d coefficient is NEGATIVE
//   (-0.278): 7d is a regime correction, NOT a momentum signal.
// p_12m (D5): from the UNCLAMPED logistic curve,
//   p_12m = (P_raw(age+365) - P_raw(age)) / (1 - P_raw(age)), non-age features
//   fixed. NOT capped to p_token; rows with p_12m > p_token are young cohorts.
// Filter (D3+D4, unified): EXCLUDED_CATS + versioned-name + sibling-root +
//   NAME_BAD rules apply to off-list AND early. Watchlist 40/40 NEVER dropped.
//   Board 200 = 40 watchlist + K=18 off-list + 142 early.
// Farm (D1, corrected pro-rata): D = $25,000, s_base = 20% (deterministic
//   fallback 18% ONLY if FARM NOW > 35), T-bill 4.5% ($1,125/yr), labour
//   $300/yr (12 hrs @ $25/hr), H = 1.0 (1.5 if age >= 1000d; null age -> 1.0).
//   y_drop = p * s * implied / ((TVL + D) * H). net_usd = D * (y_drop - 0.0570).
//   usd_per_hr = (E_depositor - 1125) / 12.
//   s_breakeven = 0.0570 * (TVL + D) * H / (p * implied).
//   Tier: FARM NOW iff y_drop >= 5.70% AND p >= 0.30 AND 7d > -35% AND TVL >= $2M;
//   MARGINAL iff y_drop >= 1.20% AND p >= 0.25 AND 7d > -35%; else SKIP.
//   Counts at s=20% are 15/109/76 (G7 band [10,35]/[100,160]/[20,80]).
//   Display relabel (R-B, v3.2): SKIP rows with TVL >= $500M, p >= 0.25 and
//   7d > -35% display as CROWDED (exactly 2 rows: Veda, USDD); raw counts
//   and all farm math are unchanged — only the label + reason shown change.
// Bootstrap (V6/V7): joint refit of value + odds, B=300, seed 20261114,
//   rank [P5,P95] + width per row. Top-20 median width 20, all-200 median 59.
// Barred as features (leakage): gecko_id, symbol, mcap, listed_at-null flag,
//   off-list flag, sibling/family-token flag (D6: tested, REJECTED — an existing
//   family token lowers odds of a new independent token and rewards duplicates).
//
// Determinism: seed 20261114, sorted JSON keys, fixed float precision, no
// build timestamps, no Math.random / Date. Two runs must be byte-identical.

import { createHash } from 'node:crypto';

export const MODEL_VERSION = 'radar-3.3-cover';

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
  deltas: Record<string, number>;
  n: number;
}

export interface OddsFit {
  p0: number;
  cat: Record<string, [number, number]>; // [with record, without record]
  medAgeDays: number;
  muTvl: number; sdTvl: number;
  muCh: number; sdCh: number;
  muAge: number; sdAge: number;
  mu7d: number; sd7d: number;
}

export interface FarmEcon {
  ticketUsd: number;
  sBase: number;
  peerOdds: number;
  p12m: number;
  yDrop: number;
  eDepositorUsd: number;
  netUsd: number;
  usdPerHr: number;
  sBreakeven: number;
  horizonYears: number;
  verdict: 'FARM NOW' | 'MARGINAL' | 'SKIP';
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
  // implied_value_usd IS the ranking key: View 1 = if-launched implied value
  // (Market Size Rank). The kit gate requires implied_value_usd non-increasing
  // with rank, so EV lives in ev_usd (secondary column), never in implied_value_usd.
  implied_value_usd: number;
  if_launched_usd: number;
  peer_odds: number;
  p_12m: number;
  p_raw: number;
  ev_usd: number;
  // Display tier (R-B honest relabel, corrected spec): CROWDED only when the
  // farm verdict is SKIP but peer odds already clear the 25% floor and TVL is
  // Mega (>= $500M) — i.e. dilution alone blocks the farm. verdict_reason is
  // the deterministic reason shown in the same row (never a bare SKIP/CROWDED).
  display_verdict: 'FARM NOW' | 'MARGINAL' | 'SKIP' | 'CROWDED';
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

export interface LivePeer { slug: string; name: string; category: string; tvl_usd: number; mcap_usd: number; implied_usd: number; miss_pct: number }

export interface RadarRow extends BoardRow {
  live_peers: LivePeer[];
  tvl_rank: number;
}

export interface ModelAudit {
  value: {
    alpha: number; beta: number; k: number; median_7d: number; median_age_days: number;
    loo_med_ape: number; loo_mean_ape: number; factor_error: number;
    n_fit: number; n_excluded: number; starter_loo_med_ape: number;
    starter_factor_error: number; cat_median_loo_med_ape: number;
    loo_band: { p10: number; p25: number; p75: number; p90: number };
    excluded_slugs: string[];
    stepwise: { label: string; loo_med_ape: number }[];
    walk_forward: { n: number; locked: number; starter: number };
    cv5: { wins: number; folds: { fold: number; locked: number; starter: number; win: boolean }[] };
  };
  odds: {
    weights: number[];
    cv: { label: string; auc: number; brier: number; bss: number; ece5: number }[];
    stepwise: { label: string; auc: number; brier: number; bss: number; ece5: number }[];
    quintiles: { quintile: number; n: number; mean_pred: number; empirical_rate: number; n_pos: number }[];
    null_brier: number;
  };
  bootstrap: { b: number; seed: number; top20_median_width: number; all_median_width: number; max_width: number; wide_count: number };
  farm: { s_base: number; ticket_usd: number; farm_now: number; marginal: number; skip: number; crowded: number };
  accounting: {
    total: number; priced: number; symbol_only: number; gecko_symbol: number; pre_token: number;
    watchlist: number; off_list: number; dropped_off: number; above_cexver: number;
    early_sel: number; early_unselected: number; early_dropped: number;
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

const NAME_BAD = [
  'wrapped', 'bridged', 'bridge', 'custody', 'binance', 'coinbase', 'okx',
  'bybit', 'bitget', 'kraken', 'robinhood', 'paypal', 'tether', 'circle',
];
const VERSIONED_RE = /\s(v\d+|v\d+\.\d+|\d{4}|alpha|beta|testnet|mainnet|classic|legacy|deprecated|old|new)$/i;

export const FARM = {
  ticketUsd: 25000,
  sBase: 0.20,
  sFallback: 0.18,
  tbillRate: 0.045,
  labourUsd: 300,
  labourHours: 12,
  hurdle: 0.0570,
  marginal: 0.0120,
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
  return { alpha, beta, k, median7d: median(g7), medianAge: median(ages), deltas, n: peers.length };
}
export interface ValuePredOpts { useCat: boolean; useM7d: boolean; useMage: boolean; clip7: boolean }
export const LOCKED_VALUE_OPTS: ValuePredOpts = { useCat: true, useM7d: true, useMage: true, clip7: true };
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
  return Math.max(1, Math.round(Math.exp(fit.alpha + fit.beta * Math.log(p.tvl_usd)) * Math.exp(d) * m7d * mage));
}
export function impliedValue(p: ProtocolRow, fit: ModelFit): number {
  return valuePred(p, fit, LOCKED_VALUE_OPTS);
}
export function valueParts(p: ProtocolRow, fit: ModelFit): { base: number; delta: number; m7d: number; mage: number } {
  const age = ageDays(p);
  const base = Math.exp(fit.alpha + fit.beta * Math.log(p.tvl_usd));
  const delta = fit.deltas[p.category ?? 'Unknown'] ?? 0;
  let m7d = 1;
  if (p.change_7d !== null) {
    const c7 = clamp(p.change_7d, -20, 20);
    m7d = 1 + 0.12 * clamp((c7 - fit.median7d) / 30, -1, 1);
  }
  let mage = 1;
  if (age !== null && Math.log1p(fit.medianAge) !== 0) {
    mage = 1 + 0.10 * clamp((Math.log1p(age) - Math.log1p(fit.medianAge)) / Math.log1p(fit.medianAge), -1, 1);
  }
  return { base, delta, m7d, mage };
}
export function starterPred(p: ProtocolRow): number {
  const age = ageDays(p) ?? 365;
  const g = clamp(p.change_7d ?? 0, -60, 120);
  return Math.max(1, Math.round(p.tvl_usd * 0.25 * (1 + (g / 100) * 0.5) * (0.6 + (Math.min(Math.max(age, 0), 1095) / 1095) * 0.4)));
}
function looErrors(peers: ProtocolRow[], opts: ValuePredOpts, target?: (p: ProtocolRow) => number): { errs: number[]; res: number[] } {
  const errs: number[] = [];
  const res: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const held = peers[i]!;
    const tr = peers.filter((_, j) => j !== i);
    const f = fitModel(tr);
    const pred = valuePred(held, f, opts);
    const actual = target ? target(held) : held.mcap_usd!;
    errs.push(Math.abs(pred - actual) / actual);
    res.push(Math.log(actual / pred));
  }
  return { errs, res };
}
export function auditModel(peers: ProtocolRow[]): ModelAudit['value'] {
  const fit = fitModel(peers);
  const { errs, res } = looErrors(peers, LOCKED_VALUE_OPTS);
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
  // Stepwise: TVL only -> +category -> locked (all terms). Placebo: shuffled mcap.
  const specs: { label: string; opts: ValuePredOpts }[] = [
    { label: 'TVL only', opts: { useCat: false, useM7d: false, useMage: false, clip7: true } },
    { label: 'TVL + category', opts: { useCat: true, useM7d: false, useMage: false, clip7: true } },
    { label: 'Locked (TVL + category + 7d + age)', opts: LOCKED_VALUE_OPTS },
  ];
  const stepwise = specs.map(({ label, opts }) => ({
    label,
    loo_med_ape: median(looErrors(peers, opts).errs),
  }));
  const rng = mulberry32(SEED);
  const shuffledMcap = shuffled(peers.map((p) => p.mcap_usd!), rng);
  const placeboPeers = peers.map((p, i) => ({ ...p, mcap_usd: shuffledMcap[i]! }));
  stepwise.push({ label: 'Placebo (shuffled mcap)', loo_med_ape: median(looErrors(placeboPeers, LOCKED_VALUE_OPTS).errs) });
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
    n_fit: peers.length, n_excluded: 16,
    starter_loo_med_ape: median(sErr),
    starter_factor_error: median(sResLog.map((r) => Math.exp(Math.abs(r)))),
    cat_median_loo_med_ape: median(catErrs),
    loo_band: looBand,
    excluded_slugs: [],
    stepwise,
    walk_forward: { n: teW.length, locked: wfLocked, starter: wfStarter },
    cv5: { wins, folds: foldRows },
  };
}

// ---------------------------------------------------------------- odds model
// Target y = 1 iff ANY token record (mcap OR gecko_id OR symbol). Population
// standard deviations (numpy std, ddof=0) to match the Python reference.
export const ODDS_COLS = ['age', 'cat', 'tvl', 'ch', '7d'] as const;
export type OddsCol = (typeof ODDS_COLS)[number];

export function c7feat(p: ProtocolRow): number {
  if (p.change_7d === null) return 0;
  return clamp(p.change_7d, -20, 20);
}
function popSd(xs: number[]): number {
  const mu = xs.reduce((s, v) => s + v, 0) / xs.length;
  const v = xs.reduce((s, x) => s + (x - mu) ** 2, 0) / xs.length;
  return Math.sqrt(v) || 1;
}
export function oddsFitParams(rows: ProtocolRow[]): OddsFit {
  const cat: Record<string, [number, number]> = {};
  for (const p of rows) {
    const c = p.category ?? 'Unknown';
    cat[c] ??= [0, 0];
    cat[c]![hasRecord(p) ? 0 : 1]++;
  }
  const p0 = rows.filter(hasRecord).length / rows.length;
  const ages = rows.map(ageDays).filter((a): a is number => a !== null);
  const medT = median(ages);
  const ltv = rows.map((p) => Math.log(p.tvl_usd));
  const lch = rows.map((p) => Math.log1p(p.chains.length));
  const lage = rows.map((p) => Math.log(Math.max(ageDays(p) ?? medT, 1) / 365.25));
  const c7a = rows.map((p) => c7feat(p) / 100);
  const mean = (xs: number[]): number => xs.reduce((s, v) => s + v, 0) / xs.length;
  return {
    p0, cat, medAgeDays: medT,
    muTvl: mean(ltv), sdTvl: popSd(ltv),
    muCh: mean(lch), sdCh: popSd(lch),
    muAge: mean(lage), sdAge: popSd(lage),
    mu7d: mean(c7a), sd7d: popSd(c7a),
  };
}
export function oddsFeatures(p: ProtocolRow, fit: OddsFit, cols: OddsCol[], sevenDOverride?: number): number[] {
  const [l, pt] = fit.cat[p.category ?? 'Unknown'] ?? [0, 0];
  const pc = (l + 10 * fit.p0) / (l + pt + 10);
  const zCat = Math.log(pc / (1 - pc)) - Math.log(fit.p0 / (1 - fit.p0));
  const zTvl = (Math.log(p.tvl_usd) - fit.muTvl) / fit.sdTvl;
  const zCh = (Math.log1p(p.chains.length) - fit.muCh) / fit.sdCh;
  const a = ageDays(p);
  const T = Math.max(a ?? fit.medAgeDays, 1) / 365.25;
  const zAge = (Math.log(T) - fit.muAge) / fit.sdAge;
  const c7 = sevenDOverride !== undefined ? sevenDOverride : c7feat(p) / 100;
  const z7d = (c7 - fit.mu7d) / fit.sd7d;
  const feats: Record<OddsCol, number> = { age: zAge, cat: zCat, tvl: zTvl, ch: zCh, '7d': z7d };
  return [1, ...cols.map((c) => feats[c])];
}
export function fitOdds(rows: ProtocolRow[], cols: OddsCol[] = [...ODDS_COLS], sevenDMap?: Map<string, number>): number[] {
  const fit = oddsFitParams(rows);
  const X = rows.map((p) => oddsFeatures(p, fit, cols, sevenDMap?.get(p.slug)));
  const y = rows.map((p) => (hasRecord(p) ? 1 : 0));
  const lam = 2.0;
  const d = cols.length + 1;
  let w = new Array(d).fill(0);
  for (let it = 0; it < 30; it++) {
    const grad = new Array(d).fill(0);
    const hess: number[][] = Array.from({ length: d }, () => new Array(d).fill(0));
    for (let i = 0; i < rows.length; i++) {
      const xi = X[i]!;
      const eta = xi.reduce((s, v, j) => s + v * w[j]!, 0);
      const pr = sigmoid(eta);
      const r = pr - y[i]!;
      const v = Math.max(pr * (1 - pr), 1e-9);
      for (let j = 0; j < d; j++) {
        grad[j]! += xi[j]! * r;
        for (let k = 0; k < d; k++) hess[j]![k]! += xi[j]! * xi[k]! * v;
      }
    }
    for (let j = 1; j < d; j++) {
      grad[j]! += lam * w[j]!;
      hess[j]![j]! += lam;
    }
    hess[0]![0]! += 1e-8;
    const step = solveLinear(hess, grad);
    let maxStep = 0;
    for (let j = 0; j < d; j++) {
      w[j]! -= step[j]!;
      maxStep = Math.max(maxStep, Math.abs(step[j]!));
    }
    if (maxStep < 1e-8) break;
  }
  return w;
}
export function oddsRaw(p: ProtocolRow, fit: OddsFit, w: number[], cols: OddsCol[] = [...ODDS_COLS], ageOverride?: number, sevenDMap?: Map<string, number>): number {
  // Raw (unclamped) probability, with an optional age override in days (D5).
  const feats = oddsFeatures(p, fit, cols, sevenDMap?.get(p.slug));
  if (ageOverride !== undefined) {
    const idx = cols.indexOf('age');
    if (idx >= 0) {
      const T = Math.max(ageOverride, 1) / 365.25;
      feats[1 + idx] = (Math.log(T) - fit.muAge) / fit.sdAge;
    }
  }
  const eta = feats.reduce((s, v, j) => s + v * w[j]!, 0);
  return sigmoid(eta);
}
export function peerOdds(p: ProtocolRow, fit: OddsFit, w: number[]): number {
  return clamp(oddsRaw(p, fit, w), 0.08, 0.88);
}
export function peerOdds12m(p: ProtocolRow, fit: OddsFit, w: number[]): number {
  const a = ageDays(p);
  const aEff = a ?? fit.medAgeDays;
  const p1 = oddsRaw(p, fit, w, [...ODDS_COLS], aEff);
  const p2 = oddsRaw(p, fit, w, [...ODDS_COLS], aEff + 365);
  return p1 < 1 ? (p2 - p1) / (1 - p1) : 0;
}
export function aucMetric(labels: number[], scores: number[]): number {
  const pos = scores.filter((_, i) => labels[i] === 1);
  const neg = scores.filter((_, i) => labels[i] === 0);
  let w = 0;
  let t = 0;
  for (const p of pos) {
    for (const n of neg) {
      if (p > n) w++;
      else if (p === n) t++;
    }
  }
  return (w + 0.5 * t) / (pos.length * neg.length);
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
function runOddsCv(cols: OddsCol[], rows: ProtocolRow[], sevenDMap?: Map<string, number>): { out: OddsCvOut; labels: number[]; scores: number[]; scoresCl: number[] } {
  const folds = stratifiedFolds(rows, (p) => (hasRecord(p) ? 1 : 0), (p) => p.slug, 5);
  const labels: number[] = [];
  const scores: number[] = [];
  const nullBrier = (416 / 758) * (1 - 416 / 758);
  for (let f = 0; f < 5; f++) {
    const te = folds[f]!;
    const tr = folds.flatMap((fd, j) => (j === f ? [] : fd));
    const fit = oddsFitParams(tr);
    const w = fitOdds(tr, cols, sevenDMap);
    for (const p of te) {
      labels.push(hasRecord(p) ? 1 : 0);
      scores.push(oddsRaw(p, fit, w, cols, undefined, sevenDMap));
    }
  }
  const scoresCl = scores.map((s) => clamp(s, 0.08, 0.88));
  const brier = brierMetric(labels, scoresCl);
  const out: OddsCvOut = {
    label: cols.join('+'),
    auc: aucMetric(labels, scoresCl),
    brier,
    bss: 1 - brier / nullBrier,
    ece5: ece5Metric(labels, scoresCl),
  };
  return { out, labels, scores, scoresCl };
}
export function auditOdds(prots: ProtocolRow[]): ModelAudit['odds'] {
  const nullBrier = (416 / 758) * (1 - 416 / 758);
  const fullFit = oddsFitParams(prots);
  const weights = fitOdds(prots, [...ODDS_COLS]);
  const steps: { label: string; cols: OddsCol[] }[] = [
    { label: 'Age', cols: ['age'] },
    { label: 'Age+Cat', cols: ['age', 'cat'] },
    { label: 'Age+Cat+TVL', cols: ['age', 'cat', 'tvl'] },
    { label: 'Age+Cat+TVL+Chains (4-fitur)', cols: ['age', 'cat', 'tvl', 'ch'] },
    { label: 'Age+Cat+TVL+Chains+7d (FINAL 5-fitur)', cols: ['age', 'cat', 'tvl', 'ch', '7d'] },
  ];
  const stepwise = steps.map(({ label, cols }) => ({ ...runOddsCv(cols, prots).out, label }));
  // Placebo: 7d permuted across protocols (seeded shuffle).
  const rng = mulberry32(SEED);
  const perm = shuffled(prots.map((p) => p.change_7d), rng);
  const pbMap = new Map(prots.map((p, i) => [p.slug, (perm[i] === null ? 0 : clamp(perm[i]!, -20, 20)) / 100]));
  const placebo = runOddsCv(['age', 'cat', 'tvl', 'ch', '7d'], prots, pbMap);
  stepwise.push({ ...placebo.out, label: '+placebo (7d dipermutasi)' });
  const finalCv = runOddsCv([...ODDS_COLS], prots);
  // Calibration quintiles on the final OOF clamped predictions.
  const order = finalCv.scoresCl.map((s, i) => i).sort((a, b) => finalCv.scoresCl[a]! - finalCv.scoresCl[b]!);
  const quintiles = [];
  for (let q = 0; q < 5; q++) {
    const lo = Math.floor((q * order.length) / 5);
    const hi = Math.floor(((q + 1) * order.length) / 5);
    const idx = order.slice(lo, hi);
    const mp = idx.reduce((s, i) => s + finalCv.scoresCl[i]!, 0) / idx.length;
    const emp = idx.reduce((s, i) => s + finalCv.labels[i]!, 0) / idx.length;
    quintiles.push({ quintile: q + 1, n: idx.length, mean_pred: mp, empirical_rate: emp, n_pos: idx.reduce((s, i) => s + finalCv.labels[i]!, 0) });
  }
  return {
    weights,
    cv: [finalCv.out],
    stepwise,
    quintiles,
    null_brier: nullBrier,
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
  const age = ageDays(p);
  const H = age !== null && age >= 1000 ? 1.5 : 1.0;
  const yDrop = (peerOdds * sBase * implied) / ((p.tvl_usd + FARM.ticketUsd) * H);
  const eDep = yDrop * FARM.ticketUsd;
  const net = FARM.ticketUsd * (yDrop - FARM.hurdle);
  const usdPerHr = (eDep - FARM.ticketUsd * FARM.tbillRate) / FARM.labourHours;
  const sBe = (FARM.hurdle * (p.tvl_usd + FARM.ticketUsd) * H) / (peerOdds * implied);
  const c7ok = p.change_7d === null || p.change_7d > -35;
  let verdict: FarmEcon['verdict'] = 'SKIP';
  if (yDrop >= FARM.hurdle && peerOdds >= 0.3 && c7ok && p.tvl_usd >= 2_000_000) verdict = 'FARM NOW';
  else if (yDrop >= FARM.marginal && peerOdds >= 0.25 && c7ok) verdict = 'MARGINAL';
  return {
    ticketUsd: FARM.ticketUsd, sBase, peerOdds, p12m, yDrop,
    eDepositorUsd: eDep, netUsd: net, usdPerHr, sBreakeven: sBe,
    horizonYears: H, verdict, tvlExitUsd: 2_000_000,
  };
}
export type DisplayVerdict = 'FARM NOW' | 'MARGINAL' | 'SKIP' | 'CROWDED';
// R-B honest relabel (corrected spec, verify-v3.2.md V1): CROWDED only when the
// farm verdict is SKIP but peer odds already clear the 25% floor, TVL is Mega
// (>= $500M) and the 7d exit trigger is not hit — i.e. dilution ALONE blocks
// the farm. Verified: exactly 2 rows relabel (Veda, USDD). The loose R-A rule
// (TVL-only) is REJECTED: it would relabel Gauntlet (p 0.147) and Nonce
// (p 0.080) as CROWDED and hide their weak odds behind a TVL label.
// Raw farm counts (15/109/76) NEVER change — only the displayed label does.
export function displayVerdict(tvlUsd: number, peerOdds: number, change7d: number | null, verdict: FarmEcon['verdict']): DisplayVerdict {
  if (verdict === 'SKIP' && tvlUsd >= 500_000_000 && peerOdds >= 0.25 && (change7d === null || change7d > -35)) return 'CROWDED';
  return verdict;
}
export function verdictReason(p: ProtocolRow, peerOdds: number, yDrop: number, verdict: FarmEcon['verdict']): string | null {
  const disp = displayVerdict(p.tvl_usd, peerOdds, p.change_7d, verdict);
  if (disp === 'CROWDED') {
    return `Crowded, not unlikely: peer odds ${(peerOdds * 100).toFixed(1)}% clear the 25% floor — only ${fmtUsd(p.tvl_usd)} TVL dilutes the $25k pro-rata drop below the 5.70% hurdle.`;
  }
  if (verdict !== 'SKIP') return null;
  // Branch order mirrors the dashboard skipReason (v3.3, W6): drop-yield
  // first, then odds, so the stored reason and the displayed reason agree.
  if (yDrop < 0.012) {
    return `Diluted: drop yield ${(yDrop * 100).toFixed(2)}% is below the 1.20% floor at a $25k ticket against ${fmtUsd(p.tvl_usd)} TVL.`;
  }
  if (peerOdds < 0.25) {
    return `Weak odds: peer odds ${(peerOdds * 100).toFixed(1)}% are below the 25% floor — too low to farm on, whatever the if-launched value.`;
  }
  if (p.change_7d !== null && p.change_7d <= -35) {
    return 'Exit trigger hit: 7-day growth is −35% or worse.';
  }
  return 'Below the 5.70% FARM NOW hurdle (needs peer odds ≥ 30% and TVL ≥ $2M) — dilution, not quality, is the binding constraint.';
}
export function farmSteps(p: ProtocolRow, implied: number, econ: FarmEcon, band: { p10: number; p25: number; p75: number; p90: number }, tierLabel: string): string[] {
  const age = ageDays(p);
  const cost = chainCost(p);
  const play = categoryPlaybook(p.category ?? 'Unknown');
  const ageText = age === null ? 'listing date unknown' : `${age}d old`;
  const reqApy = Math.max(0, (FARM.hurdle - econ.yDrop) * 100);
  const tvlStar = (econ.sBase * econ.peerOdds * implied) / (FARM.hurdle * econ.horizonYears) - FARM.ticketUsd;
  const lo80 = implied * band.p10;
  const hi80 = implied * band.p90;
  const p75 = implied * band.p75;
  const step = (text: string, costUsd: number, time: string): string =>
    `${text} Cost: $${costUsd.toFixed(2)}. Time: ${time}.`;
  const steps: string[] = [];
  steps.push(step(
    `Confirm ${p.name} still records no token (no mcap, no Gecko id, no symbol) and note its ${tierLabel} cohort: ${p.category ?? 'Unknown'}, ${p.chains.length} chain(s), ${ageText}. A token appearing before you deposit voids this plan`,
    0, '10 min'));
  steps.push(step(
    `Size the ticket at ${fmtUsd(FARM.ticketUsd)} (min($25k, 0.5% of ${fmtUsd(p.tvl_usd)} TVL)); split it into 2 tranches on the cheapest chain (${cost.chain}) so a single deposit never moves the pool more than 0.5%`,
    cost.gas, `${cost.minutes} min`));
  steps.push(step(
    `${play.action} on ${cost.chain}. This is the category-native action for ${p.category ?? 'Unknown'} — generic deposits earn fewer points than the native path`,
    cost.gas, `${play.minutes} min`));
  steps.push(step(
    `Audit carry: the drop is worth ${fmtUsd(econ.eDepositorUsd)} over ${econ.horizonYears}yr at s=${Math.round(econ.sBase * 100)}%; you need base APY of at least ${reqApy.toFixed(1)}% to beat the 4.5% T-bill plus $300/yr labour. If base APY is below that, deposit only the minimum qualifying amount`,
    0, '15 min'));
  steps.push(step(
    `Maintain for ${econ.horizonYears}yr on a ${ageCadence(age)} cadence inside the $300/yr labour budget (12 hrs @ $25/hr); log TVL, 7d and any token announcement each check`,
    0, ageCadence(age)));
  steps.push(step(
    tvlStar > p.tvl_usd
      ? `Watch TVL dilution: if TVL rises above ${fmtUsd(tvlStar)}, the break-even drop share passes ${Math.round(econ.sBase * 100)}% and the farm no longer pays at a $25k ticket — halve the position or stop adding`
      : `Watch TVL dilution: TVL is already above ${fmtUsd(tvlStar)}, so the break-even drop share exceeds ${Math.round(econ.sBase * 100)}% at today's TVL — this row only pays if the drop share is raised or TVL falls`,
    0, '10 min/week'));
  steps.push(step(
    `Hard exit: withdraw everything if 7d falls to -35% or below, if TVL drops under $2M (FARM NOW rows), or if no token announcement arrives within ${econ.horizonYears}yr — do not average down into a dead farm`,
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
  vFit: ModelFit, oFit: OddsFit, oW: number[],
): ScoredCand[] {
  return cands.map(({ p, tier }) => {
    const implied = impliedValue(p, vFit);
    const pToken = peerOdds(p, oFit, oW);
    return { p, tier, implied, pToken, ev: implied * pToken };
  });
}
export function selectBoard(scored: ScoredCand[], needEarly: number): ScoredCand[] {
  const wl = scored.filter((s) => s.tier === 'WATCHLIST');
  const off = scored.filter((s) => s.tier === 'OFF-LIST');
  // View 1 (primary): rank by if-launched implied value desc. The early set
  // is identical under any sort key (142 eligible = 142 needed), so the key
  // only changes order, never membership.
  const early = scored.filter((s) => s.tier === 'EARLY').sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : 1));
  const board = [...wl, ...off, ...early.slice(0, needEarly)];
  board.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : 1));
  return board;
}
export function bootstrapRanges(
  cands: { p: ProtocolRow; tier: 'WATCHLIST' | 'OFF-LIST' | 'EARLY' }[],
  fitPeers: ProtocolRow[], prots: ProtocolRow[], needEarly: number,
  pointRank: Map<string, number>,
): Map<string, RankRange> {
  const rng = mulberry32(SEED);
  const ranks = new Map<string, number[]>();
  for (const slug of pointRank.keys()) ranks.set(slug, []);
  for (let b = 0; b < 300; b++) {
    const bootV = resample(fitPeers, rng);
    const fV = fitModel(bootV.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0));
    const bootO = resample(prots, rng);
    const fO = oddsFitParams(bootO);
    const wO = fitOdds(bootO);
    const scored = scoreCandidates(cands, fV, fO, wO);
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
  const valueAudit = auditModel(fitPeers);
  const oddsFit = oddsFitParams(prots);
  const oddsW = fitOdds(prots);
  const oddsAudit = auditOdds(prots);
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
  const scored = scoreCandidates(cands, valueFit, oddsFit, oddsW);
  const boardScored = selectBoard(scored, needEarly);
  // Farm s_base: 20%, deterministic fallback to 18% ONLY if FARM NOW > 35.
  const countVerdicts = (s: number): { farmNow: number; marginal: number; skip: number } => {
    let farmNow = 0;
    let marginal = 0;
    let skip = 0;
    for (const sc of boardScored) {
      const e = farmEcon(sc.p, sc.implied, sc.pToken, 0, s);
      if (e.verdict === 'FARM NOW') farmNow++;
      else if (e.verdict === 'MARGINAL') marginal++;
      else skip++;
    }
    return { farmNow, marginal, skip };
  };
  let sBase = FARM.sBase;
  let counts = countVerdicts(sBase);
  if (counts.farmNow > 35) {
    sBase = FARM.sFallback;
    counts = countVerdicts(sBase);
  }
  const band = valueAudit.loo_band;
  const tvlSorted = [...prots].sort((a, b) => b.tvl_usd - a.tvl_usd);
  const tvlRank = new Map(tvlSorted.map((p, i) => [p.slug, i + 1]));
  const wlRank = new Map<string, number>();
  [...boardScored]
    .filter((s) => s.tier === 'WATCHLIST')
    .sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : 1))
    .forEach((s, i) => wlRank.set(s.p.slug, i + 1));
  const pointRank = new Map(boardScored.map((s, i) => [s.p.slug, i + 1]));
  const ranges = bootstrapRanges(cands, fitPeers, prots, needEarly, pointRank);
  const rows: RadarRow[] = boardScored.map((sc, i) => {
    const p = sc.p;
    const p12m = peerOdds12m(p, oddsFit, oddsW);
    const pRaw = oddsRaw(p, oddsFit, oddsW);
    const econ = farmEcon(p, sc.implied, sc.pToken, p12m, sBase);
    const range = ranges.get(p.slug)!;
    const parts = valueParts(p, valueFit);
    const peersSorted = [...fitPeers]
      .map((q) => ({ q, d: Math.abs(Math.log(q.tvl_usd) - Math.log(p.tvl_usd)) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    const livePeers: LivePeer[] = peersSorted.map(({ q }) => {
      const imp = impliedValue(q, valueFit);
      return {
        slug: q.slug, name: q.name, category: q.category ?? 'Unknown',
        tvl_usd: q.tvl_usd, mcap_usd: q.mcap_usd!,
        implied_usd: imp, miss_pct: ((imp - q.mcap_usd!) / q.mcap_usd!) * 100,
      };
    });
    const ev = Math.max(1, Math.round(sc.ev));
    const row: RadarRow = {
      rank: i + 1, slug: p.slug, name: p.name, category: p.category ?? 'Unknown',
      chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d,
      age_days: ageDays(p), mcap_usd: null,
      implied_value_usd: sc.implied, if_launched_usd: sc.implied,
      peer_odds: sc.pToken, p_12m: p12m, p_raw: pRaw, ev_usd: ev,
      display_verdict: displayVerdict(p.tvl_usd, sc.pToken, p.change_7d, econ.verdict),
      verdict_reason: verdictReason(p, sc.pToken, econ.yDrop, econ.verdict),
      model: {
        base_usd: parts.base, delta: parts.delta, m7d: parts.m7d, mage: parts.mage,
        alpha: valueFit.alpha, beta: valueFit.beta, k: valueFit.k,
        loo_med_ape: valueAudit.loo_med_ape,
      },
      rank_lo: range.lo, rank_hi: range.hi, rank_tier: range.tier,
      tier: sc.tier, watchlist_rank: wlRank.get(p.slug) ?? null,
      farm_steps: farmSteps(p, sc.implied, econ, band, sc.tier === 'WATCHLIST' ? 'WATCHLIST' : sc.tier === 'OFF-LIST' ? 'OFF-LIST ALPHA' : 'EARLY'),
      econ, live_peers: livePeers, tvl_rank: tvlRank.get(p.slug)!,
    };
    return row;
  });
  // Live-token rows (144 with mcap !== null) for the Live Comps tab.
  const live: BoardRow[] = prots
    .filter((p) => p.mcap_usd !== null)
    .sort((a, b) => b.mcap_usd! - a.mcap_usd!)
    .map((p, i) => {
      const implied = impliedValue(p, valueFit);
      const pToken = peerOdds(p, oddsFit, oddsW);
      const p12m = peerOdds12m(p, oddsFit, oddsW);
      const pRaw = oddsRaw(p, oddsFit, oddsW);
      const econ = farmEcon(p, implied, pToken, p12m, sBase);
      const parts = valueParts(p, valueFit);
      const ev = Math.max(1, Math.round(implied * pToken));
      return {
        rank: i + 1, slug: p.slug, name: p.name, category: p.category ?? 'Unknown',
        chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d,
        age_days: ageDays(p), mcap_usd: p.mcap_usd,
        implied_value_usd: implied, if_launched_usd: implied,
        peer_odds: pToken, p_12m: p12m, p_raw: pRaw, ev_usd: ev,
        display_verdict: displayVerdict(p.tvl_usd, pToken, p.change_7d, econ.verdict),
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
  const accounting: ModelAudit['accounting'] = {
    total: prots.length, priced, symbol_only: symbolOnly, gecko_symbol: geckoSymbol, pre_token: preToken,
    watchlist: wlProts.length, off_list: K, dropped_off: droppedOff.length,
    above_cexver: aboveCexVer, early_sel: needEarly,
    early_unselected: earlyElig.length - needEarly, early_dropped: earlyDropped.length,
  };
  const audit: ModelAudit = {
    value: {
      ...valueAudit,
      n_excluded: prots.filter((p) => p.mcap_usd !== null && p.mcap_usd <= 0).length,
      excluded_slugs: prots.filter((p) => p.mcap_usd !== null && p.mcap_usd <= 0).map((p) => p.slug).sort(),
    },
    odds: oddsAudit,
    bootstrap: {
      b: 300, seed: SEED,
      top20_median_width: median(top20Widths),
      all_median_width: median(widths),
      max_width: Math.max(...widths),
      wide_count: widths.filter((w) => w > 35).length,
    },
    farm: { s_base: sBase, ticket_usd: FARM.ticketUsd, farm_now: counts.farmNow, marginal: counts.marginal, skip: counts.skip, crowded: rows.filter((r) => r.display_verdict === 'CROWDED').length },
    accounting,
    exclusions: {
      excluded_categories: [...EXCLUDED_CATS].sort(),
      sibling_rejected: 'Sibling / family-token flag | Tested, REJECTED | In-sample token correlation inverts forward launch economics — an existing family token lowers odds of a new independent token and rewards sub-protocol duplicates.',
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
  };
  return { data, board: rows, sBase };
}

export function boardIssue(board: BoardRow[], watchlist: string[]): string | null {
  if (board.length < 100 || board.length > 4000) return `board has ${board.length} rows, need 100-4000`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `ranks are not exactly 1..${board.length}`;
  for (let i = 1; i < board.length; i++) {
    if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) {
      return `row ${i + 1} outranks row ${i} on implied value (if-launched)`;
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
    if (r.peer_odds < 0.08 - 1e-9 || r.peer_odds > 0.88 + 1e-9) return `${r.slug} has peer odds ${r.peer_odds} outside [0.08, 0.88]`;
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
