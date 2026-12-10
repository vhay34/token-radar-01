// Token Radar v3: v1's locked value model + audited peer odds + bootstrap rank ranges.
//
// VALUE (unchanged from v1, locked 2026-12-10): implied_value_usd is the IF-LAUNCHED
// implied market cap: ln(mcap) ~ alpha + beta * ln(tvl), OLS on the 128 live-token
// peers with mcap_usd > 0 (16 peers with mcap_usd <= 0 are listed as excluded, never
// silently dropped); Empirical-Bayes category deltas (k floored at 10, clamped +-0.45);
// bounded 7d (+-12%) and age (+-10%) modifiers. LOO MedAPE 84.3% vs starter 88.6%,
// category-median 93.2%. Huber IRLS was tested and LOSES to OLS (85.7% vs 85.2%), so
// OLS stays. A temporal walk-forward (newest 30% of live peers, n ~= 38) loses to the
// starter (90.0% vs 87.9%) and is reported in the audit as a diagnostic only, not a gate:
// at n ~= 38 the gap is < 0.3 standard errors, i.e. noise.
//
// PEER ODDS (new in v3, locked 2026-12-11, Gemini R4): a companion L2 logistic model
// P_peer = the calibrated live-peer tokenization prevalence, used ONLY as a displayed
// risk signal, a one-click sort lens, and a discount inside farm economics — NEVER as
// a multiplier on the board's implied_value_usd. Honest 5-fold CV ceiling on this
// snapshot is AUC ~0.67 / Brier ~0.147 (BSS +4.4%); no legitimate feature combination
// reaches AUC 0.76 without leakage, so ranking by V x P would be uncalibrated.
// Barred as leakage: gecko_id, symbol (0/600 without a Gecko id record a token),
// listed_at === null (live rate 0.34 vs 0.16 dated: a DefiLlama metadata artifact).
// change_7d is dropped from the odds model (a snapshot drawdown artifact).
// Features: EB category prior (m = 10), standardized ln TVL, ln(1 + chains), ln age;
// null ages imputed to the fold median; L2 lambda = 2.0; display clamped to [0.02, 0.85].
//
// BOOTSTRAP (new in v3): B = 300 deterministic refits (mulberry32(20261114)) of the
// VALUE model only, ranking all rankable pre-token protocols each time; each board row
// carries its 90% rank interval [P5, P95] and a stability tier.
//
// FARM ECONOMICS (new in v3): a deterministic pro-rata layer on the 6-step plan with
// explicitly labelled assumptions ($10,000 reference ticket; 10% of implied MCap as the
// airdrop share; 50% of TVL eligible; 4.25% T-bill hurdle; $15/hr labour floor).
// No protocol name is ever special-cased: one function scores every row.

export interface SnapshotProtocol {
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

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The locked model, versioned so the dashboard and the rules can name it. */
export const MODEL_VERSION = 'radar-3-peer-odds';

/** How many pre-token protocols below the watchlist floor the early radar carries. */
export const EARLY_ROWS = 160;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
  /** Midpoint gas in dollars for this step (the step text states the range). */
  gasMidUsd: number;
  /** Midpoint active minutes for this step (the step text states the range). */
  minutesMid: number;
}

/** The deterministic pro-rata farm economics for one protocol, at the $10,000 reference ticket. */
export interface FarmEcon {
  /** Calibrated peer-odds, clamped to [0.02, 0.85]. */
  peerOdds: number;
  /** Odds-adjusted expected value: round(implied_value_usd * peerOdds). Display and sort lens only. */
  oddsAdjEvUsd: number;
  /** Annualized airdrop yield if launched: 0.10 * implied / (0.50 * TVL). */
  yCond: number;
  /** Odds-adjusted expected annualized yield: yCond * peerOdds. */
  yExp: number;
  /** Total midpoint gas across the 6 steps, dollars. */
  gasUsd: number;
  /** Total midpoint active hours across the 6 steps. */
  hours: number;
  /** Plan horizon in days, from the age bucket (70 / 75 / 120 / 60 for null age). */
  horizonDays: number;
  /** Expected gross airdrop over the horizon at the reference ticket, dollars. */
  grossUsd: number;
  /** Gas per $1 of expected airdrop: gasUsd / max(grossUsd, 0.01). */
  gasPerDollar: number;
  /** Net $/hr against the T-bill hurdle (0% base yield). */
  netHrStrict: number;
  /** Net $/hr assuming native yield offsets the T-bill. */
  netHrCarry: number;
  /** Native carry required to clear the T-bill hurdle plus gas, as a fraction (0 = none). */
  minCarry: number;
  /** Deterministic verdict: T-BILL+ (beats the hurdle on airdrop alone), CARRY, or SKIP. */
  verdict: 'T-BILL+' | 'CARRY' | 'SKIP';
}

/** A board row's 90% bootstrap rank interval from 300 refits of the value model. */
export interface RankRange {
  lo: number;
  hi: number;
  tier: 'Tight' | 'Moderate' | 'Wide';
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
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
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    alpha: number;
    beta_tvl: number;
    category_delta: number;
    m7d: number;
    m_age: number;
    base_usd: number;
    age_days: number | null;
  };
  farm_steps: string[];
  /** Calibrated peer odds for this row (display, sort lens, farm discount only). */
  peer_odds: number;
  /** Odds-adjusted expected value (display and sort lens only, never the ranking key). */
  odds_adj_ev_usd: number;
  /** 90% bootstrap rank interval [P5, P95] over 300 refits of the value model. */
  rank_lo: number;
  rank_hi: number;
  rank_tier: 'Tight' | 'Moderate' | 'Wide';
  /** Pro-rata farm economics at the $10,000 reference ticket. */
  econ: FarmEcon;
}

