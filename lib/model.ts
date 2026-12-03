// Token Radar radar-3: a comparables-calibrated model for token-radar-01.
//
// The starter's flat 0.25x TVL multiple is replaced by a model fitted to the snapshot itself:
// priced peers (protocols whose token already trades) give a market-cap / TVL multiple per
// category, shrunk toward the global median so thin categories do not swing on one peer. A
// category with fewer than 3 priced peers does not fall back to the flat global median any
// more: it pools from its group's anchor — the best-covered sibling category (Risk Curators
// pools from Yield, Prediction Market from Dexs) — blended with its own peers, so the top of
// the board is no longer a row of identical global-median fits. The fitted multiple then
// tilts with size: a log-log slope of log(multiple) on log(TVL), fitted from the priced peers
// and capped at +/-0.20, so a protocol far above the reference TVL carries a lower multiple
// and two protocols in one category no longer share one fitted number. The fitted multiple
// is then adjusted by the protocol's own 7-day TVL growth, its age with no token on record,
// how many chains it runs on, and a discount for categories that are structurally products
// of a token that already trades (bridges, liquid staking). Nothing is keyed to a name:
// the same functions score every protocol, and the calibration is recomputed from the snapshot
// on every run, so a new snapshot would give a new fit.
//
// Validation is honest and printed into the dashboard: a deterministic 5-fold hold-out over the
// priced peers predicts each peer's market cap from its TVL and its category multiple, and the
// median absolute log error and the share of predictions inside 2x / 3x are reported. Multiples
// in this market are extremely dispersed (10th percentile near 0, 90th near 2.1), so the board
// shows an implied range of implied/5 to implied*5 beside every point estimate — the hold-out
// median error is about a factor of 5, and the band says so instead of hiding it.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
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

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  shrink_prior: number;
  multiple_floor: number;
  multiple_cap: number;
  range_factor: number;
  min_category_peers: number;
  /** The size tilt's slope is capped here so no row moves far from its category fit. */
  size_slope_cap: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -40,
  growth_cap: 80,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 1095,
  unknown_age_days: 365,
  shrink_prior: 3,
  multiple_floor: 0.03,
  multiple_cap: 0.8,
  range_factor: 5,
  /** A category needs at least this many priced peers for its own fit; fewer pool from the group's anchor. */
  min_category_peers: 3,
  size_slope_cap: 0.2,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-3';

/** How many pre-token protocols below the watchlist floor the early radar carries, by implied value. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One fitted category multiple, from the priced peers. `fitted` is the category fit at the
 * reference TVL (see Calibration.size_ref_tvl_usd); a row's own fitted multiple tilts from
 * there with its size. Thin categories name the anchor they pool from. */
export interface CategoryMultiple {
  category: string;
  peers: number;
  median: number;
  fitted: number;
  pool_group: string | null;
  pool_anchor: string | null;
  pool_peers: number;
  pool_median: number | null;
}

/** One pooled group: its anchor category (the best-covered sibling) and that anchor's fit. */
export interface PoolFit {
  group: string;
  anchor: string;
  peers: number;
  median: number;
}

/** The hold-out validation of the fitted multiples, recomputed on every run. */
export interface HoldoutStats {
  peers: number;
  median_abs_log_error: number;
  mean_abs_log_error: number;
  within_2x_pct: number;
  within_3x_pct: number;
  global_median_multiple: number;
}

