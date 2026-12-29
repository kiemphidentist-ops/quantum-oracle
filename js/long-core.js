/* Quantum Oracle — Long-only: đặc trưng, điểm, hạng, kế hoạch lệnh.
   Không phụ thuộc DOM; chạy được trên trình duyệt và Node. Mọi ngưỡng đọc từ long_model.json. */
(function (root) {
'use strict';

const HOUR = 3600000;
const DAY = 86400000;

const finite = x => typeof x === 'number' && isFinite(x);
const num = x => { const v = +x; return isFinite(v) ? v : NaN; };

function floorHour(ms) { return Math.floor(ms / HOUR) * HOUR; }

function tickDecimals(tick) {
  if (!(tick > 0)) return 8;
  const s = String(tick);
  if (s.includes('e-')) return Math.min(16, +s.split('e-')[1] || 8);
  const i = s.indexOf('.');
  return i < 0 ? 0 : Math.min(16, s.length - i - 1);
}

function roundTick(p, tick) {
  if (!finite(p)) return NaN;
  if (!(tick > 0)) return p;
  const n = Math.round(p / tick) * tick;
  return +n.toFixed(tickDecimals(tick));
}

function transformValue(x, kind) {
  if (!finite(x)) return NaN;
  if (kind === 'log') return x > 0 ? Math.log(x) : NaN;
  if (kind === 'log1p') return x > -1 ? Math.log1p(x) : NaN;
  return x;
}

function zScore(x, feat, scoring) {
  const miss = scoring && finite(scoring.missing_z) ? scoring.missing_z : 0;
  if (x == null || !finite(+x)) return miss;
  const v = transformValue(+x, feat.transform);
  if (!finite(v) || !(feat.std > 0) || !finite(feat.mean)) return miss;
  const clip = scoring && finite(scoring.z_clip) ? scoring.z_clip : 2;
  const z = (v - feat.mean) / feat.std;
  return Math.max(-clip, Math.min(clip, z));
}

function interpScore(raw, map) {
  const xs = map && map.raw, ys = map && map.score;
  if (!xs || !ys || !xs.length) return NaN;
  if (!finite(raw)) return ys[0];
  if (raw <= xs[0]) return ys[0];
  const last = xs.length - 1;
  if (raw >= xs[last]) return ys[last];
  let lo = 0, hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= raw) lo = mid; else hi = mid;
  }
  const span = xs[hi] - xs[lo];
  const t = span ? (raw - xs[lo]) / span : 0;
  return ys[lo] + t * (ys[hi] - ys[lo]);
}

function trunc1(score) {
  if (!finite(score)) return NaN;
  return Math.trunc(score * 10) / 10;
}

function scoreFeatures(featMap, cfg) {
  const scoring = cfg.scoring || {};
  const parts = [];
  let raw = 0;
  for (const feat of cfg.features || []) {
    const x = featMap ? featMap[feat.name] : undefined;
    const z = zScore(x, feat, scoring);
    const contrib = (feat.weight || 0) * z;
    raw += contrib;
    parts.push({ name: feat.name, label: feat.label || feat.name, x, z, weight: feat.weight, contrib });
  }
  const score = interpScore(raw, cfg.score_map);
  return { raw, score, score1: trunc1(score), parts };
}

function topContribs(parts, n = 3) {
  return (parts || []).filter(p => p.contrib > 0).sort((a, b) => b.contrib - a.contrib).slice(0, n);
}

function closedBars(klines, now) {
  const raw = [];
  for (const k of klines || []) {
    if (!k || !(+k[6] < now)) continue;
    raw.push(k);
  }
  raw.sort((a, b) => +a[0] - +b[0]);
  if (!raw.length) return [];
  const out = [];
  let prev = null;
  for (const k of raw) {
    const t0 = +k[0];
    if (prev) {
      let expect = +prev[0] + HOUR;
      const c = +prev[4];
      while (expect < t0) {
        out.push([expect, String(c), String(c), String(c), String(c), '0', expect + HOUR - 1, '0', 0, '0', '0', '0']);
        expect += HOUR;
      }
    }
    out.push(k);
    prev = k;
  }
  return out;
}

function sumRange(bars, from, to, idx) {
  let s = 0;
  for (let k = from; k <= to; k++) s += +bars[k][idx];
  return s;
}

function maxHigh(bars, i, n) {
  let m = -Infinity;
  for (let k = i - n + 1; k <= i; k++) m = Math.max(m, +bars[k][2]);
  return m;
}
function minLow(bars, i, n) {
  let m = Infinity;
  for (let k = i - n + 1; k <= i; k++) m = Math.min(m, +bars[k][3]);
  return m;
}

function fundingSum24(rows, t) {
  let s = 0, any = false;
  for (const r of rows || []) {
    const h = floorHour(+r.fundingTime + 60000);
    if (t - 24 * HOUR < h && h <= t) { s += +r.fundingRate; any = true; }
  }
  return any ? s : 0;
}

