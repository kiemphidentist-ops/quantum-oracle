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

function signedContribs(parts) {
  const list = (parts || []).slice().sort((a, b) => Math.abs(b.contrib) - Math.abs(a.contrib));
  const maxAbs = list.reduce((m, p) => Math.max(m, Math.abs(p.contrib || 0)), 0) || 1;
  return {
    up: list.filter(p => p.contrib > 0),
    down: list.filter(p => p.contrib < 0),
    maxAbs
  };
}

function hourlySigma(bars, n = 72) {
  const i = (bars || []).length - 1;
  if (i < 2) return NaN;
  const from = Math.max(1, i - n + 1);
  const rets = [];
  for (let k = from; k <= i; k++) {
    const a = +bars[k - 1][4], b = +bars[k][4];
    if (a > 0 && b > 0) rets.push(Math.log(b / a));
  }
  if (rets.length < 24) return NaN;
  const mean = rets.reduce((s, x) => s + x, 0) / rets.length;
  const v = rets.reduce((s, x) => s + (x - mean) * (x - mean), 0) / (rets.length - 1);
  return v > 0 ? Math.sqrt(v) : NaN;
}

function volRange72(price, sigma1h) {
  if (!(price > 0) || !(sigma1h > 0)) return null;
  const s = sigma1h * Math.sqrt(72);
  return { lo: price * Math.exp(-s), hi: price * Math.exp(s), sigma72: s };
}

function liqLong(avg, lev, mmr) {
  if (!(avg > 0) || !(lev > 0)) return NaN;
  if (lev <= 1) return 0;
  const m = mmr >= 0 && mmr < 0.5 ? mmr : 0;
  return Math.max(0, avg * (1 - 1 / lev) / (1 - m));
}

function ladderRows(plan, fillPct) {
  const p = plan || {};
  const R = finite(p.rungUsd) && p.rungUsd > 0 ? p.rungUsd : 100;
  const prices = [p.entry, ...(p.dca || [])];
  const armPct = finite(p.trail_arm_pct) ? p.trail_arm_pct : 0;
  const stop = p.stop;
  const rows = [];
  let qty = 0, usd = 0;
  for (let i = 0; i < prices.length; i++) {
    const px = prices[i];
    if (!(px > 0)) continue;
    qty += R / px;
    usd += R;
    const avg = usd / qty;
    const recovered = finite(stop) && stop > 0 ? qty * stop * 0.995 : 0;
    rows.push({
      i,
      name: i ? 'DCA ' + i : 'Vào lệnh',
      px,
      pct: p.entry > 0 ? (px / p.entry - 1) * 100 : 0,
      usd: R,
      cum: usd,
      avg,
      arm: avg * (1 + armPct / 100),
      loss: usd - recovered,
      fill: i === 0 ? 100 : (fillPct && finite(+fillPct[i - 1]) ? +fillPct[i - 1] : null)
    });
  }
  return rows;
}

function ladderSafeAt(plan, lev, mmr) {
  const rows = ladderRows(plan);
  if (!rows.length || !(plan && plan.stop > 0)) return false;
  for (let j = 0; j < rows.length; j++) {
    const liq = liqLong(rows[j].avg, lev, mmr);
    const next = j < rows.length - 1 ? rows[j + 1].px : plan.stop;
    if (!(liq < next) || !(liq < plan.stop)) return false;
  }
  return true;
}

function maxSafeLeverage(plan, mmr, maxLev) {
  const cap = Math.max(1, Math.min(125, Math.floor(+maxLev > 0 ? +maxLev : 125)));
  let best = 1;
  for (let lev = 1; lev <= cap; lev++) {
    if (ladderSafeAt(plan, lev, mmr)) best = lev;
    else break;
  }
  return best;
}

function assumedMmr(symbol) {
  const s = String(symbol || '');
  if (s === 'BTCUSDT' || s === 'ETHUSDT' || s === 'BTC' || s === 'ETH') return 0.005;
  return 0.01;
}