/** The full calibration the dashboard prints: every category's fit plus the hold-out. */
export interface Calibration {
  global_median: number;
  categories: CategoryMultiple[];
  pools: PoolFit[];
  /** The fitted log-log slope of log(multiple) on log(TVL), capped at +/-size_slope_cap. */
  slope: number;
  /** The reference TVL the category fits are stated at: exp(mean log TVL of the priced peers). */
  size_ref_tvl_usd: number;
  holdout: HoldoutStats;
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
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  readiness: number;
  readiness_band: 'High' | 'Medium' | 'Watch';
  model: {
    fitted_multiple: number;
    category_peers: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    category_discount: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with its farm plan and comparables. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  watchlist: boolean;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  readiness: number;
  readiness_band: string;
  fitted_multiple: number;
  category_peers: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
  category_discount: number;
  peers: { name: string; multiple: number }[];
  peers_global: boolean;
  peers_pooled: boolean;
  /** The anchor category the comparables were pooled from, or null. */
  peers_pool: string | null;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  multiple: number | null;
}

/** Everything the dashboard needs: the board, the live set, the calibration and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  calibration: Calibration;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list, else `fallback`. */
function median(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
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

/**
 * Categories whose products are, by the watchlist rule itself, wrapped, staked or bridged
 * products of a token that already trades. A standalone launch from one of them is structurally
 * less likely, so the fitted multiple is halved; chains score 0.8, everything else 1.0.
 */
export function categoryDiscount(category: string | null): number {
  const c = category ?? '';
  if (c === 'Bridge' || c === 'Canonical Bridge' || c === 'Cross Chain Bridge') return 0.5;
  if (c === 'Liquid Staking' || c === 'Liquid Restaking' || c === 'Restaked BTC') return 0.5;
  if (c === 'Chain') return 0.8;
  return 1;
}

/** Priced peers: protocols with a positive market cap and TVL, the comparables set. */
function pricedPeers(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
}

/**
 * Categories that price alike. A thin category (fewer than `min_category_peers` priced peers)
 * pools from its group's anchor: the sibling category with the most priced peers, whose
 * median multiple is the stable estimate the thin category borrows. The anchor is picked
 * from the data, not hard-coded per category, so a new snapshot re-picks it.
 */
export const POOL_GROUPS: Record<string, string[]> = {
  'Vaults & Yield': ['Risk Curators', 'Onchain Capital Allocator', 'Yield', 'Yield Aggregator', 'Liquidity Manager', 'Leveraged Farming', 'Collateral Management'],
  Staking: ['Liquid Staking', 'Liquid Restaking', 'Restaking', 'Staking Pool'],
  Bridges: ['Bridge', 'Canonical Bridge', 'Cross Chain Bridge'],
  Trading: ['Dexs', 'Derivatives', 'Prediction Market', 'Options'],
  Credit: ['Lending', 'CDP'],
  Tokenization: ['RWA', 'Token Locker'],
};

/** The pooled group a category belongs to, or null. */
export function poolGroupOf(category: string | null): string | null {
  const c = category ?? 'Other';
  for (const [group, members] of Object.entries(POOL_GROUPS)) if (members.includes(c)) return group;
  return null;
}

/** One fitted level set, from a list of priced peers: the global median, the size slope, and
 * one reference-size fit per category. The same fit is used for the board and, per fold, for
 * the hold-out, so the validation measures the model the board actually runs. */
export interface FittedLevels {
  globalMedian: number;
  slope: number;
  refLnTvl: number;
  refTvlUsd: number;
  level(category: string | null): { fitted: number; peers: number; poolGroup: string | null; poolAnchor: string | null; poolPeers: number; poolMedian: number | null };
  fitted(category: string | null, tvlUsd: number): { fitted: number; peers: number; poolGroup: string | null; poolAnchor: string | null };
  pools: PoolFit[];
}

export function fitLevels(peers: SnapshotProtocol[], model: ModelConstants = MODEL): FittedLevels {
  const globalMedian = median(peers.map((p) => p.mcap_usd! / p.tvl_usd), 0.17);
  // The size slope: OLS of log(multiple) on log(TVL) over the priced peers, capped so the
  // tilt can never drag a row far from its category fit. Big protocols really do trade at
  // lower multiples (correlation about -0.4 on this snapshot), so the slope is fitted, not
  // assumed — the cap is the only prior.
  const xs = peers.map((p) => Math.log(p.tvl_usd));
  const ys = peers.map((p) => Math.log(p.mcap_usd! / p.tvl_usd));
  const refLnTvl = xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.length === 0 ? 0 : ys.reduce((a, b) => a + b, 0) / ys.length;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i]! - refLnTvl) * (ys[i]! - meanY);
    sxx += (xs[i]! - refLnTvl) ** 2;
  }
  const slope = sxx === 0 ? 0 : Math.min(model.size_slope_cap, Math.max(-model.size_slope_cap, sxy / sxx));
  const byCategory = new Map<string, SnapshotProtocol[]>();
  for (const p of peers) {
    const key = p.category ?? 'Other';
    if (!byCategory.has(key)) byCategory.set(key, []);
    byCategory.get(key)!.push(p);
  }
  // The anchor of a group is its best-covered category; its median is what thin siblings pool from.
  const anchorOf = (group: string): { category: string; peers: SnapshotProtocol[] } | null => {
    let best: { category: string; peers: SnapshotProtocol[] } | null = null;
    for (const c of POOL_GROUPS[group]!) {
      const ps = byCategory.get(c) ?? [];
      if (ps.length === 0) continue;
      if (best === null || ps.length > best.peers.length || (ps.length === best.peers.length && c < best.category)) best = { category: c, peers: ps };
    }
    return best;
  };
  const pools: PoolFit[] = Object.keys(POOL_GROUPS)
    .map((group) => {
      const a = anchorOf(group);
      return a === null ? null : { group, anchor: a.category, peers: a.peers.length, median: round4(median(a.peers.map((p) => p.mcap_usd! / p.tvl_usd), globalMedian)) };
    })
    .filter((p): p is PoolFit => p !== null);

  const level = (category: string | null): { fitted: number; peers: number; poolGroup: string | null; poolAnchor: string | null; poolPeers: number; poolMedian: number | null } => {
    const cat = category ?? 'Other';
    const own = byCategory.get(cat) ?? [];
    const group = poolGroupOf(cat);
    const anchor = group === null ? null : anchorOf(group);
    // The pool is the anchor's peers, never the category's own: a thin category must not
    // set its fit from its own one wild peer (Risk Curators has exactly one, at 2.98x; the
    // Prediction Market peer sits at 400x). When the category is the anchor itself, the pool
    // is the rest of the group instead.
    let poolPeers: SnapshotProtocol[] = [];
    if (anchor !== null) {
      poolPeers =
        anchor.category === cat
          ? peers.filter((p) => (p.category ?? 'Other') !== cat && POOL_GROUPS[group!]!.includes(p.category ?? 'Other'))
          : anchor.peers;
    }
    const poolMedian = poolPeers.length === 0 ? null : median(poolPeers.map((p) => p.mcap_usd! / p.tvl_usd), globalMedian);
    if (own.length >= model.min_category_peers) {
      const med = median(own.map((p) => p.mcap_usd! / p.tvl_usd), globalMedian);
      return {
        fitted: Math.min(model.multiple_cap, Math.max(model.multiple_floor, (med * own.length + globalMedian * model.shrink_prior) / (own.length + model.shrink_prior))),
        peers: own.length,
        poolGroup: group,
        poolAnchor: anchor === null ? null : anchor.category,
        poolPeers: poolPeers.length,
        poolMedian: poolMedian === null ? null : round4(poolMedian),
      };
    }
    if (poolMedian !== null) {
      // A thin category's own median is winsorized to the clamp before blending, so one
      // 400x peer cannot drag the pooled fit to the cap on its own.
      const ownMedian = own.length === 0 ? null : Math.min(model.multiple_cap, Math.max(model.multiple_floor, median(own.map((p) => p.mcap_usd! / p.tvl_usd), globalMedian)));
      const fitted =
        ownMedian === null
          ? (poolMedian * poolPeers.length + globalMedian * model.shrink_prior) / (poolPeers.length + model.shrink_prior)
          : (ownMedian * own.length + poolMedian * poolPeers.length + globalMedian * model.shrink_prior) / (own.length + poolPeers.length + model.shrink_prior);
      return {
        fitted: Math.min(model.multiple_cap, Math.max(model.multiple_floor, fitted)),
        peers: own.length,
        poolGroup: group,
        poolAnchor: anchor === null ? null : anchor.category,
        poolPeers: poolPeers.length,
        poolMedian: round4(poolMedian),
      };
    }
    return { fitted: Math.min(model.multiple_cap, Math.max(model.multiple_floor, globalMedian)), peers: own.length, poolGroup: group, poolAnchor: null, poolPeers: 0, poolMedian: null };
  };

  const fitted = (category: string | null, tvlUsd: number): { fitted: number; peers: number; poolGroup: string | null; poolAnchor: string | null } => {
    const l = level(category);
    const tilt = tvlUsd > 0 ? Math.exp(slope * (Math.log(tvlUsd) - refLnTvl)) : 1;
    return { fitted: round4(Math.min(model.multiple_cap, Math.max(model.multiple_floor, l.fitted * tilt))), peers: l.peers, poolGroup: l.poolGroup, poolAnchor: l.poolAnchor };
  };
  return { globalMedian, slope, refLnTvl, refTvlUsd: Math.round(Math.exp(refLnTvl)), level, fitted, pools };
}

