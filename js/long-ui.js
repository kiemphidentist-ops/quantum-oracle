/* Quantum Oracle — bảng tín hiệu Long-only: tải Binance, làm mới 5 phút, vẽ giao diện tiếng Việt. */
(function () {
'use strict';
const QL = window.QL;
if (!QL || !document.getElementById('qlBoard')) return;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HOUR = QL.HOUR;

const S = {
  cfg: null,
  info: null,
  ticks: {},
  prem: {},
  fundIv: {},
  feat: {},
  hourKey: 0,
  rows: [],
  live: false,
  snapshot: true,
  stale: false,
  lastLive: null,
  loading: true,
  err: '',
  warn: '',
  refreshed: 0,
  rung: 0,
  filter: 'all',
  q: '',
  open: '',
  busy: false,
  rateStop: false,
  metaAt: 0,
  regime: null,
  btcBars: null,
  btcHour: 0
};

const REGIME_LOOKBACK_MS = 168 * HOUR;

function utc7(ms) {
  if (!ms) return '—';
  const d = new Date(+ms + 7 * 3600000);
  const p = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC+7`;
}

function fmtLiq(p) {
  if (p == null || !isFinite(p)) return '—';
  if (!(p > 0)) return 'Không thanh lý';
  return fmtP(p);
}
function fmtP(p) {
  if (p == null || !isFinite(p)) return '—';
  if (p >= 1000) return p.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (p >= 1) return p.toLocaleString('en-US', { maximumFractionDigits: 6 });
  if (p > 0 && p < 1e-6) return p.toFixed(Math.min(12, Math.ceil(-Math.log10(p)) + 4)).replace(/0+$/, '');
  return String(+Number(p).toPrecision(6));
}
function fmtPct(v) {
  if (v == null || !isFinite(v)) return '—';
  return (v > 0 ? '+' : '') + Number(v).toFixed(1) + '%';
}
function fmtFund(v) {
  if (v == null || !isFinite(v)) return '—';
  const pct = Number(v) * 100;
  const digits = Math.abs(pct) >= 0.1 ? 3 : 4;
  return (pct > 0 ? '+' : pct < 0 ? '−' : '') + Math.abs(pct).toFixed(digits) + '%';
}
function fmtUsd(v) {
  if (v == null || !isFinite(v)) return '—';
  return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
}
function cls(v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; }

async function getJSON(url, ms = 15000) {
  if (S.rateStop) { const e = new Error('rate'); e.limit = true; throw e; }
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), ms);
  try {
    const r = await fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' });
    if (r.status === 429 || r.status === 418) {
      S.rateStop = true;
      const e = new Error('HTTP ' + r.status); e.limit = true; throw e;
    }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      if (S.rateStop) return;
      const j = i++;
      try { out[j] = await fn(items[j], j); } catch (e) { out[j] = e; if (e && e.limit) return; }
    }
  }));
  return out;
}

function idb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return resolve(null);
    const req = indexedDB.open('qo-long', 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('feat'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}
async function cacheGet(key) {
  const db = await idb(); if (!db) {
    try { return JSON.parse(localStorage.getItem('ql.feat.' + key) || 'null'); } catch { return null; }
  }
  return new Promise(res => {
    const tx = db.transaction('feat', 'readonly');
    const q = tx.objectStore('feat').get(key);
    q.onsuccess = () => res(q.result || null);
    q.onerror = () => res(null);
  });
}
async function cacheSet(key, val) {
  const db = await idb();
  if (!db) { try { localStorage.setItem('ql.feat.' + key, JSON.stringify(val)); } catch {} return; }
  return new Promise(res => {
    const tx = db.transaction('feat', 'readwrite');
    tx.objectStore('feat').put(val, key);
    tx.oncomplete = () => res();
    tx.onerror = () => res();
  });
}

async function loadConfig() {
  const r = await fetch('data/long_model.json', { cache: 'no-store' });
  if (!r.ok) throw new Error('config HTTP ' + r.status);
  const cfg = await r.json();
  S.cfg = cfg;
  if (!(S.rung > 0)) S.rung = QL.defaultRungUsd(cfg);
  const rungEl = $('qlRung');
  if (rungEl && +rungEl.value !== S.rung) rungEl.value = S.rung;
  return cfg;
}

function closedHourKey(now = Date.now()) { return Math.floor(now / HOUR) * HOUR; }

async function loadMeta(cfg, now) {
  if (S.info && S.metaAt && now - S.metaAt < 6 * HOUR) return;
  const base = cfg.data.base;
  const [ex, fi] = await Promise.all([
    getJSON(base + '/fapi/v1/exchangeInfo'),
    getJSON(base + '/fapi/v1/fundingInfo').catch(e => { if (e && e.limit) throw e; return []; })
  ]);
  const map = {};
  for (const s of ex.symbols || []) map[s.symbol] = s;
  S.info = map;
  const iv = {};
  for (const x of Array.isArray(fi) ? fi : []) if (x && x.symbol && +x.fundingIntervalHours > 0) iv[x.symbol] = +x.fundingIntervalHours;
  S.fundIv = iv;
  S.metaAt = now;
}

async function loadMarket(cfg) {
  const base = cfg.data.base;
  const [tk, pi] = await Promise.all([
    getJSON(base + '/fapi/v1/ticker/24hr'),
    getJSON(base + '/fapi/v1/premiumIndex')
  ]);
  const ticks = {}, prem = {};
  for (const t of Array.isArray(tk) ? tk : []) ticks[t.symbol] = t;
  for (const p of Array.isArray(pi) ? pi : []) prem[p.symbol] = p;
  S.ticks = ticks; S.prem = prem;
}

async function loadFundingHist(cfg, tClose) {
  const base = cfg.data.base;
  const look = ((cfg.data && cfg.data.funding_lookback_hours) || 24) + 1;
  let start = tClose - look * HOUR;
  const by = {};
  const seen = new Set();
  for (let page = 0; page < 30; page++) {
    const rows = await getJSON(`${base}/fapi/v1/fundingRate?startTime=${start}&limit=1000`);
    if (!Array.isArray(rows) || !rows.length) break;
    for (const r of rows) {
      const key = r.symbol + '|' + r.fundingTime;
      if (seen.has(key)) continue;
      seen.add(key);
      (by[r.symbol] || (by[r.symbol] = [])).push(r);
    }
    const last = +rows[rows.length - 1].fundingTime;
    if (rows.length < 1000 || !(last > start)) break;
    start = last;
  }
  return by;
}

function candidates(cfg, now) {
  const uni = cfg.universe;
  const out = [];
  for (const sym of Object.keys(S.info || {})) {
    const info = S.info[sym];
    if (!QL.baseUniverseOk(info, uni, now)) continue;
    const age = (now - +info.onboardDate) / QL.DAY;
    if (!(age >= uni.min_age_days)) continue;
    const tk = S.ticks[sym];
    if (!tk || !QL.prefilterVolume(tk.quoteVolume, uni)) continue;
    const pr = S.prem[sym];
    const iv = S.fundIv[sym] || 8;
    if (pr && !QL.fundingFilterOk(pr.lastFundingRate, iv, uni)) continue;
    out.push(sym);
  }
  return out;
}

function cacheKey(hourKey, sym, cfg) {
  const feats = QL.featureNames(cfg).join(',');
  return hourKey + '|' + sym + '|' + (cfg.version || '') + '|' + feats + '|' + (QL.needsOI(cfg) ? 'oi' : 'nooi');
}

async function featuresForHour(cfg, symbols, hourKey) {
  const needOI = QL.needsOI(cfg);
  const base = cfg.data.base;
  const interval = (cfg.data && cfg.data.kline_interval) || '1h';
  const limit = (cfg.data && cfg.data.kline_limit) || 400;
  let funding = S.fundingBy;
  if (!funding || S.fundingHour !== hourKey) {
    funding = await loadFundingHist(cfg, hourKey);
    S.fundingBy = funding; S.fundingHour = hourKey;
  }
  const conc = 6;
  const failed = [];
  await pool(symbols, conc, async sym => {
    const ck = cacheKey(hourKey, sym, cfg);
    const mem = S.feat[sym];
    const hit = QL.packUsable(mem, cfg, hourKey) ? mem : await cacheGet(ck);
    if (QL.packUsable(hit, cfg, hourKey)) { S.feat[sym] = hit; return; }
    const info = S.info[sym];
    const kl = await getJSON(`${base}/fapi/v1/klines?symbol=${encodeURIComponent(sym)}&interval=${interval}&limit=${limit}`);
    let oi = [];
    if (needOI) oi = await getJSON(`${base}/futures/data/openInterestHist?symbol=${encodeURIComponent(sym)}&period=1h&limit=30`);
    const bars = QL.closedBars(kl, Date.now());
    const feat = QL.computeFeatures(bars, {
      cfg, symbol: sym, onboardDate: +info.onboardDate, funding: funding[sym] || [], oi
    });
    if (!feat) throw new Error('no features');
    const pack = { hour: hourKey, feat, tick: QL.tickSizeOf(info), oiLoaded: !!needOI, vol1h: QL.hourlySigma(bars, 72) };
    S.feat[sym] = pack;
    await cacheSet(ck, pack);
  });
  for (const sym of symbols) {
    if (!QL.packUsable(S.feat[sym], cfg, hourKey)) failed.push(sym);
  }
  return failed;
}

function scoreLive(cfg, hourKey) {
  const uni = cfg.universe;
  const rows = [];
  for (const sym of Object.keys(S.feat)) {
    const pack = S.feat[sym];
    if (!QL.packUsable(pack, cfg, hourKey)) continue;
    const feat = pack && pack.feat;
    if (!QL.universeAfterBars(feat, uni)) continue;
    const pr = S.prem[sym];
    const iv = S.fundIv[sym] || 8;
    if (pr && !QL.fundingFilterOk(pr.lastFundingRate, iv, uni)) continue;
    const tk = S.ticks[sym];
    if (!tk) continue;
    const scored = QL.scoreFeatures(feat, cfg);
    const E = +tk.lastPrice;
    const plan = QL.planOf(E, pack.tick || 0, cfg.plan, S.rung);
    rows.push({
      symbol: sym,
      score: scored.score,
      score1: scored.score1,
      raw: scored.raw,
      parts: scored.parts,
      chg24_pct: +tk.priceChangePercent,
      lastPrice: E,
      plan,
      feat,
      vol1h: pack.vol1h,
      fundRate: pr ? +pr.lastFundingRate : NaN,
      fundIv: iv
    });
  }
  const buckets = QL.assignTiers(rows, cfg.tiers);
  return QL.flattenTiers(buckets).map(r => ({
    ...r,
    entry: r.plan.entry,
    dca: r.plan.dca,
    stop: r.plan.stop,
    arm: r.plan.arm,
    maxLoss: r.plan.maxLoss,
    trail_pct: cfg.plan.trail_pct,
    max_hold_days: cfg.plan.max_hold_days
  }));
}

function applySnapshot(cfg) {
  const rows = QL.retierRows(QL.snapshotRows(cfg).map(s => {
    const plan = QL.planOf(s.entry, 0, cfg.plan, S.rung);
    return { ...s, plan, maxLoss: plan.maxLoss, dca: plan.dca, stop: plan.stop, arm: plan.arm, entry: plan.entry, trail_arm_pct: cfg.plan.trail_arm_pct };
  }), cfg);
  if (!S.regime) S.regime = QL.snapshotRegime(cfg);
  S.rows = S.regime.allowed ? rows : QL.demoteStrong(rows, cfg);
  S.snapshot = true;
  S.live = false;
  S.stale = false;
}

function applyLastLive() {
  if (!S.lastLive || !S.lastLive.rows || !S.lastLive.rows.length) return false;
  let rows = S.lastLive.rows.map(r => ({ ...r }));
  if (S.cfg) rows = QL.retierRows(rows, S.cfg);
  S.rows = S.regime && S.regime.allowed === false ? QL.demoteStrong(rows, S.cfg) : rows;
  S.snapshot = false;
  S.live = false;
  S.stale = true;
  return true;
}

function fallbackBoard(cfg, why) {
  S.err = why;
  S.warn = '';
  if (!applyLastLive()) applySnapshot(cfg);
}

function eligibleFeats(cfg, hourKey) {
  const uni = cfg.universe;
  const out = [];
  for (const sym of Object.keys(S.feat)) {
    const pack = S.feat[sym];
    if (!QL.packUsable(pack, cfg, hourKey)) continue;
    if (!QL.universeAfterBars(pack.feat, uni)) continue;
    out.push(pack.feat);
  }
  return out;
}

async function loadBtcBars(cfg, hourKey) {
  if (S.btcBars && S.btcHour === hourKey && S.btcBars.length >= 720) return S.btcBars;
  const base = cfg.data.base;
  const kl = await getJSON(`${base}/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=800`);
  S.btcBars = QL.closedBars(kl, Date.now());
  S.btcHour = hourKey;
  return S.btcBars;
}

async function loadBtc7dLive(cfg, now = Date.now()) {
  const base = cfg.data.base;
  const then = now - REGIME_LOOKBACK_MS;
  const tickP = getJSON(`${base}/fapi/v1/ticker/price?symbol=BTCUSDT`).then(x => +x.price);
  const klP = getJSON(`${base}/fapi/v1/klines?symbol=BTCUSDT&interval=1m&startTime=${then - 120000}&endTime=${then + 60000}&limit=5`);
  const [btcNow, kl] = await Promise.all([tickP, klP]);
  const btcThen = QL.priceAtTime(kl, then);
  if (!(btcNow > 0) || !(btcThen > 0)) {
    const e = new Error('btc 7d');
    throw e;
  }
  return { btcNow, btcThen, at: now, thenAt: then };
}

async function computeLiveRegime(cfg, hourKey) {
  const spec = QL.regimeSpec(cfg);
  if (spec.rule === 'none') {
    S.regime = { rule: 'none', allowed: true, ok: true, src: 'live' };
    return S.regime;
  }
  try {
    if (spec.rule === 'btc_7d_up') {
      const live = await loadBtc7dLive(cfg, Date.now());
      const ev = QL.evalRegime(spec.rule, live);
      S.regime = { ...ev, src: 'live', at: live.at, thenAt: live.thenAt };
      return S.regime;
    }
    const needBtc = /btc_/.test(spec.rule);
    const btcBars = needBtc ? await loadBtcBars(cfg, hourKey) : (S.feat.BTCUSDT && S.btcBars) || null;
    const ev = QL.evalRegime(spec.rule, { btcBars: needBtc ? btcBars : S.btcBars, eligible: eligibleFeats(cfg, hourKey) });
    S.regime = { ...ev, src: 'live' };
  } catch {
    S.regime = { rule: spec.rule, allowed: false, ok: false, src: 'live-fail' };
  }
  return S.regime;
}

function applyRegimeRows(cfg, rows) {
  return S.regime && S.regime.allowed === false ? QL.demoteStrong(rows, cfg) : rows;
}

function reprice(cfg) {
  if (S.snapshot) { applySnapshot(cfg); return; }
  if (S.stale) { applyLastLive(); return; }
  const rows = scoreLive(cfg, S.hourKey);
  S.rows = S.regime && S.regime.allowed === false ? QL.demoteStrong(rows, cfg) : rows;
}

async function refresh(full) {
  if (S.busy) return;
  S.busy = true; S.rateStop = false; S.loading = !S.rows.length; S.err = ''; S.warn = '';
  paint();
  try {
    const cfg = await loadConfig();
    if (!(S.rung > 0)) S.rung = QL.defaultRungUsd(cfg);
    const now = Date.now();
    await loadMeta(cfg, now);
    await loadMarket(cfg);
    const hourKey = closedHourKey(now);
    await computeLiveRegime(cfg, hourKey);
    const syms = candidates(cfg, now);
    const missing = QL.symbolsNeedingFeatures(syms, S.feat, cfg, hourKey);
    let failed = [];
    if (missing.length) failed = await featuresForHour(cfg, missing, hourKey);
    S.hourKey = hourKey;
    if (!(S.regime && S.regime.src === 'live' && S.regime.ok)) await computeLiveRegime(cfg, hourKey);
    const usable = syms.filter(sym => QL.packUsable(S.feat[sym], cfg, hourKey));
    if (S.rateStop) {
      if (usable.length) {
        S.rows = applyRegimeRows(cfg, scoreLive(cfg, hourKey));
        S.live = true; S.snapshot = false; S.stale = false; S.refreshed = Date.now();
        S.lastLive = { rows: S.rows.map(r => ({ ...r })), hourKey, at: S.refreshed, regime: S.regime };
        S.warn = 'Binance đang giới hạn số lượt gọi. Giữ các mã đã tải được; mã còn thiếu sẽ thử lại ở lần làm mới sau.';
      } else {
        fallbackBoard(cfg, 'Binance đang giới hạn số lượt gọi. Hiện kết quả đã lưu gần nhất.');
      }
    } else if (syms.length && !usable.length) {
      fallbackBoard(cfg, 'Không tải được nến của các mã ứng viên. Hiện kết quả đã lưu gần nhất.');
    } else {
      S.rows = applyRegimeRows(cfg, scoreLive(cfg, hourKey));
      S.live = true; S.snapshot = false; S.stale = false; S.refreshed = Date.now(); S.err = '';
      S.lastLive = { rows: S.rows.map(r => ({ ...r })), hourKey, at: S.refreshed, regime: S.regime };
      if (failed.length) S.warn = `Chưa tải được nến của ${failed.length} mã. Các mã đó không hiện điểm giờ cũ và sẽ được thử lại ở lần làm mới sau.`;
    }
  } catch (e) {
    const cfg = S.cfg || await loadConfig().catch(() => S.cfg);
    if (cfg) await computeLiveRegime(cfg, closedHourKey()).catch(() => {
      S.regime = { rule: QL.regimeSpec(cfg).rule, allowed: false, ok: false, src: 'live-fail' };
    });
    fallbackBoard(cfg, e && e.limit ? 'Binance đang giới hạn số lượt gọi. Hiện kết quả đã lưu gần nhất.' : 'Không tải được Binance. Hiện ảnh chụp lúc phát hành mô hình.');
  }
  S.loading = false; S.busy = false;
  paint();
}

function exitText(cfg) {
  const p = cfg.plan || {};
  return `Khi giá ≥ giá kích hoạt thì bật trailing và giữ nguyên. Đỉnh = giá cao nhất từ lúc kích hoạt. Giá thoát = max(mức thoát trước, cắt lỗ, đỉnh × (1 − ${p.trail_pct}%)); mức thoát không bao giờ hạ. Đóng toàn bộ khi chạm giá thoát. Không có chốt lời cố định. Đóng muộn nhất sau ${p.max_hold_days} ngày.`;
}

function statsTable(cfg) {
  const bt = cfg.backtest || {};
  const wins = bt.windows || {};
  const keys = [['full', 'Toàn kỳ'], ['90d', '90 ngày'], ['45d', '45 ngày'], ['14d', '14 ngày']];
  const sides = [['strong', 'Long mạnh'], ['long', 'Long'], ['baseline', 'Mốc nền']];
  let html = `<div class="scroll"><table class="qlstat"><thead><tr>
    <th>Cửa sổ</th><th>Nhóm</th><th>n</th><th>Chạm +10%</th><th>Chạm −10%</th><th>Lợi thế dư</th><th>Thắng lệnh</th><th>PF</th><th>Lãi TB $</th>
  </tr></thead><tbody>`;
  for (const [wk, wl] of keys) {
    const w = wins[wk]; if (!w) continue;
    for (const [sk, sl] of sides) {
      const r = w[sk]; if (!r) continue;
      const tr = r.trade || {};
      html += `<tr class="${sk === 'baseline' ? 'base' : ''}"><td>${wl}</td><td>${sl}</td><td>${r.n ?? '—'}</td><td>${r.hit_up10_pct ?? '—'}%</td><td>${r.hit_dn10_pct ?? '—'}%</td><td>${r.excess_edge_pts ?? '—'}</td><td>${tr.win_pct ?? '—'}%</td><td>${tr.pf ?? '—'}</td><td>${tr.avg_pnl_usd ?? '—'}</td></tr>`;
    }
  }
  html += '</tbody></table></div>';
  const rec = cfg.recent_accuracy;
  if (rec) {
    html += '<h3>Độ chính xác gần đây</h3><div class="scroll"><table class="qlstat"><thead><tr><th>Cửa sổ</th><th>Nhóm</th><th>n</th><th>Chạm +10%</th><th>Chạm −10%</th><th>Lợi thế dư</th></tr></thead><tbody>';
    for (const [k, block] of Object.entries(rec)) {
      if (!block || typeof block !== 'object') continue;
      for (const [sk, sl] of sides) {
        const r = block[sk]; if (!r) continue;
        html += `<tr><td>${esc(k)}</td><td>${sl}</td><td>${r.n ?? '—'}</td><td>${r.hit_up10_pct ?? '—'}%</td><td>${r.hit_dn10_pct ?? '—'}%</td><td>${r.excess_edge_pts ?? '—'}</td></tr>`;
      }
    }
    html += '</tbody></table></div>';
  }
  if (bt.metric) html += `<p class="small">${esc(bt.metric)}</p>`;
  if (bt.trade_basis) html += `<p class="small">${esc(bt.trade_basis)}</p>`;
  if (bt.weeks_positive) html += `<p class="small">Số tuần dương: <b>${esc(bt.weeks_positive)}</b></p>`;
  return html;
}

function fmtFeat(name, x) {
  if (x == null || !isFinite(+x)) return '—';
  const v = +x;
  if (name === 'r4' || name === 'r24' || name === 'r72' || name === 'r7d' || name === 'dd14' || name === 'rng7d' || name === 'atr7d' || name === 'prior14' || name === 'oi24') return fmtPct(v * 100);
  if (name === 'pos7d' || name === 'tk24' || name === 'turn') return (v * 100).toFixed(1) + '%';
  if (name === 'vs24') return v.toFixed(2) + '×';
  if (name === 'f24') return (v * 100).toFixed(3) + '%';
  if (name === 'mcap' || name === 'v24') return fmtUsd(v);
  if (name === 'age') return v.toFixed(0) + ' ngày';
  if (name === 'nospot') return v ? 'Không có spot' : 'Có spot';
  if (name === 'oimc') return (v * 100).toFixed(2) + '% vốn hóa';
  return String(+v.toPrecision(4));
}

function levMeta(sym) {
  try {
    if (window.QO_LEV && typeof window.QO_LEV.of === 'function') {
      const v = window.QO_LEV.of(sym);
      if (v && v.mmr >= 0 && v.mmr < 0.5) return { mmr: v.mmr, maxLev: v.lev, src: 'file', at: window.QO_LEV.at || '' };
    }
  } catch {}
  const id = String(sym || '').replace(/USDT$/, '');
  let mmr = QL.assumedMmr(sym);
  try { if (window.QO && typeof window.QO.mmrOf === 'function') mmr = window.QO.mmrOf(id); } catch {}
  return { mmr, maxLev: 125, src: 'assume', at: '' };
}

function fillPctOf(cfg, tier) {
  const w = cfg && cfg.backtest && cfg.backtest.windows && cfg.backtest.windows.full;
  const row = w && w[tier];
  return row && row.trade && Array.isArray(row.trade.dca_fill_pct) ? row.trade.dca_fill_pct : null;
}

function windowStats(cfg, tier, key) {
  const w = cfg && cfg.backtest && cfg.backtest.windows && cfg.backtest.windows[key];
  return w && w[tier] ? w[tier] : null;
}

function barHtml(p, maxAbs) {
  const w = Math.max(4, Math.round(Math.abs(p.contrib) / maxAbs * 100));
  return `<div class="qlbar ${p.contrib >= 0 ? 'up' : 'dn'}"><span>${esc(p.label)}</span><i style="width:${w}%"></i><b>${fmtFeat(p.name, p.x)}</b></div>`;
}

function analysisHtml(r, cfg) {
  if (!r.feat) return '<p class="mute small">Ảnh chụp lúc phát hành không kèm giá trị đặc trưng từng mã. Các số kiểm tra theo hạng vẫn hiện bên dưới.</p>';
  const feats = (cfg.features || []).map(f => `<div><span>${esc(f.label || f.name)}</span><b>${fmtFeat(f.name, r.feat[f.name])}</b></div>`).join('');
  const sc = r.parts ? QL.signedContribs(r.parts) : { up: [], down: [], maxAbs: 1 };
  const up = sc.up.slice(0, 5).map(p => barHtml(p, sc.maxAbs)).join('');
  const dn = sc.down.slice(0, 5).map(p => barHtml(p, sc.maxAbs)).join('');
  return `<h4>Phân tích</h4>
    <div class="qlgrid qlf">${feats}</div>
    ${up ? `<p class="small"><b>Yếu tố đẩy điểm lên</b></p><div class="qlbars">${up}</div>` : ''}
    ${dn ? `<p class="small"><b>Yếu tố kéo điểm xuống</b></p><div class="qlbars">${dn}</div>` : ''}
    <p class="small mute">Thanh dài hơn nghĩa là yếu tố đó đóng góp mạnh hơn so với các yếu tố khác của cùng mã, không phải xác suất thắng.</p>`;
}

function leverageHtml(r, cfg) {
  const plan = r.plan || QL.planOf(r.entry, 0, cfg.plan, S.rung);
  const meta = levMeta(r.symbol);
  const rec = +((cfg.plan && cfg.plan.leverage) || plan.leverage || 1);
  const safe = QL.maxSafeLeverage(plan, meta.mmr, meta.maxLev);
  const full = QL.ladderRows(plan);
  const avgAll = full.length ? full[full.length - 1].avg : plan.entry;
  const liqAt = lev => QL.liqLong(avgAll, lev, meta.mmr);
  const src = meta.src === 'file'
    ? `MMR bậc 1 ${ (meta.mmr * 100).toFixed(2) }% và đòn bẩy tối đa ${meta.maxLev}x lấy từ file Binance ngày ${esc(meta.at)}.`
    : `Chưa có MMR từng mã lúc này, app giả định MMR ${ (meta.mmr * 100).toFixed(2) }% (${r.symbol === 'BTCUSDT' || r.symbol === 'ETHUSDT' ? 'BTC/ETH' : 'coin khác'}, cùng mức thận trọng với máy tính khối lượng).`;
  const warn = rec > safe ? `<p class="warnbox small">Đòn bẩy kế hoạch ${rec}x cao hơn mức ${safe}x mà thang DCA và cắt lỗ còn nằm trên giá thanh lý.</p>` : '';
  return `<h4>Đòn bẩy</h4>
    <p>Kế hoạch mô hình: <b>${rec}x ${esc((cfg.plan && cfg.plan.margin_mode) || 'ISOLATED')}</b>.</p>
    <p class="small">Mức Isolated cao nhất mà đủ ${(plan.dca || []).length} bậc DCA và giá cắt lỗ vẫn nằm trên giá thanh lý: <b>${safe}x</b>. ${src} Giá thanh lý tính sau khi khớp đủ các bậc, trên giá trung bình.</p>
    ${warn}
    <div class="qlgrid">
      <div><span>Thanh lý ở ${rec}x</span><b>${fmtLiq(liqAt(rec))}</b></div>
      <div><span>Thanh lý ở 2x</span><b>${fmtLiq(liqAt(2))}</b></div>
      <div><span>Thanh lý ở 3x</span><b>${fmtLiq(liqAt(3))}</b></div>
      <div><span>Cắt lỗ</span><b class="dn">${fmtP(plan.stop)}</b></div>
    </div>`;
}

function dcaHtml(r, cfg) {
  const plan = r.plan || QL.planOf(r.entry, 0, cfg.plan, S.rung);
  const rows = QL.ladderRows(plan, fillPctOf(cfg, r.tier));
  const body = rows.map(x => `<article class="qlrungcard">
    <div class="qlrungtop"><b>${esc(x.name)}</b><span>${fmtP(x.px)}</span><span class="${cls(x.pct)}">${fmtPct(x.pct)}</span></div>
    <div class="qlrungrid">
      <div><span>USD bậc này</span><b>${fmtUsd(x.usd)}</b></div>
      <div><span>Vốn cộng dồn</span><b>${fmtUsd(x.cum)}</b></div>
      <div><span>Giá trung bình</span><b>${fmtP(x.avg)}</b></div>
      <div><span>Kích hoạt trail</span><b>${fmtP(x.arm)}</b></div>
      <div><span>Lỗ nếu cắt</span><b class="dn">${fmtUsd(-Math.abs(x.loss))}</b></div>
      <div><span>Khớp lịch sử</span><b>${x.fill == null ? '—' : x.fill.toFixed(1) + '%'}</b></div>
    </div>
  </article>`).join('');
  return `<h4>Thang DCA</h4>
    <div class="qlrungs">${body}</div>
    <p class="small mute">Mỗi bậc cùng số USD. Giá kích hoạt trailing sau mỗi bậc = giá trung bình lúc đó × (1 + ${esc((cfg.plan && cfg.plan.trail_arm_pct) || 0)}%). Tỷ lệ khớp lấy từ kiểm tra toàn kỳ của hạng tín hiệu. Lỗ nếu cắt đã trừ 0,5% dự phòng trượt giá như kế hoạch mô hình.</p>`;
}

function statLine(label, st, rung, base) {
  if (!st) return `<p class="small mute">${esc(label)}: chưa có số.</p>`;
  const tr = st.trade || {};
  const scale = base > 0 ? rung / base : 1;
  const pnl = tr.avg_pnl_usd != null ? tr.avg_pnl_usd * scale : null;
  return `<div class="qlfc">
    <b>${esc(label)}</b>
    <span>n ${st.n ?? '—'}</span>
    <span>Chạm +10% ${st.hit_up10_pct ?? '—'}%</span>
    <span>Chạm −10% ${st.hit_dn10_pct ?? '—'}%</span>
    <span>Lợi suất TB 72h ${st.avg_ret72_pct ?? '—'}%</span>
    <span>Thắng lệnh ${tr.win_pct ?? '—'}%</span>
    <span>PF ${tr.pf ?? '—'}</span>
    <span>Lãi/lỗ TB ${pnl == null ? '—' : fmtUsd(pnl)}</span>
    <span>Giữ TB ${tr.avg_hold_days ?? '—'} ngày</span>
    <span>Cắt lỗ ${tr.stop_pct ?? '—'}%</span>
  </div>`;
}

function researchScale(cfg) {
  const rs = cfg && cfg.research_summary;
  const base = rs && +rs.rung_usd > 0 ? +rs.rung_usd : ((cfg.plan && cfg.plan.example_usd_per_rung) || 100);
  return base > 0 ? S.rung / base : 1;
}

function researchHtml(cfg, compact) {
  const rs = cfg && cfg.research_summary;
  if (!rs || typeof rs !== 'object') return '';
  const scale = researchScale(cfg);
  const day = rs.usd_per_day != null ? fmtUsd(+rs.usd_per_day * scale) : '—';
  const oos = rs.oos_usd_per_day != null ? fmtUsd(+rs.oos_usd_per_day * scale) : '—';
  const dd = rs.max_drawdown_usd != null ? fmtUsd(-Math.abs(+rs.max_drawdown_usd * scale)) : '—';
  return `<div class="${compact ? 'qlfc' : 'card qlresearch'}">
    <b>Tóm tắt nghiên cứu${rs.period ? ' · ' + esc(rs.period) : ''}</b>
    <span>Lãi/lỗ mỗi ngày ${day}</span>
    <span>Ngoài mẫu mỗi ngày ${oos}</span>
    <span>Sụt tối đa ${dd}</span>
    <span>Số lệnh ${rs.trades ?? '—'}</span>
    <span>Cỡ bậc nghiên cứu ${rs.rung_usd != null ? fmtUsd(+rs.rung_usd) : '—'}</span>
    ${rs.note ? `<p class="small mute" style="margin:4px 0 0">${esc(rs.note)}</p>` : ''}
  </div>`;
}

function openNote(st) {
  const pct = st && st.trade && st.trade.open_pct;
  if (pct == null || !isFinite(+pct)) return '';
  if (+pct < 20) return `<p class="small mute">Còn ${(+pct).toFixed(1)}% lệnh của cửa sổ này chưa đóng lúc chấm.</p>`;
  return `<p class="small warn">Nhiều lệnh của cửa sổ 14 ngày vẫn còn mở lúc chấm (${(+pct).toFixed(1)}%). Kết quả ngắn hạn vì thế chưa đủ để kết luận.</p>`;
}

function forecastHtml(r, cfg) {
  const px = r.lastPrice || r.entry;
  const vr = QL.volRange72(px, r.vol1h);
  const vol = vr ? `<p class="small"><b>Vùng biến động 72 giờ</b> (không phải dự đoán hướng): khoảng ${fmtP(vr.lo)} – ${fmtP(vr.hi)}, tính từ độ lệch chuẩn lợi suất 1 giờ gần đây của chính mã này, nhân √72.</p>` : '<p class="small mute">Chưa có nến 1 giờ để tính vùng biến động 72 giờ.</p>';
  if (cfg.research_summary) {
    const recent = windowStats(cfg, r.tier, '14d');
    return `<h4>Dự đoán theo nghiên cứu</h4>
      ${researchHtml(cfg, true)}
      ${recent ? openNote(recent) : ''}
      ${vol}`;
  }
  const base = (cfg.plan && cfg.plan.example_usd_per_rung) || 100;
  const full = windowStats(cfg, r.tier, 'full');
  const d45 = windowStats(cfg, r.tier, '45d');
  const recent = windowStats(cfg, r.tier, '14d');
  return `<h4>Dự đoán theo kiểm tra cũ</h4>
    <p class="small mute">Các số dưới đây là thống kê kiểm tra của hạng <b>${esc(r.label)}</b>, không phải xác suất riêng của mã này.</p>
    ${statLine('Toàn kỳ', full, S.rung, base)}
    ${statLine('45 ngày', d45, S.rung, base)}
    ${statLine('14 ngày gần nhất', recent, S.rung, base)}
    ${openNote(recent)}
    ${vol}`;
}

function fundingHtml(r) {
  const rate = r.fundRate, iv = r.fundIv > 0 ? r.fundIv : 8;
  if (!isFinite(rate)) return '<h4>Funding mã này</h4><p class="small mute">Chưa có funding hiện tại. Ảnh chụp hoặc lần tải lỗi không kèm số này.</p>';
  const r8 = rate * 8 / iv;
  const n = 1 + ((r.dca || []).length);
  const notional = S.rung * n;
  const day = notional * r8 * 3;
  const who = r8 > 0 ? 'Long trả Short' : r8 < 0 ? 'Short trả Long' : 'gần như không bên nào trả';
  return `<h4>Funding mã này</h4>
    <p>Hiện tại ${fmtFund(rate)} mỗi ${iv} giờ, quy về 8 giờ: <b>${fmtFund(r8)}</b> (${who}).</p>
    <p class="small">Nếu giữ đủ ${n} bậc (${fmtUsd(notional)}) và mức này không đổi, lệnh Long trả khoảng <b>${fmtUsd(day)}</b> mỗi ngày. Phí tính trên giá trị lệnh, không phải tiền ký quỹ.</p>`;
}

function exitHtml(r, cfg) {
  const p = cfg.plan || {};
  return `<h4>Kế hoạch thoát</h4>
    <div class="qlgrid">
      <div><span>Giá kích hoạt trailing</span><b>${fmtP(r.arm)}</b></div>
      <div><span>Trail</span><b>${esc(p.trail_pct)}%</b></div>
      <div><span>Giữ tối đa</span><b>${esc(p.max_hold_days)} ngày</b></div>
      <div><span>Cắt lỗ</span><b class="dn">${fmtP(r.stop)}</b></div>
    </div>
    <p class="qlrule small">${esc(exitText(cfg))}</p>`;
}

function recSentence(r, watch) {
  const name = r.symbol.replace(/USDT$/, '');
  if (watch) return `Đang theo dõi ${name} quanh ${fmtP(r.entry)}. Đây chưa phải lời khuyên Long.`;
  return `Nên cân nhắc Long ${name} ở khoảng giá ${fmtP(r.entry)}.`;
}

function windowBrief(label, st, cfg) {
  if (!st) return '';
  if (cfg.research_summary) return '';
  const base = (cfg.plan && cfg.plan.example_usd_per_rung) || 100;
  const scale = base > 0 ? S.rung / base : 1;
  const pnl = st.trade && st.trade.avg_pnl_usd != null ? fmtUsd(st.trade.avg_pnl_usd * scale) : '—';
  return `${label}: chạm +10% ${st.hit_up10_pct ?? '—'}%, chạm −10% ${st.hit_dn10_pct ?? '—'}%, lãi/lỗ TB ${pnl}`;
}

function reasonLine(r, cfg) {
  const bits = [`Nghiên cứu xếp ${r.symbol.replace(/USDT$/, '')} vào ${r.label} với ${(r.score1 != null ? r.score1 : QL.trunc1(r.score)).toFixed(1)} điểm`];
  if (cfg.research_summary) {
    const rs = cfg.research_summary;
    const scale = researchScale(cfg);
    if (rs.usd_per_day != null) bits.push(`nghiên cứu lãi/lỗ ${fmtUsd(+rs.usd_per_day * scale)} mỗi ngày`);
    if (rs.oos_usd_per_day != null) bits.push(`ngoài mẫu ${fmtUsd(+rs.oos_usd_per_day * scale)} mỗi ngày`);
  } else {
    const full = windowBrief('toàn kỳ', windowStats(cfg, r.tier, 'full'), cfg);
    const d45 = windowBrief('45 ngày', windowStats(cfg, r.tier, '45d'), cfg);
    if (full) bits.push(full);
    if (d45) bits.push(d45);
  }
  return bits.join('; ') + '.';
}

function rowHtml(r, cfg, watch) {
  const open = S.open === r.symbol;
  const dca = r.dca || [];
  const plan = cfg.plan || {};
  return `<article class="qlrow ${r.tier === 'strong' ? 'strong' : ''} ${watch ? 'watch' : ''}" data-sym="${esc(r.symbol)}">
    <button type="button" class="qlhead" aria-expanded="${open}">
      <span class="qlrk">#${r.rank}</span>
      <span class="qlsym"><b>${esc(r.symbol.replace(/USDT$/, ''))}</b><small>${esc(r.symbol)}</small></span>
      <span class="pill long ${r.tier === 'strong' ? 'l3' : ''}">${watch ? 'Đang theo dõi' : 'Lời khuyên Long'}</span>
      <span class="qlsc">${(r.score1 != null ? r.score1 : QL.trunc1(r.score)).toFixed(1)}<small> điểm</small></span>
      <span class="qlchg ${cls(r.chg24_pct)}">${fmtPct(r.chg24_pct)}</span>
    </button>
    <p class="qlrec">${esc(recSentence(r, watch))}</p>
    <p class="small mute">${esc(reasonLine(r, cfg))}</p>
    <div class="qlgrid">
      <div><span>Giá vào</span><b>${fmtP(r.entry)}</b></div>
      ${dca.map((px, i) => `<div><span>DCA ${i + 1}</span><b>${fmtP(px)}</b></div>`).join('')}
      <div><span>Cắt lỗ</span><b class="dn">${fmtP(r.stop)}</b></div>
      <div><span>Kích hoạt trailing</span><b>${fmtP(r.arm)}</b></div>
      <div><span>USD mỗi bậc</span><b>${fmtUsd(S.rung)}</b></div>
      <div><span>Lỗ tối đa (${fmtUsd(S.rung)}/bậc)</span><b class="dn">${fmtUsd(r.maxLoss)}</b></div>
      <div><span>Đòn bẩy</span><b>${esc(plan.leverage)}x ${esc(plan.margin_mode || '')}</b></div>
    </div>
    ${open ? `<div class="qlmore">
      ${analysisHtml(r, cfg)}
      ${leverageHtml(r, cfg)}
      ${dcaHtml(r, cfg)}
      ${forecastHtml(r, cfg)}
      ${fundingHtml(r)}
      ${exitHtml(r, cfg)}
      <p class="small mute">Mỗi bậc cùng số USD. Giá đã làm tròn theo tickSize của mã khi có dữ liệu trực tiếp. Bấm tiêu đề thẻ để thu gọn.</p>
    </div>` : ''}
  </article>`;
}

function paint() {
  const cfg = S.cfg;
  const board = $('qlBoard'); if (!board) return;
  if (!cfg) { board.innerHTML = '<p class="mute">Đang tải mô hình…</p>'; return; }
  const risk = $('qlRisk');
  if (risk) risk.textContent = 'Lời khuyên Long mạnh chỉ dành cho mã từ 97 điểm và chỉ khi BTC tăng trong 7 ngày. Lợi thế mỏng, không ổn định. Chỉ để tham khảo, không phải cam kết lợi nhuận.';
  const disc = $('qlDisc'); if (disc) disc.textContent = cfg.disclaimer || '';
  const src = $('qlSrc');
  if (src) {
    const label = src.querySelector('span:last-child') || src;
    if (S.loading) label.textContent = 'Đang tải…';
    else if (S.snapshot) label.textContent = 'Ảnh chụp';
    else if (S.stale) label.textContent = 'Bản trước';
    else label.textContent = 'Trực tiếp';
    src.classList.toggle('live', !!S.live && !S.snapshot && !S.stale);
    src.classList.toggle('sim', !!S.snapshot || !!S.stale);
  }
  const note = $('qlNote');
  if (note) {
    const bits = [];
    if (S.snapshot) bits.push(`Đang hiện ảnh chụp lúc phát hành mô hình (${cfg.generated_at || '—'}).`);
    if (S.stale) bits.push(`Đang hiện kết quả trực tiếp lần trước lúc ${utc7(S.lastLive && S.lastLive.at)}, chưa phải điểm giờ hiện tại.`);
    if (S.err) bits.push(S.err);
    if (S.warn) bits.push(S.warn);
    if (S.regime && S.regime.rule === 'btc_7d_up' && S.regime.ok && isFinite(S.regime.value)) {
      const pct = (S.regime.value * 100);
      bits.push(`BTC 7 ngày đo lùi 168 giờ từ lúc này: ${pct > 0 ? '+' : ''}${pct.toFixed(2)}% (${S.regime.allowed ? 'đang mở' : 'đang đóng'}).`);
    }
    note.textContent = bits.join(' ');
  }
  const q = S.q.trim().toUpperCase();
  const match = r => !q || r.symbol.includes(q) || r.symbol.replace(/USDT$/, '').includes(q);
  const split = QL.splitRecommendations(S.rows, cfg, S.regime);
  const recs = split.recs.filter(match);
  const watch = split.watch.filter(match);
  if (split.blocked) {
    board.innerHTML = '<p class="qlempty">Hiện chưa có lời khuyên Long đủ tin cậy.</p>';
  } else if (!S.rows.length) {
    board.innerHTML = '<p class="qlempty">Hiện chưa có lời khuyên Long.</p>';
  } else if (!recs.length && !watch.length) {
    board.innerHTML = '<p class="mute">Không có mã nào khớp bộ lọc.</p>';
  } else {
    let html = recs.length ? recs.map(r => rowHtml(r, cfg, false)).join('') : '<p class="qlempty">Hiện chưa có lời khuyên Long.</p>';
    if (S.regime && S.regime.allowed === false) {
      html = `<p class="warnbox">${S.regime.ok === false ? 'Chưa tính được điều kiện thị trường cho lời khuyên Long, nên tạm không đưa lời khuyên.' : 'Điều kiện thị trường để đưa lời khuyên Long hiện chưa đạt.'}</p>` + html;
    }
    if (watch.length) {
      html += `<details class="card qlwatch"><summary><b>Đang theo dõi</b> · ${watch.length} mã · chưa phải lời khuyên</summary>
        <p class="small mute">Các mã này chưa qua cổng nghiên cứu để thành lời khuyên Long. Chỉ để theo dõi.</p>
        ${watch.map(r => rowHtml(r, cfg, true)).join('')}</details>`;
    }
    board.innerHTML = html;
  }
  const research = $('qlResearch');
  if (research) {
    const html = researchHtml(cfg, true);
    research.hidden = !html;
    research.innerHTML = html;
  }
  const stats = $('qlStats'); if (stats) stats.innerHTML = statsTable(cfg);
  const foot = $('qlFoot');
  if (foot) foot.textContent = `Phiên bản ${cfg.version || '—'} · nghiên cứu ${cfg.generated_at || cfg.trained_at || '—'} · làm mới lần cuối ${S.stale && S.lastLive ? utc7(S.lastLive.at) : (S.refreshed ? utc7(S.refreshed) : (cfg.generated_at || '—'))}`;
  const help = $('qlTrailNote');
  const spec = split.spec;
  if (help) help.textContent = `${spec.note ? spec.note + ' ' : ''}Kế hoạch ${cfg.plan.leverage}x, Isolated, ${(cfg.plan.dca_pct || []).length} bậc nhồi ${(cfg.plan.dca_pct || []).join('%, ')}%, cắt lỗ ${cfg.plan.stop_pct}%, mỗi bậc cùng số USD. Binance giới hạn callback của lệnh trailing ở 10%, nên trail ${cfg.plan.trail_pct}% phải tự nâng cắt lỗ. Nghiên cứu cập nhật lúc ${cfg.generated_at || cfg.trained_at || '—'}${cfg.bars_closed_at ? `, nến đóng ${cfg.bars_closed_at}` : ''}. Tự làm mới mỗi ${cfg.refresh_seconds || 300} giây.`;
}

function bind() {
  const rung = $('qlRung');
  if (rung) {
    rung.value = S.rung;
    const applyRung = () => {
      const v = +rung.value;
      if (v > 0) { S.rung = v; try { localStorage.setItem('ql.rung', String(v)); } catch {} if (S.cfg) { reprice(S.cfg); paint(); } }
    };
    rung.addEventListener('change', applyRung);
    rung.addEventListener('input', applyRung);
  }
  const q = $('qlQ');
  if (q) q.addEventListener('input', () => { S.q = q.value; paint(); });
  const chips = $('qlF');
  if (chips) chips.addEventListener('click', e => {
    const b = e.target.closest('button[data-f]'); if (!b) return;
    S.filter = b.dataset.f;
    chips.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    paint();
  });
  const board = $('qlBoard');
  if (board) board.addEventListener('click', e => {
    const head = e.target.closest('.qlhead'); if (!head) return;
    const row = head.closest('.qlrow'); if (!row) return;
    S.open = S.open === row.dataset.sym ? '' : row.dataset.sym;
    paint();
  });
  const rf = $('refresh');
  if (rf) rf.addEventListener('click', () => refresh(false));
}

function registerShell() {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  const hadSw = !!navigator.serviceWorker.controller;
  let swReloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadSw || swReloaded) return;
    swReloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function boot() {
  registerShell();
  try { const v = +localStorage.getItem('ql.rung'); if (v > 0) S.rung = v; } catch {}
  bind();
  try {
    const cfg = await loadConfig();
    if (!(+localStorage.getItem('ql.rung') > 0)) S.rung = QL.defaultRungUsd(cfg);
    S.regime = QL.snapshotRegime(cfg);
    applySnapshot(cfg);
    paint();
    await computeLiveRegime(cfg, closedHourKey());
    applySnapshot(cfg);
    paint();
  } catch {
    $('qlBoard').innerHTML = '<p class="dn">Không đọc được data/long_model.json.</p>';
    return;
  }
  await refresh(true);
  const every = ((S.cfg && S.cfg.refresh_seconds) || 300) * 1000;
  setInterval(() => refresh(false), every);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - S.refreshed > every) refresh(false); });
}

boot();
})();