function recommendationSpec(cfg) {
  const rec = cfg && cfg.recommendation && typeof cfg.recommendation === 'object' ? cfg.recommendation : null;
  const strong = ((cfg && cfg.tiers) || []).find(t => t.id === 'strong') || {};
  const minScore = rec && finite(+rec.min_score) ? +rec.min_score : (finite(+strong.min_score) ? +strong.min_score : 97);
  const maxItems = rec && finite(+rec.max_items) && +rec.max_items > 0 ? Math.floor(+rec.max_items) : (finite(+strong.max_rows) && +strong.max_rows > 0 ? Math.floor(+strong.max_rows) : 8);
  return {
    min_score: minScore,
    max_items: maxItems,
    require_positive_recent: !!(rec && rec.require_positive_recent),
    note: rec && rec.note ? String(rec.note) : '',
    fromConfig: !!rec
  };
}

function recentWindowKey(cfg) {
  const wins = (cfg && cfg.backtest && cfg.backtest.windows) || {};
  for (const k of ['14d', '45d', '90d']) if (wins[k]) return k;
  return wins.full ? 'full' : null;
}

function recentTierPnl(cfg, tier) {
  const key = recentWindowKey(cfg);
  const row = key && cfg.backtest.windows[key] && cfg.backtest.windows[key][tier];
  const pnl = row && row.trade ? +row.trade.avg_pnl_usd : NaN;
  return { key, pnl };
}