function oiPoint(hist, t) {
  let best = null;
  for (const p of hist || []) {
    const ts = +p.timestamp;
    if (ts <= t && (!best || ts > +best.timestamp)) best = p;
  }
  if (!best) return null;
  if (t - +best.timestamp > 4 * HOUR) return null;
  const v = +best.sumOpenInterest;
  return finite(v) ? v : null;
}

function coinMeta(cfg, symbol) {
  const row = cfg && cfg.coins && cfg.coins[symbol];
  if (!row) return { circ: 0, hasSpot: null, known: false };
  return { circ: +row[0] || 0, hasSpot: +row[1] ? 1 : 0, known: true };
}

function computeFeatures(bars, ctx) {
  const i = bars.length - 1;
  if (i < 0) return null;
  const C = k => +bars[k][4];
  const t = +bars[i][0] + HOUR;
  const uni = (ctx.cfg && ctx.cfg.universe) || {};
  const meta = coinMeta(ctx.cfg, ctx.symbol);
  const out = {};

  const ret = n => (i >= n && C(i - n) > 0) ? C(i) / C(i - n) - 1 : NaN;
  out.r4 = ret(4);
  out.r24 = ret(24);
  out.r72 = ret(72);
  out.r7d = ret(168);

  if (i >= 167) {
    const hi = maxHigh(bars, i, 168), lo = minLow(bars, i, 168);
    out.rng7d = lo > 0 ? hi / lo - 1 : NaN;
    out.pos7d = hi > lo ? (C(i) - lo) / (hi - lo) : NaN;
    let atr = 0, atrN = 0;
    for (let k = i - 167; k <= i; k++) {
      const c = C(k);
      if (c > 0) { atr += (+bars[k][2] - +bars[k][3]) / c; atrN++; }
    }
    out.atr7d = atrN ? atr / atrN : NaN;
  } else {
    out.rng7d = out.pos7d = out.atr7d = NaN;
  }

  if (i >= 335) {
    const hi = maxHigh(bars, i, 336);
    out.dd14 = hi > 0 ? C(i) / hi - 1 : NaN;
  } else out.dd14 = NaN;

  if (i >= 334) {
    let mx = -Infinity;
    for (let k = i - 263; k <= i; k++) {
      let mn = Infinity;
      for (let j = k - 71; j <= k; j++) mn = Math.min(mn, C(j));
      if (mn > 0) mx = Math.max(mx, C(k) / mn - 1);
    }
    out.prior14 = finite(mx) ? mx : NaN;
  } else out.prior14 = NaN;

  const v24 = i >= 23 ? sumRange(bars, i - 23, i, 7) : NaN;
  out.v24 = v24;
  if (i >= 191 && finite(v24)) {
    const prev = sumRange(bars, i - 191, i - 24, 7) / 7;
    out.vs24 = prev > 0 ? v24 / prev : NaN;
    const qv = sumRange(bars, i - 23, i, 7);
    out.tk24 = qv > 0 ? sumRange(bars, i - 23, i, 10) / qv : NaN;
  } else {
    out.vs24 = out.tk24 = NaN;
  }

  out.f24 = fundingSum24(ctx.funding, t);

  if (!meta.known) {
    out.mcap = out.turn = out.oimc = out.nospot = NaN;
  } else {
    const mcap = meta.circ > 0 ? C(i) * meta.circ : NaN;
    const minM = uni.min_valid_mcap;
    out.mcap = finite(mcap) && (!(minM > 0) || mcap >= minM) ? mcap : NaN;
    out.turn = finite(out.mcap) && out.mcap > 0 && finite(v24) ? v24 / out.mcap : NaN;
    out.nospot = 1 - meta.hasSpot;
    const oiNow = oiPoint(ctx.oi, t);
    out.oimc = finite(out.mcap) && meta.circ > 0 && oiNow != null ? oiNow / meta.circ : NaN;
  }

  const onboard = ctx.onboardDate;
  out.age = finite(onboard) ? (t - onboard) / DAY : NaN;

  const oiNow = oiPoint(ctx.oi, t);
  const oiPrev = oiPoint(ctx.oi, t - 24 * HOUR);
  out.oi24 = oiNow != null && oiPrev > 0 ? oiNow / oiPrev - 1 : NaN;

  out._t = t;
  out._close = C(i);
  out._bars = bars.length;
  return out;
}

function tickSizeOf(info) {
  const f = ((info && info.filters) || []).find(x => x.filterType === 'PRICE_FILTER');
  return f ? +f.tickSize : 0;
}

function baseUniverseOk(info, uni, now) {
  if (!info || !uni) return false;
  if (info.quoteAsset !== uni.quote) return false;
  if (info.contractType !== uni.contract_type) return false;
  if (info.underlyingType !== uni.underlying_type) return false;
  if (info.status !== uni.status) return false;
  if (!(+info.deliveryDate > now + (uni.min_days_to_delivery || 0) * DAY)) return false;
  if ((uni.exclude_symbols || []).includes(info.symbol)) return false;
  if ((uni.exclude_bases || []).includes(info.baseAsset)) return false;
  return true;
}