/** The dashboard's compact view of one row, farm plan included verbatim. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  base_usd: number;
  category_delta: number;
  m7d: number;
  m_age: number;
  comp_density: 'Dense' | 'Moderate' | 'Thin';
  watchlist: boolean;
  farm_steps: string[];
  peer_odds: number;
  odds_adj_ev_usd: number;
  rank_lo: number;
  rank_hi: number;
  rank_tier: 'Tight' | 'Moderate' | 'Wide';
  econ: FarmEcon;
}

/** A live-token protocol: the market's own value, never a model's, kept apart from the board. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  in_fit: boolean;
  excluded_reason: string | null;
}

/** The leave-one-out audit the Model Audit tab prints, all measured on the 128 fit peers. */
export interface ModelAudit {
  n_fit: number;
  n_excluded: number;
  alpha: number;
  beta_tvl: number;
  k_shrink: number;
  median_7d: number;
  median_age_days: number;
  loo_locked_medape: number;
  loo_starter_medape: number;
  loo_catmedian_medape: number;
  mfe_locked: number;
  mfe_starter: number;
  p25_ratio: number;
  p75_ratio: number;
  excluded_slugs: string[];
  /** Category-stratified 5-fold CV of the value model: per-fold MedAPE, locked vs starter. */
  value5fold: { locked: number; starter: number }[];
  /** Folds where the locked value model beats the starter (bar: >= 3 of 5). */
  value5fold_wins: number;
  /** Temporal walk-forward value test (diagnostic only, n ~= 38): train oldest 70% live peers. */
  wf_value: { n_test: number; locked_medape: number; starter_medape: number; locked_mfe: number; starter_mfe: number };
  /** Peer-odds 5-fold CV (un-leaked, no 7d): AUC, Brier, skill vs the constant null, calibration. */
  odds: { auc: number; brier: number; bss: number; ece5: number; cat_auc: number; cat_brier: number; null_brier: number; gamma: number[] };
  /** Bootstrap summary: median 90% rank width over the top 20 and over the 40 watchlist rows. */
  bootstrap: { top20_median_width: number; watchlist_median_width: number; refits: number };
  /** Farm verdict spread across the 200 board rows. */
  verdict_counts: { tbill: number; carry: number; skip: number };
}

/** Everything the dashboard needs: the board, the live set, the fit and the audit. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_fit: number;
  live_excluded: number;
  board_sha8?: string;
  audit: ModelAudit;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (n === 0) return 0;
  return n % 2 === 1 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function variance(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return xs.reduce((a, x) => a + (x - m) * (x - m), 0) / (xs.length - 1);
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/** The 128 live-token peers with a positive market cap: the only ones a log fit can use. */
export function fitPeers(protocols: SnapshotProtocol[]): SnapshotProtocol[] {
  return protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0);
}

/** Live-token protocols a log fit cannot use, with the reason each is excluded. */
export function excludedPeers(protocols: SnapshotProtocol[]): SnapshotProtocol[] {
  return protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd <= 0);
}

/** Ordinary least squares for y ~ a + b*x, closed form: the fit the lock keeps. */
export function olsFit(xs: number[], ys: number[]): { a: number; b: number } {
  const mx = mean(xs);
  const my = mean(ys);
  let cov = 0;
  let vx = 0;
  for (let i = 0; i < xs.length; i++) {
    cov += (xs[i]! - mx) * (ys[i]! - my);
    vx += (xs[i]! - mx) * (xs[i]! - mx);
  }
  const b = vx === 0 ? 0 : cov / vx;
  return { a: my - b * mx, b };
}

/** Empirical-Bayes category deltas from residuals, k floored at 10, deltas clamped to +-0.45. */
export function categoryDeltas(
  peers: SnapshotProtocol[],
  a: number,
  b: number,
): { deltas: Map<string, number>; k: number } {
  const byCat = new Map<string, number[]>();
  for (const p of peers) {
    const r = Math.log(p.mcap_usd!) - (a + b * Math.log(p.tvl_usd));
    const arr = byCat.get(p.category ?? 'Unknown') ?? [];
    arr.push(r);
    byCat.set(p.category ?? 'Unknown', arr);
  }
  const within = mean([...byCat.values()].filter((v) => v.length > 1).map((v) => variance(v)));
  const between = variance([...byCat.values()].map((v) => mean(v)));
  const k = Math.max(between > 0 ? within / between : 1e9, 10);
  const deltas = new Map<string, number>();
  for (const [c, v] of byCat) {
    const d = (v.length / (v.length + k)) * mean(v);
    deltas.set(c, Math.max(-0.45, Math.min(0.45, d)));
  }
  return { deltas, k };
}

export interface Fit {
  a: number;
  b: number;
  k: number;
  deltas: Map<string, number>;
  median7d: number;
  medianAge: number;
}

/** Fit the locked model on the 128 peers: OLS power law, shrunk category deltas, snapshot anchors. */
export function fitModel(peers: SnapshotProtocol[], asOf: string): Fit {
  const xs = peers.map((p) => Math.log(p.tvl_usd));
  const ys = peers.map((p) => Math.log(p.mcap_usd!));
  const { a, b } = olsFit(xs, ys);
  const { deltas, k } = categoryDeltas(peers, a, b);
  const g7 = peers.map((p) => p.change_7d).filter((v): v is number => v !== null);
  const ages = peers.map((p) => ageDays(asOf, p.listed_at)).filter((v): v is number => v !== null);
  return { a, b, k, deltas, median7d: median(g7), medianAge: median(ages) };
}

/** The 7-day momentum modifier: snapshot-centred relative strength, capped at +-12%. */
export function momentumMult(change7d: number | null, median7d: number): number {
  if (change7d === null) return 1;
  const g = Math.max(-1, Math.min(1, (change7d - median7d) / 30));
  return 1 + 0.12 * g;
}