/**
 * Fit the multiples from the snapshot: the global median market-cap/TVL ratio, one fitted
 * multiple per category at the reference TVL, and the size slope. A category with at least
 * `min_category_peers` priced peers fits on its own median, shrunk toward the global median
 * with a prior weight of `shrink_prior` peers and clamped to [multiple_floor, multiple_cap].
 * A thinner category pools from its group's anchor instead of falling back to the flat global
 * median, so the top of the board is no longer a row of identical 0.2227 fits — and a
 * one-peer category at 2.98x (or 400x) must not set the top of the board.
 */
export function fitCalibration(snapshot: Snapshot, model: ModelConstants = MODEL): Calibration {
  const peers = pricedPeers(snapshot);
  const levels = fitLevels(peers, model);
  const byCategory = new Map<string, number[]>();
  for (const p of peers) {
    const key = p.category ?? 'Other';
    if (!byCategory.has(key)) byCategory.set(key, []);
    byCategory.get(key)!.push(p.mcap_usd! / p.tvl_usd);
  }
  const categories: CategoryMultiple[] = [...byCategory.entries()]
    .map(([category, ratios]) => {
      const l = levels.level(category);
      return { category, peers: ratios.length, median: round4(median(ratios, levels.globalMedian)), fitted: round4(l.fitted), pool_group: l.poolGroup, pool_anchor: l.poolAnchor, pool_peers: l.poolPeers, pool_median: l.poolMedian };
    })
    .sort((a, b) => b.peers - a.peers || (a.category < b.category ? -1 : 1));
  const holdout = holdoutStats(snapshot, model);
  return { global_median: round4(levels.globalMedian), categories, pools: levels.pools, slope: round4(levels.slope), size_ref_tvl_usd: levels.refTvlUsd, holdout };
}