function fundingFilterOk(rate, intervalH, uni) {
  const r = +rate, iv = +intervalH > 0 ? +intervalH : 8;
  if (!finite(r)) return true;
  if (r * 8 / iv > uni.max_funding_8h) return false;
  if (iv <= uni.short_interval_hours && r > uni.short_interval_max_rate) return false;
  return true;
}

function prefilterVolume(quoteVolume, uni) {
  return +quoteVolume >= 0.8 * (uni.min_quote_vol_24h || 0);
}

function universeAfterBars(feat, uni) {
  if (!feat) return false;
  if (!(feat._bars >= uni.min_closed_bars)) return false;
  if (!(feat.age >= uni.min_age_days)) return false;
  if (!(feat.v24 >= uni.min_quote_vol_24h)) return false;
  return true;
}

function planOf(E, tick, plan, rungUsd) {
  const p = plan || {};
  const R = finite(rungUsd) && rungUsd > 0 ? rungUsd : (p.example_usd_per_rung || 100);
  const entry = roundTick(E, tick);
  const dca = (p.dca_pct || []).map(pct => roundTick(E * (1 + pct / 100), tick));
  const stop = roundTick(E * (1 + (p.stop_pct || 0) / 100), tick);
  const arm = roundTick(entry * (1 + (p.trail_arm_pct || 0) / 100), tick);
  const prices = [entry, ...dca];
  let recovered = 0;
  for (const px of prices) if (px > 0) recovered += (R / px) * stop * 0.995;
  const maxLoss = prices.length * R - recovered;
  return {
    entry, dca, stop, arm,
    trail_pct: p.trail_pct,
    trail_arm_pct: p.trail_arm_pct,
    max_hold_days: p.max_hold_days,
    leverage: p.leverage,
    margin_mode: p.margin_mode,
    rungUsd: R,
    maxLoss
  };
}

function assignTiers(rows, tiers) {
  const list = (tiers || []).map(t => ({ id: t.id, label: t.label, min_score: t.min_score, max_rows: t.max_rows, rows: [] }));
  const sorted = [...(rows || [])].sort((a, b) => b.score - a.score || String(a.symbol).localeCompare(String(b.symbol)));
  for (const row of sorted) {
    const tier = list.find(t => row.score >= t.min_score);
    if (!tier) continue;
    if (tier.rows.length >= tier.max_rows) continue;
    tier.rows.push({ ...row, tier: tier.id, label: tier.label });
  }
  return list;
}

function flattenTiers(buckets) {
  const out = [];
  let rank = 1;
  for (const b of buckets || []) for (const r of b.rows) out.push({ ...r, rank: rank++ });
  return out;
}

function needsOI(cfg) {
  return ((cfg && cfg.features) || []).some(f => f.name === 'oimc' || f.name === 'oi24');
}

function featureNames(cfg) {
  return ((cfg && cfg.features) || []).map(f => f.name).filter(Boolean);
}

function packUsable(pack, cfg, hourKey) {
  if (!pack || pack.hour !== hourKey || !pack.feat) return false;
  for (const name of featureNames(cfg)) {
    if (!Object.prototype.hasOwnProperty.call(pack.feat, name)) return false;
  }
  if (needsOI(cfg) && !pack.oiLoaded) return false;
  return true;
}

function symbolsNeedingFeatures(symbols, featMap, cfg, hourKey) {
  return (symbols || []).filter(sym => !packUsable(featMap && featMap[sym], cfg, hourKey));
}

function snapshotRows(cfg) {
  return (cfg.snapshot || []).map((s, i) => ({
    rank: i + 1,
    symbol: s.symbol,
    tier: s.tier,
    label: s.label,
    score: s.score,
    score1: trunc1(s.score),
    chg24_pct: s.chg24_pct,
    entry: s.entry,
    dca: s.dca,
    stop: s.stop,
    arm: s.trail_arm,
    trail_pct: s.trail_pct,
    max_hold_days: s.max_hold_days,
    snapshot: true
  }));
}

const API = {
  HOUR, DAY, floorHour, roundTick, transformValue, zScore, interpScore, trunc1,
  scoreFeatures, topContribs, closedBars, computeFeatures, fundingSum24, oiPoint,
  coinMeta, tickSizeOf, baseUniverseOk, fundingFilterOk, prefilterVolume, universeAfterBars,
  planOf, assignTiers, flattenTiers, needsOI, snapshotRows,
  featureNames, packUsable, symbolsNeedingFeatures
};

if (typeof module !== 'undefined' && module.exports) module.exports = API;
else root.QL = API;
})(typeof window !== 'undefined' ? window : globalThis);