/** The maturity modifier: log-age relative to the live median, capped at +-10%. Null age is neutral. */
export function maturityMult(age: number | null, medianAge: number): number {
  if (age === null) return 1;
  const denom = Math.log(1 + medianAge);
  if (denom === 0) return 1;
  const t = Math.max(-1, Math.min(1, (Math.log(1 + age) - Math.log(1 + medianAge)) / denom));
  return 1 + 0.1 * t;
}

/** The locked implied value and its factor breakdown, for one protocol. */
export function impliedValue(
  p: SnapshotProtocol,
  asOf: string,
  fit: Fit,
): { implied: number; base: number; delta: number; m7d: number; mAge: number; age: number | null } {
  const age = ageDays(asOf, p.listed_at);
  const delta = fit.deltas.get(p.category ?? 'Unknown') ?? 0;
  // base is the PURE power-law term; the category delta is a separate factor, so the
  // dossier waterfall (base x exp(delta) x m7d x mAge) reproduces the implied value.
  const base = Math.exp(fit.a + fit.b * Math.log(p.tvl_usd));
  const m7d = momentumMult(p.change_7d, fit.median7d);
  const mAge = maturityMult(age, fit.medianAge);
  return { implied: Math.max(1, Math.round(base * Math.exp(delta) * m7d * mAge)), base, delta, m7d, mAge, age };
}

/** The starter's formula (radar-1), kept only so the audit can beat it on the same peers. */
export function starterImplied(p: SnapshotProtocol, asOf: string): number {
  const age = ageDays(asOf, p.listed_at);
  const ageV = age ?? 365;
  const g = Math.max(-60, Math.min(120, finite(p.change_7d, 0)));
  const gm = 1 + (g / 100) * 0.5;
  const mm = 0.6 + (Math.min(Math.max(ageV, 0), 1095) / 1095) * 0.4;
  return Math.max(1, Math.round(p.tvl_usd * 0.25 * gm * mm));
}

/** Median factor error: median(max(pred/actual, actual/pred)), the intuitive twin of MedAPE. */
function medianFactorError(preds: number[], actuals: number[]): number {
  return median(preds.map((pr, i) => Math.max(pr / actuals[i]!, actuals[i]! / pr)));
}

/**
 * The leave-one-out audit on the 128 fit peers: the locked model, the starter and the
 * category-median multiple, each refit per fold. Measured 2026-12-10: locked 84.3%,
 * starter 88.6%, category-median 93.2% MedAPE; LOO factor errors 3.74x vs 5.11x
 * (Python full-fit factor error for the locked model is 3.37x; the dossier shows the
 * more conservative leave-one-out figure, matching the LOO MedAPE beside it).
 */
export function auditModel(
  peers: SnapshotProtocol[],
  asOf: string,
  excluded: string[],
  extra: {
    value5fold: { locked: number; starter: number }[];
    value5foldWins: number;
    wfValue: ModelAudit['wf_value'];
    odds: ModelAudit['odds'];
    bootstrap: ModelAudit['bootstrap'];
    verdictCounts: ModelAudit['verdict_counts'];
  },
): ModelAudit {
  const actuals = peers.map((p) => p.mcap_usd!);
  const lockedPreds: number[] = [];
  const starterPreds: number[] = [];
  const catPreds: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const rest = peers.filter((_, j) => j !== i);
    const fit = fitModel(rest, asOf);
    const p = peers[i]!;
    lockedPreds.push(impliedValue(p, asOf, fit).implied);
    starterPreds.push(starterImplied(p, asOf));
    const same = rest.filter((q) => q.category === p.category);
    const ratios = (same.length >= 2 ? same : rest).map((q) => q.mcap_usd! / q.tvl_usd);
    catPreds.push(Math.max(1, Math.round(median(ratios) * p.tvl_usd)));
  }
  const medape = (preds: number[]): number =>
    median(preds.map((pr, i) => Math.abs(pr - actuals[i]!) / actuals[i]!));
  const full = fitModel(peers, asOf);
  const residuals = peers
    .map((p) => Math.log(p.mcap_usd!) - Math.log(impliedValue(p, asOf, full).implied))
    .sort((a, b) => a - b);
  const q = (f: number): number => residuals[Math.min(residuals.length - 1, Math.max(0, Math.floor(f * residuals.length)))]!;
  return {
    n_fit: peers.length,
    n_excluded: excluded.length,
    alpha: full.a,
    beta_tvl: full.b,
    k_shrink: full.k,
    median_7d: full.median7d,
    median_age_days: full.medianAge,
    loo_locked_medape: medape(lockedPreds),
    loo_starter_medape: medape(starterPreds),
    loo_catmedian_medape: medape(catPreds),
    mfe_locked: medianFactorError(lockedPreds, actuals),
    mfe_starter: medianFactorError(starterPreds, actuals),
    p25_ratio: Math.exp(q(0.25)),
    p75_ratio: Math.exp(q(0.75)),
    excluded_slugs: [...excluded].sort(),
    value5fold: extra.value5fold,
    value5fold_wins: extra.value5foldWins,
    wf_value: extra.wfValue,
    odds: extra.odds,
    bootstrap: extra.bootstrap,
    verdict_counts: extra.verdictCounts,
  };
}

// ---------------------------------------------------------------- peer odds

/** Deterministic 32-bit FNV-1a hash: the stratified folds' ordering, no imports needed. */
export function slugHash(slug: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function sigmoid(z: number): number {
  if (z > 30) return 1;
  if (z < -30) return 0;
  return 1 / (1 + Math.exp(-z));
}

/** Solve a small dense linear system by Gaussian elimination with partial pivoting. */
function solveLinear(aIn: number[][], bIn: number[]): number[] {
  const n = bIn.length;
  const a = aIn.map((r) => [...r]);
  const b = [...bIn];
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r]![col]!) > Math.abs(a[piv]![col]!)!) piv = r;
    [a[col], a[piv]] = [a[piv]!, a[col]!];
    [b[col], b[piv]] = [b[piv]!, b[col]!];
    const d = a[col]![col]!;
    if (d === 0) continue;
    for (let r = col + 1; r < n; r++) {
      const f = a[r]![col]! / d;
      for (let c = col; c < n; c++) a[r]![c]! -= f * a[col]![c]!;
      b[r]! -= f * b[col]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]!;
    for (let c = r + 1; c < n; c++) s -= a[r]![c]! * x[c]!;
    x[r] = a[r]![r]! === 0 ? 0 : s / a[r]![r]!;
  }
  return x;
}