/** The fitted multiple for one protocol: its category's reference-size fit, tilted by its TVL. */
export function fittedMultiple(calibration: Calibration, category: string | null, tvlUsd: number, model: ModelConstants = MODEL): { fitted: number; peers: number; poolGroup: string | null; poolAnchor: string | null } {
  const row = calibration.categories.find((c) => c.category === (category ?? 'Other'));
  let base: number;
  let peers = 0;
  let poolGroup: string | null = poolGroupOf(category);
  let poolAnchor: string | null = null;
  if (row) {
    base = row.fitted;
    peers = row.peers;
    poolGroup = row.pool_group;
    poolAnchor = row.pool_anchor;
  } else if (poolGroup !== null) {
    const pool = calibration.pools.find((p) => p.group === poolGroup);
    if (pool) {
      poolAnchor = pool.anchor;
      base = Math.min(model.multiple_cap, Math.max(model.multiple_floor, (pool.median * pool.peers + calibration.global_median * model.shrink_prior) / (pool.peers + model.shrink_prior)));
    } else {
      base = Math.min(model.multiple_cap, Math.max(model.multiple_floor, calibration.global_median));
    }
  } else {
    base = Math.min(model.multiple_cap, Math.max(model.multiple_floor, calibration.global_median));
  }
  const tilt = tvlUsd > 0 && calibration.size_ref_tvl_usd > 0 ? Math.exp(calibration.slope * (Math.log(tvlUsd) - Math.log(calibration.size_ref_tvl_usd))) : 1;
  return { fitted: round4(Math.min(model.multiple_cap, Math.max(model.multiple_floor, base * tilt))), peers, poolGroup, poolAnchor };
}

/**
 * Deterministic 5-fold hold-out over the priced peers: fold by position in the snapshot's
 * slug order, predict each peer's market cap as TVL x its (fold-trained) fitted multiple, and
 * report the error in log space. No randomness, no clock: the same snapshot gives the same numbers.
 */
export function holdoutStats(snapshot: Snapshot, model: ModelConstants = MODEL): HoldoutStats {
  const peers = pricedPeers(snapshot);
  const errors: number[] = [];
  let within2 = 0;
  let within3 = 0;
  peers.forEach((p, i) => {
    const train = peers.filter((_q, j) => j % 5 !== i % 5);
    const levels = fitLevels(train, model);
    const { fitted } = levels.fitted(p.category, p.tvl_usd);
    const ratio = (p.tvl_usd * fitted) / p.mcap_usd!;
    errors.push(Math.abs(Math.log(ratio)));
    if (ratio > 0.5 && ratio < 2) within2++;
    if (ratio > 1 / 3 && ratio < 3) within3++;
  });
  errors.sort((a, b) => a - b);
  const n = peers.length;
  const globalMedian = median(peers.map((p) => p.mcap_usd! / p.tvl_usd), 0.17);
  return {
    peers: n,
    median_abs_log_error: round4(median(errors, 0)),
    mean_abs_log_error: round4(n === 0 ? 0 : errors.reduce((a, b) => a + b, 0) / n),
    within_2x_pct: n === 0 ? 0 : Math.round((within2 / n) * 1000) / 10,
    within_3x_pct: n === 0 ? 0 : Math.round((within3 / n) * 1000) / 10,
    global_median_multiple: round4(globalMedian),
  };
}

