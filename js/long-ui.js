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
  rung: 100,
  filter: 'all',
  q: '',
  open: '',
  busy: false,
  rateStop: false,
  metaAt: 0
};

function utc7(ms) {
  if (!ms) return '—';
  const d = new Date(+ms + 7 * 3600000);
  const p = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC+7`;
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
  if (!(S.rung > 0)) S.rung = (cfg.plan && cfg.plan.example_usd_per_rung) || 100;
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
    const pack = { hour: hourKey, feat, tick: QL.tickSizeOf(info), oiLoaded: !!needOI };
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
      feat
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
  const rows = QL.snapshotRows(cfg).map(s => {
    const plan = QL.planOf(s.entry, 0, cfg.plan, S.rung);
    return { ...s, plan, maxLoss: plan.maxLoss, dca: s.dca || plan.dca, stop: s.stop, arm: s.arm, entry: s.entry };
  });
  S.rows = rows;
  S.snapshot = true;
  S.live = false;
  S.stale = false;
}

function applyLastLive() {
  if (!S.lastLive || !S.lastLive.rows || !S.lastLive.rows.length) return false;
  S.rows = S.lastLive.rows.map(r => ({ ...r }));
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

function reprice(cfg) {
  if (S.snapshot) { applySnapshot(cfg); return; }
  if (S.stale) { applyLastLive(); return; }
  S.rows = scoreLive(cfg, S.hourKey);
}

async function refresh(full) {
  if (S.busy) return;
  S.busy = true; S.rateStop = false; S.loading = !S.rows.length; S.err = ''; S.warn = '';
  paint();
  try {
    const cfg = await loadConfig();
    if (!S.rung) S.rung = cfg.plan.example_usd_per_rung;
    const now = Date.now();
    await loadMeta(cfg, now);
    await loadMarket(cfg);
    const hourKey = closedHourKey(now);
    const syms = candidates(cfg, now);
    const missing = QL.symbolsNeedingFeatures(syms, S.feat, cfg, hourKey);
    let failed = [];
    if (missing.length) failed = await featuresForHour(cfg, missing, hourKey);
    S.hourKey = hourKey;
    const usable = syms.filter(sym => QL.packUsable(S.feat[sym], cfg, hourKey));
    if (S.rateStop) {
      if (usable.length) {
        S.rows = scoreLive(cfg, hourKey);
        S.live = true; S.snapshot = false; S.stale = false; S.refreshed = Date.now();
        S.lastLive = { rows: S.rows.map(r => ({ ...r })), hourKey, at: S.refreshed };
        S.warn = 'Binance đang giới hạn số lượt gọi. Giữ các mã đã tải được; mã còn thiếu sẽ thử lại ở lần làm mới sau.';
      } else {
        fallbackBoard(cfg, 'Binance đang giới hạn số lượt gọi. Hiện kết quả đã lưu gần nhất.');
      }
    } else if (syms.length && !usable.length) {
      fallbackBoard(cfg, 'Không tải được nến của các mã ứng viên. Hiện kết quả đã lưu gần nhất.');
    } else {
      S.rows = scoreLive(cfg, hourKey);
      S.live = true; S.snapshot = false; S.stale = false; S.refreshed = Date.now(); S.err = '';
      S.lastLive = { rows: S.rows.map(r => ({ ...r })), hourKey, at: S.refreshed };
      if (failed.length) S.warn = `Chưa tải được nến của ${failed.length} mã. Các mã đó không hiện điểm giờ cũ và sẽ được thử lại ở lần làm mới sau.`;
    }
  } catch (e) {
    const cfg = S.cfg || await loadConfig().catch(() => S.cfg);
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

function rowHtml(r, cfg) {
  const open = S.open === r.symbol;
  const dca = r.dca || [];
  const contrib = r.parts ? QL.topContribs(r.parts, 3) : [];
  const plan = cfg.plan || {};
  return `<article class="qlrow ${r.tier === 'strong' ? 'strong' : ''}" data-sym="${esc(r.symbol)}">
    <button type="button" class="qlhead" aria-expanded="${open}">
      <span class="qlrk">#${r.rank}</span>
      <span class="qlsym"><b>${esc(r.symbol.replace(/USDT$/, ''))}</b><small>${esc(r.symbol)}</small></span>
      <span class="pill long ${r.tier === 'strong' ? 'l3' : ''}">${esc(r.label)}</span>
      <span class="qlsc">${(r.score1 != null ? r.score1 : QL.trunc1(r.score)).toFixed(1)}<small> điểm</small></span>
      <span class="qlchg ${cls(r.chg24_pct)}">${fmtPct(r.chg24_pct)}</span>
    </button>
    <div class="qlgrid">
      <div><span>Giá vào</span><b>${fmtP(r.entry)}</b></div>
      <div><span>DCA 1</span><b>${fmtP(dca[0])}</b></div>
      <div><span>DCA 2</span><b>${fmtP(dca[1])}</b></div>
      <div><span>DCA 3</span><b>${fmtP(dca[2])}</b></div>
      <div><span>Cắt lỗ</span><b class="dn">${fmtP(r.stop)}</b></div>
      <div><span>Kích hoạt trailing</span><b>${fmtP(r.arm)}</b></div>
      <div><span>Lỗ tối đa (${fmtUsd(S.rung)}/bậc)</span><b class="dn">${fmtUsd(r.maxLoss)}</b></div>
      <div><span>Đòn bẩy</span><b>${esc(plan.leverage)}x ${esc(plan.margin_mode || '')}</b></div>
    </div>
    <p class="qlrule small">${esc(exitText(cfg))}</p>
    ${open ? `<div class="qlmore">
      ${contrib.length ? `<p><b>Đóng góp dương lớn nhất</b></p><ul>${contrib.map(c => `<li>${esc(c.label)}: ${(c.contrib).toFixed(4)}</li>`).join('')}</ul>` : '<p class="mute small">Ảnh chụp lúc phát hành không kèm đóng góp từng yếu tố.</p>'}
      <p class="small mute">Mỗi bậc cùng số USD. Giá đã làm tròn theo tickSize của mã khi có dữ liệu trực tiếp.</p>
    </div>` : ''}
  </article>`;
}

function paint() {
  const cfg = S.cfg;
  const board = $('qlBoard'); if (!board) return;
  if (!cfg) { board.innerHTML = '<p class="mute">Đang tải mô hình…</p>'; return; }
  const disc = $('qlDisc'); if (disc) disc.textContent = cfg.disclaimer || '';
  const src = $('qlSrc');
  if (src) {
    const label = src.querySelector('span:last-child') || src;
    if (S.loading) label.textContent = 'Đang tải…';
    else if (S.snapshot) label.textContent = `Ảnh chụp lúc ${cfg.generated_at || '—'}`;
    else if (S.stale) label.textContent = `Kết quả trực tiếp lần trước · ${utc7(S.lastLive && S.lastLive.at)}`;
    else label.textContent = `Trực tiếp · ${utc7(S.refreshed)}`;
    src.classList.toggle('live', !!S.live && !S.snapshot && !S.stale);
    src.classList.toggle('sim', !!S.snapshot || !!S.stale);
  }
  const note = $('qlNote');
  if (note) {
    const bits = [];
    if (S.snapshot) bits.push(`Đang hiện snapshot gắn với generated_at ${cfg.generated_at || '—'}.`);
    if (S.stale) bits.push(`Đang hiện kết quả trực tiếp lần trước lúc ${utc7(S.lastLive && S.lastLive.at)}, chưa phải điểm giờ hiện tại.`);
    if (S.err) bits.push(S.err);
    if (S.warn) bits.push(S.warn);
    bits.push(`Tự làm mới mỗi ${cfg.refresh_seconds || 300} giây. Điểm chỉ đổi khi nến 1 giờ đóng.`);
    note.textContent = bits.join(' ');
  }
  let list = S.rows.slice();
  if (S.filter === 'strong') list = list.filter(r => r.tier === 'strong');
  if (S.filter === 'long') list = list.filter(r => r.tier === 'long');
  const q = S.q.trim().toUpperCase();
  if (q) list = list.filter(r => r.symbol.includes(q) || r.symbol.replace(/USDT$/, '').includes(q));
  if (!S.rows.length) board.innerHTML = '<p class="qlempty">Hiện chưa có tín hiệu Long.</p>';
  else if (!list.length) board.innerHTML = '<p class="mute">Không có mã nào khớp bộ lọc.</p>';
  else board.innerHTML = list.map(r => rowHtml(r, cfg)).join('');
  const stats = $('qlStats'); if (stats) stats.innerHTML = statsTable(cfg);
  const foot = $('qlFoot');
  if (foot) foot.textContent = `Phiên bản ${cfg.version || '—'} · huấn luyện ${cfg.trained_at || '—'} · làm mới lần cuối ${S.stale && S.lastLive ? utc7(S.lastLive.at) : (S.refreshed ? utc7(S.refreshed) : (cfg.generated_at || '—'))}`;
  const help = $('qlTrailNote');
  if (help) help.textContent = `Binance giới hạn callback của lệnh trailing ở 10%, nên trail ${cfg.plan.trail_pct}% phải tự nâng cắt lỗ. Kế hoạch ${cfg.plan.leverage}x, Isolated, mỗi bậc cùng số USD.`;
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
    const row = e.target.closest('.qlrow'); if (!row) return;
    S.open = S.open === row.dataset.sym ? '' : row.dataset.sym;
    paint();
  });
  const rf = $('refresh');
  if (rf) rf.addEventListener('click', () => refresh(false));
}

async function boot() {
  try { const v = +localStorage.getItem('ql.rung'); if (v > 0) S.rung = v; } catch {}
  bind();
  try {
    const cfg = await loadConfig();
    if (!(+localStorage.getItem('ql.rung') > 0)) S.rung = cfg.plan.example_usd_per_rung;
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