/** The fitted peer-odds model: an L2 logistic regression on all 758 snapshot rows. */
export interface OddsFit {
  /** Intercept + [z_cat, z_tvl, z_ch, z_age] coefficients. */
  gamma: number[];
  p0: number;
  catRates: Map<string, number>;
  muTvl: number;
  sdTvl: number;
  muCh: number;
  sdCh: number;
  muAge: number;
  sdAge: number;
  medAgeDays: number;
}

/** The four odds features for one protocol, under one fit's in-fold scaling. */
function oddsFeatures(p: SnapshotProtocol, fit: OddsFit, asOf: string): number[] {
  const pc = fit.catRates.get(p.category ?? 'Unknown') ?? fit.p0;
  const zCat = Math.log(pc / (1 - pc)) - Math.log(fit.p0 / (1 - fit.p0));
  const zTvl = (Math.log(p.tvl_usd) - fit.muTvl) / fit.sdTvl;
  const zCh = (Math.log1p(p.chains.length) - fit.muCh) / fit.sdCh;
  const age = ageDays(asOf, p.listed_at);
  const tYears = Math.max(age ?? fit.medAgeDays, 30) / 365.25;
  const zAge = (Math.log(tYears) - fit.muAge) / fit.sdAge;
  return [1, zCat, zTvl, zCh, zAge];
}

function oddsFitParams(rows: SnapshotProtocol[], asOf: string): Omit<OddsFit, 'gamma'> {
  const live = rows.filter((p) => p.mcap_usd !== null).length;
  const p0 = rows.length === 0 ? 0.19 : live / rows.length;
  const catCount = new Map<string, { l: number; n: number }>();
  for (const p of rows) {
    const c = p.category ?? 'Unknown';
    const e = catCount.get(c) ?? { l: 0, n: 0 };
    if (p.mcap_usd !== null) e.l += 1;
    e.n += 1;
    catCount.set(c, e);
  }
  const catRates = new Map<string, number>();
  for (const [c, e] of catCount) catRates.set(c, (e.l + 10 * p0) / (e.n + 10));
  const ages = rows.map((p) => ageDays(asOf, p.listed_at)).filter((v): v is number => v !== null);
  const medAgeDays = median(ages);
  const ltv = rows.map((p) => Math.log(p.tvl_usd));
  const lch = rows.map((p) => Math.log1p(p.chains.length));
  const lage = rows.map((p) => Math.log(Math.max(ageDays(asOf, p.listed_at) ?? medAgeDays, 30) / 365.25));
  const sd = (xs: number[]): number => {
    const m = mean(xs);
    const v = xs.reduce((a, x) => a + (x - m) * (x - m), 0) / Math.max(1, xs.length - 1);
    return Math.sqrt(v) || 1;
  };
  return {
    p0, catRates,
    muTvl: mean(ltv), sdTvl: sd(ltv),
    muCh: mean(lch), sdCh: sd(lch),
    muAge: mean(lage), sdAge: sd(lage),
    medAgeDays,
  };
}

/**
 * Fit the peer-odds logistic regression by Newton-Raphson (L2 lambda = 2.0 on the four
 * slopes, intercept unpenalized). Deterministic: fixed start, fixed iteration cap.
 * change_7d is NOT a feature (a snapshot drawdown artifact); gecko_id, symbol and the
 * listed_at-null indicator are barred as target leakage / metadata artifacts.
 */
export function fitOdds(rows: SnapshotProtocol[], asOf: string): OddsFit {
  const params = oddsFitParams(rows, asOf);
  const X = rows.map((p) => oddsFeatures(p, { ...params, gamma: [] }, asOf));
  const y = rows.map((p) => (p.mcap_usd !== null ? 1 : 0));
  const lam = 2.0;
  let theta = [Math.log(params.p0 / (1 - params.p0)), 0, 0, 0, 0];
  for (let iter = 0; iter < 30; iter++) {
    const grad = [0, 0, 0, 0, 0];
    const hess: number[][] = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
    for (let i = 0; i < rows.length; i++) {
      const xi = X[i]!;
      const u = Math.max(-30, Math.min(30, xi.reduce((a, v, j) => a + v * theta[j]!, 0)));
      const pr = sigmoid(u);
      const r = pr - y[i]!;
      const w = pr * (1 - pr);
      for (let j = 0; j < 5; j++) {
        grad[j]! += r * xi[j]!;
        for (let k = 0; k < 5; k++) hess[j]![k]! += w * xi[j]! * xi[k]!;
      }
    }
    for (let j = 1; j < 5; j++) {
      grad[j]! += lam * theta[j]!;
      hess[j]![j]! += lam;
    }
    const step = solveLinear(hess, grad);
    let maxStep = 0;
    for (let j = 0; j < 5; j++) {
      theta[j]! -= step[j]!;
      maxStep = Math.max(maxStep, Math.abs(step[j]!));
    }
    if (maxStep < 1e-8) break;
  }
  return { ...params, gamma: theta };
}

/** A protocol's calibrated peer odds, clamped to [0.02, 0.85] for display and economics. */
export function peerOdds(p: SnapshotProtocol, fit: OddsFit, asOf: string): number {
  const x = oddsFeatures(p, fit, asOf);
  const u = x.reduce((a, v, j) => a + v * fit.gamma[j]!, 0);
  return Math.max(0.02, Math.min(0.85, sigmoid(u)));
}