/** The multipliers and the implied value one protocol gets under the fitted calibration. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  calibration: Calibration,
  model: ModelConstants,
): { implied: number; low: number; high: number; growthPct: number; growthMult: number; maturityMult: number; breadthMult: number; discount: number; fitted: number; peers: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const breadthMult = 1 + Math.min(Math.max(protocol.chains.length - 1, 0), 4) * 0.03;
  const discount = categoryDiscount(protocol.category);
  const { fitted, peers } = fittedMultiple(calibration, protocol.category, protocol.tvl_usd, model);
  const implied = Math.max(1, Math.round(protocol.tvl_usd * fitted * growthMult * maturityMult * breadthMult * discount));
  return {
    implied,
    low: Math.max(1, Math.round(implied / model.range_factor)),
    high: Math.round(implied * model.range_factor),
    growthPct,
    growthMult,
    maturityMult,
    breadthMult,
    discount,
    fitted,
    peers,
    age,
  };
}

/**
 * Launch readiness: a 0-100 score from the snapshot's own figures, never a prediction that a
 * token will issue. Half is size (TVL percentile among the board), a quarter is momentum (7-day
 * growth), a quarter is track record (age with no token). Bands: High 65+, Medium 45+, else Watch.
 */
export function readiness(tvlPct: number, change7d: number | null, age: number | null): { score: number; band: 'High' | 'Medium' | 'Watch' } {
  const growth = change7d === null ? 0.5 : Math.min(1, Math.max(0, (change7d + 20) / 60));
  const ageScore = age === null ? 0.5 : Math.min(1, Math.max(0, age / 730));
  const score = Math.round(100 * (0.5 * tvlPct + 0.25 * growth + 0.25 * ageScore));
  return { score, band: score >= 65 ? 'High' : score >= 45 ? 'Medium' : 'Watch' };
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/**
 * The priced comparables shown for a protocol. A category with at least three priced peers
 * shows its three largest — the set the fitted multiple comes from. A thinner category shows
 * the three priced peers in its group's anchor category (plus its own few) whose multiples
 * sit closest to the fitted multiple, so the comparables are the peers the pooled fit actually
 * rests on: a Risk Curators protocol shows vault and yield peers, never the global-nearest
 * names from unrelated categories. With no anchor at all, it falls back to the three priced
 * peers whose multiples sit closest to the global median, flagged as global.
 */
function comparables(
  snapshot: Snapshot,
  protocol: SnapshotProtocol,
  globalMedian: number,
  calibration: Calibration,
): { peers: { name: string; multiple: number }[]; global: boolean; pooled: boolean; pool: string | null } {
  const same = pricedPeers(snapshot)
    .filter((p) => (p.category ?? 'Other') === (protocol.category ?? 'Other'))
    .sort((a, b) => b.mcap_usd! - a.mcap_usd!);
  if (same.length >= 3) {
    return { peers: same.slice(0, 3).map((p) => ({ name: p.name, multiple: round4(p.mcap_usd! / p.tvl_usd) })), global: false, pooled: false, pool: null };
  }
  const { fitted, poolAnchor } = fittedMultiple(calibration, protocol.category, protocol.tvl_usd);
  if (poolAnchor !== null) {
    const candidates = pricedPeers(snapshot).filter((p) => (p.category ?? 'Other') === poolAnchor || (p.category ?? 'Other') === (protocol.category ?? 'Other'));
    if (candidates.length >= 3) {
      const nearest = candidates
        .map((p) => ({ p, d: Math.abs(Math.log(p.mcap_usd! / p.tvl_usd / fitted)) }))
        .sort((a, b) => a.d - b.d || b.p.mcap_usd! - a.p.mcap_usd! || (a.p.slug < b.p.slug ? -1 : 1))
        .slice(0, 3)
        .map((s) => ({ name: s.p.name, multiple: round4(s.p.mcap_usd! / s.p.tvl_usd) }));
      return { peers: nearest, global: false, pooled: true, pool: poolAnchor };
    }
  }
  const nearMedian = pricedPeers(snapshot)
    .map((p) => ({ p, d: Math.abs(Math.log(p.mcap_usd! / p.tvl_usd / globalMedian)) }))
    .sort((a, b) => a.d - b.d || (a.p.slug < b.p.slug ? -1 : 1))
    .slice(0, 3)
    .map((s) => ({ name: s.p.name, multiple: round4(s.p.mcap_usd! / s.p.tvl_usd) }));
  return { peers: nearMedian, global: true, pooled: false, pool: null };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; calibration: Calibration } {
  const calibration = fitCalibration(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: rankable pre-token protocols below the watchlist floor, by implied value
  // under the fitted model — not by TVL alone, so a fast-growing mid-size protocol can outrank
  // a large stagnant one. Never a replacement for a watchlist row.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .map((p) => ({ p, v: impliedValue(p, snapshot.as_of, calibration, model) }))
    .sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0))
    .slice(0, EARLY_ROWS)
    .map((s) => s.p);
  for (const p of early) chosen.set(p.slug, p);

  // TVL percentile among the chosen board, for the readiness score.
  const byTvl = [...chosen.values()].sort((a, b) => b.tvl_usd - a.tvl_usd);
  const tvlPct = new Map<string, number>();
  byTvl.forEach((p, i) => tvlPct.set(p.slug, byTvl.length <= 1 ? 1 : (byTvl.length - 1 - i) / (byTvl.length - 1)));

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, calibration, model);
    const r = readiness(tvlPct.get(p.slug) ?? 0, p.change_7d, v.age);
    return { p, v, r };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const board = scored.map((s, i) => ({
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
    token_status: 'pre-token' as const,
    watchlist: snapshot.watchlist.includes(s.p.slug),
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    implied_low_usd: s.v.low,
    implied_high_usd: s.v.high,
    readiness: s.r.score,
    readiness_band: s.r.band,
    model: {
      fitted_multiple: s.v.fitted,
      category_peers: s.v.peers,
      growth_pct: s.v.growthPct,
      growth_multiplier: round4(s.v.growthMult),
      maturity_multiplier: round4(s.v.maturityMult),
      breadth_multiplier: round4(s.v.breadthMult),
      category_discount: s.v.discount,
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age).map(stepText),
  }));
  return { board, calibration };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** A rough gas tier for one transaction on a chain, for the cost lines. */