function median(xs) {
  const a = (xs || []).filter(finite).slice().sort((x, y) => x - y);
  if (!a.length) return NaN;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function regimeSpec(cfg) {
  const rf = cfg && cfg.regime_filter && typeof cfg.regime_filter === 'object' ? cfg.regime_filter : null;
  const rule = rf && rf.rule ? String(rf.rule) : 'none';
  return {
    rule,
    fromConfig: !!rf
  };
}

function priceAtTime(klines, t) {
  if (!finite(t)) return NaN;
  let best = null;
  for (const k of klines || []) {
    if (!k) continue;
    const t0 = +k[0], t1 = +k[6];
    const close = +k[4], open = +k[1];
    if (finite(t0) && finite(t1) && t0 <= t && t <= t1) {
      if (open > 0 && close > 0 && t1 > t0) {
        const f = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
        return open + (close - open) * f;
      }
      if (close > 0) return close;
      if (open > 0) return open;
    }
    if (finite(t0) && t0 <= t && (!best || t0 > +best[0])) best = k;
  }
  if (!best) return NaN;
  if (t - +best[6] > 120000) return NaN;
  const close = +best[4], open = +best[1];
  return close > 0 ? close : (open > 0 ? open : NaN);
}

function btcCloses(bars) {
  return (bars || []).map(k => +k[4]).filter(x => x > 0);
}

function evalRegime(rule, ctx) {
  const r = rule || 'none';
  if (r === 'none') return { rule: r, allowed: true, ok: true, detail: 'none' };
  const bars = ctx && ctx.btcBars;
  const closes = btcCloses(bars);
  const last = closes.length ? closes[closes.length - 1] : NaN;
  const feats = (ctx && ctx.eligible) || [];
  const r24 = feats.map(f => f && f.r24).filter(finite);
  const r7d = feats.map(f => f && f.r7d).filter(finite);
  const breadth = r24.length ? r24.filter(x => x > 0).length / r24.length : NaN;
  const sma = n => {
    if (closes.length < n) return NaN;
    let s = 0;
    for (let i = closes.length - n; i < closes.length; i++) s += closes[i];
    return s / n;
  };
  const sma720 = sma(720);
  const btcNow = ctx && finite(+ctx.btcNow) ? +ctx.btcNow : NaN;
  const btcThen = ctx && finite(+ctx.btcThen) ? +ctx.btcThen : NaN;
  const btc7 = btcNow > 0 && btcThen > 0 ? btcNow / btcThen - 1 : NaN;
  const above = finite(last) && finite(sma720) ? last > sma720 : null;
  const fail = detail => ({ rule: r, allowed: false, ok: false, detail });
  if (r === 'btc_7d_up') {
    if (!finite(btc7)) return fail('btc_7d');
    return { rule: r, allowed: btc7 > 0, ok: true, detail: 'btc_7d', value: btc7, now: btcNow, then: btcThen };
  }
  if (r === 'btc_above_sma30') {
    if (above == null) return fail('sma30');
    return { rule: r, allowed: above, ok: true, detail: 'sma30', value: last - sma720 };
  }
  if (r === 'btc_below_sma30') {
    if (above == null) return fail('sma30');
    return { rule: r, allowed: !above, ok: true, detail: 'sma30', value: last - sma720 };
  }
  if (r === 'breadth24_gt50') {
    if (!finite(breadth)) return fail('breadth');
    return { rule: r, allowed: breadth > 0.5, ok: true, detail: 'breadth', value: breadth };
  }
  if (r === 'breadth24_lt50') {
    if (!finite(breadth)) return fail('breadth');
    return { rule: r, allowed: breadth <= 0.5, ok: true, detail: 'breadth', value: breadth };
  }
  if (r === 'mkt7d_up') {
    const med = median(r7d);
    if (!finite(med)) return fail('mkt7d');
    return { rule: r, allowed: med > 0, ok: true, detail: 'mkt7d', value: med };
  }
  if (r === 'btc_and_breadth') {
    if (above == null || !finite(breadth)) return fail('btc_and_breadth');
    return { rule: r, allowed: above && breadth > 0.5, ok: true, detail: 'btc_and_breadth', value: breadth };
  }
  return fail('unknown');
}

function snapshotRegime(cfg) {
  const spec = regimeSpec(cfg);
  if (spec.rule === 'none') return { rule: 'none', allowed: true, ok: true, src: 'none' };
  return { rule: spec.rule, allowed: false, ok: false, src: 'pending-live' };
}

function retierRows(rows, cfg) {
  const scored = (rows || []).map(r => ({ symbol: r.symbol, score: r.score }));
  const ranked = flattenTiers(assignTiers(scored, cfg && cfg.tiers));
  const by = new Map((rows || []).map(r => [r.symbol, r]));
  return ranked.map(x => {
    const src = by.get(x.symbol) || {};
    return { ...src, rank: x.rank, tier: x.tier, label: x.label, demoted: false };
  });
}

function demoteStrong(rows, cfg) {
  const long = ((cfg && cfg.tiers) || []).find(t => t.id === 'long') || { id: 'long', label: 'Long' };
  return (rows || []).map(r => r.tier === 'strong' ? { ...r, tier: long.id, label: long.label, demoted: true } : r);
}

function splitRecommendations(rows, cfg, regime) {
  const spec = recommendationSpec(cfg);
  const allowed = !regime || regime.allowed !== false;
  const view = allowed ? (rows || []) : demoteStrong(rows, cfg);
  const sorted = [...view].sort((a, b) => b.score - a.score || String(a.symbol).localeCompare(String(b.symbol)));
  let recs = allowed ? sorted.filter(r => r.score >= spec.min_score).slice(0, spec.max_items) : [];
  if (spec.require_positive_recent) {
    recs = recs.filter(r => {
      const x = recentTierPnl(cfg, r.tier);
      return finite(x.pnl) && x.pnl > 0;
    });
  }
  const keep = new Set(recs.map(r => r.symbol));
  const watch = sorted.filter(r => !keep.has(r.symbol));
  return {
    spec,
    recs,
    watch,
    blocked: spec.require_positive_recent && !recs.length,
    recentKey: recentWindowKey(cfg)
  };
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

function defaultRungUsd(cfg) {
  const rs = cfg && cfg.research_summary;
  if (rs && finite(+rs.rung_usd) && +rs.rung_usd > 0) return +rs.rung_usd;
  const p = cfg && cfg.plan;
  if (p && finite(+p.example_usd_per_rung) && +p.example_usd_per_rung > 0) return +p.example_usd_per_rung;
  return 100;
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
    stop_pct: p.stop_pct,
    dca_pct: p.dca_pct,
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
  scoreFeatures, topContribs, signedContribs, closedBars, computeFeatures, fundingSum24, oiPoint,
  coinMeta, tickSizeOf, baseUniverseOk, fundingFilterOk, prefilterVolume, universeAfterBars,
  defaultRungUsd, planOf, assignTiers, flattenTiers, needsOI, snapshotRows,
  featureNames, packUsable, symbolsNeedingFeatures,
  hourlySigma, volRange72, liqLong, ladderRows, ladderSafeAt, maxSafeLeverage, assumedMmr,
  recommendationSpec, recentWindowKey, recentTierPnl, splitRecommendations,
  median, regimeSpec, evalRegime, snapshotRegime, demoteStrong, priceAtTime, retierRows
};

if (typeof module !== 'undefined' && module.exports) module.exports = API;
else root.QL = API;
})(typeof window !== 'undefined' ? window : globalThis);