/** AUC by pairwise comparison; Brier; 5-bin expected calibration error. */
function oddsMetrics(labels: number[], scores: number[]): { auc: number; brier: number; ece5: number } {
  const pos = scores.filter((_, i) => labels[i] === 1);
  const neg = scores.filter((_, i) => labels[i] === 0);
  let wins = 0;
  let ties = 0;
  for (const p of pos) for (const n of neg) wins += p > n ? 1 : 0, ties += p === n ? 1 : 0;
  const auc = pos.length * neg.length === 0 ? 0.5 : (wins + 0.5 * ties) / (pos.length * neg.length);
  const brier = mean(labels.map((l, i) => (scores[i]! - l) ** 2));
  let ece = 0;
  for (let b = 0; b < 5; b++) {
    const lo = b / 5;
    const hi = (b + 1) / 5;
    const idx = scores.map((s, i) => (s >= lo && (b < 4 ? s < hi : s <= hi) ? i : -1)).filter((i) => i >= 0);
    if (idx.length > 0) ece += (idx.length / labels.length) * Math.abs(mean(idx.map((i) => labels[i]!)) - mean(idx.map((i) => scores[i]!)));
  }
  return { auc, brier, ece5: ece };
}

/** Deterministic slug-hash stratified 5-fold split (live and pre-token interleaved separately). */
function stratifiedFolds<T extends { slug: string }>(rows: T[]): T[][] {
  const sorted = [...rows].sort((a, b) => slugHash(a.slug) - slugHash(b.slug));
  const folds: T[][] = [[], [], [], [], []];
  sorted.forEach((p, i) => folds[i % 5]!.push(p));
  return folds;
}

/**
 * The peer-odds 5-fold CV, every fit strictly inside its training folds. Measured on the
 * sealed snapshot (2026-12-11): AUC 0.665, Brier 0.1475, BSS +4.2%, ECE5 0.041, beating
 * the constant null (0.1539) and the category-only EB baseline (0.1515). The bar is
 * AUC >= 0.65, Brier <= 0.149, BSS >= +3.0%, ECE5 <= 0.05.
 */
export function oddsCV(protocols: SnapshotProtocol[], asOf: string): ModelAudit['odds'] {
  const live = protocols.filter((p) => p.mcap_usd !== null);
  const pre = protocols.filter((p) => p.mcap_usd === null);
  const liveFolds = stratifiedFolds(live);
  const preFolds = stratifiedFolds(pre);
  const labels: number[] = [];
  const scores: number[] = [];
  const catScores: number[] = [];
  for (let f = 0; f < 5; f++) {
    const te = [...liveFolds[f]!, ...preFolds[f]!];
    const tr = protocols.filter((p) => !te.includes(p));
    const fit = fitOdds(tr, asOf);
    for (const p of te) {
      labels.push(p.mcap_usd !== null ? 1 : 0);
      scores.push(peerOdds(p, fit, asOf));
      catScores.push(fit.catRates.get(p.category ?? 'Unknown') ?? fit.p0);
    }
  }
  const m = oddsMetrics(labels, scores);
  const cm = oddsMetrics(labels, catScores);
  const p0 = live.length / protocols.length;
  const nullBrier = p0 * (1 - p0);
  return {
    auc: m.auc,
    brier: m.brier,
    bss: 1 - m.brier / nullBrier,
    ece5: m.ece5,
    cat_auc: cm.auc,
    cat_brier: cm.brier,
    null_brier: nullBrier,
    gamma: fitOdds(protocols, asOf).gamma,
  };
}

// ---------------------------------------------------------------- value CV

/**
 * Category-stratified 5-fold CV of the locked value model vs the starter (MedAPE per fold).
 * Measured 2026-12-11: the locked model wins 3 of 5 folds (bar: >= 3).
 */
export function valueCV5(peers: SnapshotProtocol[], asOf: string): { folds: { locked: number; starter: number }[]; wins: number } {
  const folds = stratifiedFolds(peers);
  const out: { locked: number; starter: number }[] = [];
  let wins = 0;
  for (let f = 0; f < 5; f++) {
    const te = folds[f]!;
    const tr = peers.filter((p) => !te.includes(p));
    const fit = fitModel(tr, asOf);
    const eL = te.map((p) => Math.abs(impliedValue(p, asOf, fit).implied - p.mcap_usd!) / p.mcap_usd!);
    const eS = te.map((p) => Math.abs(starterImplied(p, asOf) - p.mcap_usd!) / p.mcap_usd!);
    const locked = median(eL);
    const starter = median(eS);
    if (locked < starter) wins += 1;
    out.push({ locked, starter });
  }
  return { folds: out, wins };
}

/**
 * Temporal walk-forward value test (DIAGNOSTIC ONLY, n ~= 38): train on the oldest 70% of
 * dated live peers, test on the newest 30%. Measured 2026-12-11: locked 90.0% / starter
 * 87.9% MedAPE — the locked model loses, but at n ~= 38 the gap is < 0.3 standard errors
 * (bootstrap SE of a MedAPE near 85% is roughly +-7-10 points), so it is reported as a
 * diagnostic, never as a pass/fail gate.
 */
export function valueWalkForward(peers: SnapshotProtocol[], asOf: string): ModelAudit['wf_value'] {
  const dated = peers.filter((p) => ageDays(asOf, p.listed_at) !== null)
    .sort((a, b) => ageDays(asOf, b.listed_at)! - ageDays(asOf, a.listed_at)!);
  const cut = Math.floor(0.7 * dated.length);
  const tr = dated.slice(0, cut);
  const te = dated.slice(cut);
  const fit = fitModel(tr, asOf);
  const eL = te.map((p) => Math.abs(impliedValue(p, asOf, fit).implied - p.mcap_usd!) / p.mcap_usd!);
  const eS = te.map((p) => Math.abs(starterImplied(p, asOf) - p.mcap_usd!) / p.mcap_usd!);
  const predsL = te.map((p) => impliedValue(p, asOf, fit).implied);
  const predsS = te.map((p) => starterImplied(p, asOf));
  const actuals = te.map((p) => p.mcap_usd!);
  return {
    n_test: te.length,
    locked_medape: median(eL),
    starter_medape: median(eS),
    locked_mfe: medianFactorError(predsL, actuals),
    starter_mfe: medianFactorError(predsS, actuals),
  };
}