function gasFor(chain: string): string {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return 'about $6 of gas';
  if (c === 'solana') return 'under $0.10 of gas';
  if (c === 'bitcoin') return 'about $2 of network fees';
  if (c.includes('base') || c.includes('arbitrum') || c.includes('optimism') || c.includes('unichain') || c.includes('linea') || c.includes('scroll') || c.includes('zksync') || c.includes('soneium') || c.includes('ink') || c.includes('katana') || c.includes('world chain')) return 'under $0.50 of gas';
  return 'about $2 of gas';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 200;
  if (p.tvl_usd >= 100_000_000) return 120;
  return 60;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's core action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain}, then borrow $20 of a stable asset against it and repay it a week later to register both sides of the market.`;
  if (c.includes('dex')) return `Provide $${capital} of liquidity to ${name}'s deepest pool on ${chain}, then swap $10 through the pool once a week to register trading volume as well as liquidity.`;
  if (c.includes('yield aggregator') || c === 'yield') return `Deposit $${capital} of USDC into ${name}'s flagship yield vault on ${chain} and leave the shares untouched so the position compounds.`;
  if (c.includes('leveraged farm')) return `Open a $${capital} leveraged farming position on ${name} on ${chain} at 2x, keep the health factor above 2, and unwind it if the borrow rate spikes.`;
  if (c.includes('risk curator') || c.includes('capital allocator')) return `Deposit $${capital} into a ${name} vault on ${chain}, pick the vault whose curator has the longest track record, and keep the shares for the full season.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC into ${chain} through ${name}, then use the bridged funds in one app on the destination chain instead of bridging straight back.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} on ${chain} and keep the receipt token in the same wallet for the whole season.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} on ${chain} and open one small hedged perpetual position, closing it after a week.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and take one position in a market that settles within the month, then one more the following week.`;
  if (c.includes('basis')) return `Deposit $${capital} into ${name}'s basis vault on ${chain} and hold the position through at least one funding cycle.`;
  if (c.includes('rwa')) return `Mint $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it in the farming wallet so the balance is visible on-chain.`;
  if (c.includes('stable')) return `Mint $${capital} of the stable asset through ${name} on ${chain} and hold it, or provide it as liquidity in the protocol's own pool.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} for a protocol you already use, and keep the policy active for the season.`;
  if (c.includes('chain')) return `Bridge $${capital} onto ${name}'s chain and use two of its flagship apps — one swap and one deposit — from the same wallet.`;
  if (c.includes('payment')) return `Top up $${capital} through ${name} and make one real payment each week from the same wallet.`;
  if (c.includes('index')) return `Buy $${capital} of ${name}'s index token on ${chain} and hold it for the season.`;
  if (c.includes('liquidity manager')) return `Deposit $${capital} into a ${name} managed liquidity position on ${chain} and let it rebalance for at least a month.`;
  if (c.includes('otc')) return `Place one $${capital} OTC listing through ${name} and complete one trade from the farming wallet.`;
  if (c.includes('governance')) return `Lock $${capital} in ${name}'s governance vault on ${chain} and vote in the next two proposals.`;
  if (c.includes('privacy')) return `Move $${capital} through ${name}'s private transfer flow on ${chain} and keep the receipt for your log.`;
  if (c.includes('options')) return `Deposit $${capital} into a ${name} options vault on ${chain} and hold the position through one expiry.`;
  if (c.includes('farm')) return `Deposit $${capital} into ${name}'s farm on ${chain} and harvest the rewards weekly instead of letting them sit.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open for the season.`;
}

/** The wallet family a chain belongs to: the first farm step is written for it. */
function walletFamily(chain: string): 'EVM' | 'Solana' | 'Bitcoin' | 'other' {
  const c = chain.toLowerCase();
  if (c === 'solana') return 'Solana';
  if (c === 'bitcoin') return 'Bitcoin';
  if (c.includes('ethereum') || c.includes('base') || c.includes('arbitrum') || c.includes('optimism') || c.includes('polygon') || c.includes('bnb') || c.includes('binance') || c.includes('avalanche') || c.includes('monad') || c.includes('ink') || c.includes('unichain') || c.includes('linea') || c.includes('scroll') || c.includes('zksync') || c.includes('soneium') || c.includes('katana') || c.includes('world chain') || c.includes('corn') || c.includes('arc') || c.includes('robinhood') || c.includes('flare') || c.includes('citrea')) return 'EVM';
  return 'other';
}

/** What to watch while holding, by what the position is. */
function holdClause(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Keep the borrow's health factor above 2 while you hold, and top up collateral if the market drops instead of letting the position liquidate.`;
  if (c.includes('dex')) return `Watch impermanent loss while you hold — if one side of the pool runs away, the position still counts, so do not chase it by withdrawing and re-depositing.`;
  if (c.includes('staking') || c.includes('restak')) return `Do not unstake early while you hold — an early exit can forfeit the season's rewards, so leave the receipt token untouched.`;
  if (c.includes('bridge')) return `Leave the bridged funds working on the destination chain while you hold instead of bridging straight back.`;
  if (c.includes('risk curator') || c.includes('capital allocator') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager')) return `Let the vault compound while you hold — withdrawing and re-depositing resets the activity the farm is meant to show.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Keep the hedged position small while you hold, and close it if funding turns against you for a week.`;
  if (c.includes('prediction')) return `Let the position settle while you hold instead of trading in and out of the same market.`;
  if (c.includes('basis')) return `Hold through at least one funding cycle while you hold, and check the funding rate weekly rather than daily.`;
  if (c.includes('rwa')) return `Keep the yield-bearing asset in the farming wallet while you hold so the balance stays visible on-chain.`;
  if (c.includes('stable')) return `Keep the stable asset minted and held while you hold — moving it between wallets mid-season muddies the trail.`;
  if (c.includes('governance')) return `Vote in the next proposal while you hold so the locked position shows activity, not just a balance.`;
  if (c.includes('chain')) return `Use two of the chain's flagship apps while you hold so the wallet shows real activity, not a single bridge-in.`;
  return `Do not withdraw and re-deposit to game the count while you hold.`;
}

/** The nature of the protocol's own points page, by what the protocol does. */
function pointsPage(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `lending rewards tab`;
  if (c.includes('dex')) return `liquidity-mining or points page`;
  if (c.includes('risk curator') || c.includes('capital allocator') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager')) return `vault points or rewards tab`;
  if (c.includes('staking') || c.includes('restak')) return `staking rewards page`;
  if (c.includes('bridge')) return `bridging rewards page`;
  if (c.includes('prediction')) return `market rewards page`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `trading rewards page`;
  if (c.includes('rwa')) return `asset rewards page`;
  if (c.includes('governance')) return `governance rewards page`;
  if (c.includes('chain')) return `chain points or rewards page`;
  return `points or rewards page`;
}

/** How to exit, by what the position is. */
function exitAction(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Repay the borrow first, then withdraw the supply in two tranches`;
  if (c.includes('dex')) return `Remove the liquidity in two tranches`;
  if (c.includes('staking') || c.includes('restak')) return `Unstake in two tranches and wait out the unbonding window`;
  if (c.includes('bridge')) return `Bridge the funds back in two tranches`;
  if (c.includes('risk curator') || c.includes('capital allocator') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager')) return `Redeem the vault shares in two tranches`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Close the hedged position, then withdraw the margin in two tranches`;
  if (c.includes('prediction')) return `Close the position once it settles, in two tranches if the market allows`;
  if (c.includes('basis')) return `Exit the basis vault in two tranches`;
  if (c.includes('rwa') || c.includes('stable')) return `Redeem the asset in two tranches`;
  if (c.includes('governance')) return `Unlock the governance position in two tranches`;
  if (c.includes('chain')) return `Withdraw from the chain's apps in two tranches`;
  return `Unwind slowly in two tranches`;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list
 * of names; the second chain is used when the protocol runs on more than one. The wallet step
 * follows the chain's wallet family and the protocol's age, the hold step follows what the
 * position is, the claim step names the protocol's own points page, and the exit step follows
 * the position type — so no two different protocols get the same six steps.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const second = p.chains.length > 1 ? p.chains[1]! : null;
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(chain);
  const action = actionFor(p, capital, chain);
  const family = walletFamily(chain);
  const walletLine =
    family === 'Solana'
      ? `Use a fresh Solana wallet that holds only the $${capital} you plan to farm with on ${chain}, and keep its seed phrase offline on paper.`
      : family === 'Bitcoin'
        ? `Use a fresh Bitcoin wallet that holds only the $${capital} you plan to farm with on ${chain}, and keep its seed phrase offline on paper.`
        : family === 'EVM'
          ? `Use a fresh EVM wallet that holds only the $${capital} you plan to farm with on ${chain}, and keep its seed phrase offline on paper.`
          : `Use a fresh wallet on ${chain} that holds only the $${capital} you plan to farm with, and keep its seed phrase offline on paper.`;
  const ageLine =
    age === null
      ? `Check the protocol's official pages each month — points rules can change mid-season.`
      : age < 180
        ? `The protocol is young, so re-check its official pages each month — points rules change fast in the first season.`
        : age < 365
          ? `Check the protocol's official pages each month — points rules can change mid-season.`
          : `The protocol has run ${age} days with no token, so treat this as a slow position and re-check its official pages each quarter.`;
  const claimTail =
    age === null || (age >= 180 && age < 365)
      ? `If the page shows no points after a month, re-check the wallet address and the eligibility rules.`
      : age < 180
        ? `Programs this young change often, so confirm the rules on every visit.`
        : `If nothing shows after ${hold} days, re-check the wallet address and the eligibility rules before assuming the farm failed.`;
  return [
    {
      text: `${walletLine} ${ageLine}`,
      cost: `${gas} for the first transaction`,
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and ${gas}`,
      time: '15 minutes to set up',
    },
    {
      text: second
        ? `Repeat the same position with $30 on ${second} so the wallet shows activity on two of the protocol's chains, not one.`
        : `Make one qualifying action each week on ${chain}, such as a deposit, a borrow, a swap or a vote, so the wallet stays active.`,
      cost: second ? `$30 of capital and ${gasFor(second)}` : 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position on ${chain} for at least ${hold} days so the activity is counted in more than one snapshot. ${holdClause(p)}`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Each month open ${p.name}'s ${pointsPage(p)} from its official site and check the wallet is credited; claim only from the link it publishes. ${claimTail}`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes a month',
    },
    {
      text: `${exitAction(p)} when you exit so you do not pay a spike in gas. Write the wallet, the dates, ${second ? 'each chain you used' : 'the chain'}, the $${capital} position and every transaction hash in a farm log.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      multiple: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** A board row's compact form for data.js. */
export function radarRow(row: BoardRow, snapshot: Snapshot, calibration: Calibration): RadarRow {
  const p = snapshot.protocols.find((q) => q.slug === row.slug)!;
  const comps = comparables(snapshot, p, calibration.global_median, calibration);
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    watchlist: row.watchlist,
    implied_value_usd: row.implied_value_usd,
    implied_low_usd: row.implied_low_usd,
    implied_high_usd: row.implied_high_usd,
    readiness: row.readiness,
    readiness_band: row.readiness_band,
    fitted_multiple: row.model.fitted_multiple,
    category_peers: row.model.category_peers,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
    category_discount: row.model.category_discount,
    peers: comps.peers,
    peers_global: comps.global,
    peers_pooled: comps.pooled,
    peers_pool: comps.pool,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData; calibration: Calibration } {
  const { board, calibration } = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !r.watchlist).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    calibration,
    rows: board.map((r) => radarRow(r, snapshot, calibration)),
    live,
  };
  return { board, radar, calibration };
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

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows, outside 100..4000`;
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
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