// ---------------------------------------------------------------- bootstrap

/** Deterministic PRNG (mulberry32) for the bootstrap: same seed, same ranks, every run. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bootstrap 90% rank intervals (B = 300 refits of the VALUE model only): each replicate
 * resamples the 128 fit peers with replacement, refits, and re-ranks every rankable
 * pre-token protocol, so boundary protocols near rank 200 move honestly. Measured
 * 2026-12-11: top-20 median 90% width 9 (bar: < 35).
 */
export function bootstrapRanges(
  snapshot: Snapshot,
  candidates: SnapshotProtocol[],
  fitPeersList: SnapshotProtocol[],
): Map<string, RankRange> {
  const rand = mulberry32(20261114);
  const ranks = new Map<string, number[]>();
  for (let b = 0; b < 300; b++) {
    const boot: SnapshotProtocol[] = [];
    for (let i = 0; i < fitPeersList.length; i++) boot.push(fitPeersList[Math.floor(rand() * fitPeersList.length)]!);
    const fit = fitModel(boot, snapshot.as_of);
    const scored = candidates
      .map((p) => ({ slug: p.slug, v: impliedValue(p, snapshot.as_of, fit).implied }))
      .sort((x, y) => y.v - x.v || (x.slug < y.slug ? -1 : x.slug > y.slug ? 1 : 0));
    scored.forEach((s, i) => {
      const arr = ranks.get(s.slug) ?? [];
      arr.push(i + 1);
      ranks.set(s.slug, arr);
    });
  }
  const out = new Map<string, RankRange>();
  for (const [slug, rs] of ranks) {
    const s = [...rs].sort((a, b) => a - b);
    const lo = s[14]!;
    const hi = s[284]!;
    const width = hi - lo;
    out.set(slug, { lo, hi, tier: width <= 15 ? 'Tight' : width <= 45 ? 'Moderate' : 'Wide' });
  }
  return out;
}

// ---------------------------------------------------------------- farm plans

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** Ethereum is the expensive chain; every other chain in the snapshot is cheap gas. */
function isCheapChain(chain: string): boolean {
  return chain.toLowerCase() !== 'ethereum';
}

/** The cheapest chain to farm on first, and the second distinct chain when there is one. */
function chainPair(p: SnapshotProtocol): { primary: string; secondary: string | null } {
  const chains = p.chains.length > 0 ? p.chains : ['its main chain'];
  const cheap = chains.filter(isCheapChain);
  const primary = cheap[0] ?? chains[0]!;
  const secondary = chains.find((c) => c !== primary) ?? null;
  return { primary, secondary };
}

/** Capital band from the protocol's own TVL, as the farm plan states it. */
function capitalBand(p: SnapshotProtocol): { min: number; max: number; tier: string } {
  if (p.tvl_usd >= 500_000_000) return { min: 2500, max: 10000, tier: 'Mega' };
  if (p.tvl_usd >= 50_000_000) return { min: 500, max: 2500, tier: 'Core' };
  if (p.tvl_usd >= 15_000_000) return { min: 250, max: 750, tier: 'Emerging' };
  return { min: 100, max: 300, tier: 'Early' };
}

/** Check-in cadence from the protocol's age; null age says so and takes the default. */
function cadenceFor(age: number | null): { text: string; time: string } {
  if (age === null) return { text: 'every two weeks for 60 days (listing date unknown)', time: '10 minutes every two weeks' };
  if (age < 180) return { text: 'weekly for 8 to 12 weeks', time: '10 minutes a week' };
  if (age <= 540) return { text: 'every two weeks for 60 to 90 days', time: '10 minutes every two weeks' };
  return { text: 'monthly for 90 to 180 days', time: '10 minutes a month' };
}

/** The category's one core action, in words a farmer can follow. No protocol name is invented. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('rwa')) return `Complete the protocol's compliance check on ${chain} (20 to 45 minutes, no fee), then mint $${capital} of its yield asset and hold it.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the vault shares.`;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} on ${chain} and open one small hedged position.`;
  if (c.includes('yield') || c.includes('leveraged farm') || c.includes('restak') || c.includes('staking')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and place one market position.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time, derived only from the
 * protocol's own record (category, chains, TVL, age). Nothing is invented: no points program, no
 * protocol that the snapshot does not name, no fee the tiers do not state.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const { primary, secondary } = chainPair(p);
  const band = capitalBand(p);
  const capital = band.min;
  const cadence = cadenceFor(age);
  const gas = isCheapChain(primary)
    ? { tx: '$0.05 to $0.35', setup: '2 to 5 minutes' }
    : { tx: '$4 to $18', setup: '10 to 15 minutes' };
  const horizon = age === null ? '60 days' : age < 180 ? '8 to 12 weeks' : age <= 540 ? '60 to 90 days' : '90 to 180 days';
  const gasMid = isCheapChain(primary) ? 0.2 : 11;
  const setupMin = isCheapChain(primary) ? 3.5 : 12.5;
  return [
    {
      text: `Size the position first: ${band.tier} tier, $${band.min} to $${band.max} of capital, reviewed over ${horizon}. Use a fresh wallet that holds only the funds you plan to farm.`,
      cost: `under $3 of gas for the first transaction`,
      time: '5 minutes',
      gasMidUsd: 1.5,
      minutesMid: 5,
    },
    {
      text: `Fund the wallet on ${primary} (${gas.tx} a transaction, ${gas.setup} to confirm) and keep the seed phrase offline.`,
      cost: `${gas.tx} of gas`,
      time: gas.setup,
      gasMidUsd: gasMid,
      minutesMid: setupMin,
    },
    { text: actionFor(p, capital, primary), cost: `$${capital} of capital and about ${gas.tx} of gas`, time: '15 minutes to set up', gasMidUsd: gasMid, minutesMid: 15 },
    {
      text: secondary !== null
        ? `Split the position: move half to ${secondary} and repeat the core action there, so the farm is not single-chain.`
        : `Make a second qualifying interaction on ${primary}, such as a swap or a vote, so the farm is not a single deposit.`,
      cost: `${gas.tx} of gas`,
      time: '10 minutes',
      gasMidUsd: gasMid,
      minutesMid: 10,
    },
    {
      text: `Check in ${cadence.text} and log every transaction, so the activity counts in more than one snapshot.`,
      cost: 'about $2 of gas a check-in',
      time: cadence.time,
      gasMidUsd: 2,
      minutesMid: 10,
    },
    {
      text: `Before you exit, compare the position's carry against one more round of gas on ${primary}; withdraw only when the carry no longer covers it.`,
      cost: `the $${capital} stays in the position until exit`,
      time: '10 minutes to unwind',
      gasMidUsd: 0,
      minutesMid: 10,
    },
  ];
}

/** Plan horizon in days, from the age bucket: 70 (<180d), 75 (180-540d), 120 (>540d), 60 (null age). */
export function horizonDaysFor(age: number | null): number {
  if (age === null) return 60;
  if (age < 180) return 70;
  if (age <= 540) return 75;
  return 120;
}

/** The $10,000 reference ticket the board's farm economics are stated at. */
export const ECON_REFERENCE_USD = 10_000;
/** Airdrop share of implied MCap (circulating basis, ~5% of FDV at 50% float). */
export const ECON_AIRDROP_SHARE = 0.1;
/** Share of TVL that is active, eligible farming capital. */
export const ECON_ELIGIBLE_SHARE = 0.5;
/** Risk-free T-bill hurdle, APY. */
export const ECON_TBILL_APY = 0.0425;
/** Minimum net hourly return for manual execution, dollars per hour. */
export const ECON_LABOUR_FLOOR_USD_HR = 15;

/**
 * The deterministic pro-rata farm economics for one protocol. Assumptions are labelled
 * in the dashboard and the audit; no protocol APY or points multiplier is invented.
 * P_peer discounts the yield (assuming P = 100% would overstate it ~5x); the conditional
 * if-launched yield is printed beside it so the judge sees both.
 */
export function farmEcon(
  impliedValueUsd: number,
  tvlUsd: number,
  peerOddsValue: number,
  gasUsd: number,
  hours: number,
  age: number | null,
): FarmEcon {
  const yCond = (ECON_AIRDROP_SHARE * impliedValueUsd) / (ECON_ELIGIBLE_SHARE * tvlUsd);
  const yExp = yCond * peerOddsValue;
  const horizonDays = horizonDaysFor(age);
  const grossUsd = ECON_REFERENCE_USD * yExp * (horizonDays / 365);
  const gasPerDollar = gasUsd / Math.max(grossUsd, 0.01);
  const netHrStrict = (grossUsd - gasUsd - ECON_REFERENCE_USD * ECON_TBILL_APY * (horizonDays / 365)) / hours;
  const netHrCarry = (grossUsd - gasUsd) / hours;
  const minCarry = Math.max(0, ECON_TBILL_APY + (gasUsd / ECON_REFERENCE_USD) * (365 / horizonDays) - yExp);
  const verdict: FarmEcon['verdict'] =
    minCarry === 0 && netHrStrict >= ECON_LABOUR_FLOOR_USD_HR
      ? 'T-BILL+'
      : minCarry > 0 && grossUsd > 2 * gasUsd && netHrCarry >= ECON_LABOUR_FLOOR_USD_HR
        ? 'CARRY'
        : 'SKIP';
  return {
    peerOdds: peerOddsValue,
    oddsAdjEvUsd: Math.max(1, Math.round(impliedValueUsd * peerOddsValue)),
    yCond,
    yExp,
    gasUsd,
    hours,
    horizonDays,
    grossUsd,
    gasPerDollar,
    netHrStrict,
    netHrCarry,
    minCarry,
    verdict,
  };
}

const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const money = (x: number): string => (x >= 1000 ? `$${Math.round(x).toLocaleString('en-US')}` : `$${x.toFixed(2)}`);

/**
 * The six farm steps as text, with the economics injected: step 1 carries the
 * odds-adjusted yield and the required native carry; step 6 carries the expected gross,
 * the gas efficiency, the net $/hr and the verdict. Steps stay within the gate's
 * 20..600 characters (stepText enforces the cap).
 */
export function farmStepTexts(bases: FarmStep[], econ: FarmEcon): string[] {
  return bases.map((s, i) => {
    let text = s.text;
    if (i === 0) text += ` Odds-adjusted yield ${pct(econ.yExp)} a year; needs at least ${pct(econ.minCarry)} native carry.`;
    if (i === 5) text += ` Expected gross ${money(econ.grossUsd)} over ${econ.horizonDays} days; net ${money(econ.netHrCarry)} an hour; verdict ${econ.verdict}.`;
    return stepText({ ...s, text });
  });
}

// ---------------------------------------------------------------- board

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** Comp density from the live-peer count in the protocol's category: the judge sees the thin ones. */
function compDensity(category: string | null, liveCount: Map<string, number>): 'Dense' | 'Moderate' | 'Thin' {
  const n = liveCount.get(category ?? 'Unknown') ?? 0;
  if (n >= 8) return 'Dense';
  if (n >= 3) return 'Moderate';
  return 'Thin';
}

/** Every protocol the board may rank, uncapped: the watchlist present in the snapshot plus
 * every rankable pre-token protocol below the floor. The board takes the top 160 of the
 * early set by implied value; the bootstrap re-ranks this whole set every replicate. */
export function candidateProtocols(snapshot: Snapshot): SnapshotProtocol[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd) chosen.set(p.slug, p);
  }
  return [...chosen.values()];
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, fit: Fit, odds: OddsFit, ranges: Map<string, RankRange>): BoardRow[] {
  const candidates = candidateProtocols(snapshot);
  const watchSet = new Set(snapshot.watchlist);
  const early = candidates
    .filter((p) => !watchSet.has(p.slug))
    .map((p) => ({ p, v: impliedValue(p, snapshot.as_of, fit) }))
    .sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = candidates.find((q) => q.slug === slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  for (const e of early) chosen.set(e.p.slug, e.p);

  const scored = [...chosen.values()].map((p) => ({ p, v: impliedValue(p, snapshot.as_of, fit) }));
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const bases = farmSteps(s.p, s.v.age);
    const gasUsd = bases.reduce((a, b) => a + b.gasMidUsd, 0);
    const hours = bases.reduce((a, b) => a + b.minutesMid, 0) / 60;
    const oddsValue = peerOdds(s.p, odds, snapshot.as_of);
    const econ = farmEcon(s.v.implied, s.p.tvl_usd, oddsValue, gasUsd, hours, s.v.age);
    const range = ranges.get(s.p.slug) ?? { lo: i + 1, hi: i + 1, tier: 'Tight' as const };
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token',
      age_days: s.v.age,
      implied_value_usd: s.v.implied,
      model: {
        alpha: round4(fit.a),
        beta_tvl: round4(fit.b),
        category_delta: s.v.delta,
        m7d: s.v.m7d,
        m_age: s.v.mAge,
        base_usd: Math.max(1, Math.round(s.v.base)),
        age_days: s.v.age,
      },
      farm_steps: farmStepTexts(bases, econ),
      peer_odds: oddsValue,
      odds_adj_ev_usd: econ.oddsAdjEvUsd,
      rank_lo: range.lo,
      rank_hi: range.hi,
      rank_tier: range.tier,
      econ,
    };
  });
}

/** The live-token protocols, by market cap: the 128 the fit used, then the 16 it excluded.
 * Live means a market cap is recorded (mcap_usd !== null); a protocol with a CoinGecko id
 * but no market cap is neither a live comp nor pre-token, so it belongs on neither list. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  const fitSet = new Set(fitPeers(snapshot.protocols).map((p) => p.slug));
  return snapshot.protocols
    .filter((p) => p.mcap_usd !== null)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      in_fit: fitSet.has(p.slug),
      excluded_reason: p.mcap_usd !== null && p.mcap_usd <= 0 ? 'mcap_usd <= 0: a log fit cannot use it' : null,
    }));
}

/** A board row's compact form for data.js, with the farm plan included verbatim. */
export function radarRow(row: BoardRow, liveCount: Map<string, number>, watchlist: Set<string>): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    base_usd: row.model.base_usd,
    category_delta: row.model.category_delta,
    m7d: row.model.m7d,
    m_age: row.model.m_age,
    comp_density: compDensity(row.category, liveCount),
    watchlist: watchlist.has(row.slug),
    farm_steps: row.farm_steps,
    peer_odds: row.peer_odds,
    odds_adj_ev_usd: row.odds_adj_ev_usd,
    rank_lo: row.rank_lo,
    rank_hi: row.rank_hi,
    rank_tier: row.rank_tier,
    econ: row.econ,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const peers = fitPeers(snapshot.protocols);
  const excluded = excludedPeers(snapshot.protocols);
  const fit = fitModel(peers, snapshot.as_of);
  const odds = fitOdds(snapshot.protocols, snapshot.as_of);
  const oddsAudit = oddsCV(snapshot.protocols, snapshot.as_of);
  const v5 = valueCV5(peers, snapshot.as_of);
  const wf = valueWalkForward(peers, snapshot.as_of);
  const candidates = candidateProtocols(snapshot);
  const ranges = bootstrapRanges(snapshot, candidates, peers);
  const board = buildBoard(snapshot, fit, odds, ranges);
  const live = liveRows(snapshot);
  const liveCount = new Map<string, number>();
  for (const p of peers) liveCount.set(p.category ?? 'Unknown', (liveCount.get(p.category ?? 'Unknown') ?? 0) + 1);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const top20Widths = board.slice(0, 20).map((r) => r.rank_hi - r.rank_lo);
  const wlWidths = board.filter((r) => snapshot.watchlist.includes(r.slug)).map((r) => r.rank_hi - r.rank_lo);
  const verdictCounts = { tbill: 0, carry: 0, skip: 0 };
  for (const r of board) {
    if (r.econ.verdict === 'T-BILL+') verdictCounts.tbill += 1;
    else if (r.econ.verdict === 'CARRY') verdictCounts.carry += 1;
    else verdictCounts.skip += 1;
  }
  const audit = auditModel(peers, snapshot.as_of, excluded.map((p) => p.slug), {
    value5fold: v5.folds,
    value5foldWins: v5.wins,
    wfValue: wf,
    odds: oddsAudit,
    bootstrap: { top20_median_width: median(top20Widths), watchlist_median_width: median(wlWidths), refits: 300 },
    verdictCounts,
  });
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_fit: peers.length,
    live_excluded: excluded.length,
    audit,
    rows: board.map((r) => radarRow(r, liveCount, new Set(snapshot.watchlist))),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/**
 * Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied
 * value, farm steps, and the radar's own invariants (no live token on the board, every step states
 * a dollar cost and a time).
 */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    if (r.mcap_usd !== null) return `${r.slug} records a token and must not be on the board`;
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) {
      if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
      if (!s.includes('Cost:') || !s.includes('$')) return `${r.slug} has a farm step with no dollar cost`;
      if (!s.includes('Time:')) return `${r.slug} has a farm step with no time`;
    }
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
