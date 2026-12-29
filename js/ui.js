/* Quantum Oracle — giao diện */
{
const Q = window.QO;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Giá dưới 0.000001 viết đủ số 0 như trên Binance (0.0000004521), không viết kiểu 4.521e-7
const fmtP = p => p == null || !isFinite(p) ? '—' : '$' + (p >= 1000 ? p.toLocaleString('en-US', { maximumFractionDigits: 0 }) : p >= 100 ? p.toLocaleString('en-US', { maximumFractionDigits: 2 }) : p >= 1 ? p.toLocaleString('en-US', { maximumFractionDigits: 4 }) : p > 0 && p < 1e-6 ? p.toFixed(Math.min(20, Math.ceil(-Math.log10(p)) + 3)).replace(/0+$/, '') : String(+p.toPrecision(4)));
const fmtZ = (lo, hi) => fmtP(lo) === fmtP(hi) ? 'quanh ' + fmtP(lo) : `${fmtP(lo)} – ${fmtP(hi)}`;
// Giá trong bảng Tín hiệu: không bao giờ bẻ một con số xuống hai dòng; dòng của coin giá rất nhỏ (số dài) thu mọi con số nhỏ lại như nhau trên máy tính cho vừa cột
const pB = p => `<span class="pn">${fmtP(p)}</span>`;
const pzOf = (...ps) => { const n = Math.max(0, ...ps.filter(v => v != null && isFinite(v)).map(v => fmtP(v).length)); return n >= 14 ? ' pz4' : n >= 13 ? ' pz3' : n >= 12 ? ' pz2' : n >= 11 ? ' pz1' : ''; };
const zB = (lo, hi) => fmtP(lo) === fmtP(hi) ? 'quanh ' + pB(lo) : `${pB(lo)} – ${pB(hi)}`;
const fmtU = v => (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 });
const fmtPct = v => v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + v.toFixed(2) + '%';
const pctM = v => fmtPct(v).replace('-', '−');   // bản 21.30: số âm trong ô 📐 dùng dấu trừ "−" như các mốc giá
const fmtQ = q => !isFinite(q) ? '—' : q >= 100 ? Math.round(q).toLocaleString('en-US') : q >= 1 ? q.toLocaleString('en-US', { maximumFractionDigits: 2 }) : q.toPrecision(3);
const cls = v => v > 0 ? 'up' : v < 0 ? 'dn' : '';
const pct = v => Math.round(v * 100) + '%';
const STATE = { calm: 'Yên tĩnh', super: 'Đang chồng chập', collapsed: 'Đã sụp đổ' };
const STATE_L = { calm: 'Yên tĩnh', forming: 'Đang hình thành đáy', confirmed: 'Đáy đã xác nhận' };
const VERDICT = { short: 'Ưu tiên Short', long: 'Ưu tiên Long', wait: 'Đứng ngoài, chờ xác nhận' };
const COLORS = ['#f7931a', '#8c9eff', '#14f195', '#f3ba2f', '#23a6e0', '#c2a633', '#3468d1', '#e84142', '#2a5ada'];

/* ---------- Lưu trữ ---------- */
const KEY = 'qo.v1';
const DEF = { watch: ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'ADA', 'AVAX', 'LINK'], trades: [], journal: [], priceAlerts: [], log: [], fired: {}, btWeights: null, btInfo: null, bdH: 1, bdCapFirst: true, bdNewbie: false, paper: { start: 0, list: [] }, score: null,
  settings: { mode: 'auto', every: 120, account: 10000, risk: 1, atrMult: 0.5, useBT: true, useJ: true, alLevel: true, alScore: 70, alCollapse: true, loss1: -15, loss2: -25, tgToken: '', tgChat: '', scanMax: 0, scanEvery: 30, sigOn: true, sigScore: 60, dayLoss: 3, dayStreak: 3, alJ: true, liveTick: true, dgOn: true, dgHour: 7, skin: 'navy' } };
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { S = {}; }
S = { ...structuredClone(DEF), ...S, settings: { ...DEF.settings, ...(S.settings || {}) } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Không lưu được: bộ nhớ trình duyệt đầy hoặc bị chặn.'); } };
const img = { get: id => { try { return localStorage.getItem('qo.img.' + id); } catch { return null; } }, set: (id, d) => { try { localStorage.setItem('qo.img.' + id, d); return true; } catch { return false; } }, del: id => { try { localStorage.removeItem('qo.img.' + id); } catch {} } };

/* ---------- Dữ liệu thị trường ---------- */
const D = { candles: {}, derivs: {}, market: {}, mk: {}, tick: {}, allIds: [], analysis: {}, skip: {}, caps: {}, capsT: 0, capsBusy: false, live: false, liveDerivs: false, updated: 0, loading: false, lastScan: 0, scanning: false, scanned: [] };
let selCoin = 'BTC', chartTF = '4h', chartN = 120, view = 'ideas', btTF = '4h', pkSide = 'short';
let bdF = 'all', bdLt = '', bdSort = 'strong', bdQ = '', expId = null, bdLimit = 150;
const MONTHS = [1, 2, 3, 4, 5, 6], HL_KEYS = ['h1', 'h4', 'h24', 1, 2, 3, 4, 5, 6];

function weights() {
  const w = {};
  for (const s in Q.ALL_SIGNALS) {
    let x = 1;
    if (S.settings.useBT && S.btWeights) x *= S.btWeights[s] ?? 1;
    if (S.settings.useJ) x *= personal()[s] ?? 1;
    w[s] = x;
  }
  return w;
}
let _pw = null; const personal = () => _pw || (_pw = Q.personalWeights(Q.journalStats(S.journal)));

async function pool(tasks, n = 4) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < tasks.length) { const j = i++; try { out[j] = await tasks[j](); } catch (e) { out[j] = e; } } }));
  return out;
}

// Danh sách mã đang phân tích đầy đủ: danh sách theo dõi + mã đang nắm giữ + mã đang xem
const CL = () => [...new Set(['BTC', ...S.watch, ...S.trades.map(t => t.coin), ...pLive().map(p => p.id), ...jOpen().map(e => e.coin), ...extraView])].map(Q.makeCoin);
const extraView = new Set();
const known = id => !!(D.tick[id] || Q.COINS.find(c => c.id === id) || Q.SIM_EXTRA[id]);

async function loadCoin(c, live) {
  for (const tf of ['1h', '4h', '1d']) {
    const old = D.candles[c.id + tf];
    let k = null;
    if (live) { try { k = await Q.fetchCandles(c, tf, tf === '1d' ? 400 : 500); } catch { k = old && !old.sim ? old : null; } }
    else { k = Q.simCandles(c, tf, tf === '1d' ? 400 : 500); k.sim = true; jiggle(k); }
    if (k) D.candles[c.id + tf] = k; else delete D.candles[c.id + tf];
  }
  if (live) { try { D.derivs[c.id] = await Q.fetchDerivs(c); D.liveDerivs = true; } catch { D.derivs[c.id] = null; } }
  else D.derivs[c.id] = D.candles[c.id + '1h'] ? Q.simDerivs(c, D.candles[c.id + '1h']) : null;
  const h1 = D.candles[c.id + '1h'], d1 = D.candles[c.id + '1d'];
  const fromK = h1 && d1 ? Q.marketFromCandles(d1, h1) : {};
  const t = D.tick[c.id];
  D.market[c.id] = D.mk[c.id] && isFinite(D.mk[c.id].price) ? { ...fromK, ...D.mk[c.id] } : t ? { ...fromK, price: t.price, ch24: t.ch24 } : fromK;
}
async function load() {
  if (D.loading) return; D.loading = true; setSrc('load');
  const sim = S.settings.mode === 'sim';
  let live = false;
  if (!sim) { try { await Q.fetchCandles(Q.COINS[0], '1h', 60); live = true; } catch { live = false; } }
  // Mất mạng sau khi đã có giá thật: giữ dữ liệu thật cũ, không chuyển sang dữ liệu giả lập
  if (!sim && !live && D.everLive) { D.loading = false; D.stale = true; setSrc(); render(); return; }
  D.stale = false;
  if (D.updated && live !== D.live) { D.candles = {}; D.analysis = {}; D.derivs = {}; D.market = {}; D.scanned = []; D.lastScan = 0; }
  let ticks = null;
  if (live) { try { ticks = await Q.fetchTickers(); } catch {} } else ticks = Q.simTickers();
  if (ticks) { D.tick = Object.fromEntries(ticks.map(t => [t.id, t])); D.allIds = ticks.map(t => t.id); fillDatalist(); symMap(); if (live) loadCaps(ticks); }
  else if (!D.allIds.length) D.allIds = Q.COINS.map(c => c.id);
  D.mk = {};
  if (live) { try { D.mk = await Q.fetchMarkets(); } catch {} }
  D.liveDerivs = false;
  await pool(CL().map(c => () => loadCoin(c, live)), live ? 3 : 30);
  D.live = live; if (live) D.everLive = true; D.updated = Date.now(); D.loading = false;
  analyze(); paperTick(); sigTrack(); render(); checkAlerts(); liveSync(); digestCheck(); t4Tick();
  if (live) { loadFlags(); flagAlerts(); loadFund(); peLoad(); }
  if (Date.now() - D.lastScan > (+S.settings.scanEvery || 30) * 60e3) scan();
}
// Vốn hóa và nguồn cung từ CoinGecko: chạy nền, không chặn bảng tín hiệu; dữ liệu lưu 12 giờ
function loadCaps(ticks) {
  if (D.capsBusy) return;
  D.capsBusy = true;
  Q.fetchCaps(ticks, m => { D.caps = m; if (view === 'ideas') renderIdeas(); })
    .then(r => { D.caps = r.map; D.capsT = r.t; })
    .catch(() => {})
    .finally(() => { D.capsBusy = false; if (view === 'ideas') renderIdeas(); });
}
// Quét toàn sàn: mọi cặp USDT (hoặc N mã khối lượng lớn nhất), khung 4H và 1H
async function scan() {
  if ($('qlBoard')) return;
  if (D.scanning) return;
  D.scanning = true; D.lastScan = Date.now();
  const watch = new Set(CL().map(c => c.id)), max = +S.settings.scanMax || 0, live = D.live;
  let ids = D.allIds.filter(id => !watch.has(id)); if (max) ids = ids.slice(0, max);
  D.scanTotal = ids.length; D.scanDone = 0; renderScanStatus();
  const w = weights();
  await pool(ids.map(id => async () => {
    const c = Q.makeCoin(id), by = {};
    for (const [tf, n] of [['4h', live ? 260 : 500], ['1h', live ? 160 : 500]]) {
      let k = null;
      if (live) { try { k = await Q.fetchCandles(c, tf, n); } catch (e) { if (tf === '4h') D.skip[id] = e.bars != null ? { why: 'new', bars: e.bars } : { why: 'err' }; } }
      else { k = Q.simCandles(c, tf, n); k.sim = true; }
      if (!k) break; by[tf] = k;
    }
    if (by['4h'] && by['4h'].length < 60) D.skip[id] = { why: 'new', bars: by['4h'].length };
    if (by['4h'] && by['4h'].length >= 60 && !watch.has(id)) {
      delete D.skip[id];
      try {
        const a = Q.analyzeCoin(by, null, w, !live); a.scanned = true; a.hlv = Q.hlVol(by); a.fsf = sfFeatOf(id, by);
        // giữ bộ nhớ nhẹ: khung 1H chỉ cần bằng chứng
        if (a.tfs['1h']) { const t = a.tfs['1h']; a.tfs['1h'] = { ev: t.ev, evL: t.evL, collapsed: t.collapsed, confirmedL: t.confirmedL }; }
        D.analysis[id] = a;
      } catch {}
    }
    if (++D.scanDone % 25 === 0) { renderScanStatus(); if (view === 'ideas') renderIdeas(); }
  }), live ? 6 : 40);
  D.scanned = ids; D.scanning = false; D.lastScan = Date.now(); renderScanStatus();
  sigTrack();
  if (view === 'ideas') renderIdeas();
  checkAlerts();
  autoScore();
  digestCheck();
  if (live) peLoad();
}
// Dữ liệu giả lập: lắc nhẹ nến cuối để mô phỏng thời gian thực
function jiggle(k) { const x = k[k.length - 1], m = 1 + (Math.random() - 0.5) * 0.004; x.c *= m; x.h = Math.max(x.h, x.c); x.l = Math.min(x.l, x.c); x.closed = false; }

function analyze() {
  const w = weights();
  for (const c of CL()) {
    const by = { '1h': D.candles[c.id + '1h'], '4h': D.candles[c.id + '4h'], '1d': D.candles[c.id + '1d'] };
    if (!by['4h']) continue;
    const a = Q.analyzeCoin(by, D.derivs[c.id], w, !!by['4h'].sim); a.hlv = Q.hlVol(by); a.fsf = sfFeatOf(c.id, by); D.analysis[c.id] = a;
  }
}
const price = id => (D.live && D.tick[id]?.price) || D.market[id]?.price || D.tick[id]?.price || D.candles[id + '1h']?.at(-1)?.c || D.analysis[id]?.tfs['4h']?.c?.at(-1);
const ch24 = id => D.live && D.tick[id] ? D.tick[id].ch24 : D.market[id]?.ch24 ?? D.tick[id]?.ch24;
const prices = () => { const o = {}; for (const id of new Set([...CL().map(c => c.id), ...S.trades.map(t => t.coin)])) o[id] = price(id); return o; };
const colorOf = id => { const i = Q.COINS.findIndex(c => c.id === id); if (i >= 0) return COLORS[i]; let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 65% 58%)`; };

// App đang chạy trong khung của Claude (artifact)? Ở đó không gọi được Binance.
const inFrame = (() => { try { return window.top !== window.self; } catch { return true; } })();
function simBar() {
  const el = $('simBar'); if (!el) return;
  const t = new Date(D.updated).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  let msg = '';
  if (D.stale) msg = `<b>Mất kết nối Binance.</b> Giá đang dừng ở lúc ${t}, app sẽ tự thử lại.`;
  else if (D.updated && !D.live) msg = S.settings.mode === 'sim'
    ? '<b>GIÁ GIẢ LẬP, không phải giá thật.</b> Bạn đang chọn “Chỉ dữ liệu giả lập” trong Cài đặt. Đổi Nguồn dữ liệu sang “Tự động” để dùng giá thật.'
    : inFrame
      ? '<b>GIÁ GIẢ LẬP, không phải giá thật.</b> Khi mở bên trong Claude, app không được kết nối Binance. Để có giá thật: mở Documents › QuantumOracle › index.html bằng Chrome hoặc Edge.'
      : '<b>GIÁ GIẢ LẬP, không phải giá thật.</b> Không kết nối được Binance (mạng chặn hoặc lỗi). App tự thử lại mỗi lần làm mới, bấm ↻ để thử ngay.';
  el.hidden = !msg; el.innerHTML = msg;
}
function setSrc(st) {
  const el = $('src');
  if (st === 'load') { el.className = 'chip'; el.lastChild.textContent = 'Đang tải…'; return; }
  simBar();
  if (D.stale) { el.className = 'chip sim'; el.lastChild.textContent = 'Mất kết nối · dữ liệu lúc ' + new Date(D.updated).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); return; }
  el.className = 'chip ' + (D.live ? 'live' : 'fake');
  const t = new Date(D.updated).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  el.lastChild.textContent = D.live && liveOk() ? 'Trực tiếp từng giây' : (D.live ? (D.liveDerivs ? 'Trực tiếp' : 'Trực tiếp, chưa có phái sinh') : 'GIÁ GIẢ LẬP') + ' · ' + t;
  el.title = D.live ? 'Giá: CoinGecko · Nến: Binance · Phái sinh: Binance Futures' : 'Không gọi được API (mạng bị chặn hoặc giới hạn), đang dùng dữ liệu giả lập';
}

/* ---------- Render chung ---------- */
function render() {
  setSrc();
  if (view === 'market') renderMarket();
  if (view === 'ideas') renderIdeas();
  if (view === 'peak') renderPeak();
  if (view === 'folio') renderFolio();
  if (view === 'alerts') renderAlerts();
  if (view === 'journal') renderJournal();
  if (view === 'config') renderConfig();
}
function go() {
  const v = (location.hash || '#ideas').slice(1);
  view = ['market', 'ideas', 'peak', 'folio', 'alerts', 'journal', 'config'].includes(v) ? v : 'ideas';
  document.querySelectorAll('section.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + view));
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === view));
  render(); scrollTo(0, 0);
}
addEventListener('hashchange', go);

/* ---------- Thị trường ---------- */
function renderMarket() {
  const A = D.analysis; if (!Object.keys(A).length) return;
  const list = S.watch.map(Q.makeCoin).filter(c => A[c.id]);
  if (!list.length) return;
  const avg = k => list.reduce((s, c) => s + A[c.id].spec[k], 0) / list.length;
  const up = avg('up'), top = avg('top'), flat = avg('flat');
  const dom = up >= top && up >= flat ? ['Nghiêng về tăng tiếp', 'up'] : top >= flat ? ['Nghiêng về tạo đỉnh', 'dn'] : ['Nghiêng về đi ngang', ''];
  $('mkHead').innerHTML = `<span class="${dom[1]}">${dom[0]}</span>`;
  const btc = A.BTC?.main;
  $('mkSub').textContent = `Khả năng trung bình của ${list.length} coin đang theo dõi: tăng tiếp ${pct(up)} · tạo đỉnh ${pct(top)} · đi ngang ${pct(flat)}. Năng lượng BTC (mức biến động so với gần đây): ${btc ? Q.energyLabel(btc.energyPct).toLowerCase() : '—'}.`;
  const n = s => list.filter(c => A[c.id].state === s).length;
  $('mkKpis').innerHTML = [['Yên tĩnh', n('calm'), ''], ['Đang chồng chập', n('super'), 'warn'], ['Đã sụp đổ', n('collapsed'), 'dn']].map(([l, v, c]) => `<div class="kpi"><b class="${c}">${v}</b><span>${l}</span></div>`).join('');
  // danh mục tóm tắt
  const P = Q.portfolio(S.trades, prices());
  if (S.trades.length) {
    $('pfHeadVal').textContent = fmtU(P.value);
    $('pfHeadSub').innerHTML = `Chưa thực hiện <b class="${cls(P.unreal)}">${fmtU(P.unreal)} (${fmtPct(P.unrealPct)})</b>`;
    const ch24 = P.rows.reduce((s, r) => s + r.value * (D.market[r.coin]?.ch24 || 0) / 100, 0);
    $('pfHeadKpis').innerHTML = `<div class="kpi"><b class="${cls(ch24)}">${fmtU(ch24)}</b><span>24 giờ</span></div><div class="kpi"><b class="${cls(P.realized)}">${fmtU(P.realized)}</b><span>Đã thực hiện</span></div><div class="kpi"><b>${P.rows.filter(r => r.qty > 0).length}</b><span>Coin nắm giữ</span></div>`;
  } else { $('pfHeadVal').textContent = '$0'; $('pfHeadKpis').innerHTML = ''; }

  $('coinList').innerHTML = list.map(c => {
    const a = A[c.id], m = D.market[c.id] || {}, sp = a.spec;
    return `<div class="card coin ${c.id === selCoin ? 'sel' : ''}" data-c="${c.id}" tabindex="0" role="button">
      <div class="top"><span class="sym">${c.id}</span><span class="mute small">${esc(c.name === c.id ? '' : c.name)}</span><span class="px">${fmtP(price(c.id))}</span></div>
      <div class="chg"><span>24h <b class="${cls(m.ch24)}">${fmtPct(m.ch24)}</b></span><span>7d <b class="${cls(m.ch7)}">${fmtPct(m.ch7)}</b></span><span>30d <b class="${cls(m.ch30)}">${fmtPct(m.ch30)}</b></span></div>
      <div class="spec"><i class="u" style="width:${sp.up * 100}%"></i><i class="t" style="width:${sp.top * 100}%"></i><i class="f" style="width:${sp.flat * 100}%"></i></div>
      <div class="leg"><span>Khả năng tăng tiếp <b class="up">${pct(sp.up)}</b></span><span>tạo đỉnh <b class="dn">${pct(sp.top)}</b></span><span>đi ngang <b>${pct(sp.flat)}</b></span><span>Độ tin cậy <b>${sp.conf}</b></span></div>
      <div class="leg"><span class="badge ${a.state}">Điểm đỉnh ${a.score}</span><span class="badge ${a.stateL}">Điểm đáy ${a.scoreL}</span><span class="verdict ${a.verdict}">${VERDICT[a.verdict]}</span></div><div class="leg"><span>${Q.energyLabel(a.main.energyPct)} (biến động lúc này cao hơn ${pct(a.main.energyPct)} số nến gần đây)</span></div>
    </div>`;
  }).join('');
  renderChart();
}
// Dự báo cho 3 tầm: 24h (6 nến 4H), 7 ngày (42 nến 4H), 30 ngày (30 nến 1D, hoặc 180 nến 4H khi chưa tải nến ngày).
// Độ rộng vùng được hiệu chỉnh và độ nghiêng được giữ hay tắt theo bảng điểm cùng loại dữ liệu (thật hoặc giả lập).
function fcSet() { const sc = S.score; return sc && sc.fc && !!sc.sim === !D.live ? sc.fc : null; }
function fcOpt(key, dirKey = key) { const fc = fcSet(); return { cal: fc?.[key]?.q || null, tiltK: fc?.[dirKey]?.dir?.ok === false ? 0 : 1 }; }
function forecasts(id) {
  const a = D.analysis[id]; if (!a) return null;
  const t4 = a.tfs['4h'], hasD = !!a.tfs['1d'], t1 = a.tfs['1d'] || t4, tilt = a.spec.up - a.spec.top, k30 = hasD ? 'd30' : 'd30x';
  const lv = t => { const p = t.c.at(-1), A = t.A.at(-1); return { R: t.resAll.find(z => z.price > p + A * 0.5)?.price, S: t.sup.find(z => z.price < p - A * 0.5)?.price }; };
  return [['24 giờ', Q.forecast(t4, 6, tilt, lv(t4), fcOpt('h24')), 'h24'], ['7 ngày', Q.forecast(t4, 42, tilt, lv(t4), fcOpt('d7')), 'd7'],
    ['30 ngày', Q.forecast(t1, hasD ? 30 : 180, tilt, lv(t1), fcOpt(k30, 'd7')), k30]];
}
const nVi = n => Math.round(n).toLocaleString('vi-VN');
// Độ chính xác của một tầm: vùng 80% chứa giá thật bao nhiêu lần trên giai đoạn mới (sau hiệu chỉnh)
function fcAccLine(key) {
  const x = fcSet()?.[key]; if (!x) return '';
  const o = x.oos[80], r = x.rawNew[80] ?? x.raw[80];
  return `<div class="small mute">Đã chấm ${nVi(x.n)} lần: vùng 80% chứa giá thật <b>${pct(o ?? x.raw[80])}</b> số lần${o != null ? ` ở giai đoạn gần nhất (đã hiệu chỉnh; chưa hiệu chỉnh ${pct(r)})` : ''}.</div>`;
}
const accWord = o => Math.abs(o - 0.8) <= 0.03 ? ' (đúng như mong đợi)' : o < 0.72 ? ' (hẹp hơn thực tế: thị trường đang biến động khác thường, nên dè dặt hơn)' : o < 0.8 ? ' (hơi hẹp so với thực tế, nên dè dặt hơn)' : ' (hơi rộng, thiên về an toàn)';
function fcModelNote(F) {
  const f = F[0][1], x = fcSet()?.h24, vr = f.vr;
  const vol = vr >= 1.25 ? `Biến động lúc này <b class="warn">cao gấp ${vr.toFixed(1)} lần bình thường</b>, nên vùng giá 24 giờ rộng hơn mọi khi.`
    : vr <= 0.8 ? `Biến động lúc này <b>thấp hơn bình thường</b> (${vr.toFixed(1)} lần) nên vùng giá 24 giờ hẹp hơn. Sau giai đoạn yên ắng giá hay bứt mạnh, đừng chủ quan.`
    : 'Biến động lúc này gần mức bình thường.';
  const o = x && (x.oos[80] ?? x.raw[80]);
  const acc = x ? `Bảng điểm đã kiểm tra ${nVi(x.n)} lần dự báo 24 giờ: vùng 80% chứa giá thật <b>${pct(o)}</b> số lần${accWord(o)}.`
    : `Chưa chấm độ chính xác của vùng giá: ${D.live ? 'app sẽ tự chấm sau khi quét xong' : 'mở app với giá thật để chấm'} (Bảng điểm ở thẻ Tín hiệu).`;
  return `<p class="small">${vol} ${acc}</p>`;
}
/* ---------- Đi theo BTC ---------- */
function betaFor(id) {
  if (id === 'BTC' || isIdx(id)) return null;
  const a = D.analysis[id], ab = D.analysis.BTC;
  return a?.tfs['4h']?.k && ab?.tfs['4h']?.k ? Q.betaOf(a.tfs['4h'].k, ab.tfs['4h'].k, 180) : null;
}
function betaWords(id, b) {
  const r2 = Math.round(b.rho * b.rho * 100), e = esc(id), days = Math.round(b.n / 6);
  if (b.beta < 0) return `${e} gần đây thường đi ngược chiều BTC (BTC tăng 1% thì ${e} giảm khoảng ${Math.abs(b.beta).toFixed(2)}%, tương quan ${b.rho.toFixed(2)}, tính từ ${days} ngày nến 4H)`;
  const tie = b.rho >= 0.75 ? 'đi rất sát BTC' : b.rho >= 0.5 ? 'khá theo BTC' : b.rho >= 0.25 ? 'chỉ theo BTC một phần, còn chạy theo câu chuyện riêng' : 'gần như không theo BTC';
  const mag = b.beta >= 1.3 ? ', biến động mạnh hơn BTC' : b.beta <= 0.7 ? ', biến động nhẹ hơn BTC' : '';
  return `${e} ${tie}${mag}: khi BTC tăng hoặc giảm 1%, ${e} thường đi cùng chiều khoảng <b>${b.beta.toFixed(2)}%</b> (tương quan ${b.rho.toFixed(2)}, khoảng ${r2}% biến động của ${e} giải thích được bằng BTC; tính từ ${days} ngày nến 4H gần nhất)`;
}
function btcScen(id, F) {
  const b = betaFor(id), FB = b && forecasts('BTC'); if (!b || !FB) return '';
  const f = F[1][1], fb = FB[1][1];
  const rows = [['BTC giảm mạnh', Math.log(fb.r80[0] / fb.price)], ['BTC theo dự kiến', fb.mh], ['BTC tăng mạnh', Math.log(fb.r80[1] / fb.price)]].map(([lab, x]) => {
    const sc = Q.condOnBtc(f, b, x, fb.mh), bc = (Math.exp(x) - 1) * 100;
    return `<tr><td>${lab}<br><b class="${cls(bc)}">${fmtPct(bc)}</b></td><td><b>${fmtP(sc.med)}</b> <small class="${cls(sc.chg)}">${fmtPct(sc.chg)}</small><br><small class="mute">80%: ${fmtP(sc.lo)} – ${fmtP(sc.hi)}</small></td></tr>`;
  }).join('');
  return `<h4 style="margin:14px 0 6px">Nếu BTC đi mạnh trong 7 ngày tới thì ${esc(id)} ra sao?</h4><p class="small" style="margin:0 0 6px">${betaWords(id, b)}.</p>
    <div class="scroll"><table class="sctab btcsc"><thead><tr><th>Nếu BTC 7 ngày tới</th><th>${esc(id)} dự kiến</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="small mute">“Giảm mạnh” và “tăng mạnh” là hai đầu vùng 80% của tiên đoán BTC. Vùng của ${esc(id)} ở đây hẹp hơn vùng chung vì đã giả sử biết BTC đi đâu; phần còn lại là biến động riêng của ${esc(id)}.</p>`;
}
function renderForecast() {
  const F = forecasts(selCoin); if (!F) return;
  const f24 = F[0][1], chg = f => (f.median / f.price - 1) * 100, sg = signalOf(selCoin);
  $('fcTitle').textContent = 'Tiên đoán giá ' + selCoin;
  $('fcSum').innerHTML = `<p>Sau <b>24 giờ</b>, giá ${esc(selCoin)} dự kiến quanh <b>${fmtP(f24.median)}</b> (<b class="${cls(chg(f24))}">${fmtPct(chg(f24))}</b>). Khoảng 8 trên 10 khả năng giá nằm trong <b>${fmtP(f24.r80[0])} – ${fmtP(f24.r80[1])}</b>.</p>` +
    fcModelNote(F) + (sg ? `<p>Tín hiệu hiện tại: <b class="pill ${sg.level ? (sg.L ? 'long' : 'short') : 'wait'} l${sg.level}">${sigLabel(sg)}</b> ${sg.level ? `vào ${fmtZ(sg.plan.eLo, sg.plan.eHi)}, cắt lỗ <b class="dn">${fmtP(sg.plan.sl)}</b>${sg.plan.wide ? ` <b class="warn">(⚠ xa ${sg.plan.slPct.toFixed(0)}%, biến động rất mạnh)</b>` : ''}, chốt lời <b class="up">${sg.plan.targets.slice(0, 2).map(fmtP).join(' · ')}</b>.` : 'chưa có hướng rõ ràng, nên đứng ngoài.'} <a href="#ideas">Xem bảng tín hiệu</a></p>` : '');
  $('fcRows').innerHTML = F.map(([lab, f, key]) => `<div class="fc">
    <div class="row"><b>${lab} tới</b><span class="sp"></span><span>Giá dự kiến <b>${fmtP(f.median)}</b> <b class="${cls(chg(f))}">${fmtPct(chg(f))}</b></span></div>
    <div class="fcbar">${fbar(f)}</div>
    <div class="fcax">${fax(f)}</div>
    <div class="ud"><span class="up">Khả năng tăng ${pct(f.pUp)}</span><div class="udbar"><i style="width:${f.pUp * 100}%"></i></div><span class="dn">giảm ${pct(1 - f.pUp)}</span></div>
    <div class="leg"><span>Vùng 50% khả năng: <b>${fmtP(f.r50[0])} – ${fmtP(f.r50[1])}</b></span>${f.R ? `<span>Khả năng chạm kháng cự ${fmtP(f.R)}: <b class="dn">${pct(f.touchR)}</b></span>` : ''}${f.S ? `<span>Khả năng chạm hỗ trợ ${fmtP(f.S)}: <b class="up">${pct(f.touchS)}</b></span>` : ''}</div>
    ${fcAccLine(key)}
  </div>`).join('');
  $('fcBtc').innerHTML = btcScen(selCoin, F);
  drawFan(F);
  $('fcExt').innerHTML = `<h4 style="margin:14px 0 6px">Giá cao nhất và thấp nhất dự kiến: 1 giờ đến 6 tháng</h4>` + extTable(selCoin);
}
// nhãn dưới thanh: hai đầu vùng 80% và giá hiện tại
function fax(f) {
  const lo = f.r95[0], hi = f.r95[1], x = v => ((v - lo) / (hi - lo) * 100).toFixed(1) + '%';
  return `<span style="left:${x(f.r80[0])}">${fmtP(f.r80[0])}</span><span style="left:${x(f.r80[1])}">${fmtP(f.r80[1])}</span>`;
}
// thanh vùng giá: 80% nhạt, 50% đậm, vạch giá hiện tại và trung vị, theo thang của vùng 95%
function fbar(f) {
  const lo = f.r95[0], hi = f.r95[1], x = v => ((v - lo) / (hi - lo) * 100).toFixed(1) + '%';
  return `<i style="left:${x(f.r80[0])};right:calc(100% - ${x(f.r80[1])});background:#4f8dff33"></i><i style="left:${x(f.r50[0])};right:calc(100% - ${x(f.r50[1])});background:#4f8dff88"></i><s style="left:${x(f.price)}" title="Giá hiện tại"></s><u style="left:${x(f.median)}"></u>`;
}
function drawFan(F) {
  const sv = $('fan'), W = sv.clientWidth || 600, H = 150;
  const a = D.analysis[selCoin], hist = a.tfs['4h'].c.slice(-42), f = F[1][1];
  const all = [...hist, f.r80[0], f.r80[1]], mx = Math.max(...all), mn = Math.min(...all), pad = (mx - mn) * 0.08;
  const y = v => (H - 18 - (v - mn + pad) / (mx - mn + 2 * pad) * (H - 26) + 4).toFixed(1);
  const half = W * 0.5, X = i => (i / (hist.length - 1) * half).toFixed(1);
  const steps = 12, fx = j => (half + j / steps * (W - 70 - half)).toFixed(1);
  const band = (L, col) => { const up = [], dn = [], z = f.q[L];
    for (let j = 0; j <= steps; j++) { const hh = f.h * j / steps, sd = f.sdAt(hh), m = f.mh * hh / f.h;
      up.push(`${fx(j)},${y(f.price * Math.exp(m + z * sd))}`); dn.unshift(`${fx(j)},${y(f.price * Math.exp(m - z * sd))}`); }
    return `<polygon points="${up.concat(dn).join(' ')}" fill="${col}"/>`; };
  sv.setAttribute('viewBox', `0 0 ${W} ${H}`);
  sv.innerHTML = band(80, '#4f8dff26') + band(50, '#4f8dff55') +
    `<polyline points="${hist.map((v, i) => X(i) + ',' + y(v)).join(' ')}" fill="none" style="stroke:var(--cv-price,#e7eef5)" stroke-width="1.6"/>` +
    `<line x1="${half}" x2="${fx(steps)}" y1="${y(f.price)}" y2="${y(f.median)}" style="stroke:var(--cv-med,#ffd166)" stroke-width="1.4" stroke-dasharray="4 3"/>` +
    `<text x="${+fx(steps) + 4}" y="${+y(f.r80[1]) + 4}" style="fill:var(--cv-text,#8d9bab)" font-size="11">${fmtP(f.r80[1])}</text><text x="${+fx(steps) + 4}" y="${+y(f.median) + 4}" style="fill:var(--cv-med,#ffd166)" font-size="11">${fmtP(f.median)}</text><text x="${+fx(steps) + 4}" y="${+y(f.r80[0]) + 4}" style="fill:var(--cv-text,#8d9bab)" font-size="11">${fmtP(f.r80[0])}</text>` +
    `<text x="4" y="${H - 3}" style="fill:var(--cv-text,#8d9bab)" font-size="11">7 ngày qua</text><text x="${half + 4}" y="${H - 3}" style="fill:var(--cv-text,#8d9bab)" font-size="11">7 ngày tới</text>`;
}
function renderChart() {
  const a = D.analysis[selCoin]; if (!a) return;
  const t = a.tfs[chartTF];
  $('chTitle').textContent = selCoin + ' · ' + chartTF.toUpperCase();
  $('chBadge').className = 'badge ' + a.state; $('chBadge').textContent = STATE[a.state] + ' · điểm đỉnh ' + a.score;
  drawChart($('chart'), t, chartN, null, lqOf(selCoin));
  const i = t.c.length - 1, near = t.resAll[0], s1 = t.sup[0];
  $('chInfo').innerHTML = `<div class="kpi"><b>${t.R[i].toFixed(0)}</b><span>RSI 14</span></div><div class="kpi"><b>${fmtP(t.A[i])}</b><span>ATR 14 (${(t.A[i] / t.c[i] * 100).toFixed(1)}%)</span></div><div class="kpi"><b>${pct(t.energyPct)}</b><span>Năng lượng: ${Q.energyLabel(t.energyPct).replace(' năng lượng', '')}</span></div>
  <div class="kpi"><b class="dn">${near ? fmtP(near.price) : '—'}</b><span>Kháng cự gần${near ? ' · độ mạnh ' + near.strength : ''}</span></div><div class="kpi"><b class="up">${s1 ? fmtP(s1.price) : '—'}</b><span>Hỗ trợ gần${s1 ? ' · độ mạnh ' + s1.strength : ''}</span></div><div class="kpi"><b>${(t.BW[i] * 100).toFixed(1)}%</b><span>Độ rộng Bollinger</span></div>`;
  $('chFlow').innerHTML = flowHTML(selCoin, chartTF);
  renderForecast();
}

/* ---------- Biểu đồ nến (canvas) ---------- */
function drawChart(cv, t, N, plan, lq) {
  if (!cv || !t) return;
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const n = t.k.length, s = Math.max(0, n - N), k = t.k.slice(s);
  const padR = 62, padB = 18, cw = (W - padR) / k.length;
  let hi = Math.max(...k.map(x => x.h)), lo = Math.min(...k.map(x => x.l));
  if (plan) { hi = Math.max(hi, plan.sl); lo = Math.min(lo, ...plan.targets); }
  const pad = (hi - lo) * 0.06; hi += pad; lo -= pad;
  const volH = H * 0.16;
  const y = p => (hi - p) / (hi - lo) * (H - padB - volH * 0.2) + 2;
  // lưới + nhãn giá
  g.font = '11px Inter Tight, system-ui, sans-serif'; g.fillStyle = cvc('--cv-text', '#8d9bab'); g.strokeStyle = cvc('--cv-grid', '#1a2533'); g.lineWidth = 1;
  for (let j = 0; j <= 5; j++) { const p = lo + (hi - lo) * j / 5, yy = y(p); g.beginPath(); g.moveTo(0, yy); g.lineTo(W - padR, yy); g.stroke(); g.fillText(fmtP(p), W - padR + 4, yy + 4); }
  // vùng kháng cự / hỗ trợ (giao diện sáng tô nhạt hơn: --cv-zk)
  const zk = +cvc('--cv-zk', '1') || 1;
  for (const z of t.lv) {
    if (z.hi < lo || z.lo > hi) continue;
    const a = (0.08 + z.strength / 100 * 0.22) * zk;
    g.fillStyle = z.type === 'R' ? `rgba(255,77,94,${a})` : `rgba(31,207,122,${a})`;
    g.fillRect(0, y(z.hi), W - padR, Math.max(2, y(z.lo) - y(z.hi)));
  }
  // volume
  const vmax = Math.max(...k.map(x => x.v));
  k.forEach((x, j) => { g.fillStyle = x.c >= x.o ? 'rgba(31,207,122,.25)' : 'rgba(255,77,94,.25)'; const h = x.v / vmax * volH; g.fillRect(j * cw + cw * 0.15, H - padB - h, Math.max(1, cw * 0.7), h); });
  drawVP(g, k, y, lo, hi, W - padR);
  if (lq) drawLiq(g, lq, y, lo, hi, W - padR);
  // nến
  k.forEach((x, j) => {
    const up = x.c >= x.o, cx = j * cw + cw / 2;
    g.strokeStyle = g.fillStyle = up ? '#1fcf7a' : '#ff4d5e';
    g.beginPath(); g.moveTo(cx, y(x.h)); g.lineTo(cx, y(x.l)); g.stroke();
    const top = y(Math.max(x.o, x.c)), bh = Math.max(1, Math.abs(y(x.o) - y(x.c)));
    g.fillRect(cx - Math.max(1, cw * 0.36), top, Math.max(1.5, cw * 0.72), bh);
  });
  // EMA
  [[t.e20, cvc('--cv-e20', '#ffd166')], [t.e50, cvc('--cv-e50', '#4f8dff')], [t.e200, cvc('--cv-e200', '#c9a0ff')]].forEach(([e, col]) => {
    g.strokeStyle = col; g.lineWidth = 1.4; g.beginPath();
    e.slice(s).forEach((v, j) => { const xx = j * cw + cw / 2; j ? g.lineTo(xx, y(v)) : g.moveTo(xx, y(v)); }); g.stroke();
  });
  // kế hoạch
  if (plan) {
    const line = (p, col, lab, dash) => { g.setLineDash(dash ? [5, 4] : []); g.strokeStyle = col; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, y(p)); g.lineTo(W - padR, y(p)); g.stroke(); g.setLineDash([]); g.fillStyle = col; g.fillText(lab, 4, y(p) - 4); };
    g.fillStyle = 'rgba(255,176,32,.18)'; g.fillRect(0, y(plan.eHi), W - padR, Math.max(2, y(plan.eLo) - y(plan.eHi)));
    line(plan.entry, cvc('--cv-entry', '#ffb020'), 'Vào ' + fmtP(plan.entry), true);
    line(plan.sl, cvc('--cv-sl', '#ff4d5e'), 'SL ' + fmtP(plan.sl));
    plan.targets.forEach((p, j) => line(p, cvc('--cv-tp', '#1fcf7a'), 'T' + (j + 1) + ' ' + fmtP(p), true));
  }
  // giá hiện tại
  const last = k[k.length - 1].c; g.fillStyle = cvc('--cv-last', '#4f8dff'); g.fillRect(W - padR, y(last) - 9, padR, 18); g.fillStyle = '#fff'; g.fillText(fmtP(last), W - padR + 4, y(last) + 4);
}

/* ---------- Đỉnh ---------- */
function renderPeak() {
  const L = pkSide === 'long';
  $('sideSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.s === pkSide));
  $('pkTitle').textContent = (L ? 'Điểm Xác Suất Đáy · ' : 'Điểm Xác Suất Đỉnh · ') + selCoin;
  $('pkPick').innerHTML = [...new Set([...CL().map(c => c.id), selCoin])].map(Q.makeCoin).map(c => { const a = D.analysis[c.id]; const v = a ? (L ? a.scoreL : a.score) : ''; const st = a ? (L ? a.stateL : a.state) : 'calm'; return `<button data-c="${c.id}" class="${c.id === selCoin ? 'on' : ''}">${c.id} <span class="${st === 'calm' ? 'mute' : st === 'collapsed' ? 'dn' : st === 'confirmed' ? 'up' : 'warn'}">${v}</span></button>`; }).join('');
  $('pkPick').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const a = D.analysis[selCoin]; if (!a) return;
  const sc = L ? a.scoreL : a.score, st = L ? a.stateL : a.state, scs = L ? a.scoresL : a.scores, reso = L ? a.resonanceL : a.resonance;
  $('pkScore').textContent = sc;
  $('pkState').className = 'badge ' + st; $('pkState').textContent = (L ? STATE_L : STATE)[st];
  const ang = Math.PI * (1 - sc / 100), col = L ? (sc >= 70 ? '#1fcf7a' : sc >= 50 ? '#7ee2a8' : '#4f8dff') : (sc >= 70 ? '#ff4d5e' : sc >= 50 ? '#ffb020' : '#4f8dff');
  $('gauge').innerHTML = `<path d="M20 100 A80 80 0 0 1 180 100" fill="none" style="stroke:var(--cv-track,#1a2533)" stroke-width="14" stroke-linecap="round"/>
    <path d="M20 100 A80 80 0 0 1 ${100 + 80 * Math.cos(ang)} ${100 - 80 * Math.sin(ang)}" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round"/>`;
  $('pkTF').innerHTML = ['1h', '4h', '1d'].map(tf => `<div class="kpi"><b class="${scs[tf] >= 50 ? (L ? 'up' : 'warn') : ''}">${scs[tf] ?? '—'}</b><span>${tf.toUpperCase()}${L ? (a.tfs[tf]?.confirmedL ? ' · đáy đã xác nhận' : '') : (a.tfs[tf]?.collapsed ? ' · đỉnh đã xác nhận' : '')}</span></div>`).join('');
  $('pkNote').textContent = (reso ? `Cộng hưởng đa khung: +${reso} điểm. ` : 'Chưa có cộng hưởng đa khung. ') +
    (L ? (st === 'confirmed' ? 'Nến đã đóng cửa vượt lên trên đỉnh của nến tạo đáy, đáy được xác nhận.' : st === 'forming' ? 'Cảnh báo sớm: nhiều bằng chứng tạo đáy nhưng chưa có nến đóng cửa xác nhận.' : 'Chưa đủ bằng chứng tạo đáy.')
       : (st === 'collapsed' ? 'Nến đã đóng cửa xác nhận dưới mức quan trọng sau dấu hiệu đỉnh.' : st === 'super' ? 'Cảnh báo sớm: nhiều bằng chứng đỉnh nhưng chưa có nến đóng cửa xác nhận.' : 'Chưa đủ bằng chứng tạo đỉnh.')) +
    (a.sim ? ' (Đang dùng dữ liệu giả lập.)' : '');
  // gộp bằng chứng các khung
  const w = weights(), rows = [];
  for (const tf of ['1h', '4h', '1d']) { const t = a.tfs[tf]; if (!t) continue; const E = L ? t.evL : t.ev; for (const key in E) rows.push({ key, tf, s: E[key], pts: Q.ALL_SIGNALS[key].w * (w[key] ?? 1) * E[key] }); }
  rows.sort((x, y) => y.pts - x.pts);
  $('pkEv').innerHTML = rows.length ? rows.slice(0, 8).map(r => `<div class="it"><span><b>${Q.ALL_SIGNALS[r.key].name}</b> <span class="mute small">${r.tf.toUpperCase()} · ${Q.ALL_SIGNALS[r.key].hint}</span></span><b>+${r.pts.toFixed(1)}</b><div class="bar"><i style="width:${Math.min(100, r.pts / 25 * 100)}%${L ? ';background:var(--up)' : ''}"></i></div></div>`).join('') : '<p class="mute">Không có hạt bằng chứng nào đang hoạt động.</p>';
  const d = D.derivs[selCoin];
  if (!d) $('pkDer').innerHTML = '<p class="small mute" style="grid-column:1/-1;margin:0">Mã này chưa có dữ liệu Futures (hoặc chưa tải), bỏ qua các tín hiệu funding, OI, Long/Short.</p>';
  if (d) {
    const f = d.funding.at(-1) * 100, fh = d.sim ? 8 : fwH(selCoin), f8 = fh ? f * 8 / fh : f, oiG = d.oi.length > 24 ? (d.oi.at(-1) / d.oi.at(-25) - 1) * 100 : NaN, ls = d.ls.at(-1);
    $('pkDer').innerHTML = `<div class="kpi"><b class="${f8 > 0.03 ? 'warn' : f8 < -0.005 ? 'up' : ''}">${f.toFixed(4)}%</b><span>${fh ? `Funding mỗi ${fh} giờ` : 'Funding lần thu gần nhất'}${d.sim ? ' (giả lập)' : ''}</span></div><div class="kpi"><b class="${oiG > 6 ? 'warn' : ''}">${fmtPct(oiG)}</b><span>Hợp đồng mở (OI) 24h</span></div><div class="kpi"><b class="${ls > 1.8 ? 'warn' : ''}">${ls.toFixed(2)}</b><span>Tỷ lệ Long/Short</span></div>`;
  }
  if ($('pkPd')) $('pkPd').innerHTML = pdBox(selCoin);   // bản 21.20
  const sg = signalOf(selCoin);
  $('pkCap').innerHTML = (sg ? lightBox(sg) : '') + capBox(selCoin);
  $('plAcc').value = S.settings.account; $('plRisk').value = S.settings.risk;
  renderPlan();
  renderBT();
}
function renderPlan() {
  const a = D.analysis[selCoin]; if (!a) return;
  const t = a.tfs['4h'], L = pkSide === 'long';
  const p = plan4h(a, pkSide);
  const rr = p.rr.map(x => x.toFixed(1) + 'x').join(' / ');
  $('plTitle').textContent = `Kế hoạch gợi ý (${L ? 'long' : 'short'}, khung 4H)`;
  $('plan').innerHTML = `<div><b class="warn">${fmtZ(p.eLo, p.eHi)}</b><span>Vùng vào ${L ? 'long' : 'short'}</span></div><div><b class="dn">${fmtP(p.sl)}</b><span>Cắt lỗ (${p.capped ? 'giới hạn 20% từ giá vào' : (L ? 'đáy − ' : 'đỉnh + ') + S.settings.atrMult + ' ATR'})</span></div>
    <div><b class="up">${p.targets.map(fmtP).join(' · ')}</b><span>Mục tiêu theo vùng ${L ? 'kháng cự' : 'hỗ trợ'}</span></div><div><b>${rr}</b><span>Lãi/Lỗ từng mục tiêu (lãi gấp mấy lần lỗ, nên từ 1.5x)</span></div>
    <div><b>${fmtQ(p.qty)} ${selCoin}</b><span>Khối lượng (≈ ${fmtU(p.notional)})</span></div><div><b>${fmtU(p.riskUsd)}</b><span>Rủi ro tối đa (${S.settings.risk}% vốn)</span></div>`;
  if (Q.hasPerp(selCoin) !== false) $('plan').insertAdjacentHTML('beforeend', `<div style="grid-column:1/-1">${dcaHtml(dcaRule(L, p.entry, p.sl, p.targets[0], selCoin), selCoin, 'coin')}</div>`);   // bản 21.18
  drawChart($('pkChart'), t, 100, p, lqOf(selCoin));
  if (p.wide) $('plan').insertAdjacentHTML('afterbegin', `<div style="grid-column:1/-1" class="warnbox">${wideMsg(p)}</div>`);
  if ((L ? a.stateL : a.state) === 'calm') $('plan').insertAdjacentHTML('afterbegin', `<div style="grid-column:1/-1" class="warnbox">Trạng thái đang yên tĩnh: kế hoạch chỉ để tham khảo, chưa có tín hiệu ${L ? 'đáy' : 'đỉnh'} đáng kể.</div>`);
}
function plan4h(a, side) {
  const f = side === 'long' ? Q.longPlan : Q.tradePlan;
  return f(a.tfs['4h'], +S.settings.account || 0, +S.settings.risk || 1, +S.settings.atrMult || 0.5);
}
// Cảnh báo khi điểm cắt lỗ ở xa (giá biến động rất mạnh)
const volw = p => `<em class="volw" title="Cắt lỗ cách giá vào ${p.slPct.toFixed(0)}%: giá đang biến động rất mạnh, rủi ro cao">⚠ xa ${p.slPct.toFixed(0)}%</em>`;
const wideMsg = p => `⚠ Giá đang biến động rất mạnh: điểm cắt lỗ cách giá vào ${p.slPct.toFixed(0)}%${p.capped ? ' (app giới hạn tối đa 20%, giá có thể quét qua mức này rồi mới đi đúng hướng)' : ''}. Rủi ro cao, người mới nên bỏ qua hoặc chỉ vào rất nhỏ.`;
// Tín hiệu rõ ràng cho từng mã: hướng, mức mạnh, kế hoạch 4H và trạng thái so với giá hiện tại
// Giá cao nhất / thấp nhất dự kiến (mức 5/10) trong 1 giờ, 4 giờ, 24 giờ ('h1', 'h4', 'h24') hoặc N tháng; bản 21.5 hiệu chỉnh trên nến Binance thật.
// Bản 21.6: thêm mức gần (n…, khoảng 8/10 khả năng chạm) và mức xa (f…, khoảng 2/10) cho bảng chi tiết
function ext(id, key) {
  const a = D.analysis[id]; if (!a || !a.hlv) return null;
  const c = a._ext || (a._ext = {});
  if (!(key in c)) c[key] = Q.hlLevels(a.hlv, key);
  const e = c[key], p = price(id);
  if (!e || !isFinite(p)) return null;
  const up = e.up[1], dn = e.dn[1];
  return { ...e, hi: 1 + up, lo: 1 - dn, pHi: p * (1 + up), pLo: p * (1 - dn), upPct: up * 100, dnPct: -dn * 100,
    nUpPct: e.up[0] * 100, fUpPct: e.up[2] * 100, nDnPct: -e.dn[0] * 100, fDnPct: -e.dn[2] * 100,
    pNHi: p * (1 + e.up[0]), pFHi: p * (1 + e.up[2]), pNLo: p * (1 - e.dn[0]), pFLo: p * (1 - e.dn[2]) };
}
const isFut = id => !!D.tick[id]?.fut;
const isIdx = id => !!D.tick[id]?.idx;
const futTag = id => isIdx(id) ? '<em class="futtag idx" title="Chỉ số trên Binance Futures, không phải coin">Chỉ số</em>' : isFut(id) ? '<em class="futtag" title="Chỉ giao dịch trên Binance Futures">Futures</em>' : '';
/* ---------- Vốn hóa, nguồn cung, mở khóa, đèn cho người mới ---------- */
const capOf = id => Q.capNow(D.caps[id], D.tick[id]?.price);
const isBig = id => capOf(id) >= Q.BIG_CAP;
const fmtBig = v => {
  if (!(v > 0)) return '—';
  for (const [d, u] of [[1e12, ' nghìn tỷ'], [1e9, ' tỷ'], [1e6, ' triệu'], [1e3, ' nghìn']])
    if (v >= d) { const x = v / d; return x.toLocaleString('en-US', { maximumFractionDigits: x >= 100 ? 0 : x >= 10 ? 1 : 2 }) + u; }
  return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
};
const fmtCap = v => v > 0 ? '$' + fmtBig(v) : '—';
const fmtDay = (t, y) => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}${y ? '/' + d.getFullYear() : ''}`; };
const CAT = { insiders: 'đội ngũ và cố vấn', privateSale: 'nhà đầu tư vòng kín', publicSale: 'người mua vòng công khai', airdrop: 'airdrop', community: 'cộng đồng', ecosystem: 'quỹ hệ sinh thái',
  farming: 'thưởng farming', staking: 'thưởng staking', liquidity: 'quỹ thanh khoản', liquity: 'quỹ thanh khoản', launch: 'đợt ra mắt', migration: 'chuyển đổi token', noncirculating: 'quỹ dự trữ', other: 'khác', Uncategorized: '', burned: '' };
function unlockInfo(id) {
  const c = D.caps[id], u = Q.unlockOf(id, c?.cg); if (!u) return null;
  const circ = c?.circ > 0 ? c.circ : u.circ > 0 ? u.circ : 0, p = D.tick[id]?.price, mult = c?.mult || Q.capKey(id).mult, n = u.next;
  return { ...u, circ, nx: n ? { ...n, days: (n.at - Date.now()) / 864e5, pct: circ ? n.amount / circ * 100 : null, usd: p ? n.amount * p / mult : null } : null };
}
let BTC_T = null;   // xu hướng BTC khung ngày, tính lại mỗi lần vẽ bảng
function lightOf(g) {
  const u = unlockInfo(g.id);
  return Q.light({ id: g.id, level: g.level, L: g.L, sc: g.sc, conf: g.conf, st: g.st[0], dist: g.dist, rr: g.plan.rr[0], wide: g.plan.wide, slPct: g.plan.slPct,
    qv: D.tick[g.id]?.qv, cap: capOf(g.id), unlock: u?.nx && u.nx.pct != null ? u.nx : null, btc: isIdx(g.id) ? null : BTC_T, live: D.live, flag: flagOf(g.id), fut: isFut(g.id), news: newsLt(), fund: fundLt(g.id, g.L),
    gate: g.gate, win: g.level >= 2 ? wp(g) : null });
}
const LT_ICON = { g: '🟢', y: '🟡', r: '🔴' };
function lightBox(g) {
  const lt = lightOf(g);
  return `<div class="ltbox ${lt.c}"><b>${LT_ICON[lt.c]} ${esc(lt.label)}</b>: ${lt.why.map(esc).join('; ')}.${lt.c === 'y' && lt.good?.length ? ` <span class="mute">Điểm tốt: ${lt.good.map(esc).join('; ')}.</span>` : ''}</div>`;
}
function capCell(id) {
  if (isIdx(id)) return '<span class="mute">chỉ số</span>';
  const c = capOf(id), r = D.caps[id]?.rank, u = unlockInfo(id);
  const ul = u?.nx && u.nx.days <= 14 && (u.nx.pct ?? 0) >= 0.5 ? ` <em class="ulk" title="Sắp mở khóa ${u.nx.pct.toFixed(1)}% lượng đang lưu hành">Mở khóa ${fmtDay(u.nx.at)}</em>` : '';
  return (c ? `<b class="${c >= Q.BIG_CAP ? 'bigcap' : ''}">${fmtCap(c)}</b>${r ? ` <small>#${r}</small>` : ''}` : D.live ? (D.capsBusy ? '<span class="mute">đang tải…</span>' : '—') : '<span class="mute">cần dữ liệu thật</span>') + ul;
}
function capBox(id) {
  if (isIdx(id)) return `<div class="capbox"><p class="small mute" style="margin:0">${esc(id)} là chỉ số trên Binance Futures (BTCDOM: tỷ lệ vốn hóa của Bitcoin trên toàn thị trường; ALL: rổ nhiều coin), không phải coin nên không có vốn hóa hay nguồn cung.</p></div>`;
  const c = D.caps[id], cap = capOf(id), u = unlockInfo(id), unit = esc(Q.capKey(id).sym);
  const rows = [];
  if (c) {
    rows.push(`<div><span class="k">Vốn hóa</span> <b>${fmtCap(cap)}</b>${c.rank ? ` · hạng #${c.rank} thế giới` : ''}${cap >= Q.BIG_CAP ? ' <em class="bigtag">trên 1 tỷ $</em>' : ''}</div>`);
    if (c.fdv > 0) rows.push(`<div><span class="k">Định giá nếu toàn bộ token lưu hành (FDV)</span> ${fmtCap(c.fdv * (cap && c.mc ? cap / c.mc : 1))}</div>`);
    const lim = c.max > 0 ? c.max : c.tot > 0 ? c.tot : 0;
    rows.push(`<div><span class="k">Đang lưu hành</span> <b>${fmtBig(c.circ)} ${unit}</b>${lim && c.circ ? ` (${Math.min(100, c.circ / lim * 100).toFixed(0)}% ${c.max > 0 ? 'cung tối đa' : 'tổng cung'})` : ''}</div>`);
    rows.push(`<div><span class="k">Tổng cung</span> ${c.tot > 0 ? fmtBig(c.tot) : '—'} · <span class="k">Cung tối đa</span> ${c.max > 0 ? fmtBig(c.max) : 'không giới hạn'}</div>`);
  } else if (u && u.circ > 0) {
    rows.push(`<div><span class="k">Đang lưu hành</span> <b>${fmtBig(u.circ)} ${unit}</b>${u.max > 0 ? ` · <span class="k">Cung tối đa</span> ${fmtBig(u.max)}` : ''}</div>`);
  } else rows.push(`<div class="mute">${D.live ? (D.capsBusy ? 'Đang tải vốn hóa và nguồn cung…' : 'Chưa có dữ liệu vốn hóa cho mã này (CoinGecko chưa có hoặc chưa ghép được).') : 'Vốn hóa và nguồn cung chỉ có khi app dùng dữ liệu thật.'}</div>`);
  const n = u?.nx;
  if (n) {
    const cats = n.cats.map(k => CAT[k] ?? k).filter(Boolean);
    rows.push(`<div class="${n.days <= 7 && (n.pct ?? 0) >= 1 ? 'warn' : ''}"><span class="k">Mở khóa tiếp theo</span> <b>${fmtDay(n.at, 1)}</b> (${n.days < 1 ? 'trong vòng 24 giờ' : 'còn ' + Math.ceil(n.days) + ' ngày'}): ${fmtBig(n.amount)} ${unit}${n.usd ? ` ≈ ${fmtCap(n.usd)}` : ''}${n.pct != null ? `, bằng ${n.pct.toFixed(n.pct < 0.1 ? 2 : 1)}% lượng đang lưu hành` : ''}${cats.length ? `. Nhận: ${esc(cats.join(', '))}` : ''}.</div>`);
  } else if (u) rows.push(`<div><span class="k">Mở khóa tiếp theo</span> ${u.locked > 0 ? 'chưa có đợt mở khóa lớn nào được báo trước' : 'không còn token bị khóa'}.</div>`);
  else rows.push('<div><span class="k">Mở khóa tiếp theo</span> <span class="mute">chưa có dữ liệu cho mã này</span></div>');
  if (u && u.perDay > 0 && u.circ > 0) rows.push(`<div><span class="k">Mở dần mỗi ngày</span> khoảng ${fmtBig(u.perDay)} ${unit} (${(u.perDay / u.circ * 100).toFixed(3)}% lượng lưu hành)</div>`);
  const ut = Q.unlockData().t;
  rows.push(`<p class="small mute" style="margin:2px 0 0">Nguồn: vốn hóa và nguồn cung từ CoinGecko (làm mới mỗi 12 giờ, vốn hóa tính theo giá Binance lúc này); lịch mở khóa từ DefiLlama${ut ? ' ngày ' + fmtDay(ut, 1) : ''}. Đợt mở khóa lớn (từ 1% lượng lưu hành) thường tạo áp lực bán quanh ngày đó.</p>`);
  return `<div class="capbox">${rows.join('')}</div>`;
}
const WHY = {
  stable: 'là đồng ổn định giá (luôn khoảng 1 USD) hoặc bản bọc của coin khác, không có tín hiệu Long/Short.',
  bstock: 'là cổ phiếu token hóa (bStocks) trên Binance Spot. Theo yêu cầu của bạn, app không theo dõi mã liên quan đến cổ phiếu.',
  stock: 'là cổ phiếu hoặc quỹ cổ phiếu (hợp đồng TradFi trên Binance Futures). Theo yêu cầu của bạn, app không theo dõi mã liên quan đến cổ phiếu.',
  commodity: 'là hàng hóa (vàng, bạc, dầu…) trên Binance Futures TradFi, không phải coin nên app không theo dõi.',
  fx: 'là cặp ngoại tệ trên Binance Futures TradFi, không phải coin nên app không theo dõi.',
  pending: 'sắp mở giao dịch trên Binance Futures, chưa có giá. App sẽ tự thêm khi Binance mở.',
  lev: 'là token đòn bẩy cũ, Binance đã ngừng giao dịch.',
  dead: 'đã bị Binance ngừng giao dịch (cặp với USDT), không còn giá thật.'
};
function whyRow(id) {
  const w = Q.whyNot(id); if (!w) return '';
  const to = w.to ? ` Coin này nay mang tên <b>${esc(w.to)}</b>, hãy tìm ${esc(w.to)}.` : '';
  return `<div class="br is-none" data-id="${esc(id)}"><span class="c-m"><b>${esc(id)}</b></span><span class="c-p mute">Không có trong app</span><span class="c-note">${esc(id)} ${WHY[w.k] || ''}${to}</span></div>`;
}
function extTable(id) {
  const rows = HL_KEYS.map(k => [k, ext(id, k)]).filter(([, e]) => e);
  if (!rows.length) return '';
  const lm = rows.find(([k]) => typeof k === 'number'), s = lm && lm[1].src;
  const src = !s ? '' : s === 'd' ? '180 ngày nến ngày' : s === 'h4n' ? 'nến 4 giờ từ khi niêm yết (coin mới, ít dữ liệu nên kém chắc chắn hơn)' : 'khoảng 6 tuần nến 4 giờ';
  const band = (n, f, sg, pn, pf) => `<span class="band" title="Mức gần ${pn} (khoảng 8/10 khả năng chạm), mức xa ${pf} (khoảng 2/10)"><span>gần ${sg}${pctS(n)}%</span> <span>xa ${sg}${pctS(f)}%</span></span>`;
  return `<div class="ext"><div class="extcap small mute">Số lớn: mức giá có khoảng 5/10 khả năng chạm tới. Dòng nhỏ: mức <b>gần</b> (khoảng 8/10 khả năng) và mức <b>xa</b> (khoảng 2/10).</div><table><thead><tr><th>Trong</th><th>Cao nhất dự kiến</th><th>Thấp nhất dự kiến</th></tr></thead><tbody>${rows.map(([k, e]) => {
    const c = [typeof k === 'string' ? 'sh' : '', k === S.bdH ? 'on' : ''].filter(Boolean).join(' ');
    return `<tr${c ? ` class="${c}"` : ''}><td>${hlRowName(k)}</td><td><b class="up">${fmtP(e.pHi)}</b> <small class="up">+${pctS(e.upPct)}%</small>${band(e.nUpPct, e.fUpPct, '+', fmtP(e.pNHi), fmtP(e.pFHi))}</td><td><b class="dn">${fmtP(e.pLo)}</b> <small class="dn">−${pctS(e.dnPct)}%</small>${band(e.nDnPct, e.fDnPct, '−', fmtP(e.pNLo), fmtP(e.pFLo))}</td></tr>`;
  }).join('')}</tbody></table>
    <p class="small mute">Giá có khoảng 5 trên 10 khả năng chạm mức Cao nhất, và khoảng 5 trên 10 khả năng chạm mức Thấp nhất, trong thời gian đó. Kiểm chứng trên nến Binance thật: mức 5/10 ở 1 giờ và 4 giờ được chạm ${HLC.h1[0]}–${HLC.h1[1]}% số lần, 24 giờ ${HLC.h24[0]}–${HLC.h24[1]}% tùy giai đoạn, 1–6 tháng trung bình ${HLC.m[0]}–${HLC.m[1]}%; mức gần được chạm ${HLC.near[0]}–${HLC.near[1]}% số lần (1–6 tháng trung bình ${HLC.nearM[0]}–${HLC.nearM[1]}%), mức xa ${HLC.far[0]}–${HLC.far[1]}% (1–6 tháng ${HLC.farM[0]}–${HLC.farM[1]}%)${src ? `; khung tháng tính từ biến động ${src}` : ''}. Đây là xác suất, không phải lời hứa.${tipB('hl')}</p></div>`;
}
/* ---------- Bản 21.5: bảng Cao nhất / Thấp nhất 1 giờ đến 6 tháng, thẻ coin gọn, nút ?, lọc theo đèn ---------- */
const HL_NAME = { h1: '1 giờ', h4: '4 giờ', h24: '24 giờ' };
const hlName = k => HL_NAME[k] || `${k} tháng`;
const hlRowName = k => k === 'h24' ? 'Hôm nay (24 giờ tới)' : HL_NAME[k] ? HL_NAME[k] + ' tới' : `${k} tháng`;
// % không dấu: dưới 1% ghi 2 chữ số thập phân, dưới 10% ghi 1 chữ số
const pctS = x => { const a = Math.abs(x); return a < 1 ? a.toFixed(2) : a < 10 ? a.toFixed(1) : a.toFixed(0); };
// Nhãn hành động lớn trên thẻ gọn. ACT_WORD 'sig': "Tín hiệu LONG/SHORT"; 'nen': "NÊN LONG/NÊN SHORT" kèm dòng nhỏ
const ACT_WORD = 'sig';
function actLabel(g, lt) {
  if (g.level >= 2) {
    // Bản 21.19: đèn đỏ thì nhãn to là "Nên tránh" (trước đây "Tín hiệu SHORT mạnh" nằm ngay trên dòng "Nên tránh: thanh khoản thấp")
    if (lt && lt.c === 'r') return { k: 'avoid', ic: '⛔', t: 'Nên tránh', sub: `đang có tín hiệu ${g.L ? 'LONG' : 'SHORT'}, nhưng đèn đỏ` };
    const d = g.L ? 'LONG' : 'SHORT', m = g.level === 3 ? ' mạnh' : '';
    return { k: g.L ? 'long' : 'short', ic: g.L ? '▲' : '▼', t: ACT_WORD === 'nen' ? `NÊN ${d}${m ? ' (mạnh)' : ''}` : `Tín hiệu ${d}${m}`, sub: ACT_WORD === 'nen' ? 'theo tín hiệu kỹ thuật, không phải lời khuyên' : '' };
  }
  return { k: 'wait', ic: '⚪', t: g.level === 1 ? `Nghiêng ${g.L ? 'Long' : 'Short'}, chưa nên vào` : 'CHỜ, chưa nên vào', sub: '' };
}
const HLC = Q.HL_CHECK;
/* ---------- Bản 21.28: dự báo giá sau 30 phút, 1 giờ, 4 giờ và 12 dấu hiệu nhận biết (vòng kiểm thử 10, PREREG-LAB10 sha256 04675792…) ----------
   Chỉ để xem: không đổi hướng Long/Short, điểm, đèn hay js/core.js. Khoảng giá dùng cùng biến động σ (hlVol().s1) với bảng Cao nhất/Thấp nhất 1 giờ, 4 giờ.
   SF: mốc chia khoảng (q10, q25, q50, q75, q90 theo đơn vị σ√giờ) và số đo trên giá Binance thật, chép từ kết quả vòng 10 (outL10-mac-joined.json).
   h[]: { k, lab, H (giờ), q, cB, cA ([tỷ lệ 8/10, tỷ lệ 5/10] chứa giá thật ở phần kiểm B, A), pass (dấu hiệu ĐẠT, tốt nhất trước), best ([dấu hiệu, tỷ lệ] tốt nhất ở phần kiểm B) }
   f[k][h] = [chiều s, tỷ lệ đúng cân bằng phần kiểm B, phần kiểm A, khả năng tăng khi dấu hiệu = 1, khi = −1 (gộp A + B), lãi sau phí % phần A, phần B, ĐẠT 1/0] */
const SF = {"v":"lab10","prereg":"04675792","part":"AB","nA":28,"mA":10,"nB":486,"dB":26,"h":[{"k":"30p","lab":"30 phút","H":0.5,"q":[-1.0689,-0.5227,0,0.5143,1.0727],"cB":[0.8227,0.5375],"cA":[0.8108,0.5174],"pass":["str"],"best":["str",0.522]},{"k":"1g","lab":"1 giờ","H":1,"q":[-1.0723,-0.5155,0,0.508,1.0646],"cB":[0.8208,0.5267],"cA":[0.8072,0.5064],"pass":["str"],"best":["str",0.5346]},{"k":"4g","lab":"4 giờ","H":4,"q":[-1.1292,-0.5274,-0.0037,0.5073,1.0818],"cB":[0.825,0.5227],"cA":[0.8075,0.5063],"pass":["vsp"],"best":["vsp",0.5398]}],"f":{"m1":[[-1,0.503,0.5114,0.4805,0.4932,-0.0976,-0.1143,0],[-1,0.5075,0.514,0.4761,0.4964,-0.0919,-0.1094,0],[-1,0.5178,0.5128,0.4662,0.4978,-0.0813,-0.0797,0]],"m4":[[-1,0.5104,0.5099,0.4766,0.4969,-0.1006,-0.1068,0],[-1,0.5179,0.5144,0.4696,0.5025,-0.0961,-0.0966,0],[-1,0.5124,0.515,0.4681,0.495,-0.0853,-0.1263,0]],"m24":[[-1,0.4974,0.5085,0.4849,0.4887,-0.1003,-0.1161,0],[-1,0.4966,0.5102,0.4841,0.4883,-0.0999,-0.1309,0],[-1,0.4985,0.517,0.4757,0.4876,-0.0858,-0.1873,0]],"big24":[[-1,0.4962,0.5147,0.4826,0.4833,-0.0995,-0.1351,0],[-1,0.4937,0.5208,0.4785,0.4782,-0.096,-0.1623,0],[-1,0.5097,0.5397,0.4653,0.4985,-0.0398,-0.2396,0]],"rsi":[[-1,0.5057,0.5253,0.4733,0.4967,-0.089,-0.1584,0],[-1,0.5102,0.5359,0.4598,0.4965,-0.0726,-0.1849,0],[-1,0.5257,0.5534,0.4457,0.5142,-0.0092,-0.2368,0]],"tr4":[[1,0.5035,0.502,0.4942,0.4844,-0.0966,-0.0969,0],[1,0.4998,0.5021,0.4916,0.4848,-0.093,-0.0943,0],[-1,0.5061,0.497,0.4838,0.4819,-0.1274,-0.1243,0]],"vsp":[[-1,0.5006,0.5044,0.4839,0.4883,-0.1109,-0.144,0],[-1,0.5021,0.5017,0.4782,0.483,-0.1189,-0.1485,0],[-1,0.5398,0.532,0.4408,0.5164,-0.0162,0.0453,1]],"tb":[[-1,0.5054,0.51,0.4805,0.494,-0.102,-0.1076,0],[-1,0.5086,0.5091,0.4761,0.4939,-0.1017,-0.1092,0],[-1,0.5124,0.5092,0.4715,0.4948,-0.1095,-0.0884,0]],"btc":[[-1,0.4919,0.5065,0.489,0.4844,-0.1022,-0.1316,0],[-1,0.4932,0.5117,0.4857,0.4867,-0.0987,-0.1403,0],[-1,0.5016,0.5153,0.4748,0.4888,-0.0734,-0.1385,0]],"wick":[[-1,0.5074,0.5007,0.4777,0.4849,-0.0989,-0.089,0],[-1,0.4985,0.4985,0.4842,0.4795,-0.0987,-0.0914,0],[-1,0.4819,0.5032,0.4857,0.465,-0.0867,-0.1682,0]],"pos24":[[-1,0.5081,0.5281,0.4789,0.509,-0.0935,-0.1361,0],[-1,0.5108,0.5344,0.4718,0.5098,-0.0893,-0.1807,0],[-1,0.4865,0.5324,0.4818,0.4891,-0.0761,-0.4449,0]],"str":[[-1,0.522,0.5326,0.4676,0.5196,-0.0738,-0.0871,1],[-1,0.5346,0.5421,0.4503,0.5251,-0.0534,-0.0875,1],[-1,0.5202,0.5323,0.4603,0.5103,-0.0523,-0.2266,0]]}};
// Vòng 10 (PREREG-LAB10.md): 12 dấu hiệu nhận biết cho dự báo ngắn 30 phút, 1 giờ, 4 giờ, viết theo đúng cách app tính.
// Bản này được chép nguyên vào js/ui.js của app (bài thử so từng ký tự), để số trên app và số đã đo trên giá thật là một.
// k1: nến 1 giờ ĐÃ ĐÓNG {t,o,h,l,c,v,tb} (tb = khối lượng mua chủ động), cũ → mới; c4: giá đóng các nến 4 giờ ĐÃ ĐÓNG, cũ → mới;
// P: giá lúc này; kb: nến 1 giờ đã đóng của BTC (null cho chính BTC). Mỗi dấu hiệu trả 1, −1 hoặc 0 (không bật).
const FS_KEYS = ['m1', 'm4', 'm24', 'big24', 'rsi', 'tr4', 'vsp', 'tb', 'btc', 'wick', 'pos24', 'str'];
function fsEma(a, n) { const k = 2 / (n + 1); let e = a[0]; for (let i = 1; i < a.length; i++) e = a[i] * k + e * (1 - k); return e; }
function fsRsi(c, n = 14) {   // giống rsi() của core.js: trung bình đơn 14 nến đầu rồi làm mượt Wilder; trả giá trị ở nến cuối
  if (c.length <= n) return NaN; let g = 0, l = 0, r = NaN;
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up / n; l += dn / n; if (i === n) r = 100 - 100 / (1 + g / (l || 1e-12)); }
    else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; r = 100 - 100 / (1 + g / (l || 1e-12)); }
  }
  return r;
}
function fsFeat(k1, c4, P, kb) {
  const o = {}; for (const k of FS_KEYS) o[k] = 0;
  const n = k1 ? k1.length : 0; if (n < 26 || !(P > 0)) return o;
  const L = k1[n - 1], sg = x => x > 0 ? 1 : x < 0 ? -1 : 0;
  o.m1 = sg(L.c / L.o - 1);
  o.m4 = sg(L.c / k1[n - 5].c - 1);
  const x24 = L.c / k1[n - 25].c - 1; o.m24 = sg(x24); o.big24 = x24 >= 0.05 ? 1 : x24 <= -0.05 ? -1 : 0;
  const r = fsRsi(k1.slice(Math.max(0, n - 159)).map(b => b.c)); o.rsi = r > 70 ? 1 : r < 30 ? -1 : 0;
  if (c4 && c4.length >= 259) {   // xu hướng 4 giờ như trend4h của app: 259 nến đã đóng + nến đang chạy ở giá P
    const s = c4.slice(c4.length - 259).concat([P]), e50 = fsEma(s, 50), e200 = fsEma(s, 200);
    o.tr4 = P > e200 && e50 > e200 ? 1 : P < e200 && e50 < e200 ? -1 : 0;
  }
  const vs = k1.slice(n - 25, n - 1).map(b => b.v).sort((a, b) => a - b), med = (vs[11] + vs[12]) / 2;
  o.vsp = med > 0 && L.v >= 3 * med ? sg(L.c - L.o) : 0;
  if (L.v > 0 && L.tb >= 0) { const q = L.tb / L.v; o.tb = q >= 0.6 ? 1 : q <= 0.4 ? -1 : 0; }
  if (kb && kb.length) { const B = kb[kb.length - 1]; o.btc = sg(B.c / B.o - 1); }
  const R = L.h - L.l, body = Math.abs(L.c - L.o), lw = Math.min(L.o, L.c) - L.l, uw = L.h - Math.max(L.o, L.c);
  if (R > 0) o.wick = lw >= 0.6 * R && lw >= 2 * body ? 1 : uw >= 0.6 * R && uw >= 2 * body ? -1 : 0;
  let H = -Infinity, Lo = Infinity; for (let i = n - 24; i < n; i++) { if (k1[i].h > H) H = k1[i].h; if (k1[i].l < Lo) Lo = k1[i].l; }
  if (H > Lo) { const x = (L.c - Lo) / (H - Lo); o.pos24 = x >= 0.9 ? 1 : x <= 0.1 ? -1 : 0; }
  let g = 0, d = 0; for (let i = n - 1; i >= 0 && k1[i].c > k1[i].o; i--) g++; for (let i = n - 1; i >= 0 && k1[i].c < k1[i].o; i--) d++;
  o.str = g >= 5 ? 1 : d >= 5 ? -1 : 0;
  return o;
}
// Biến động mỗi giờ như hlVol().s1 của app: √(0,8·P24² + 0,2·(S4/2)²); P24 Parkinson của 24 nến 1 giờ đã đóng (≥ 20 nến hợp lệ),
// S4 độ lệch chuẩn tối đa 258 lợi suất log nến 4 giờ đã đóng (≥ 20)
function fsVol(k1, c4) {
  const n = k1 ? k1.length : 0, m = c4 ? c4.length : 0; if (n < 24 || m < 21) return NaN;
  let q = 0, z = 0; for (let i = n - 24; i < n; i++) { const x = k1[i]; if (x.h > 0 && x.l > 0 && x.h >= x.l) { const v = Math.log(x.h / x.l); q += v * v; z++; } }
  if (z < 20) return NaN; const pk = Math.sqrt(q / z / (4 * Math.LN2));
  const r = []; for (let i = Math.max(1, m - 258); i < m; i++) { const x = Math.log(c4[i] / c4[i - 1]); if (isFinite(x)) r.push(x); }
  if (r.length < 20) return NaN; const mu = r.reduce((s, x) => s + x, 0) / r.length, s4 = Math.sqrt(r.reduce((s, x) => s + (x - mu) ** 2, 0) / (r.length - 1));
  return pk > 0 && s4 > 0 ? Math.sqrt(0.8 * pk * pk + 0.2 * (s4 / 2) ** 2) : NaN;
}
// Dấu hiệu dựa trên khối lượng: đo trên nến Futures, nên chỉ dùng để đoán hướng ở mã app đang tải nến Futures (mã chỉ có trên Futures)
const SF_VOL = new Set(['vsp', 'tb']);
const SF_TXT = {
  m1: ['Nến 1 giờ vừa đóng tăng', 'Nến 1 giờ vừa đóng giảm'], m4: ['Giá cao hơn 4 giờ trước', 'Giá thấp hơn 4 giờ trước'],
  m24: ['Giá cao hơn 24 giờ trước', 'Giá thấp hơn 24 giờ trước'], big24: ['24 giờ qua tăng từ 5% trở lên', '24 giờ qua giảm từ 5% trở lên'],
  rsi: ['RSI 1 giờ trên 70 (mua dồn dập)', 'RSI 1 giờ dưới 30 (bán dồn dập)'], tr4: ['Xu hướng 4 giờ tăng (EMA50 trên EMA200)', 'Xu hướng 4 giờ giảm (EMA50 dưới EMA200)'],
  vsp: ['Khối lượng nến 1 giờ gấp 3 lần thường, nến tăng', 'Khối lượng nến 1 giờ gấp 3 lần thường, nến giảm'], tb: ['Lệnh mua chủ động chiếm từ 60%', 'Lệnh bán chủ động chiếm từ 60%'],
  btc: ['BTC: nến 1 giờ vừa đóng tăng', 'BTC: nến 1 giờ vừa đóng giảm'], wick: ['Râu nến dưới dài (giá bị đẩy lên lại)', 'Râu nến trên dài (giá bị đạp xuống lại)'],
  pos24: ['Giá sát đỉnh 24 giờ', 'Giá sát đáy 24 giờ'], str: ['Từ 5 nến 1 giờ tăng liền nhau', 'Từ 5 nến 1 giờ giảm liền nhau']
};
const sfPct = x => (x * 100).toFixed(0) + '%';
// Tính 12 dấu hiệu lúc quét hoặc lúc phân tích (khung 1 giờ của mã quét được cắt gọn ngay sau đó): chỉ nến đã đóng, giá lúc này = giá đóng nến 1 giờ mới nhất
function sfFeatOf(id, by) {
  const k1 = by && by['1h'], k4 = by && by['4h']; if (!k1 || !k4 || !k1.length || !k4.length) return null;
  const cl = k => k.filter(b => b.closed !== false), kb = id === 'BTC' ? null : D.candles['BTC1h'] ? cl(D.candles['BTC1h']) : null;
  try { return fsFeat(cl(k1), cl(k4).map(b => b.c), k1[k1.length - 1].c, kb); } catch { return null; }
}
// Khoảng giá sau 30 phút, 1 giờ, 4 giờ của một mã; hướng chỉ khác 50% khi có dấu hiệu ĐẠT đang bật ở mã đó
function sfOf(id) {
  const a = D.analysis[id], s1 = a && a.hlv ? a.hlv.s1 : NaN, p = price(id);
  if (!(s1 > 0) || !(p > 0) || !isFinite(p)) return null;
  const f = a.fsf || null, fut = !!Q.makeCoin(id).fut;
  return SF.h.map((z, h) => {
    const sd = s1 * Math.sqrt(z.H), x = i => Math.exp(z.q[i] * sd) - 1;
    let up = null, by = null;
    for (const k of z.pass) { const v = f ? f[k] : 0; if (!v || (SF_VOL.has(k) && !fut)) continue; const r = SF.f[k][h]; up = v > 0 ? r[3] : r[4]; by = k; break; }
    return { z, h, p, lo: x(0), lo5: x(1), mid: x(2), hi5: x(3), hi: x(4), up, by };
  });
}
// Trên thẻ: "±0.4%" khi hai đầu bằng nhau sau khi làm tròn (1 chữ số thập phân, dưới 0.1% thì 2 chữ số), không thì "−0.4/+0.5%"; trong chi tiết ghi đủ 2 chữ số
const sfN = x => { const a = Math.abs(x) * 100; return a < 0.1 ? a.toFixed(2) : a < 10 ? a.toFixed(1) : a.toFixed(0); };
const sfRg = (lo, hi) => { const a = sfN(lo), b = sfN(hi); return a === b ? `±${a}%` : `−${a}/+${b}%`; };
const sfRgD = (lo, hi) => `${fmtPct(lo * 100).replace('-', '−')} … ${fmtPct(hi * 100)}`;
const sfDir = u => u == null ? '<span class="mute">50/50</span>' : u >= 0.5 ? `<b class="up">▲${sfPct(u)}</b>` : `<b class="dn">▼${sfPct(1 - u)}</b>`;
const sfAnyPass = () => SF.h.some(z => z.pass.length > 0);
// tỷ lệ 8/10 chứa giá thật ở phần kiểm B (hoặc A nếu B không đủ), gộp 3 khung: "80%" hoặc "79–81%"
function sfCovTxt() {
  const v = SF.h.map(z => (z.cB || z.cA || [null])[0]).filter(x => x != null).map(x => Math.round(x * 100));
  if (!v.length) return ''; const a = Math.min(...v), b = Math.max(...v); return a === b ? a + '%' : a + '–' + b + '%';
}
const sfFlat = r => r.every(x => Math.round(x.mid * 1e4) === 0);
// Khoảng 8/10 chỉ được gọi là "8/10" khi đo trên giá thật chứa giá 75–85% số lần ở cả 3 khung (README vòng 10, ghi trước khi có số); không thì ghi thẳng số đo
const sfOk = () => SF.h.every(z => { const c = z.cB || z.cA; return c && c[0] >= 0.75 && c[0] <= 0.85; });
const sfLab = (z, i) => { const c = z.cB || z.cA; return sfOk() ? (i ? '5/10' : '8/10') : `Chứa giá ${c ? sfPct(c[i]) : '—'} số lần`; };
// % dự kiến làm tròn 2 chữ số; 0.00% thì không dấu, không màu
const sfMid = v => { const r = Math.round(v * 1e4) / 1e2; return r === 0 ? '<span>0.00%</span>' : `<span class="${cls(r)}">${fmtPct(r).replace('-', '−')}</span>`; };
const SF_TIP = `⏱ Giá sau: khoảng giá ${sfOk() ? 'có 8 trên 10 khả năng chứa' : 'thường gặp của'} giá lúc hết 30 phút, 1 giờ, 4 giờ tới, tính từ biến động gần đây của chính coin này (cùng cách tính với bảng Cao nhất/Thấp nhất). Đã kiểm trên nến Binance thật: khoảng này chứa giá thật ${sfCovTxt()} số lần${SF.part === 'A' ? ` (${SF.nA} coin lớn)` : ` (${SF.nB} coin, ${SF.dB} ngày gần nhất)`}. ${sfAnyPass() ? 'Ô có ▲ hoặc ▼ là khả năng tăng hoặc giảm đo trên giá thật khi một dấu hiệu đã qua bài kiểm đang bật ở coin này; ô ghi 50/50 là chưa đoán được hướng.' : 'Hướng 50/50 nghĩa là chưa đoán được giá sẽ tăng hay giảm: 12 dấu hiệu nhận biết (nến vừa đóng, RSI, xu hướng 4 giờ, khối lượng, lệnh mua bán chủ động, BTC, râu nến, đỉnh đáy 24 giờ, chuỗi nến) đều đã đo, chưa cái nào đoán hướng tốt hơn đoán bừa một cách chắc chắn.'} Không phải giá chắc chắn tới.`;
function sfRow(id) {
  const r = sfOf(id); if (!r) return '<span class="c-sf"></span>';
  const any = sfAnyPass(), cov = sfCovTxt();
  const cells = r.map(x => `<span class="sfc">${x.z.lab} <b>${sfRg(x.lo, x.hi)}</b>${any ? ' ' + sfDir(x.up) : ''}</span>`).join('<span class="sfd"> · </span>');
  return `<span class="c-sf">⏱ Giá sau ${cells} <span class="k">(${sfOk() ? `8/10 khả năng${cov ? `, đo trên giá thật đúng ${cov}` : ''}` : `khoảng này chứa giá thật ${cov} số lần đo`}) · ${sfFlat(r) ? 'dự kiến đi ngang' : 'dự kiến ' + r.map(x => `${x.z.lab} ${fmtPct(Math.round(x.mid * 1e4) / 1e2).replace('-', '−')}`).join(', ')}${any ? '' : ', hướng 50/50'}</span>${tipB('sf')}</span>`;
}
// nhãn số đo của một dấu hiệu ở 1 giờ, phần kiểm B
function sfMeasTxt(k, v) {
  const r = SF.f[k] && SF.f[k][1], b = r ? (r[1] != null ? r[1] : r[2]) : null; if (b == null) return 'chưa đo được';
  const w = r[7] ? 'đạt chuẩn kiểm thử' : b >= 0.48 && b <= 0.52 ? 'gần như đoán bừa' : b < 0.48 ? 'kém hơn đoán bừa' : 'chưa đạt chuẩn kiểm thử';
  return `đoán 1 giờ tới ${r[0] * v > 0 ? 'tăng' : 'giảm'} thì đúng ${(b * 100).toFixed(1)}% số lần trên giá thật, ${w}`;
}
function sfBox(id) {
  const r = sfOf(id); if (!r) return '';
  const a = D.analysis[id], f = a && a.fsf, fut = !!Q.makeCoin(id).fut, any = sfAnyPass();
  const on = f ? FS_KEYS.filter(k => f[k]) : [];
  const nB = SF.nB, nA = SF.nA, cv = c => c ? `${sfPct(c[0])}` : '—';
  const src = SF.part === 'A' ? `đo trên ${nA} coin lớn` : `đo trên ${nB} coin, ${SF.dB} ngày gần nhất${SF.part === 'AB' ? ` và ${nA} coin lớn, ${SF.mA} tháng` : ''}`;
  const why = any ? r.filter(x => x.by).map(x => { const m = SF.f[x.by][x.h], fee = [m[5], m[6]].some(v => v != null && v <= 0); return `${x.z.lab}: theo dấu hiệu “${SF_TXT[x.by][f[x.by] > 0 ? 0 : 1]}”${fee ? ', đúng hướng nhưng chưa đủ bù phí' : ''}`; }) : [];
  const best = SF.h.map(z => z.best ? `${z.lab} ${(z.best[1] * 100).toFixed(1)}%` : null).filter(Boolean).join(', ');
  return `<div class="sfbox"><div class="sfh"><b>⏱ Giá sau 30 phút, 1 giờ, 4 giờ</b>${tipB('sf')}</div>
    <div class="fcm sfm">${r.map(x => `<div><span class="k">${x.z.lab} tới</span> <b>${fmtP(x.p * (1 + x.mid))}</b> ${sfMid(x.mid)}
      <br><span class="k">Khả năng tăng:</span> ${x.up == null ? 'khoảng 50%, chưa đoán được hướng' : `<b class="${x.up >= 0.5 ? 'up' : 'dn'}">${sfPct(x.up)}</b>`}
      <br><span class="k">${sfLab(x.z, 0)}:</span> ${fmtP(x.p * (1 + x.lo))} – ${fmtP(x.p * (1 + x.hi))} <small>(${sfRgD(x.lo, x.hi)})</small>
      <br><span class="k">${sfLab(x.z, 1)}:</span> ${fmtP(x.p * (1 + x.lo5))} – ${fmtP(x.p * (1 + x.hi5))} <small>(${sfRgD(x.lo5, x.hi5)})</small>
      <br><span class="k">Đo trên giá thật:</span> khoảng ${sfOk() ? '8/10 ' : 'đầu '}chứa giá ${cv(x.z.cB || x.z.cA)} số lần${x.z.cB && x.z.cA ? ` (coin lớn ${cv(x.z.cA)})` : ''}</div>`).join('')}</div>
    <p class="small mute">Đây là giá lúc hết 30 phút, 1 giờ, 4 giờ (${src}). Bảng Cao nhất/Thấp nhất ở trên là mức giá chạm tới lúc nào đó trong khoảng thời gian, nên rộng hơn.</p>
    <p class="small">${any ? `Hướng: dùng dấu hiệu đã đạt chuẩn kiểm thử trên giá thật (đúng từ 52% ở cả hai lần đo).${why.length ? ' ' + why.join('; ') + '.' : ' Lúc này mã này không có dấu hiệu đạt chuẩn nào đang bật, nên khả năng tăng khoảng 50%.'}` : `Hướng: đã đo 12 dấu hiệu nhận biết trên giá thật, chưa dấu hiệu nào đoán hướng tốt hơn đoán bừa một cách chắc chắn (cần đúng từ 52% ở cả hai lần đo), nên app ghi khả năng tăng khoảng 50%.${best ? ` Tốt nhất đo được: ${best}.` : ''}`}</p>
    <div class="sfsig"><b>Dấu hiệu lúc này</b>${on.length ? `<ul>${on.map(k => `<li>${SF_TXT[k][f[k] > 0 ? 0 : 1]}: <span class="mute">${sfMeasTxt(k, f[k])}${SF_VOL.has(k) && !fut ? ' (đo trên nến Futures, mã này app tải nến Spot)' : ''}</span></li>`).join('')}</ul>` : '<p class="small mute" style="margin:2px 0 0">Không có dấu hiệu nào đang bật.</p>'}</div>
    <p class="small mute" style="margin:0">Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.</p></div>`;
}

const TIPS = {
  lt: '🟢 Đèn xanh: tín hiệu LONG/SHORT đủ mạnh, lãi/lỗ từ 1.5x, giá ở gần vùng vào, cùng chiều xu hướng BTC, tỷ lệ thắng cao hơn mức cần để có lãi. 🟡 Đèn vàng: còn thiếu ít nhất một điều kiện, nên chờ. 🔴 Đèn đỏ: nên tránh (thanh khoản thấp, sắp hủy niêm yết, cắt lỗ quá xa, sắp mở khóa nhiều token). Bấm một màu để lọc, bấm lại để bỏ lọc; dùng chung được với LONG, SHORT, Trong vùng vào. Đèn xanh không phải lời khuyên vào lệnh.',
  rg: `Biên độ dự kiến: giá có khoảng 5 trên 10 khả năng lên chạm mức +% và khoảng 5 trên 10 khả năng xuống chạm mức −% trong 1 giờ, 4 giờ, 24 giờ tới, tính từ biến động gần đây của chính coin này. Kiểm chứng trên nến Binance thật: mức 1 giờ và 4 giờ được chạm ${HLC.h1[0]}–${HLC.h1[1]}% số lần, 24 giờ ${HLC.h24[0]}–${HLC.h24[1]}% tùy giai đoạn thị trường tăng hay giảm. Không phải giá chắc chắn tới.`,
  sf: SF_TIP,
  rr: 'Lãi/Lỗ (còn gọi là R:R): nếu chạm Chốt lời 1 thì lãi gấp bao nhiêu lần số tiền mất khi chạm Cắt lỗ. Ví dụ 0.8x: lãi 0.8 đồng cho mỗi 1 đồng rủi ro. Dưới 1.5x app không bật đèn xanh.',
  nb: 'Chế độ người mới: chỉ hiện coin vốn hóa trên 1 tỷ $, giao dịch trên 10 triệu $ mỗi ngày, bỏ mã có điểm cắt lỗ quá xa; mã đèn xanh xếp lên đầu.',
  cmp: 'Thẻ gọn (màn hình điện thoại và máy tính bảng): mặt trước chỉ hiện nhãn, giá, vùng vào, chốt lời, cắt lỗ, tỷ lệ thắng và biên độ dự kiến. Mã CHỜ chỉ hiện nhãn và biên độ. Bấm vào thẻ để xem điểm số, lãi/lỗ, vốn hóa, bảng 1 giờ đến 6 tháng và các chi tiết khác.',
  pe: 'Bộ lọc an toàn trước khi vào lệnh (vòng 4, bản 21.35, 26/12/2026): nhãn ĐẠT khi ATR 1 giờ của BTC tới 1.2732%, taker 1 giờ ngược chiều từ 0.8512, lợi suất 4 giờ BTC ngược chiều từ −0.826%, khối lượng 4 giờ nội suy từ 0.5922 và khoảng cách VWAP 24 giờ ngược chiều từ −1.58%; ngược lại CẢNH BÁO RỦI RO. Trên phần kiểm ngoài mẫu (418 coin, 9.580 ứng viên), giữ 39.8%, tỷ lệ cắt lỗ 6.79% (bản 21.34: 7.23%; không lọc: 9.02%), nhồi đủ 3 bậc 15.93% (bản 21.34: 16.30%), PF 1.415. Nhãn ổn định ĐẠT khi giá nằm từ 29.25% biên 24 giờ trở lên và ATR 1 giờ BTC tới 1.2732%. ATR 4 giờ trên 5.0683% ghi Biến động 4h cao. Đây chỉ là cảnh báo, chưa chặn lệnh. Thiếu số thì ghi chưa có số liệu. Bot tự đếm số lần đã vào cùng mã trong 24 giờ từ nhật ký lệnh; không vào lại lần thứ 3 trở lên.',
  plan: 'Vùng vào: khoảng giá app gợi ý để vào lệnh. Cắt lỗ: giá đi ngược tới đây thì thoát lệnh để giới hạn thua lỗ. Chốt lời: mức giá chốt lãi (chốt lời 1 rồi chốt lời 2).',
  hl: `Cách tính: khung 1 giờ, 4 giờ, 24 giờ dùng biến động 24 nến 1 giờ gần nhất và khoảng 6 tuần nến 4 giờ, hệ số học trên khoảng 0.9 triệu mốc giờ của 165 coin; khung tháng coi giá đi ngẫu nhiên (không tăng kỳ vọng), biến động lấy từ 180 ngày nến ngày (thiếu thì từ nến 4 giờ), biến động quá cao được kéo về vì thường giảm dần. Kiểm chứng trên nến Binance thật 2024–2026 của 530 coin: 1–6 tháng trung bình ${HLC.m[0]}–${HLC.m[1]}% số lần chạm, nhưng từng nửa năm dao động ${HLC.mHalf[0]}–${HLC.mHalf[1]}% vì cả thị trường cùng tăng hoặc cùng giảm; công thức trước bản 21.5 chỉ chạm ${HLC.oldUp[0]}–${HLC.oldUp[1]}% ở mức Cao nhất và ${HLC.oldDn[0]}–${HLC.oldDn[1]}% ở mức Thấp nhất. Mức Thấp nhất 4–6 tháng được chạm nhiều hơn (58–65%) vì altcoin giảm nhiều trong 2024–2026. Mức gần và mức xa (dòng nhỏ trong bảng) tính cùng cách cho khả năng 8/10 và 2/10. Kiểm chứng: 1 giờ, 4 giờ, 24 giờ chạm ${HLC.near[0]}–${HLC.near[1]}% và ${HLC.far[0]}–${HLC.far[1]}% số lần (theo từng nửa thời gian); 1–6 tháng trung bình ${HLC.nearM[0]}–${HLC.nearM[1]}% và ${HLC.farM[0]}–${HLC.farM[1]}%, từng nửa năm ${HLC.nearMHalf[0]}–${HLC.nearMHalf[1]}% và ${HLC.farMHalf[0]}–${HLC.farMHalf[1]}%. Hơn nửa số lần (${HLC.between[0]}–${HLC.between[1]}%), giá cao nhất hoặc thấp nhất thực tế nằm giữa mức gần và mức xa.`
};
const tipB = k => `<button type="button" class="tip" data-tip="${k}" aria-label="Giải thích">?</button>`;
function showTip(b) {
  let el = $('tipPop');
  if (!el) { el = document.createElement('div'); el.id = 'tipPop'; el.className = 'tippop'; el.setAttribute('role', 'tooltip'); el.hidden = true; document.body.appendChild(el); }
  if (el._b === b && !el.hidden) return hideTip();
  el.textContent = TIPS[b.dataset.tip] || '';
  el.hidden = false; el._b = b;
  const r = b.getBoundingClientRect(), w = Math.min(340, innerWidth - 16);
  el.style.width = w + 'px';
  el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  const h = el.offsetHeight, below = r.bottom + 8 + h <= innerHeight - 110;
  el.style.top = Math.max(8, below ? r.bottom + 8 : r.top - 8 - h) + 'px';
}
function hideTip() { const el = $('tipPop'); if (el && !el.hidden) { el.hidden = true; el._b = null; } }
// Hàng biên độ dự kiến trên thẻ gọn: 1 giờ, 4 giờ, 24 giờ (và số tháng đang chọn ở ⚙️ Bộ lọc)
function rgRow(id) {
  const cs = ['h1', 'h4', 'h24'].map(k => [k, ext(id, k)]).filter(([, e]) => e);
  if (!cs.length) return '<span class="c-rg"></span>';
  return `<span class="c-rg"><span class="k">Biên độ dự kiến${tipB('rg')}</span>${cs.map(([k, e]) => `<span class="rgc${k === S.bdH ? ' on' : ''}"><i>${hlName(k)}</i> <b class="up">+${pctS(e.upPct)}%</b> <b class="dn">−${pctS(e.dnPct)}%</b></span>`).join('')}</span>`;
}
// Hàng nút đèn: màn hình hẹp không đủ một dòng thì bỏ chữ “Đèn” (số mã lớn làm nút rộng ra)
function fitLt() { const r = $('bdLt'); if (!r) return; r.classList.remove('tight'); if (r.clientWidth && r.scrollWidth > r.clientWidth + 1) r.classList.add('tight'); }
// Dòng tóm tắt siêu gọn trên đầu bảng
function sumLine(all) {
  const n = side => all.filter(g => g.level >= 2 && (side === 'long') === g.L).length;
  const inZ = all.filter(g => g.level >= 2 && g.st[0] === 'in').length, b = BTC_T, bp = price('BTC');
  const tr = b ? (b.dir === 'up' ? '<b class="up">Tăng</b>' : b.dir === 'down' ? '<b class="dn">Giảm</b>' : '<b class="warn">Đi ngang</b>') : '';
  const capsOk = Object.keys(D.caps).length > 0, cap = D.live && !capsOk && !D.capsBusy ? ' · <span class="mute">chưa tải được vốn hóa, app sẽ tự thử lại</span>' : '';
  return `${isFinite(bp) ? `<b>BTC</b> ${pB(bp)}${tr ? ` (${tr})` : ''} · ` : ''}<b class="up">${n('long')} LONG</b> · <b class="dn">${n('short')} SHORT</b> · <b class="warn">${inZ} trong vùng vào</b>${cap}`;
}
// Số bộ lọc phụ đang khác mặc định (hiện trên nút ⚙️ Bộ lọc khi ngăn đang đóng)
function tlCount() { return (S.bdNewbie ? 1 : 0) + (S.bdCapFirst ? 0 : 1) + (bdSort !== 'strong' ? 1 : 0); }
function renderTlBtn() {
  const b = $('bdTlBtn'), open = !$('bdTl').hidden, k = tlCount();
  b.innerHTML = `⚙️ Bộ lọc${k ? ` <b class="tlk">${k}</b>` : ''}`; b.setAttribute('aria-expanded', open); b.classList.toggle('on', open);
}
function setGd(open, scroll) {
  $('gdBox').hidden = !open; $('gdBtn').setAttribute('aria-expanded', open); $('gdBtn').classList.toggle('on', open);
  if (open) { liveBar(); if (lastAll) renderDigest(lastAll); }
  if (!open && scroll) $('bdSum').scrollIntoView({ block: 'nearest' });
}
function discSet(min) { $('disc').hidden = !!min; $('discBtn').hidden = !min; document.body.classList.toggle('dmin', !!min); }
function signalOf(id) {
  const a = D.analysis[id]; if (!a || !a.tfs['4h']) return null;
  const F = forecasts(id), f = F[0][1];
  const diff = a.scoreL - a.score;
  const side = diff > 0 ? 'long' : diff < 0 ? 'short' : (f.pUp >= 0.5 ? 'long' : 'short');
  const L = side === 'long', sc = L ? a.scoreL : a.score, conf = L ? a.stateL === 'confirmed' : a.state === 'collapsed', ad = Math.abs(diff);
  let level = ad >= 15 && sc >= 60 ? 3 : ad >= 15 && sc >= 45 ? 2 : ad >= 8 && sc >= 25 ? 1 : 0;
  const raw = level, gate = raw ? Q.trendGate(a, L) : null; if (gate) level = 0;   // bản 20: ngược hoặc chưa rõ xu hướng 4 giờ thì ghi CHỜ; bản 21.4: Short khi giá đã rơi quá xa dưới EMA20 4 giờ cũng vậy
  const p = price(id), pl = plan4h(a, side);
  if (!isFinite(p) || !isFinite(pl.sl) || !isFinite(pl.entry)) return null;
  const tamed = pl.wide && level === 3; if (tamed) level = 2; // biến động quá mạnh: không gắn nhãn "mạnh"
  const st = stOf(pl, L, p), dist = st[2];
  return { id, a, side, L, sc, conf, level, raw, gate, tamed, plan: pl, price: p, st, dist, f, F };
}
// Bản 20: tín hiệu ngược hoặc chưa rõ xu hướng 4 giờ ghi CHỜ, kèm dòng nhỏ nói rõ lý do
const gateWhy = g => g.gate === 'stretch' ? `Điểm Short ${g.sc}/100 nhưng giá đã thấp hơn đường trung bình 20 nến (EMA20) khung 4 giờ từ ${Q.EXT_SHORT} lần mức dao động trung bình của một nến (ATR) trở lên, tức là đã rơi quá xa và dễ hồi lên. Đo 4 tháng trên 513 coin Binance: Short vào lúc như vậy chỉ thắng khoảng 62% với chốt lời 1.5% và cắt lỗ 4%, lỗ trung bình 0.7% mỗi lệnh sau phí, nên app ghi CHỜ.`
  : `Điểm ${g.L ? 'Long' : 'Short'} ${g.sc}/100 nhưng ${g.gate === 'against' ? `giá đang ở xu hướng ${g.L ? 'giảm' : 'tăng'}` : 'xu hướng chưa rõ'} trên khung 4 giờ (so với đường trung bình 50 và 200 nến). Đo 9 tháng trên 60 coin Binance: lệnh như vậy thua nhiều hơn thắng sau phí, nên app ghi CHỜ.`;
const gateTag = g => `<small class="lean gate" title="${esc(gateWhy(g))}">${g.L ? 'Long' : 'Short'} ${g.gate === 'against' ? 'ngược xu hướng' : g.gate === 'stretch' ? 'khi giá đã rơi xa' : 'chưa rõ xu hướng'}</small>`;
// Bản 21.19: đèn đỏ (nên tránh) thì không ghi "mạnh". lt = đèn đã tính sẵn; không truyền thì tự tính khi g là tín hiệu đầy đủ
function sigLabel(g, lt) {
  if (!g.level) return 'CHỜ';
  if (g.level === 1) return 'Nghiêng ' + (g.L ? 'Long' : 'Short');
  const red = g.level === 3 && (lt || (g.id && g.plan && g.st ? lightOf(g) : null))?.c === 'r';
  return (g.L ? 'LONG' : 'SHORT') + (g.level === 3 && !red ? ' mạnh' : '');
}
function topEvidence(a, L, n = 3) {
  const w = weights(), rows = [];
  for (const tf of ['1h', '4h', '1d']) { const t = a.tfs[tf]; if (!t) continue; const E = L ? t.evL : t.ev; for (const k in E || {}) rows.push({ k, pts: Q.ALL_SIGNALS[k].w * (w[k] ?? 1) * E[k] }); }
  rows.sort((x, y) => y.pts - x.pts);
  return [...new Set(rows.map(r => Q.ALL_SIGNALS[r.k].name))].slice(0, n);
}
function explain(g) {
  const p = g.plan, ev = topEvidence(g.a, g.L), dir = g.L ? 'Long' : 'Short';
  const fn = isFut(g.id) ? ' <b>Mã này chỉ có trên Binance Futures</b>: cả Long và Short đều mở bằng hợp đồng tương lai, nên dùng đòn bẩy thấp.' : '';
  const wn = p.wide ? ` <b class="warn">${wideMsg(p)}${g.tamed ? ' Vì vậy app không xếp mã này vào mức “mạnh”.' : ''}</b>` : '';
  return explain0(g, p, ev, dir) + wn + fn;
}
function explain0(g, p, ev, dir) {
  if (!g.level && g.gate) return `${esc(g.id)}: ${gateWhy(g)} ${g.gate === 'stretch' ? 'Nên đứng ngoài, chờ giá hồi về gần đường EMA20 rồi xem lại.' : `Nên đứng ngoài, chờ giá ${g.L ? 'lên lại trên' : 'xuống lại dưới'} các đường trung bình rồi xem lại.`} Vùng giá bên dưới chỉ để tham khảo.`;
  if (!g.level) return `${esc(g.id)} chưa có hướng rõ ràng (điểm Long ${g.a.scoreL}, Short ${g.a.score}). Nên đứng ngoài. Vùng giá bên dưới chỉ để tham khảo nếu sau này tín hiệu ${dir} mạnh lên.`;
  if (g.level === 1) return `${esc(g.id)} mới chỉ nghiêng nhẹ về ${dir} (${g.sc}/100). Chưa đủ bằng chứng, nên chờ điểm lên trên 45 hoặc có nến xác nhận.${ev.length ? ' Bằng chứng đang có: ' + ev.join(', ') + '.' : ''}`;
  return `${esc(g.id)}: tín hiệu <b>${dir}</b> ${g.sc}/100${g.conf ? ', đã có nến xác nhận' : ''}. Kế hoạch: ${g.L ? 'mua' : 'mở short'} trong vùng <b>${fmtZ(p.eLo, p.eHi)}</b>, cắt lỗ nếu giá ${g.L ? 'xuống dưới' : 'lên trên'} <b class="dn">${fmtP(p.sl)}</b>, chốt lời dần ở <b class="up">${p.targets.slice(0, 2).map(fmtP).join(' rồi ')}</b>. Với vốn ${fmtU(+S.settings.account)} và rủi ro ${S.settings.risk}%, khối lượng khoảng ${fmtQ(p.qty)} ${esc(g.id)} (≈ ${fmtU(p.notional)}), lỗ tối đa ${fmtU(p.riskUsd)}.${ev.length ? ' Bằng chứng chính: ' + ev.join(', ') + '.' : ''}`;
}
function sideBox(a, id, side, best) {
  const L = side === 'long', p = plan4h(a, side), sc = L ? a.scoreL : a.score, st = L ? a.stateL : a.state;
  return `<div class="side ${L ? 'l' : 's'} ${best ? 'best' : ''}" data-go="${esc(id)}" data-side="${side}" role="button" tabindex="0">
    <div class="hd"><span>${L ? 'Phía Long' : 'Phía Short'}</span><b>${sc}</b></div>
    <span class="badge ${st}" style="justify-self:start">${(L ? STATE_L : STATE)[st]}</span>
    <span><span class="k">Vào</span> ${fmtZ(p.eLo, p.eHi)}</span>
    <span><span class="k">Cắt lỗ</span> <b class="dn">${fmtP(p.sl)}</b>${p.wide ? volw(p) : ''}</span>
    <span><span class="k">Chốt lời</span> <b class="up">${p.targets.map(fmtP).join(' · ')}</b></span>
    <span><span class="k">Lãi/Lỗ</span> ${p.rr.map(x => x.toFixed(1) + 'x').join(' / ')}</span>
    <span><span class="k">Khối lượng</span> ${fmtQ(p.qty)} (≈ ${fmtU(p.notional)})</span>
  </div>`;
}
/* ---------- Chế độ thị trường và dòng tiền chủ động (CVD) ---------- */
function regOf(id, tf = '4h') {
  const t = D.analysis[id]?.tfs[tf]; if (!t) return null;
  if (t._reg === undefined) { const g = Q.volFit(t.c, 500); t._reg = Q.regimeOf(t, g ? g.vr : 1); }
  return t._reg;
}
function cvdFor(id, tf = '4h') { const t = D.analysis[id]?.tfs[tf]; if (!t) return null; if (t._cvd === undefined) t._cvd = Q.cvdOf(t.k); return t._cvd; }
const rgIcon = id => { const r = regOf(id); return r && r.key !== 'range' ? `<i class="rgi ${r.key}" title="${r.name} (khung 4H)">${r.icon}</i>` : ''; };
// Kết quả quá khứ của lệnh cùng hướng trong cùng chế độ (bảng điểm cùng loại dữ liệu, ít nhất 25 lệnh)
function regHist(key, L) { const sc = S.score; if (!sc?.res?.byReg || !!sc.sim !== !D.live) return null; const g = sc.res.byReg[key]?.[L ? 'long' : 'short']; return g && g.n >= 25 ? g : null; }
function cvdWords(cv, TFN = '4H') {
  const b = Math.round(cv.r20 * 100), w = cv.r20 >= 0.56 ? ['up', 'phe mua chủ động lấn át'] : cv.r20 >= 0.52 ? ['up', 'nghiêng về mua chủ động'] : cv.r20 <= 0.44 ? ['dn', 'phe bán chủ động lấn át'] : cv.r20 <= 0.48 ? ['dn', 'nghiêng về bán chủ động'] : ['', 'hai phe khá cân bằng'];
  let s = `trong 20 nến ${TFN} gần nhất, lệnh mua chủ động chiếm <b class="${w[0]}">${b}%</b> khối lượng (${w[1]}).`;
  if (cv.div === 'bear') s += ' <b class="dn">⚠ Phân kỳ CVD âm</b>: giá vừa lên đỉnh mới nhưng lực mua chủ động không lên theo, dễ là đỉnh giả.';
  else if (cv.div === 'bull') s += ' <b class="up">Phân kỳ CVD dương</b>: giá vừa xuống đáy mới nhưng lực bán chủ động không mạnh thêm, dễ là đáy giả.';
  else if (cv.agree < 0 && Math.abs(cv.pc) > 0.01) s += cv.pc > 0 ? ' Giá tăng nhưng mua/bán chủ động cộng dồn lại nghiêng về bán: đà tăng thiếu lực.' : ' Giá giảm nhưng mua chủ động cộng dồn vẫn nhiều hơn bán: có người đang gom.';
  return s;
}
function flowLines(g) {
  const rg = regOf(g.id), cv = cvdFor(g.id), out = [];
  if (rg) {
    const al = g.level ? Q.regAlign(rg, g.L) : 0, h = g.level >= 2 ? regHist(rg.key, g.L) : null;
    let s = `<span class="k">Chế độ 4H</span> <b class="rgc ${rg.key}">${rg.icon} ${rg.name}</b>: ${rg.hint}`;
    if (al < 0) s += ` <b class="warn">Tín hiệu ${g.L ? 'LONG' : 'SHORT'} này đi ngược xu hướng của chính ${esc(g.id)}.</b>`;
    if (h) s += ` Lệnh ${g.L ? 'LONG' : 'SHORT'} quá khứ trong chế độ này: thắng ${pct(h.rate)}, trung bình <b class="${cls(h.avgR)}">${fmtR(h.avgR)}</b> mỗi lệnh (${h.n} lệnh)${h.avgR <= -0.1 ? ': kiểu lệnh này thường lỗ sau phí, nên bỏ qua hoặc vào thật nhỏ' : h.avgR >= 0.1 ? ': kiểu lệnh này thường có lãi' : ', gần hòa vốn'}.`;
    out.push(s);
  }
  if (cv) out.push(`<span class="k">Dòng tiền chủ động</span> ${cvdWords(cv)}`);
  const vl = vpLine(g); if (vl) out.push(vl);
  return out.map(s => `<p class="small" style="margin:0">${s}</p>`).join('');
}
function cvdSvg(k, cv) {
  const m = cv.cvd.length, c = k.slice(-m).map(x => x.c), W = 300, H = 56;
  const pl = (a, col) => { const mx = Math.max(...a), mn = Math.min(...a), sp = mx - mn || 1; return `<polyline points="${a.map((v, i) => `${(i / (m - 1) * W).toFixed(1)},${(H - 3 - (v - mn) / sp * (H - 6)).toFixed(1)}`).join(' ')}" fill="none" style="stroke:${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`; };
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="cvdsvg" aria-label="Giá và CVD">${pl(c, 'var(--cv-cvdp,#8a97a6)')}${pl(cv.cvd, 'var(--cv-med,#ffd166)')}</svg><div class="legline"><span><i style="background:var(--cv-cvdp,#8a97a6)"></i>Giá ${m} nến</span><span><i style="background:var(--cv-med,#ffd166)"></i>CVD: mua chủ động − bán chủ động, cộng dồn</span></div>`;
}
function flowHTML(id, tf) {
  const t = D.analysis[id]?.tfs[tf]; if (!t) return '';
  const g = Q.volFit(t.c, 500), rg = Q.regimeOf(t, g ? g.vr : 1), cv = Q.cvdOf(t.k), TFN = { '1h': '1H', '4h': '4H', '1d': 'ngày' }[tf];
  const a = rg ? `<div><span class="k">Chế độ thị trường (khung ${TFN})</span> <b class="rgc ${rg.key}">${rg.icon} ${rg.name}</b>: ${rg.hint}</div>` : '';
  const b = cv ? `<div><span class="k">Dòng tiền chủ động</span> ${cvdWords(cv, TFN)}</div>${cvdSvg(t.k, cv)}` : '<div class="mute">Chưa có dữ liệu mua/bán chủ động cho khung này (cần dữ liệu thật từ Binance).</div>';
  return a + b + vpChartLine(id, tf) + liqChartLine(id);
}

/* ---------- Các lệnh đang mở (giao dịch thử và nhật ký) có chạy cùng nhau không ---------- */
const jOpen = () => S.journal.filter(e => !e.exit && e.entry > 0 && e.coin);
const openPos = () => [...pLive().map(p => ({ id: p.id, L: p.side === 'long', src: p.st === 'wait' ? 'lệnh thử đang chờ' : 'lệnh thử' })), ...jOpen().map(e => ({ id: e.coin, L: e.dir === 'long', src: 'nhật ký' }))];
const RHO = new Map();
// Tương quan lợi suất nến 4H khoảng 30 ngày (180 nến) giữa hai coin; null nếu chưa đủ dữ liệu
function rhoOf(a, b) {
  const ka = D.candles[a + '4h'], kb = D.candles[b + '4h']; if (!ka || !kb) return null;
  const k = [a, b].sort().join('|') + ka.length + ':' + ka.at(-1).t + ':' + kb.length + ':' + kb.at(-1).t;
  if (!RHO.has(k)) { if (RHO.size > 3000) RHO.clear(); const r = Q.betaOf(ka, kb, 180); RHO.set(k, r ? +r.rho.toFixed(3) : null); }
  return RHO.get(k);
}
function corrWarn(id, L) {
  const hit = [], hedge = [];
  for (const p of openPos()) {
    const r = p.id === id ? 1 : rhoOf(id, p.id); if (r == null) continue;
    const sv = (p.L === L ? 1 : -1) * r, nm = `${p.id} ${p.L ? 'Long' : 'Short'}${p.id === id ? '' : ` (tương quan ${r.toFixed(2)})`}`;
    if (sv >= 0.6) hit.push(nm); else if (sv <= -0.6) hedge.push(nm);
  }
  if (hit.length) return `Lệnh này chạy cùng chiều với ${hit.length} lệnh đang mở: ${hit.join(', ')}. Nếu thua, chúng thường thua cùng lúc, coi như một lệnh lớn hơn: nên giảm % rủi ro hoặc bỏ bớt một lệnh.`;
  if (hedge.length) return `Lệnh này ngược chiều với ${hedge.join(', ')} trên coin chạy rất giống nhau: hai lệnh gần như triệt tiêu nhau, sau phí khó có lãi.`;
  return '';
}
function exHTML(E, pos) {
  const nm = i => `<b>${esc(pos[i].id)} ${pos[i].L ? 'Long' : 'Short'}</b> <small class="mute">(${pos[i].src})</small>`, n = E.n;
  const kp = `<div class="kpis"><div class="kpi"><b>${n}</b><span>Lệnh đang mở (thử và nhật ký)</span></div><div class="kpi"><b class="${E.neff < n * 0.6 ? 'warn' : 'up'}">≈ ${E.neff.toFixed(1)}</b><span>Tương đương số lệnh độc lập</span></div></div>`;
  const cl = E.clusters.map(c => `<div class="warnbox" style="margin-top:6px">⚠ ${c.idx.map(nm).join(', ')} đang chạy cùng nhau (tương quan trung bình ${c.rho.toFixed(2)}). Nếu thị trường đảo chiều, chúng thường cùng chạm cắt lỗ: thực chất giống <b>một lệnh lớn gấp ${c.idx.length}</b>. Nên chỉ giữ lệnh có tín hiệu tốt nhất, hoặc giảm khối lượng mỗi lệnh.</div>`).join('');
  const hd = E.hedges.map(h => `<div class="warnbox" style="margin-top:6px">↔ ${nm(h.a)} và ${nm(h.b)} triệt tiêu nhau: hai coin chạy giống nhau (tương quan ${h.rho.toFixed(2)}) nhưng một lệnh Long, một lệnh Short, lãi bên này gần như bù lỗ bên kia, sau phí khó có lời. Chỉ nên giữ cả hai nếu bạn cố ý phòng hộ.</div>`).join('');
  const ok = !E.clusters.length && !E.hedges.length ? '<div class="okbox" style="margin-top:6px">Các lệnh đang mở khá độc lập với nhau: không có cặp nào chạy giống nhau từ 0.6 trở lên theo cùng hướng. Tốt cho việc phân tán rủi ro.</div>' : '';
  const lab = i => `${esc(pos[i].id)} ${pos[i].L ? 'L' : 'S'}`, s = i => pos[i].L ? 1 : -1;
  const tb = n <= 8 ? `<div class="scroll" style="margin-top:8px"><table class="heat extab"><thead><tr><th></th>${pos.map((_, i) => `<th>${lab(i)}</th>`).join('')}</tr></thead><tbody>${pos.map((_, i) => `<tr><td><b>${lab(i)}</b></td>${pos.map((_, j) => { if (i === j) return '<td>—</td>'; const v = E.C[i][j]; if (v == null) return '<td class="mute">?</td>'; const sv = s(i) * s(j) * v; return `<td style="background:rgba(${sv > 0 ? '255,170,60' : '79,141,255'},${Math.min(1, Math.abs(sv)) * 0.55})">${sv.toFixed(2)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  return kp + cl + hd + ok + tb + `<p class="small mute">Số trong bảng là tương quan đã xét hướng lệnh (L = Long, S = Short), tính từ lợi suất nến 4H khoảng 30 ngày gần nhất: số dương lớn là hai lệnh cùng thắng cùng thua, số âm là lệnh này lãi thì lệnh kia lỗ. Từ 0.6 trở lên là chạy khá giống nhau; phần lớn altcoin chạy theo BTC, nên ví dụ 5 lệnh có thể chỉ tương đương khoảng 2 lệnh độc lập.${E.unk ? ` ${E.unk} cặp chưa đủ dữ liệu nên app tạm tính tương quan 0.5.` : ''}</p>`;
}
function renderExposure() {
  const card = $('exCard'), el = $('exBox'); if (!card || !el) return;
  const pos = openPos(); card.hidden = pos.length < 2;
  if (pos.length >= 2) el.innerHTML = exHTML(Q.exposure(pos, rhoOf), pos);
}
function exWarnLine() {
  const pos = openPos(); if (pos.length < 2) return '';
  const E = Q.exposure(pos, rhoOf); if (!E.clusters.length && !E.hedges.length) return '';
  return `<div class="warnbox" style="margin-top:8px">⚠ ${E.clusters.length ? `${E.clusters[0].ids.length} lệnh đang mở chạy cùng nhau (${E.clusters[0].ids.map(esc).join(', ')}), thực chất giống một lệnh lớn` : 'Có hai lệnh đang mở triệt tiêu nhau'}. Xem chi tiết ở thẻ Danh mục.</div>`;
}

/* ---------- Lệnh thật trong nhật ký: giá đang ở đâu giữa cắt lỗ và chốt lời ---------- */
const JST = { slHit: ['dn', '⛔ Đã chạm cắt lỗ'], slNear: ['warn', '⚠ Gần cắt lỗ'], tpHit: ['up', '✅ Đã chạm chốt lời'], tpNear: ['up', '🎯 Gần chốt lời'] };
function jBar(e) {
  const px = price(e.coin), w = Q.jWatch(e, px); if (!w) return px > 0 ? '' : '<div class="small mute">Chưa có giá hiện tại của mã này.</div>';
  const st = JST[w.st], c01 = v => Math.max(0, Math.min(1, v)) * 100;
  let t = `Giá hiện tại ${fmtP(px)} · <b class="${cls(w.pnlPct)}">${fmtPct(w.pnlPct)}${w.r != null ? ' · ' + fmtR(w.r) : ''}</b>`;
  if (w.toSLPct > 0) t += ` · còn ${w.toSLPct.toFixed(1)}% tới cắt lỗ`;
  if (w.toTPPct > 0) t += ` · ${w.toTPPct.toFixed(1)}% tới chốt lời`;
  const bar = w.pos != null ? `<div class="jbar" title="Trái: cắt lỗ, phải: chốt lời"><i class="ent" style="left:${c01(w.ent)}%"></i><i class="now" style="left:${c01(w.pos)}%"></i></div><div class="jbl small mute"><span>Cắt lỗ ${fmtP(w.sl)}</span><span>Giá vào ${fmtP(+e.entry)}</span><span>Chốt lời ${fmtP(w.tp)}</span></div>` : '';
  return `<div class="small">${st ? `<b class="${st[0]}">${st[1]}</b> · ` : ''}${t}</div>${bar}${!w.sl ? '<div class="small warn">Lệnh này chưa ghi cắt lỗ: hãy đặt cắt lỗ trên sàn và ghi vào đây để app nhắc khi giá tới gần.</div>' : ''}${jTrail(e, px)}`;
}
function journalAlerts() {
  const now = Date.now();
  for (const x in S.fired) if (x.startsWith('jw-') && now - S.fired[x] > 7 * 864e5) delete S.fired[x];
  if (!S.settings.alJ) return;
  for (const e of jOpen()) {
    const p = price(e.coin), w = Q.jWatch(e, p); if (!w || !w.st) continue;
    const nm = `${e.coin} ${w.L ? 'Long' : 'Short'} (nhật ký)`;
    const M = {
      slNear: `⚠ ${nm}: giá ${fmtP(p)} chỉ còn cách cắt lỗ ${fmtP(w.sl)} khoảng ${w.toSLPct.toFixed(1)}%. Giữ đúng kế hoạch, đừng dời cắt lỗ ra xa.`,
      slHit: `⛔ ${nm}: giá ${fmtP(p)} đã chạm cắt lỗ ${fmtP(w.sl)}. Nếu trên sàn chưa đặt lệnh cắt lỗ tự động, hãy đóng lệnh theo kế hoạch rồi ghi giá thoát vào nhật ký.`,
      tpNear: `🎯 ${nm}: giá ${fmtP(p)} còn cách chốt lời ${fmtP(w.tp)} khoảng ${w.toTPPct.toFixed(1)}%. Cân nhắc chốt một phần hoặc dời cắt lỗ về giá vào.`,
      tpHit: `✅ ${nm}: giá ${fmtP(p)} đã chạm chốt lời ${fmtP(w.tp)}. Nhớ chốt lời trên sàn và ghi giá thoát vào nhật ký.`
    };
    notify(`jw-${e.id}-${w.st}`, M[w.st], /Hit/.test(w.st) ? 24 : 6);
  }
}
function regScoreHTML(R, line) {
  if (!R.byReg) return '';
  const K = Object.keys(Q.REGIMES).filter(k => R.byReg[k]?.all.n);
  if (!K.length) return '';
  const c = x => x.n ? `${pct(x.rate)} · <b class="${cls(x.avgR)}">${fmtR(x.avgR)}</b> <small class="mute">(${x.n})</small>` : '—';
  const rows = K.map(k => `<tr><td>${Q.REGIMES[k].icon} ${Q.REGIMES[k].name}</td><td>${c(R.byReg[k].long)}</td><td>${c(R.byReg[k].short)}</td></tr>`).join('');
  const notes = [], W = R.regWith, A = R.regAgainst;
  if (W.n >= 20 && A.n >= 20) notes.push(W.avgR > A.avgR + 0.05 ? `Lệnh thuận xu hướng của chính coin tốt hơn lệnh ngược xu hướng (${fmtR(W.avgR)} so với ${fmtR(A.avgR)} mỗi lệnh): app cảnh báo khi tín hiệu đi ngược xu hướng.` : A.avgR > W.avgR + 0.05 ? `Trong giai đoạn này lệnh ngược xu hướng lại tốt hơn (${fmtR(A.avgR)} so với ${fmtR(W.avgR)}), thường gặp khi thị trường hay đảo chiều.` : `Thuận hay ngược xu hướng của coin cho kết quả gần như nhau (${fmtR(W.avgR)} và ${fmtR(A.avgR)}).`);
  if (R.cvdWith.n >= 20 && R.cvdAgainst.n >= 20) notes.push(R.cvdWith.avgR > R.cvdAgainst.avgR + 0.05 ? `Khi dòng tiền mua/bán chủ động ủng hộ hướng lệnh, kết quả tốt hơn (${fmtR(R.cvdWith.avgR)} so với ${fmtR(R.cvdAgainst.avgR)}).` : R.cvdAgainst.avgR > R.cvdWith.avgR + 0.05 ? `Dòng tiền chủ động ngược hướng lệnh lại cho kết quả tốt hơn (${fmtR(R.cvdAgainst.avgR)} so với ${fmtR(R.cvdWith.avgR)}): thường do lệnh bắt đỉnh/đáy vào lúc đám đông còn đang đuổi theo.` : 'Dòng tiền chủ động chưa tạo khác biệt rõ trong giai đoạn này.');
  return `<h4 style="margin:12px 0 4px">Theo chế độ thị trường và dòng tiền chủ động</h4>
    <p class="small" style="margin:0 0 6px">Mỗi lệnh quá khứ được gắn chế độ thị trường của coin (khung 4H) lúc vào lệnh. Mỗi ô: tỷ lệ thắng · trung bình mỗi lệnh (số lệnh).</p>
    <div class="scroll"><table class="sctab rgtab"><thead><tr><th>Chế độ lúc vào lệnh</th><th>LONG</th><th>SHORT</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="scroll"><table class="sctab"><thead><tr><th>Nhóm lệnh</th><th>Số lệnh</th><th>Thắng</th><th>TB mỗi lệnh</th></tr></thead><tbody>
      ${line('Thuận xu hướng của chính coin', W)}${line('Ngược xu hướng của chính coin', A)}${line('Coin đi ngang, nén hoặc biến động mạnh', R.regNone)}
      ${R.cvdN ? line('Dòng tiền chủ động ủng hộ lệnh', R.cvdWith) + line('Dòng tiền chủ động ngược lệnh', R.cvdAgainst) + line('Có phân kỳ CVD ủng hộ lệnh', R.divWith) + line('Có phân kỳ CVD ngược lệnh', R.divAgainst) : ''}
    </tbody></table></div>
    ${notes.length ? `<p class="small" style="margin:6px 0 0">${notes.join(' ')}</p>` : ''}${R.cvdN ? '' : '<p class="small mute">Lần chấm này chưa có dữ liệu mua/bán chủ động: bấm “Chấm điểm lại” để có thêm phần dòng tiền.</p>'}`;
}

/* ---------- Giá trực tiếp từng giây (luồng giá Binance) ---------- */
// Chỉ theo dõi các mã cần: dòng đang hiện trên màn hình của bảng, danh sách theo dõi, lệnh đang mở, cảnh báo giá, mã đang xem.
// Giá, % 24h, trạng thái và % “24h tới” cập nhật mỗi giây; điểm Long/Short và vùng vào chỉ tính lại khi nến 4H đóng.
const LIVE = { feed: null, rows: new Map(), dirty: new Set(), dir: {}, ft: 0, st: { spot: 'off', fut: 'off' }, last: 0, onAt: 0, fastT: 0, viewT: 0, subT: 0, t4: 0, vis: new Set(), io: null, zone: {}, okc: false, sec: 0 };
const SYM = new Map();
function symMap() { SYM.clear(); for (const id in D.tick) { const t = D.tick[id]; if (t && t.sym) SYM.set(t.sym, id); } }
const liveWanted = () => D.live && S.settings.liveTick !== false && typeof WebSocket !== 'undefined';
const liveOk = () => !!(LIVE.feed && LIVE.feed.on && Date.now() - LIVE.last < 15e3);
function liveIds() {
  const ids = new Set([...CL().map(c => c.id), ...S.priceAlerts.map(a => a.coin), selCoin]);
  if (view === 'ideas') for (const id of LIVE.vis) ids.add(id);
  return [...ids].filter(id => D.tick[id]?.sym);
}
function applySubs() {
  if (!LIVE.feed) return;
  const sp = [], fu = [];
  for (const id of liveIds()) (D.tick[id].fut ? fu : sp).push(D.tick[id].sym);
  LIVE.feed.set(sp, fu, liqWanted() ? ['!forceOrder@arr'] : []);
}
function liveSubs() { clearTimeout(LIVE.subT); LIVE.subT = setTimeout(applySubs, 500); }
// Bật/tắt theo cài đặt, nguồn dữ liệu và việc app có đang hiện trên màn hình (ẩn app thì ngắt để tiết kiệm pin và dữ liệu)
function liveSync() {
  const want = liveWanted() && !document.hidden;
  if (want && !LIVE.feed) LIVE.feed = Q.liveFeed({ WS: WebSocket, onTick: liveTick, onLiq, onState: (n, st) => { LIVE.st[n] = st; liveBar(); } });
  if (LIVE.feed) {
    if (want) { symMap(); applySubs(); if (!LIVE.feed.on) { LIVE.onAt = Date.now(); LIVE.feed.start(); } }
    else if (LIVE.feed.on) LIVE.feed.stop();
  }
  liveBar();
}
function liveTick(sym, d) {
  const id = SYM.get(sym), t = id && D.tick[id]; if (!t || !(d.c > 0)) return;
  const prev = t.price;
  t.price = d.c; if (d.o > 0) t.ch24 = (d.c / d.o - 1) * 100; if (d.q > 0) t.qv = d.q;
  LIVE.last = Date.now();
  if (prev > 0 && d.c !== prev) LIVE.dir[id] = d.c > prev ? 1 : -1;
  LIVE.dirty.add(id);
  if (!LIVE.ft) LIVE.ft = setTimeout(liveFlush, 250);   // gom cả loạt giá của một giây rồi mới vẽ
}
// Trạng thái so với kế hoạch: đã chạm cắt lỗ, trong vùng vào, chờ giá, đã qua vùng vào (phần tử thứ 3: % còn cách giá vào)
function stOf(pl, L, p) {
  const tol = pl.atr * 0.15, dist = (pl.entry / p - 1) * 100;
  return (L ? p <= pl.sl : p >= pl.sl) ? ['x', 'Đã chạm cắt lỗ', dist]
    : p >= pl.eLo - tol && p <= pl.eHi + tol ? ['in', 'Trong vùng vào', dist]
    : (L ? p > pl.eHi : p < pl.eLo) ? ['wait', 'Chờ giá ' + fmtPct(dist), dist]
    : ['past', 'Đã qua vùng vào', dist];
}
function livePatch(id) {
  const R = LIVE.rows.get(id); if (!R || !R.el.isConnected) return;
  const g = R.g, p = price(id); if (!(p > 0)) return;
  const st = stOf(g.plan, g.L, p), c24 = ch24(id);
  if (R.p) R.p.innerHTML = `${pB(p)} <b class="${cls(c24)}">${fmtPct(c24)}</b>`;
  if (R.st) R.st.className = 'c-st st-' + st[0];
  if (R.stx) R.stx.textContent = st[1];
  if (R.fc) { const fc = (g.f.median / p - 1) * 100; R.fc.className = cls(fc); R.fc.textContent = (fc >= 0 ? '▲' : '▼') + Math.abs(fc).toFixed(1) + '%'; }
  const d = LIVE.dir[id];
  if (d && R.p && R.p.animate) R.p.animate([{ backgroundColor: d > 0 ? 'rgba(31,207,122,.3)' : 'rgba(255,77,94,.3)' }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: 800, easing: 'ease-out' });
  g.price = p; g.st = st; g.dist = st[2];
}
function liveRows(list) {
  LIVE.rows.clear();
  if (LIVE.io) LIVE.io.disconnect();
  LIVE.vis.clear();
  if (!liveWanted()) return;
  if (!LIVE.io && typeof IntersectionObserver !== 'undefined') LIVE.io = new IntersectionObserver(es => {
    let ch = false;
    for (const e of es) { const id = e.target.dataset.id; if (e.isIntersecting) { if (!LIVE.vis.has(id)) { LIVE.vis.add(id); ch = true; } } else if (LIVE.vis.delete(id)) ch = true; }
    if (ch) liveSubs();
  }, { rootMargin: '300px 0px' });
  const G = new Map(list.map(g => [g.id, g]));
  const boardEl = $('board'); if (!boardEl) return;
  for (const el of boardEl.querySelectorAll('.br[data-id]')) {
    const g = G.get(el.dataset.id); if (!g) continue;
    LIVE.rows.set(g.id, { el, g, p: el.querySelector('.c-p'), st: el.querySelector('.c-st'), stx: el.querySelector('.c-st .stx'), fc: el.querySelector('.c-fc b') });
    if (LIVE.io) LIVE.io.observe(el);
  }
  if (!LIVE.io) { for (const id of G.keys()) LIVE.vis.add(id); liveSubs(); }
}
// Tín hiệu đã tính của một mã, dùng lại cho tới lần tải hoặc quét kế tiếp
const SIGC = new Map(); let SIGC_K = '';
function sigC(id) { const k = D.updated + ':' + D.lastScan; if (k !== SIGC_K) { SIGC.clear(); SIGC_K = k; } if (!SIGC.has(id)) SIGC.set(id, signalOf(id)); return SIGC.get(id); }
// Mã đang theo dõi có tín hiệu LONG/SHORT: báo ngay khi giá vừa đi vào vùng vào
function zoneWatch(ids) {
  if ($('qlBoard')) return;
  if (!S.settings.sigOn) return;
  for (const id of ids) {
    if (!S.watch.includes(id)) continue;
    const g = sigC(id); if (!g || g.level < 2) { delete LIVE.zone[id]; continue; }
    const p = price(id), st = stOf(g.plan, g.L, p)[0], was = LIVE.zone[id]; LIVE.zone[id] = st;
    if (was === 'wait' && st === 'in') notify(`zone-${id}-${g.side}`, `${g.L ? 'LONG' : 'SHORT'} ${id}: giá ${fmtP(p)} vừa vào vùng vào ${fmtZ(g.plan.eLo, g.plan.eHi)} (cắt lỗ ${fmtP(g.plan.sl)}, chốt lời ${fmtP(g.plan.targets[0])}). Xem lại đèn và bảng điểm trước khi vào lệnh.`, 8);
  }
}
function priceAlertCheck() {
  for (const pa of S.priceAlerts) { const p = price(pa.coin); if (p && (pa.dir === 'above' ? p >= pa.price : p <= pa.price)) notify('pa-' + pa.id, `${pa.coin} ${pa.dir === 'above' ? 'đã vượt lên' : 'đã xuống dưới'} ${fmtP(pa.price)} (hiện ${fmtP(p)}).`, 24); }
}
function liveFlush() {
  LIVE.ft = 0;
  const ids = [...LIVE.dirty]; LIVE.dirty.clear();
  if (!ids.length) return;
  if (view === 'ideas') for (const id of ids) livePatch(id);
  if (view === 'market') for (const id of ids) { const el = document.querySelector(`#coinList [data-c="${CSS.escape(id)}"] .px`); if (el) el.textContent = fmtP(price(id)); }
  for (const id of ids) delete LIVE.dir[id];
  zoneWatch(ids);
  const hot = new Set([...pLive().map(p => p.id), ...jOpen().map(e => e.coin), ...S.priceAlerts.map(a => a.coin)]);
  if (!ids.some(id => hot.has(id))) return;
  const now = Date.now();
  if (now - LIVE.fastT >= 2000) { LIVE.fastT = now; paperTick(); journalAlerts(); priceAlertCheck(); }
  if (now - LIVE.viewT >= 5000) {
    LIVE.viewT = now;
    if (view === 'folio') renderPaper();
    if (view === 'journal') for (const el of document.querySelectorAll('#jList .jlive[data-jid]')) { const e = S.journal.find(x => x.id === el.dataset.jid); if (e && !e.exit) el.innerHTML = jBar(e); }
  }
}
const fmtCd = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function liveBar() {
  const okc = liveOk();
  if (okc !== LIVE.okc) { LIVE.okc = okc; setSrc(); }
  const el = $('liveBar'); if (!el) return;
  if (!D.live) { el.hidden = true; return; }
  el.hidden = false;
  const now = Date.now(), cd = fmtCd((LIVE.t4 || Q.nextClose(4 * 3600e3, now)) - now), on = S.settings.liveTick !== false;
  const n = LIVE.feed ? LIVE.feed.state() : null;
  const s = !on ? ['off', `Giá làm mới mỗi ${Math.max(1, Math.round((+S.settings.every || 120) / 60))} phút (bật “Giá trực tiếp từng giây” trong Cài đặt)`]
    : okc ? ['ok', `Giá cập nhật từng giây (${n.spot.subs + n.fut.subs} mã)`]
    : LIVE.feed && LIVE.feed.on && now - LIVE.onAt < 25e3 ? ['wait', 'Đang kết nối giá từng giây…']
    : ['off', `Chưa kết nối được giá từng giây, app vẫn làm mới mỗi ${Math.max(1, Math.round((+S.settings.every || 120) / 60))} phút`];
  const key = s[0] + s[1];
  if (el.dataset.k !== key) { el.dataset.k = key; el.className = 'livebar small ' + s[0]; el.innerHTML = `<i class="ldot ${s[0]}"></i><span>${s[1]}</span><span class="cd">Nến 4H đóng sau <b id="lbCd">${cd}</b>: khi đó điểm Long/Short được tính lại.</span><span class="lq" id="lbLq"></span>`; }
  else { const c = $('lbCd'); if (c) c.textContent = cd; }
  const lq = $('lbLq'); if (lq) { const t = on && okc ? liqLine() : ''; if (lq.textContent !== t) lq.textContent = t; lq.hidden = !t; }
}
// Đồng hồ mỗi giây: đếm ngược nến 4H; nến vừa đóng thì tải và quét lại để tín hiệu tính trên nến đã đóng; kiểm tra bản tin sáng mỗi phút
function liveSec() {
  if (document.hidden) return;
  liveBar();
  const nw = Date.now();
  if (nw - (LIVE.macT || 0) >= 30e3) { LIVE.macT = nw; if (view === 'ideas') renderMacBar(); }
  if (nw - liqMarkT >= 10e3 && LIVE.feed && LIVE.feed.on && liqWanted()) { liqMarkT = nw; const fs = LIVE.feed.state().fut; if (fs.st === 'open' && fs.xs) Q.liqMark(LIQ, nw); if (nw - liqSaveT > 120e3) liqSave(); }
  if (!D.live) return;
  const now = Date.now(), H4 = 4 * 3600e3;
  if (!LIVE.t4) LIVE.t4 = Q.nextClose(H4, now);
  if (now >= LIVE.t4 + 20e3) { LIVE.t4 = Q.nextClose(H4, now); if (!D.loading && !D.scanning) { D.lastScan = 0; load(); } }
  if (++LIVE.sec % 60 === 0) digestCheck();
}

/* ---------- Hồ sơ khối lượng ---------- */
function vpFor(id, tf = '4h') { const t = D.analysis[id]?.tfs[tf]; if (!t) return null; if (t._vp === undefined) t._vp = Q.volProfile(t.k, 120, 40); return t._vp; }
function vpHist(k) { const sc = S.score; if (!sc?.res?.vpN || !!sc.sim !== !D.live) return null; const x = sc.res[k]; return x && x.n >= 25 ? x : null; }
function vpLine(g) {
  const vp = vpFor(g.id); if (!vp) return '';
  const r = Q.vpRel(vp, g.plan, g.L), L = g.L;
  let s = `<span class="k">Hồ sơ khối lượng 20 ngày</span> giá được mua bán nhiều nhất (POC) <b>${fmtP(vp.poc)}</b>, 70% khối lượng nằm trong ${fmtZ(vp.vaLo, vp.vaHi)}.`;
  if (r && g.level >= 1) {
    const h = vpHist(r.sup ? 'vpSup' : 'vpNoSup');
    s += r.sup ? ` Vùng vào ${L ? 'Long' : 'Short'} có vùng giao dịch dày ${L ? 'đỡ ở phía dưới' : 'chặn ở phía trên'}: điểm cắt lỗ được che chắn tốt hơn.` : ' Phía sau vùng vào không có vùng giao dịch dày: nếu giá đi ngược, dễ chạm cắt lỗ nhanh.';
    if (h) s += ` Lệnh quá khứ ${r.sup ? 'có' : 'không có'} lực đỡ như vậy: trung bình <b class="${cls(h.avgR)}">${fmtR(h.avgR)}</b> mỗi lệnh (${h.n} lệnh).`;
    if (r.obs != null) s += ` <b class="warn">Có vùng giao dịch dày ở ${fmtP(r.obs)} nằm trước chốt lời 1</b>: giá dễ chững lại ở đó, cân nhắc chốt bớt sớm.`;
    if (r.thin) s += ' Cắt lỗ nằm trong vùng giao dịch mỏng: giá có thể trượt qua rất nhanh.';
  }
  return s;
}
// Vẽ hồ sơ khối lượng của đoạn đang xem lên biểu đồ: cột ngang sát mép phải, POC màu vàng, vùng giá trị 70% màu xanh
function drawVP(g, k, y, lo, hi, x1) {
  const vp = Q.volProfile(k, k.length, 40); if (!vp) return;
  const vmx = Math.max(...vp.vol), wMax = x1 * 0.22;
  for (let i = 0; i < vp.bins; i++) {
    const pLo = vp.lo + i * vp.st, pHi = pLo + vp.st; if (pHi < lo || pLo > hi) continue;
    const y0 = y(pHi), hh = Math.max(1, y(pLo) - y0 - 1), w = vp.vol[i] / vmx * wMax;
    g.fillStyle = i === vp.pocI ? 'rgba(255,209,102,.45)' : pLo >= vp.vaLo - vp.st * 0.01 && pHi <= vp.vaHi + vp.st * 0.01 ? 'rgba(79,141,255,.2)' : 'rgba(141,155,171,.14)';
    g.fillRect(x1 - w, y0, w, hh);
  }
  g.setLineDash([2, 4]); g.strokeStyle = cvc('--cv-pocl', 'rgba(255,209,102,.75)'); g.lineWidth = 1; g.beginPath(); g.moveTo(0, y(vp.poc)); g.lineTo(x1, y(vp.poc)); g.stroke(); g.setLineDash([]);
  g.fillStyle = cvc('--cv-poc', '#ffd166'); g.fillText('POC', x1 - 30, y(vp.poc) - 4);
}
function liqChartLine(id) {
  const m = D.live ? lqOf(id) : null; if (!m || (!m.up.length && !m.dn.length)) return '';
  return '<div><span class="k">Vùng thanh lý ước tính</span> (cột màu cam ở mép trái biểu đồ): càng dài là càng nhiều lệnh dùng đòn bẩy sẽ bị thanh lý nếu giá chạm mức đó. Đây là ước tính từ hợp đồng mở, không phải số liệu chính xác.</div>';
}
function vpChartLine(id, tf) {
  const t = D.analysis[id]?.tfs[tf]; if (!t) return '';
  const vp = Q.volProfile(t.k.slice(-chartN), chartN, 40); if (!vp) return '';
  return `<div><span class="k">Hồ sơ khối lượng</span> (cột ngang bên phải biểu đồ): giá được mua bán nhiều nhất trong đoạn đang xem (POC, vàng) <b>${fmtP(vp.poc)}</b>; 70% khối lượng (xanh) nằm trong ${fmtZ(vp.vaLo, vp.vaHi)}. Vùng giao dịch dày hay làm giá dừng lại, vùng mỏng thì giá đi qua nhanh.</div>`;
}
function vpScoreHTML(R, line) {
  if (!R.vpN) return '';
  const notes = [];
  if (R.vpSup.n >= 20 && R.vpNoSup.n >= 20) notes.push(R.vpSup.avgR > R.vpNoSup.avgR + 0.05 ? `Lệnh có vùng giao dịch dày đỡ phía sau điểm vào tốt hơn (${fmtR(R.vpSup.avgR)} so với ${fmtR(R.vpNoSup.avgR)} mỗi lệnh).` : R.vpNoSup.avgR > R.vpSup.avgR + 0.05 ? `Trong giai đoạn này, lệnh không có vùng giao dịch dày phía sau lại tốt hơn (${fmtR(R.vpNoSup.avgR)} so với ${fmtR(R.vpSup.avgR)}).` : 'Có hay không có vùng giao dịch dày phía sau điểm vào chưa tạo khác biệt rõ.');
  if (R.vpObs.n >= 20 && R.vpClear.n >= 20) notes.push(R.vpClear.avgR > R.vpObs.avgR + 0.05 ? `Lệnh có đường tới chốt lời 1 thông thoáng tốt hơn lệnh bị vùng giao dịch dày chắn trước (${fmtR(R.vpClear.avgR)} so với ${fmtR(R.vpObs.avgR)}).` : R.vpObs.avgR > R.vpClear.avgR + 0.05 ? `Vùng giao dịch dày chắn trước chốt lời 1 chưa làm kết quả xấu đi trong giai đoạn này (${fmtR(R.vpObs.avgR)} so với ${fmtR(R.vpClear.avgR)}).` : 'Vùng giao dịch dày trước chốt lời 1 chưa tạo khác biệt rõ.');
  return `<h4 style="margin:12px 0 4px">Theo hồ sơ khối lượng</h4>
    <p class="small" style="margin:0 0 6px">Hồ sơ khối lượng 20 ngày (120 nến 4H) lúc vào lệnh. Vùng giao dịch dày là nơi nhiều người đã mua bán, giá hay dừng lại ở đó.</p>
    <div class="scroll"><table class="sctab vptab"><thead><tr><th>Nhóm lệnh</th><th>Số lệnh</th><th>Thắng</th><th>TB mỗi lệnh</th></tr></thead><tbody>
      ${line('Có vùng giao dịch dày đỡ phía sau điểm vào', R.vpSup)}${line('Không có vùng dày phía sau', R.vpNoSup)}${line('Vùng giao dịch dày chắn trước chốt lời 1', R.vpObs)}${line('Đường tới chốt lời 1 thông thoáng', R.vpClear)}${line('Cắt lỗ nằm trong vùng giao dịch mỏng', R.vpThin)}
    </tbody></table></div>${notes.length ? `<p class="small" style="margin:6px 0 0">${notes.join(' ')}</p>` : ''}`;
}

/* ---------- Cách thoát lệnh: so sánh trong bảng điểm, cắt lỗ trượt cho giao dịch thử và nhật ký ---------- */
const trailMul = () => S.score && !!S.score.sim === !D.live ? Q.trailM(S.score.res?.exits) : 3;
const rDec = (v, d = 2) => v.toFixed(d).replace('.', ',');
const XSHORT = { tp1: 'Thoát hết ở chốt lời 1 (cách đang chấm)', half: 'Chốt 1/2, còn lại ở chốt lời 2', tr2: 'Chốt 1/2, còn lại cắt lỗ trượt 2 ATR', tr3: 'Chốt 1/2, còn lại cắt lỗ trượt 3 ATR', all3: 'Không chốt lời, chỉ cắt lỗ trượt 3 ATR' };
function exitScoreHTML(R) {
  const E = R.exits;
  if (!E || !E.tp1 || !E.tp1.n) return R.all.n ? '<p class="small mute">Lần chấm này chưa có phần so sánh cách thoát lệnh: bấm “Chấm điểm lại”.</p>' : '';
  const best = Q.exitBest(E), kb = Q.exitBest(E, Q.STOP_K.map(v => 'k' + v)), mx = R.mx || {};
  const c = x => `<td>${x.n ? pct(x.rate) : '—'}</td><td class="${cls(x.avgR)}"><b>${fmtR(x.avgR)}</b></td><td class="${cls(x.a1)}">${fmtR(x.a1)}</td><td class="${cls(x.a2)}">${fmtR(x.a2)}</td>`;
  const rows = Object.keys(Q.EXITS).map(k => `<tr${k === best ? ' class="best"' : ''}><td>${k === best ? '★ ' : ''}${XSHORT[k]}</td>${c(E[k])}</tr>`).join('');
  const krows = Q.STOP_K.map(v => `<tr${'k' + v === kb ? ' class="best"' : ''}><td>${'k' + v === kb ? '★ ' : ''}Cắt lỗ ${v < 1 ? 'gần' : 'xa'} hơn (×${String(v).replace('.', ',')})</td>${c(E['k' + v])}</tr>`).join('');
  const trailBest = best === 'tr2' || best === 'tr3' || best === 'all3';
  const v1 = best ? ['okbox', `Trong giai đoạn này, “${Q.EXITS[best]}” tốt hơn rõ rệt so với thoát hết ở chốt lời 1 (${fmtR(E[best].avgR)} so với ${fmtR(E.tp1.avgR)} mỗi lệnh), ở cả nửa đầu lẫn nửa sau giai đoạn.${trailBest ? ' Khi giao dịch thử, chọn “Cắt lỗ trượt theo ATR” ở ô Phần còn lại sau chốt lời 1.' : best === 'half' ? ' Đây là cách giao dịch thử đang dùng khi có chốt lời 2.' : ''}`]
    : ['warnbox', `Chưa có cách thoát nào tốt hơn rõ rệt so với thoát hết ở chốt lời 1 (${fmtR(E.tp1.avgR)} mỗi lệnh) ở cả hai nửa giai đoạn, nên cứ giữ cách đơn giản.`];
  const ks = kb ? `Cắt lỗ ${+kb.slice(1) < 1 ? 'gần' : 'xa'} hơn (${kb.slice(1).replace('.', ',')} lần khoảng hiện tại) cho kết quả tốt hơn ở cả hai nửa giai đoạn (${fmtR(E[kb].avgR)} mỗi lệnh với cùng số tiền rủi ro).` : 'Khoảng cắt lỗ hiện tại hợp lý: đặt gần hơn hay xa hơn đều không tốt hơn rõ rệt.';
  const mae = mx.nW >= 20 && mx.mae80 != null ? ` 8 trên 10 lệnh thắng chưa từng đi ngược quá <b>${rDec(mx.mae80)}R</b> trước khi chạm chốt lời (một nửa chưa quá ${rDec(mx.mae50)}R).` : '';
  const mfe = mx.nL >= 20 ? ` ${pct(mx.l05)} lệnh thua từng có lãi tới 0.5R rồi mới quay đầu chạm cắt lỗ${mx.l05 >= 0.3 ? ': chốt bớt hoặc dời cắt lỗ về hòa vốn sớm có thể giữ lại một phần.' : '.'}` : '';
  return `<h4 style="margin:12px 0 4px">Cách thoát lệnh nào tốt nhất?</h4>
    <p class="small" style="margin:0 0 6px">Cùng các lệnh ở trên (${nVi(R.exN)} lệnh đủ dữ liệu), chỉ đổi cách thoát. Cắt lỗ trượt: giá tốt nhất từ lúc vào trừ (Long) hoặc cộng (Short) 2 hay 3 lần ATR (mức dao động trung bình của một nến 4H), chỉ dời theo hướng có lợi, giữ tối đa 10 ngày. Cột nửa đầu, nửa sau: kết quả trong từng nửa giai đoạn; cách tốt thật phải tốt ở cả hai.</p>
    <div class="${v1[0]}">${v1[1]}</div>
    <div class="scroll"><table class="sctab xtab"><thead><tr><th>Cách thoát</th><th>Thắng</th><th>TB mỗi lệnh</th><th>Nửa đầu</th><th>Nửa sau</th></tr></thead><tbody>${rows}${krows}</tbody></table></div>
    <p class="small mute" style="margin:4px 0 0">Chốt 1/2: chốt một nửa ở chốt lời 1 rồi dời cắt lỗ về giá vào, phần còn lại không thể lỗ. Chốt lời 2 là cách giao dịch thử đang dùng. Ba dòng cuối vẫn thoát hết ở chốt lời 1, chỉ đặt cắt lỗ gần hơn hay xa hơn so với khoảng hiện tại (×0.6 là bằng 6 phần 10 khoảng đó).</p>
    <p class="small" style="margin:6px 0 0">${ks}${mae}${mfe}</p>`;
}
// Lệnh thật đang có lãi trong nhật ký: gợi ý dời cắt lỗ theo kiểu chandelier (giá tốt nhất từ lúc vào ∓ m·ATR khung 4H)
function jTrail(e, px) {
  const L = e.dir === 'long', ent = +e.entry, sl = +e.sl || 0;
  if (!(px > 0) || !(ent > 0) || (L ? px <= ent : px >= ent)) return '';
  const a4 = D.analysis[e.coin]?.tfs['4h'], A = a4 ? a4.A[a4.A.length - 1] : 0, k1 = D.candles[e.coin + '1h'];
  if (!(A > 0) || !k1) return '';
  const since = e.date ? new Date(e.date + 'T00:00').getTime() : 0, m = trailMul(), ch = Q.chandelier(k1, since, L, A, m);
  if (!ch || (sl && !(L ? ch.stop > sl * 1.0005 : ch.stop < sl * 0.9995)) || (L ? ch.stop >= px : ch.stop <= px)) return '';
  return `<div class="small up">💡 Gợi ý cắt lỗ trượt: dời cắt lỗ ${L ? 'lên' : 'xuống'} <b>${fmtP(ch.stop)}</b> (giá ${L ? 'cao' : 'thấp'} nhất từ lúc vào ${fmtP(ch.best)} ${L ? '−' : '+'} ${m} ATR)${(L ? ch.stop >= ent : ch.stop <= ent) ? ': nếu giá quay đầu, lệnh này vẫn có lãi' : ': nếu giá quay đầu, lỗ ít hơn'}.</div>`;
}

/* ---------- Cảnh báo từ Binance: sắp hủy niêm yết, nhãn theo dõi (Monitoring), dự án mới (Seed) ---------- */
// Lấy thẳng từ binance.com khi dùng giá thật, lưu trên máy 6 giờ. Mã sắp hủy niêm yết: đèn đỏ; bị gắn nhãn theo dõi: không bao giờ đèn xanh.
const FLAGS_K = 'qo.flags.v1';
let FLAGS = (() => { try { const x = JSON.parse(localStorage.getItem(FLAGS_K) || 'null'); return x && x.t ? x : null; } catch { return null; } })();
let flagSets = null, flagsBusy = false, flagsErr = 0;
function flagIdx() { if (!FLAGS) return null; if (!flagSets || flagSets.t !== FLAGS.t) flagSets = { t: FLAGS.t, mon: new Set(FLAGS.mon || []), seed: new Set(FLAGS.seed || []) }; return flagSets; }
async function loadFlags() {
  if (!D.live || flagsBusy || Date.now() - flagsErr < 30 * 60e3) return;
  if (FLAGS && FLAGS.ok && FLAGS.ok.tags && FLAGS.ok.delist && Date.now() - FLAGS.t < 6 * 3600e3) return;
  flagsBusy = true;
  try {
    const f = await Q.fetchFlags();
    if (!f.ok.tags && !f.ok.delist) { flagsErr = Date.now(); return; }
    if (!f.ok.tags && FLAGS) { f.mon = FLAGS.mon || []; f.seed = FLAGS.seed || []; }   // nguồn nào lỗi thì giữ dữ liệu cũ của nguồn đó
    if (!f.ok.delist && FLAGS) f.delist = FLAGS.delist || {};
    if (!f.ok.tags || !f.ok.delist) flagsErr = Date.now();
    FLAGS = f; try { localStorage.setItem(FLAGS_K, JSON.stringify(f)); } catch {}
    flagAlerts(); if (view === 'ideas') renderIdeas();
  } catch { flagsErr = Date.now(); } finally { flagsBusy = false; }
}
// { del: ngày hủy niêm yết Spot, delF: ngày ngừng hợp đồng Futures, mon, seed } của một mã; null nếu không có gì
function flagOf(id) {
  if (!D.live) return null;
  const fi = flagIdx(), now = Date.now(), out = {};
  const sd = FLAGS && FLAGS.delist && FLAGS.delist[id];
  if (sd && sd.at > now - 2 * 864e5) out.del = sd.at;
  const pb = Q.perpOf(id), fd = pb && Q.futDelist()[pb];
  if (fd && fd > now - 864e5) out.delF = fd;
  if (fi && fi.mon.has(id)) out.mon = true;
  if (fi && fi.seed.has(id)) out.seed = true;
  return out.del || out.delF || out.mon || out.seed ? out : null;
}
const flagBad = id => { const f = flagOf(id); return !!(f && (f.del || f.mon || (f.delF && isFut(id)))); };
function flagTag(id) {
  const f = flagOf(id); if (!f) return '';
  const past = t => t <= Date.now();
  if (f.del) return `<em class="flg del" title="Binance ${past(f.del) ? 'đã hủy' : 'sẽ hủy'} niêm yết ${esc(id)} ngày ${fmtDay(f.del, 1)}">⛔ Hủy niêm yết ${fmtDay(f.del)}</em>`;
  if (f.delF && isFut(id)) return `<em class="flg del" title="Hợp đồng Futures ${esc(id)} ngừng giao dịch ngày ${fmtDay(f.delF, 1)}">⛔ Ngừng ${fmtDay(f.delF)}</em>`;
  if (f.mon) return '<em class="flg mon" title="Binance đang gắn nhãn theo dõi (Monitoring): mã có thể bị hủy niêm yết">⚠ Bị theo dõi</em>';
  return '';
}
function flagBox(id) {
  const f = flagOf(id); if (!f) return '';
  const out = [], sid = esc(id);
  if (f.del) out.push(`<div class="badbox">⛔ <b>Binance ${f.del > Date.now() ? 'sẽ hủy niêm yết' : 'đã hủy niêm yết'} ${sid} trên Spot vào ngày ${fmtDay(f.del, 1)}</b> (theo thông báo chính thức). Trước ngày này giá thường giảm mạnh và ngày càng khó bán. Không nên mở lệnh mới; nếu đang giữ, nên bán hoặc rút về ví trước ngày đó.</div>`);
  if (f.delF) out.push(`<div class="${isFut(id) ? 'badbox' : 'warnbox'}">⛔ Hợp đồng Futures ${esc(Q.perpOf(id) || id)}USDT ngừng giao dịch lúc ${fmtT(f.delF)}. Lệnh Futures còn mở lúc đó sẽ bị Binance tự đóng theo giá thanh toán.${isFut(id) ? '' : ' Mua bán trên Spot không bị ảnh hưởng.'}</div>`);
  if (f.mon) out.push(`<div class="warnbox">⚠ <b>Binance đang gắn nhãn theo dõi (Monitoring)</b> cho ${sid}: dự án có rủi ro cao hơn hẳn và có thể bị hủy niêm yết sau các đợt rà soát. App không bật đèn xanh cho mã này.</div>`);
  if (f.seed && !f.del && !f.mon) out.push(`<p class="small mute" style="margin:0">🌱 Binance xếp ${sid} vào nhóm dự án mới (Seed Tag): giá thường biến động mạnh hơn, rủi ro cao hơn coin lâu năm.</p>`);
  return out.join('');
}
// Báo một lần khi mã bạn đang theo dõi hoặc đang có lệnh bị Binance thông báo hủy niêm yết hoặc gắn nhãn theo dõi
function flagAlerts() {
  if (!D.live || !FLAGS) return;
  const own = new Set([...pLive().map(p => p.id), ...jOpen().map(e => e.coin)]), now = Date.now();
  for (const id of new Set([...S.watch, ...own])) {
    const f = flagOf(id); if (!f) continue;
    const who = own.has(id) ? 'đang có lệnh' : 'đang theo dõi';
    if (f.del && f.del > now) notify(`del-${id}-${f.del}`, `⛔ Binance sẽ hủy niêm yết ${id} trên Spot ngày ${fmtDay(f.del, 1)}. Bạn ${who} mã này: nên xem lại ngay, giá thường giảm mạnh trước ngày hủy.`, 24 * 60);
    if (f.delF && f.delF > now && (isFut(id) || own.has(id))) notify(`delf-${id}-${f.delF}`, `⛔ Hợp đồng Futures ${Q.perpOf(id) || id}USDT ngừng giao dịch lúc ${fmtT(f.delF)}. Bạn ${who} mã này: lệnh Futures còn mở lúc đó sẽ bị tự đóng.`, 24 * 60);
    if (f.mon) notify(`mon-${id}`, `⚠ Binance đang gắn nhãn theo dõi (Monitoring) cho ${id}: mã có thể bị hủy niêm yết. Bạn ${who} mã này.`, 24 * 30);
  }
}

/* ---------- Lịch tin vĩ mô Mỹ (FOMC, CPI, NFP) ---------- */
const fmtWhen = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${WD[d.getDay()].toLowerCase()} ${d.getDate()}/${d.getMonth() + 1}`; };
const fmtLeft = ms => ms <= 0 ? 'vừa công bố' : ms < 3600e3 ? `còn ${Math.max(1, Math.ceil(ms / 60e3))} phút` : `còn ${Math.floor(ms / 3600e3)} giờ ${Math.floor(ms % 3600e3 / 60e3)} phút`;
const newsSoon = () => { const ev = Q.macroNear(Date.now(), 24, 2); return ev.length ? ev : null; };
// Bảng điểm cho thấy lệnh mở trong 24 giờ trước tin kém hơn ngày thường (đủ mẫu)
function macWorse() { const sc = S.score, R = sc && sc.res; return !!(R && !!sc.sim === !D.live && R.macIn && R.macOut && R.macIn.n >= 30 && R.macOut.n >= 30 && R.macIn.avgR < R.macOut.avgR - 0.05); }
function newsLt() { if (!macWorse()) return null; const ev = Q.macroNear(Date.now(), 24, 0); return ev.length ? ev[0] : null; }
function renderMacBar() {
  const el = $('macBar'); if (!el) return;
  const now = Date.now(), ev = Q.macroNext(now, 48); el.hidden = !ev.length;
  if (!ev.length) return;
  el.innerHTML = `<span class="k">📅 Tin vĩ mô Mỹ</span> ${ev.map(e => `<b>${esc(e.name)}</b> lúc ${fmtWhen(e.t)}${e.tent ? ' (lịch dự kiến)' : ''} <span class="mute">(${fmtLeft(e.t - now)})</span>`).join('; ')}. Quanh giờ công bố giá crypto thường giật mạnh cả hai chiều: nên vào lệnh nhỏ hơn, tránh đòn bẩy cao hoặc chờ sau tin 1–2 giờ.${macWorse() ? ' <b class="warn">Bảng điểm cho thấy lệnh mở sát giờ tin kém hơn ngày thường.</b>' : ''}`;
}
function macBox() {
  const ev = newsSoon(); if (!ev) return '';
  const now = Date.now();
  return `<div class="warnbox">📅 ${ev.map(e => `<b>${esc(e.name)}</b> ${e.t > now ? 'lúc' : 'vừa ra lúc'} ${fmtWhen(e.t)} <span class="mute">(${fmtLeft(e.t - now)})</span>`).join('; ')}: giá dễ giật mạnh, có thể quét qua cắt lỗ rồi mới chạy đúng hướng. Nên vào lệnh nhỏ hơn hoặc chờ sau tin.</div>`;
}
// Cảnh báo chữ cho hộp giao dịch thử và máy tính khối lượng
function riskWarns(id, L) {
  const w = [], f = flagOf(id), now = Date.now();
  if (f && f.del) w.push(`Binance ${f.del > now ? 'sắp hủy' : 'đã hủy'} niêm yết ${id} trên Spot (ngày ${fmtDay(f.del, 1)}): không nên mở lệnh mới.`);
  if (f && f.delF && (isFut(id) || !L)) w.push(`Hợp đồng Futures của ${id} ngừng giao dịch lúc ${fmtT(f.delF)}: lệnh còn mở lúc đó sẽ bị tự đóng.`);
  if (f && f.mon) w.push(`Binance đang gắn nhãn theo dõi ${id} (có thể bị hủy niêm yết): rủi ro cao hơn bình thường.`);
  const ev = newsSoon(); if (ev) w.push(`Sắp có tin ${ev.map(e => e.short).join(', ')} của Mỹ (${ev.map(e => fmtWhen(e.t)).join('; ')}): giá dễ giật mạnh, nên giảm khối lượng hoặc chờ sau tin.`);
  const em = Q.trend4h(D.analysis[id]?.tfs['4h']);
  if (em !== (L ? 1 : -1)) w.push(em === 0 ? `Xu hướng 4 giờ của ${id} chưa rõ: lệnh ${L ? 'Long' : 'Short'} lúc này thường thua sau phí (đo 9 tháng trên 60 coin), app không gắn nhãn tín hiệu.` : `${id} đang ở xu hướng ${L ? 'giảm' : 'tăng'} trên khung 4 giờ: lệnh ${L ? 'Long' : 'Short'} ngược xu hướng thường thua sau phí (đo 9 tháng trên 60 coin), app không gắn nhãn tín hiệu.`);
  else if (!L && Q.trendGate(D.analysis[id], false) === 'stretch') w.push(`Giá ${id} đã thấp hơn đường EMA20 khung 4 giờ ${(-D.analysis[id].tfs['4h'].ext).toFixed(1)} lần ATR: lệnh Short khi giá đã rơi xa như vậy thường thua sau phí (đo 4 tháng trên 513 coin), app không gắn nhãn tín hiệu.`);
  return w;
}

/* ---------- Thanh lý trên Binance Futures ---------- */
// Thanh lý thật: luồng !forceOrder@arr khi app mở (ghi theo ô 5 phút, giữ 24 giờ trên máy). Vùng thanh lý: ước tính từ hợp đồng mở.
const LIQ_K = 'qo.liq.v1';
let LIQ = (() => { try { const x = JSON.parse(localStorage.getItem(LIQ_K) || 'null'); return x && x.v === 1 && x.g ? Q.liqPrune(x) : Q.liqNew(); } catch { return Q.liqNew(); } })();
let liqSaveT = Date.now(), liqMarkT = 0;
const liqWanted = () => S.settings.liqOn !== false;
const futSym = id => { const b = Q.perpOf(id); return b ? b + 'USDT' : null; };
function liqSave() {
  try { const keep = [...new Set([...S.watch, ...pLive().map(p => p.id), ...jOpen().map(e => e.coin), selCoin])].map(futSym).filter(Boolean); Q.liqPrune(LIQ, Date.now(), 150, keep); localStorage.setItem(LIQ_K, JSON.stringify(LIQ)); } catch {}
  liqSaveT = Date.now();
}
function onLiq(o) { if (Q.liqAdd(LIQ, o)) Q.liqMark(LIQ); if (Date.now() - liqSaveT > 120e3) liqSave(); }
const fmtUsd = v => v > 0 ? '$' + fmtBig(v) : '$0';
const covTxt = c => { const m = Math.round(c * 24 * 60); return m >= 120 ? `${Math.round(m / 60)} giờ` : `${m} phút`; };
function liqLine() {
  if (!liqWanted() || !LIVE.feed || !LIVE.feed.on) return '';
  const now = Date.now(), h = Q.liqSum(LIQ, now, 1);
  if (h.cov === 0 && !h.L && !h.S) return 'Đang chờ dữ liệu thanh lý…';
  return `Thanh lý toàn sàn 1 giờ: Long ${fmtUsd(h.L)} · Short ${fmtUsd(h.S)}${h.cov < 0.9 ? ` (đã ghi ${Math.round(h.cov * 60)} phút)` : ''}`;
}
// Hợp đồng mở 4 giờ của từng mã (tải khi mở chi tiết hoặc biểu đồ, giữ 30 phút) → vùng thanh lý ước tính
const OI4 = {};
function oiLoad(id) {
  if (!D.live || !futSym(id)) return;
  const z = OI4[id];
  if (z && (z.busy || Date.now() - z.t < (z.err ? 5 : 30) * 60e3)) return;
  OI4[id] = { t: Date.now(), busy: true };
  Q.fetchOI4h(id).then(oi => { OI4[id] = { t: Date.now(), oi }; }).catch(() => { OI4[id] = { t: Date.now(), err: true }; }).finally(() => {
    for (const el of document.querySelectorAll(`[data-lq="${CSS.escape(id)}"]`)) el.innerHTML = liqInner(id);
    if (selCoin === id) { if (view === 'market') renderChart(); if (view === 'peak') renderPeak(); }
  });
}
function lqOf(id) {
  if (!D.live) return null;
  const z = OI4[id]; if (!z) { oiLoad(id); return null; }
  if (!z.oi) return null;
  const t = D.analysis[id] && D.analysis[id].tfs['4h'], p = price(id);
  if (!t || !t.k || !(p > 0)) return null;
  if (!z.m || z.mk !== t.k.length + ':' + t.k[t.k.length - 1].t || Math.abs(p / z.mp - 1) > 0.005) { z.m = Q.liqMap(t.k, z.oi, p); z.mk = t.k.length + ':' + t.k[t.k.length - 1].t; z.mp = p; }
  return z.m;
}
function liqInner(id) {
  const sym = futSym(id), now = Date.now(), parts = [];
  if (liqWanted()) {
    const a = Q.liqSum(LIQ, now, 1, sym), b = Q.liqSum(LIQ, now, 24, sym);
    parts.push(`<div><span class="k">Thanh lý thật (Binance Futures)</span> 1 giờ: Long ${fmtUsd(a.L)} · Short ${fmtUsd(a.S)}; 24 giờ: Long ${fmtUsd(b.L)} · Short ${fmtUsd(b.S)}${b.cov < 0.95 ? ` <span class="mute">(app chỉ ghi khi đang mở: đã ghi ${covTxt(b.cov)} trong 24 giờ qua)</span>` : ''}.</div>`);
  }
  const z = OI4[id], m = lqOf(id);
  if (!z || z.busy) parts.push('<div class="mute">Đang ước tính vùng thanh lý…</div>');
  else if (z.err) parts.push('<div class="mute">Chưa tải được hợp đồng mở để ước tính vùng thanh lý, app sẽ thử lại sau.</div>');
  else if (!m || (!m.up.length && !m.dn.length)) parts.push('<div class="mute">Chưa đủ dữ liệu hợp đồng mở để ước tính vùng thanh lý.</div>');
  else {
    const side = (a, up) => a.slice().sort((x, y) => Math.abs(x.pct) - Math.abs(y.pct)).slice(0, 2).map(c => `<b class="${up ? 'up' : 'dn'}">${fmtP(c.p)}</b> (${fmtPct(c.pct)}, khoảng ${fmtUsd(c.usd)})`).join(' và ');
    parts.push(`<div><span class="k">Vùng thanh lý ước tính</span> ${m.up.length ? `phía trên, Short bị thanh lý nhiều quanh ${side(m.up, 1)}` : 'phía trên chưa có vùng đáng kể'}; ${m.dn.length ? `phía dưới, Long bị thanh lý nhiều quanh ${side(m.dn, 0)}` : 'phía dưới chưa có vùng đáng kể'}.</div>
      <div class="mute">Giá hay bị hút về vùng có nhiều lệnh sắp bị thanh lý rồi đảo chiều. Trên biểu đồ, đó là các cột màu cam ở mép trái. Đây là ước tính từ hợp đồng mở 30 ngày và các mức đòn bẩy phổ biến, không phải số liệu chính xác của Binance.</div>`);
  }
  return parts.join('');
}
function liqBox(g) { return D.live && futSym(g.id) ? `<div class="lqbox small" data-lq="${esc(g.id)}">${liqInner(g.id)}</div>` : ''; }

/* ---------- Bản 21.20: ô 🔎 Bơm, xả và lệnh lớn trên sàn (chỉ để xem, chưa kiểm chứng) ---------- */
// Chỉ tải khi người dùng bấm nút; sau đó tự làm mới mỗi phút khi ô đang hiện trên màn hình. Binance báo 418/429 thì ghi giờ vào qo.upstop.v1
// (dùng chung với bảng 📈/📉 từ 5%) và mọi ô dừng gọi 5 phút.
const PDC = {};
const pdStopLeft = () => { let t = 0; try { t = +localStorage.getItem('qo.upstop.v1') || 0; } catch {} return Math.max(0, t + Q.PD.STOP - Date.now()); };
const pdX = v => isFinite(v) ? (v >= 10 ? v.toFixed(0) : v.toFixed(1)) : '—';
const pdP = v => isFinite(v) ? Math.round(v * 100) + '%' : '—';
const pdMv = v => isFinite(v) ? fmtPct(v * 100) : '—';
const pdT = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const pdDur = ms => { const s = Math.max(1, Math.round(ms / 1000)); return s < 60 ? `${s} giây` : s < 3600 ? `${Math.floor(s / 60)} phút${s % 60 ? ` ${s % 60} giây` : ''}` : `${Math.floor(s / 3600)} giờ${Math.floor(s % 3600 / 60) ? ` ${Math.floor(s % 3600 / 60)} phút` : ''}`; };
const PD_NOTE = 'Chưa kiểm chứng: app chưa đo các dấu hiệu này có giúp thắng nhiều hơn hay không, nên chúng không đổi tín hiệu, điểm hay màu đèn. Không phải lời khuyên đầu tư.';
function pdBox(id) { return `<div class="pdbox small" data-pd="${esc(id)}">${pdInner(id)}</div>`; }
function pdVerdictHtml(k, v) {
  if (!k) return 'Chưa đủ nến 5 phút để tính (mã mới niêm yết hoặc Binance chưa trả nến).';
  const tail = `khối lượng 1 giờ qua gấp ${pdX(k.spike1h)} lần bình thường`;
  if (v === 'pump') return `🚀 <b class="up">Giống một đợt bơm</b>: ${tail}, ${pdP(k.buy1h)} là lệnh mua chủ động, giá ${pdMv(k.pc1h)} trong 1 giờ.`;
  if (v === 'dump') return `💥 <b class="dn">Giống một đợt xả</b>: ${tail}, ${pdP(1 - k.buy1h)} là lệnh bán chủ động, giá ${pdMv(k.pc1h)} trong 1 giờ.`;
  if (v === 'spike') return `⚡ <b class="warn">Khối lượng tăng vọt</b>: ${tail}, nhưng chưa nghiêng rõ về mua hay bán (mua chủ động ${pdP(k.buy1h)}, giá ${pdMv(k.pc1h)}).`;
  return `Chưa thấy dấu hiệu bơm hay xả rõ trong 1 giờ qua: ${tail}, mua chủ động ${pdP(k.buy1h)}, giá ${pdMv(k.pc1h)}.`;
}
function pdInner(id) {
  const c = PDC[id], left = pdStopLeft(), btn = t => `<button type="button" class="sm" data-act="pd">${t}</button>`;
  const head = '<b>🔎 Bơm, xả và lệnh lớn trên sàn</b>';
  if (!D.live) return `${head} <span class="mute">cần dữ liệu thật từ Binance (app đang dùng dữ liệu giả lập).</span>`;
  const stopMsg = left > 0 ? `<p class="warn">Binance đang giới hạn số lượt gọi. App sẽ thử lại sau khoảng ${Math.max(1, Math.ceil(left / 60000))} phút.</p>` : '';
  if (!c || (!c.r && c.st !== 'busy')) {
    const err = c && c.err ? `<p class="dn">Chưa tải được số liệu (${esc(c.err)}).</p>` : '';
    return `${head}<p class="mute">Khối lượng đột biến, mua/bán chủ động, cỡ lệnh, lệnh lớn vừa khớp, sổ lệnh và hợp đồng mở của ${esc(id)}, lấy trực tiếp từ Binance. Chưa kiểm chứng, chỉ để xem.</p>${err}${stopMsg}${left > 0 ? '' : btn(c && c.err ? 'Thử lại' : '🔎 Xem dấu hiệu bơm, xả và lệnh lớn')}`;
  }
  if (!c.r) return `${head}<p class="mute">Đang tải số liệu từ Binance…</p>`;
  const r = c.r, k = r.k, tr = r.tr, bk = r.bk, oi = r.oi, rows = [];
  if (k) {
    rows.push(`<span class="k">Khối lượng</span> 5 phút gần nhất ${fmtUsd(k.q5)} (gấp ${pdX(k.spike5)} lần bình thường), 1 giờ ${fmtUsd(k.q1h)} (gấp ${pdX(k.spike1h)} lần)`);
    rows.push(`<span class="k">Mua chủ động</span> 15 phút ${pdP(k.buy15)} · 1 giờ ${pdP(k.buy1h)} · 24 giờ ${pdP(k.buy24)} <span class="mute">(trên 50%: bên mua sốt ruột hơn bên bán)</span>`);
    rows.push(`<span class="k">Cỡ lệnh trung bình</span> 1 giờ ${fmtUsd(k.size1h)} mỗi lần khớp, gấp ${pdX(k.size1h / k.size24)} lần mức 24 giờ (${fmtUsd(k.size24)}) <span class="mute">(cao hẳn thường là có người đặt lệnh lớn)</span>`);
  }
  if (tr) {
    const mn = fmtUsd(tr.min);
    rows.push(`<span class="k">Lệnh lớn</span> ${tr.buy.n + tr.sell.n ? `từ ${mn} trong ${pdDur(tr.span)} gần nhất (${tr.trades.toLocaleString('en-US')} lần khớp): mua ${tr.buy.n} lệnh, ${fmtUsd(tr.buy.v)}; bán ${tr.sell.n} lệnh, ${fmtUsd(tr.sell.v)}. Lớn nhất: ${tr.top.s > 0 ? 'mua' : 'bán'} ${fmtUsd(tr.top.v)} lúc ${pdT(tr.top.T)}` : `chưa có lệnh nào từ ${mn} trong ${pdDur(tr.span)} gần nhất (${tr.trades.toLocaleString('en-US')} lần khớp)`}`);
  }
  if (bk) {
    const rg = `${(bk.range * 100).toFixed(bk.range >= 0.0095 ? 0 : 2)}%`, side = bk.ratio >= 1 ? `bên mua dày gấp ${pdX(bk.ratio)} lần` : bk.ratio > 0 ? `bên bán dày gấp ${pdX(1 / bk.ratio)} lần` : 'chưa so được';
    rows.push(`<span class="k">Sổ lệnh</span> chờ mua trong ${rg} dưới giá ${fmtUsd(bk.bid)}, chờ bán trong ${rg} trên giá ${fmtUsd(bk.ask)} (${side})${bk.full ? '' : ` <span class="mute">(phần sổ lệnh tải được chỉ phủ ${rg} quanh giá)</span>`}. <span class="mute">Lệnh chờ có thể bị rút bất cứ lúc nào.</span>`);
  }
  if (oi) rows.push(`<span class="k">Hợp đồng mở</span> ${pdMv(oi.oi1h)} trong 1 giờ, ${pdMv(oi.oi4h)} trong 4 giờ <span class="mute">(tăng: có thêm vị thế mới mở; giảm: vị thế đang đóng hoặc bị thanh lý)</span>`);
  const busy = c.st === 'busy' ? ' · đang làm mới…' : '', lastErr = c.err ? ` · lần làm mới gần nhất chưa được (${esc(c.err)})` : '';
  return `${head}<p class="pdv">${pdVerdictHtml(k, r.v)}</p>${rows.map(x => `<p>${x}</p>`).join('')}${stopMsg}
    <p class="mute pdrule">Cách app gọi tên: “bơm” khi khối lượng 1 giờ gấp từ ${Q.PD.SPIKE} lần bình thường, mua chủ động từ ${Math.round(Q.PD.BUY * 100)}% và giá tăng từ ${Math.round(Q.PD.MOVE * 100)}%; “xả” khi bán chủ động từ ${Math.round((1 - Q.PD.SELL) * 100)}% và giá giảm từ ${Math.round(Q.PD.MOVE * 100)}%. Bình thường = trung vị khối lượng 5 phút của 24 giờ trước.</p>
    <p class="mute pdft">Nguồn: Binance ${r.fut ? 'Futures' : 'Spot'} (${esc(r.sym)}), lúc ${pdT(r.at)}${busy}${lastErr}; tự làm mới mỗi phút khi ô này đang mở. Đây là lệnh khớp trên sàn, không phải ví lớn trên chuỗi (xem ví cần dịch vụ trả phí). ${PD_NOTE}</p>${left > 0 ? '' : btn('↻ Làm mới')}`;
}
function pdPaint(id) { for (const el of document.querySelectorAll(`[data-pd="${CSS.escape(id)}"]`)) el.innerHTML = pdInner(id); }
async function loadPd(id, manual) {
  const c = PDC[id] || (PDC[id] = { st: 'idle' });
  if (!D.live || c.st === 'busy') return pdPaint(id);
  if (pdStopLeft() > 0) return pdPaint(id);
  if (manual && c.tryAt && Date.now() - c.tryAt < 10e3) return;   // bấm liên tục thì bỏ qua
  c.st = 'busy'; c.tryAt = Date.now(); pdPaint(id);
  try { const r = await Q.fetchPd(id); c.r = r; c.at = r.at; c.err = null; }
  catch (e) {
    if (e && e.limit) try { localStorage.setItem('qo.upstop.v1', String(Date.now())); } catch {}
    c.err = e && e.limit ? 'Binance báo giới hạn số lượt gọi' : String((e && e.message) || e).slice(0, 60);
    if (!c.r) c.at = 0;
  }
  c.st = c.r ? 'ok' : 'idle'; pdPaint(id);
}
// tự làm mới mỗi phút: chỉ ô đã tải, đang hiện trên màn hình, khi app đang mở ở phía trước
setInterval(() => {
  if (document.hidden || !D.live || pdStopLeft() > 0) return;
  for (const id in PDC) {
    const c = PDC[id]; if (c.st !== 'ok' || !c.tryAt || Date.now() - c.tryAt < Q.PD.EVERY - 2000) continue;
    if ([...document.querySelectorAll(`[data-pd="${CSS.escape(id)}"]`)].some(el => el.getClientRects().length)) loadPd(id);
  }
}, 5000);
// Cột ngang bên trái biểu đồ: lượng thanh lý ước tính ở từng mức giá (Short phía trên giá, Long phía dưới)
function drawLiq(g, m, y, lo, hi, x1) {
  if (!m || !(m.max > 0)) return;
  const wMax = Math.min(90, x1 * 0.18);
  for (const b of m.bins) {
    if (b.hi < lo || b.lo > hi) continue;
    const v = Math.max(b.L, b.S); if (!(v > m.max * 0.05)) continue;
    const y0 = y(Math.min(hi, b.hi)), y1 = y(Math.max(lo, b.lo)), w = v / m.max * wMax;
    g.fillStyle = `rgba(255,176,32,${0.18 + 0.5 * v / m.max})`;
    g.fillRect(0, y0, w, Math.max(1, y1 - y0 - 1));
  }
}

/* ---------- Học máy nhẹ: chỉ dùng khi bảng điểm cho thấy tốt hơn hồi quy logistic ---------- */
function mlSet() { const sc = S.score, ml = sc && sc.ml && !!sc.sim === !D.live ? sc.ml : null; return ml && ml.ok && ml.m && ml.m.k === Q.LR_F.length ? ml : null; }
function macScoreHTML(R, line) {
  if (!R.macN) return '';
  const a = R.macIn, b = R.macOut;
  const v = a.n < 30 ? `Mới có ${a.n} lệnh mở sát giờ tin, chưa đủ để kết luận: app vẫn nhắc trước giờ tin nhưng không đổi màu đèn.`
    : a.avgR < b.avgR - 0.05 ? `Lệnh mở sát giờ tin kém hơn ngày thường (${fmtR(a.avgR)} so với ${fmtR(b.avgR)} mỗi lệnh), nên trong 24 giờ trước tin app không bật đèn xanh.`
    : `Lệnh mở sát giờ tin không kém hơn ngày thường (${fmtR(a.avgR)} so với ${fmtR(b.avgR)} mỗi lệnh), nên app chỉ nhắc giờ tin, không đổi màu đèn.`;
  return `<h4 style="margin:12px 0 4px">Lệnh mở sát giờ tin vĩ mô Mỹ (FOMC, CPI, NFP)</h4>
    <div class="scroll"><table class="sctab"><thead><tr><th>Nhóm lệnh</th><th>Số lệnh</th><th>Thắng</th><th>TB mỗi lệnh</th></tr></thead><tbody>${line('Mở trong 24 giờ trước tin hoặc 4 giờ sau tin', a)}${line('Ngày thường', b)}</tbody></table></div>
    <p class="small mute" style="margin:4px 0 0">${v} App có lịch tin chính thức từ tháng 7/2026 nên chỉ chấm các lệnh từ đó.</p>`;
}
function mlScoreHTML(sc) {
  const ml = sc.ml; if (!ml) return '';
  const h = '<h4 style="margin:12px 0 4px">Học máy: 60 cây quyết định so với hồi quy logistic</h4>';
  if (ml.why) return h + `<p class="small" style="margin:0">${ml.why === 'fewTest' ? `Chưa đủ lệnh để kiểm tra trên giai đoạn mới (${nVi(ml.nTest || 0)} lệnh, cần ít nhất 40)` : `Chưa đủ lệnh quá khứ để thử (cần khoảng 120 lệnh, đang có ${ml.n})`}.</p>`;
  const sk = x => (x >= 0 ? '' : '−') + Math.abs(x * 100).toFixed(1).replace('.', ',') + '%';
  const why = ml.skill <= 0.005 ? `chưa dự đoán tốt hơn tỷ lệ chung (${sk(ml.skill)})`
    : !(ml.brier < ml.brierLr * 0.995) ? `chưa tốt hơn rõ hồi quy logistic (học máy ${sk(ml.skill)}, logistic ${sk(ml.skillLr)})`
    : !ml.halves.every(x => x.ml < x.lr && x.ml < x.b) ? 'chỉ tốt hơn ở một nửa giai đoạn kiểm tra, chưa ổn định'
    : 'nhóm xác suất cao chưa thắng nhiều hơn nhóm thấp';
  const v = ml.ok ? ['okbox', `Đang dùng học máy cho xác suất thắng: trên ${nVi(ml.nTest)} lệnh giai đoạn mới, sai số thấp hơn tỷ lệ chung ${sk(ml.skill)} (hồi quy logistic: ${sk(ml.skillLr)}) và tốt hơn ở cả nửa đầu lẫn nửa sau.`]
    : ['warnbox', `Chưa dùng học máy: ${why}. App giữ cách tính đơn giản hơn cho tới khi học máy chứng minh được là tốt hơn trên dữ liệu mới.`];
  const rows = [['Tỷ lệ chung (không mô hình)', ml.brier0, 'b'], ['Hồi quy logistic', ml.brierLr, 'lr'], ['Học máy (cây quyết định)', ml.brier, 'ml']]
    .map(([lab, x, k]) => `<tr><td>${lab}</td><td>${x.toFixed(4)}</td><td>${ml.halves[0][k].toFixed(4)}</td><td>${ml.halves[1][k].toFixed(4)}</td></tr>`).join('');
  return h + `<div class="${v[0]}">${v[1]}</div>
    <div class="scroll"><table class="sctab"><thead><tr><th>Cách tính (sai số càng thấp càng tốt)</th><th>Cả giai đoạn mới</th><th>Nửa đầu</th><th>Nửa sau</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="small mute" style="margin:4px 0 0">Học máy tìm được cả những kết hợp như “điểm cao nhưng ngược xu hướng BTC thì kém”, nhưng cũng dễ học thuộc lòng dữ liệu cũ. Vì vậy app chỉ bật nó khi kiểm tra trên giai đoạn mới cho thấy tốt hơn.</p>`;
}

/* ---------- Bảng hỏi 5 câu trước khi vào lệnh ---------- */
const CK_IC = { ok: ['up', '✓'], warn: ['warn', '⚠'], bad: ['dn', '✗'] };
const CK_ST = { o: 'đạt', w: 'cần lưu ý', b: 'không đạt' };
// Dữ liệu cho bảng hỏi của một lệnh: o = { entry, sl, tp, acct, risk, lev, safe, over, corr, paper }
function ckInput(id, L, o) {
  const a4 = D.analysis[id]?.tfs['4h'], atr = a4 && a4.A ? a4.A[a4.A.length - 1] : 0, rg = regOf(id), u = unlockInfo(id);
  const bt = BTC_T || (D.candles.BTC1d ? Q.btcTrend(D.candles.BTC1d) : null), dd = o.paper ? pDay() : jDay();
  return {
    id, L, entry: o.entry, sl: o.sl, tp: o.tp, atr, rg: rg ? rg.key : null, btc: isIdx(id) || id === 'BTC' ? null : bt ? bt.dir : null, self: id === 'BTC',
    news: newsSoon() || [], unlock: u?.nx && u.nx.pct != null ? u.nx : null, flag: flagOf(id), fut: o.acct === 'fut', risk: o.risk, lev: o.lev || 0, safe: o.safe ?? null,
    corr: o.corr ?? corrWarn(id, L), day: { lim: dd.lim, hit: dd.hit, why: dd.hit ? dayWhy(dd) : '', over: !!o.over, lostPct: dd.lostPct }
  };
}
function ckHTML(ck, head = true) {
  return `<div class="ckbox">${head ? `<div class="ckh"><b>📋 Bảng hỏi 5 câu trước khi vào lệnh</b> <b class="${ck.verdict.c}">${ck.ok}/5 đạt</b></div>` : ''}
    <ol class="cklist">${ck.items.map(x => `<li class="${x.st}"><b class="ic ${CK_IC[x.st][0]}">${CK_IC[x.st][1]}</b><div><b>${esc(x.q)}</b> ${esc(x.why)}</div></li>`).join('')}</ol>
    <div class="ckv ${ck.verdict.c}">${esc(ck.verdict.t)}</div></div>`;
}
// Mã 5 ký tự đã lưu cùng lệnh (o = đạt, w = cần lưu ý, b = không đạt)
const ckIs = c => typeof c === 'string' && c.length === 5;
const ckWords = c => [...c].map((s, i) => `${Q.CK_Q[i][1]}: ${CK_ST[s] || '?'}`).join('; ');
const ckMini = c => ckIs(c) ? ` <span class="ckmini ${c.includes('b') ? 'dn' : c.includes('w') ? 'warn' : 'up'}" title="Bảng hỏi lúc vào lệnh. ${esc(ckWords(c))}">📋 ${[...c].filter(s => s === 'o').length}/5</span>` : '';
// So sánh lệnh đạt cả 5 câu với lệnh còn lại (lệnh thử hoặc lệnh thật trong nhật ký)
function ckLine(list, what) {
  const cs = Q.ckStats(list); if (!cs.n) return '';
  const a = cs.pass, b = cs.rest, g = x => x.n ? `thắng ${pct(x.rate)}, trung bình ${fmtR(x.avgR)}` : '';
  const v = a.n < 10 || b.n < 10 ? 'Cần ít nhất 10 lệnh mỗi nhóm để so sánh.'
    : a.avgR > b.avgR + 0.05 ? 'Lệnh đạt cả 5 câu đang tốt hơn: cứ giữ kỷ luật này.'
    : a.avgR < b.avgR - 0.05 ? 'Lệnh đạt cả 5 câu chưa tốt hơn; cần thêm lệnh để chắc chắn.' : 'Hai nhóm gần như nhau.';
  const miss = Q.CK_Q.map(([k, name]) => [name, cs.byQ[k].n]).filter(x => x[1]).sort((p, q) => q[1] - p[1])[0];
  return `<p class="small ckline">📋 <b>Bảng hỏi 5 câu</b> trên ${cs.n} ${what}: đạt cả 5 câu <b>${a.n}</b> lệnh${a.n ? ` (${g(a)})` : ''}; còn lại <b>${b.n}</b> lệnh${b.n ? ` (${g(b)})` : ''}. ${v}${miss ? ` Câu hay chưa đạt nhất: ${esc(miss[0].toLowerCase())} (${miss[1]} lệnh).` : ''}</p>`;
}
// Bảng hỏi trong chi tiết mã: theo kế hoạch của app, vốn và % rủi ro trong Cài đặt
function ckPlan(id, L, pl) {
  const acc = +S.settings.account || 10000, risk = +S.settings.risk || 1, fut = !L || isFut(id);
  const z = Q.sizeCalc({ acc, riskPct: risk, entry: pl.entry, sl: pl.sl, tp: pl.targets[0], side: L ? 'long' : 'short', acct: fut ? 'fut' : 'spot', mmr: Q.mmrOf(id) });
  if (!z || (z.errs && z.errs.length)) return null;
  const jd = jDay(), dl = jd.lim;
  return Q.preTrade(ckInput(id, L, { entry: pl.entry, sl: pl.sl, tp: pl.targets[0], acct: fut ? 'fut' : 'spot', risk, lev: fut && z.rec ? z.rec.lev : 0, safe: fut ? (z.rec ? z.rec.lev : false) : null, over: !!(dl.loss && jd.lostPct + z.loss / z.acc * 100 > dl.loss + 1e-9) }));
}
function ckDetail(g) {
  if (!g || g.level < 1 || !g.plan || !(g.plan.entry > 0) || !(g.plan.sl > 0)) return '';
  const L = g.L, acc = +S.settings.account || 10000, risk = +S.settings.risk || 1, ck = ckPlan(g.id, L, g.plan);
  if (!ck) return '';
  return `<details class="ckd"><summary>📋 Bảng hỏi 5 câu trước khi vào lệnh ${L ? 'Long' : 'Short'}: <b class="${ck.verdict.c}">${ck.ok}/5 đạt</b></summary>${ckHTML(ck, false)}
    <p class="small mute" style="margin:4px 0 0">Chấm theo kế hoạch của app, vốn ${fmtU(acc)} và rủi ro ${risk}% mỗi lệnh trong Cài đặt. Mở Máy tính khối lượng để chấm đúng lệnh của bạn.</p></details>`;
}
// Bảng hỏi trong hộp ghi nhật ký: chỉ chấm lệnh vừa mở hôm nay (chưa có giá thoát), vì lúc khác thị trường đã khác.
// Lệnh cũ đã có kết quả thì giữ nguyên kết quả lúc ghi.
function jCk() {
  const old = jEdit ? S.journal.find(x => x.id === jEdit) : null;
  if (old && ckIs(old.ck)) return { keep: old.ck };
  const id = $('jCoin').value.trim().toUpperCase().replace(/USDT$/, '').replace(/[\s/._-]/g, ''), L = $('jDir').value === 'long';
  const entry = +$('jEntry').value, sl = +$('jSL').value || 0, tp = +$('jTP').value || 0, ex = +$('jExit').value || 0, dt = $('jDate').value;
  if (!id || !known(id) || !(entry > 0) || ex > 0 || (dt && dt !== today())) return null;
  const risk = +S.settings.risk || 1, jd = jDay(), dl = jd.lim;
  return Q.preTrade(ckInput(id, L, { entry, sl, tp, acct: !L || isFut(id) ? 'fut' : 'spot', risk, over: !!(dl.loss && jd.lostPct + risk > dl.loss + 1e-9) }));
}
function jCkRender() {
  const el = $('jCk'); if (!el) return;
  const r = jCk();
  el.innerHTML = !r ? '<p class="small mute" style="margin:0">📋 Bảng hỏi 5 câu chỉ chấm cho lệnh bạn vừa mở hôm nay và chưa đóng (lúc khác thị trường đã khác). Điền mã, giá vào, cắt lỗ và chốt lời để xem.</p>'
    : r.keep ? `<p class="small" style="margin:0">📋 Bảng hỏi lúc ghi lệnh:${ckMini(r.keep)} ${esc(ckWords(r.keep))}.</p>`
    : ckHTML(r) + `<p class="small mute" style="margin:4px 0 0">Tính với rủi ro ${+S.settings.risk || 1}% mỗi lệnh trong Cài đặt. App lưu kết quả cùng lệnh để sau này so lệnh đạt với lệnh không đạt.</p>`;
}
for (const id of ['jCoin', 'jDir', 'jEntry', 'jSL', 'jTP', 'jExit', 'jDate']) { $(id).addEventListener('input', jCkRender); $(id).addEventListener('change', jCkRender); }

/* ---------- Funding hiện tại: chỉ đổi đèn khi bảng điểm cho thấy lệnh vào lúc funding quá cao kém hơn ---------- */
const FUND = { t: 0, err: 0, m: {} };
// Bản 21.25: số funding toàn sàn cho ô 💸 và nhãn 💸 trên tín hiệu (riêng với FUND, nên đèn và điểm không đổi). HI: từ 0.1% mỗi 8 giờ là cao, VHI: từ 0.5% là rất cao
const FW = { HI: 0.001, VHI: 0.005, EVERY: 5 * 60e3, RETRY: 60e3, FRESH: 30 * 60e3, SHOW: 10, FAPI: 'https://fapi.binance.com' };
const FWC = { st: 'idle', r: null, err: null, tryAt: 0, fi: null, fiAt: 0, html: '', head: '', key: '', all: { L: false, S: false } };
async function loadFund() {
  if (!D.live) return;
  const now = Date.now(); if (now - FUND.t < 30 * 60e3 || now - FUND.err < 5 * 60e3) return;
  try { FUND.m = await Q.fetchFundNow(); FUND.t = now; if (frWorse()) render(); } catch { FUND.err = now; }
}
function fundOf(id) { const b = Q.perpOf(id); return b && FUND.t ? FUND.m[b + 'USDT'] || null : null; }
function frWorse() { const sc = S.score, R = sc && sc.res; return !!(R && !!sc.sim === !D.live && R.frHot && R.frNorm && R.frHot.n >= 30 && R.frNorm.n >= 30 && R.frHot.avgR < R.frNorm.avgR - 0.05); }
function fundLt(id, L) { if (!D.live || !frWorse()) return null; const f = fundOf(id); return f && Q.fundGroup(f.r8, L) === 'hot' ? f : null; }

/* ---------- Bảng điểm: bảng hỏi trên lệnh quá khứ, funding và hợp đồng mở ---------- */
const SC_HEAD = '<thead><tr><th>Nhóm lệnh</th><th>Số lệnh</th><th>Thắng</th><th>TB mỗi lệnh</th></tr></thead>';
function ckScoreHTML(R, line) {
  if (!R.ckN || !R.ckOk) return '';
  const a = R.ckOk, b = R.ckRest;
  const v = a.n < 30 || b.n < 30 ? `Mới có ${a.n} lệnh đạt cả 3 câu và ${b.n} lệnh còn lại, chưa đủ để kết luận (cần từ 30 lệnh mỗi nhóm).`
    : a.avgR > b.avgR + 0.05 ? `Lệnh đạt cả 3 câu tốt hơn rõ (${fmtR(a.avgR)} so với ${fmtR(b.avgR)} mỗi lệnh): bảng hỏi đang giúp lọc lệnh.`
    : a.avgR < b.avgR - 0.05 ? `Trong giai đoạn này, lệnh đạt cả 3 câu lại kém hơn (${fmtR(a.avgR)} so với ${fmtR(b.avgR)} mỗi lệnh). Bảng hỏi vẫn có ích ở 2 câu còn lại (khối lượng, giới hạn lỗ) vì chúng giữ vốn của bạn.`
    : `Lệnh đạt cả 3 câu gần như bằng lệnh còn lại (${fmtR(a.avgR)} so với ${fmtR(b.avgR)} mỗi lệnh).`;
  return `<h4 style="margin:12px 0 4px">Bảng hỏi 5 câu trên lệnh quá khứ</h4>
    <div class="scroll"><table class="sctab">${SC_HEAD}<tbody>${line('✓ Đạt cả 3 câu chấm được', a)}${line('Có câu ⚠, không có câu ✗', R.ckWarn)}${line('Có câu không đạt ✗', R.ckBad)}
      ${line('Câu 1 chưa đạt: không thuận xu hướng', R.ckQ.trend)}${line('Câu 2 chưa đạt: sát giờ tin vĩ mô Mỹ', R.ckQ.event)}${line('Câu 3 chưa đạt: cắt lỗ xa hoặc lãi dưới 1.5 lần lỗ', R.ckQ.stop)}</tbody></table></div>
    <p class="small mute" style="margin:4px 0 0">${v} Trên quá khứ chỉ chấm được 3 câu: xu hướng, tin vĩ mô và cắt lỗ theo kế hoạch của app; câu khối lượng và giới hạn lỗ hôm nay tùy vào bạn. Chỉ chấm lệnh từ tháng 7/2026 vì cần lịch tin.</p>`;
}
function frScoreHTML(R, line, sim) {
  const h4 = '<h4 style="margin:12px 0 4px">Funding và hợp đồng mở (OI) lúc vào lệnh</h4>';
  if (sim) return h4 + '<p class="small mute" style="margin:0">Chỉ chấm với giá thật: cần lịch sử funding và hợp đồng mở của Binance Futures.</p>';
  if (!R.frN && !R.oiN) return R.frHot ? h4 + '<p class="small mute" style="margin:0">Chưa tải được lịch sử funding và hợp đồng mở của Binance Futures. Bấm Chấm điểm lại sau ít phút.</p>' : '';
  const h = R.frHot, n = R.frNorm, U = R.oiUp, F = R.oiFlat;
  const vF = !R.frN ? '' : h.n < 30 || n.n < 30 ? `Mới có ${h.n} lệnh vào lúc funding quá cao, chưa đủ để kết luận (cần từ 30).`
    : h.avgR < n.avgR - 0.05 ? `Lệnh vào lúc funding quá cao cho phe mình kém hơn lúc bình thường (${fmtR(h.avgR)} so với ${fmtR(n.avgR)} mỗi lệnh), nên khi gặp lại, app chuyển đèn sang vàng và nêu lý do.`
    : `Lệnh vào lúc funding quá cao không kém hơn lúc bình thường (${fmtR(h.avgR)} so với ${fmtR(n.avgR)} mỗi lệnh), nên app không đổi đèn theo funding.`;
  const vO = !R.oiN ? '' : U.n < 30 || F.n < 30 ? `Mới có ${U.n} lệnh lúc OI tăng mạnh và ${F.n} lệnh lúc OI đi ngang, chưa đủ để kết luận về OI.`
    : U.avgR > F.avgR + 0.05 ? `Lệnh vào lúc OI tăng mạnh tốt hơn lúc OI đi ngang (${fmtR(U.avgR)} so với ${fmtR(F.avgR)} mỗi lệnh).`
    : U.avgR < F.avgR - 0.05 ? `Lệnh vào lúc OI tăng mạnh kém hơn lúc OI đi ngang (${fmtR(U.avgR)} so với ${fmtR(F.avgR)} mỗi lệnh): tiền đổ vào ồ ạt hay đi kèm đảo chiều.`
    : `OI tăng mạnh hay đi ngang cho kết quả gần như nhau (${fmtR(U.avgR)} và ${fmtR(F.avgR)} mỗi lệnh).`;
  return `${h4}<div class="scroll"><table class="sctab">${SC_HEAD}<tbody>${line('Funding quá cao cho phe mình (đông người)', h)}${line('Funding bình thường', n)}${line('Phe mình được nhận funding', R.frCold)}
      ${line('OI 24 giờ tăng từ 10%', U)}${line('OI 24 giờ đi ngang', F)}${line('OI 24 giờ giảm từ 10%', R.oiDown)}</tbody></table></div>
    <p class="small mute" style="margin:4px 0 0">${vF} ${vO} Funding là phí phe Long và phe Short trả nhau trên Futures, bình thường 0.01% mỗi 8 giờ. “Quá cao cho phe mình”: lệnh Long khi funding từ 0.03% mỗi 8 giờ, lệnh Short khi funding từ −0.01% trở xuống, tức phe bạn vào đang đông và phải trả phí. OI là tổng số hợp đồng đang mở; Binance chỉ giữ 30 ngày gần nhất nên số lệnh có OI ít hơn.</p>`;
}

/* ---------- Bản tin sáng ---------- */
const WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const DISC = 'Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.';
const tgReady = () => TG_TOK.test((S.settings.tgToken || '').trim()) && TG_CHAT.test((S.settings.tgChat || '').trim());
function digestData(all) {
  all = all || Object.keys(D.analysis).map(signalOf).filter(Boolean);
  if (!all.length) return null;
  const d = new Date(), b = BTC_T || Q.btcTrend(D.candles['BTC1d']), rg = regOf('BTC');
  const strong = all.filter(g => g.level >= 2), nL = strong.filter(g => g.L).length, nS = strong.length - nL;
  const regs = all.map(g => regOf(g.id)?.key).filter(Boolean), nUp = regs.filter(k => k === 'up').length, nDn = regs.filter(k => k === 'down').length;
  const lean = b?.dir === 'up' && nL >= nS * 1.5 ? 'Nghiêng về Long: BTC đang tăng và tín hiệu Long nhiều hơn hẳn.'
    : b?.dir === 'down' && nS >= nL * 1.5 ? 'Nghiêng về Short: BTC đang giảm và tín hiệu Short nhiều hơn hẳn.'
    : 'Chưa có hướng rõ ràng: nên vào lệnh nhỏ hoặc đứng ngoài.';
  const okPick = g => g.level >= 2 && !g.plan.wide && !flagBad(g.id) && (g.st[0] === 'in' || g.st[0] === 'wait') && !isIdx(g.id) && (!D.live || (D.tick[g.id]?.qv || 0) >= 1e7) && lightOf(g).c !== 'r';
  const rank = g => (lightOf(g).c === 'g' ? 1 : 0) + (wp(g)?.model ? wp(g).ev : 0) * 3 + g.level * 0.2 + g.sc / 200 + (isBig(g.id) ? 0.2 : 0);
  const top = L => all.filter(g => g.L === L && okPick(g)).sort((x, y) => rank(y) - rank(x)).slice(0, 3);
  const pick = g => { const p = g.plan, w = wp(g), lt = lightOf(g); return `${LT_ICON[lt.c]} ${sigLabel(g, lt)} ${g.id} (${g.sc}/100, ${g.st[1].toLowerCase()}): vào ${fmtZ(p.eLo, p.eHi)}, cắt lỗ ${fmtP(p.sl)}, chốt lời ${fmtP(p.targets[0])}${w ? w.model ? `, tỷ lệ thắng ~${Math.round(w.p * 100)}% (cần trên ${Math.round(w.be * 100)}% mới có lãi)` : `, tỷ lệ chung ~${Math.round(w.p * 100)}% (chưa tính riêng mã này)` : ''}.`; };
  const TL = top(true), TS = top(false);
  const ul = D.allIds.map(id => [id, unlockInfo(id)?.nx]).filter(([, n]) => n && n.days >= 0 && n.days <= 3 && (n.pct ?? 0) >= 0.5).sort((x, y) => y[1].pct - x[1].pct).slice(0, 5);
  const pl = pLive(), jo = jOpen(), pnl = pl.reduce((s, p) => s + (p.st === 'open' ? Q.paperOpenPnl(p, price(p.id)) : 0), 0);
  const jw = jo.map(e => [e, Q.jWatch(e, price(e.coin))]).filter(([, w]) => w && w.st);
  const R = S.score?.res && !!S.score.sim === !D.live ? S.score.res : null;
  const sec = [{ h: 'Thị trường', l: [
    `BTC ${fmtP(price('BTC'))} (${fmtPct(ch24('BTC'))} trong 24 giờ). Xu hướng khung ngày: ${b ? { up: 'tăng', down: 'giảm', flat: 'đi ngang' }[b.dir] : 'chưa rõ'}${rg ? `; mấy ngày gần đây: ${rg.name.toLowerCase()}` : ''}.`,
    `${all.length} mã đang phân tích: ${nL} tín hiệu LONG, ${nS} tín hiệu SHORT; ${nUp} coin trong xu hướng tăng, ${nDn} coin trong xu hướng giảm.`, lean] },
  { h: 'Đáng chú ý nhất phía LONG', l: TL.length ? TL.map(pick) : ['Hôm nay không có lệnh LONG đủ tiêu chuẩn. Đứng ngoài cũng là một quyết định tốt.'] },
  { h: 'Đáng chú ý nhất phía SHORT', l: TS.length ? TS.map(pick) : ['Hôm nay không có lệnh SHORT đủ tiêu chuẩn.'] }];
  if (ul.length) sec.push({ h: 'Mở khóa token trong 3 ngày tới', l: ul.map(([id, n]) => `${id}: ngày ${fmtDay(n.at)} mở khóa ${n.pct.toFixed(1)}% lượng đang lưu hành${n.usd ? ` (khoảng $${fmtBig(n.usd)})` : ''}, giá thường bị áp lực bán quanh ngày này.`) });
  const mev = Q.macroNext(Date.now(), 72);
  if (mev.length) sec.push({ h: 'Lịch tin vĩ mô Mỹ 3 ngày tới', l: mev.map(e => `${e.name}: ${fmtWhen(e.t)}${e.tent ? ' (lịch dự kiến)' : ''}. Quanh giờ này giá dễ giật mạnh, nên vào lệnh nhỏ hoặc chờ sau tin.`) });
  if (D.live && FLAGS) {
    const own = new Set([...S.watch, ...pl.map(p => p.id), ...jo.map(e => e.coin)]), fl = [...own].map(id => [id, flagOf(id)]).filter(([, f]) => f && (f.del || f.delF || f.mon));
    if (fl.length) sec.push({ h: 'Cảnh báo từ Binance cho mã của bạn', l: fl.map(([id, f]) => f.del ? `${id}: Binance ${f.del > Date.now() ? 'sẽ hủy' : 'đã hủy'} niêm yết trên Spot ngày ${fmtDay(f.del, 1)}.` : f.delF ? `${id}: hợp đồng Futures ngừng giao dịch lúc ${fmtT(f.delF)}.` : `${id}: đang bị Binance gắn nhãn theo dõi (có thể bị hủy niêm yết).`) });
  }
  const mine = [];
  if (pl.length) mine.push(`Giao dịch thử: ${pl.length} lệnh đang mở hoặc chờ khớp, lãi/lỗ tạm tính ${pnl >= 0 ? '+' : '−'}${fmtU(Math.abs(pnl))}.`);
  if (jo.length) mine.push(`Nhật ký: ${jo.length} lệnh thật đang mở${jw.length ? '; ' + jw.map(([e, w]) => `${e.coin} ${JST[w.st][1].replace(/^\S+\s/, '').toLowerCase()}`).join(', ') : ''}.`);
  const day = dayInfo(); if (day?.hit) mine.push('Hôm nay đã chạm giới hạn lỗ: nên nghỉ giao dịch tới ngày mai.');
  if (mine.length) sec.push({ h: 'Lệnh của bạn', l: mine });
  if (R) sec.push({ h: 'Bảng điểm gần nhất', l: [`Vào mọi tín hiệu ${Math.max(1, Math.round((R.to - R.from) / 864e5 / 30))} tháng qua: thắng ${pct(R.all.rate)}, trung bình ${fmtR(R.all.avgR)} mỗi lệnh sau phí (vào ngẫu nhiên: ${fmtR(R.base.avgR)}).${R.all.avgR <= 0 ? ' Tín hiệu đang lỗ sau phí: chỉ nên giao dịch thử bằng tiền ảo.' : ''}`] });
  const wd = `${WD[d.getDay()]} ${fmtDay(d.getTime(), 1)}`;
  return { title: `☀️ Bản tin Quantum Oracle, ${wd}`, day: wd, sec, sim: !D.live, n: all.length, nL, nS, btc: b };
}
const digestText = dg => [dg.title, ...dg.sec.flatMap(s => ['', s.h.toUpperCase(), ...s.l.map(x => '• ' + x)]), '', DISC].join('\n');
function renderDigest(all) {
  const box = $('dgBox'); if (!box) return;
  if (!all || !all.length) { box.hidden = true; return; }
  box.hidden = false;
  const want = S.dgClosed !== today();
  if (box.open !== want && !box.dataset.touched) box.open = want;
  const nL = all.filter(g => g.level >= 2 && g.L).length, nS = all.filter(g => g.level >= 2 && !g.L).length, b = BTC_T;
  $('dgHead').textContent = `${D.live ? '' : 'Giá giả lập · '}BTC ${b ? { up: 'tăng', down: 'giảm', flat: 'đi ngang' }[b.dir] : '…'} · ${nL} LONG · ${nS} SHORT`;
  if (!box.open) return;
  const dg = digestData(all); if (!dg) return;
  const sent = S.fired['dg-' + today()];
  $('dgOut').innerHTML = `${dg.sim ? '<div class="simbar" style="margin:0 0 8px;border-radius:10px"><b>GIÁ GIẢ LẬP</b>: bản tin chỉ để xem thử, không gửi qua Telegram.</div>' : ''}
    <p class="small mute" style="margin:0 0 6px">${esc(dg.day)}, cập nhật lúc ${fmtT(Date.now()).slice(0, 5)}</p>
    ${dg.sec.map(s => `<h4 style="margin:8px 0 2px">${esc(s.h)}</h4><ul class="dgl small">${s.l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}
    <p class="small mute" style="margin:8px 0 0">${DISC}</p>
    <div class="row" style="margin-top:8px"><button class="sm" id="dgCopy">Sao chép</button><button class="sm" id="dgSend" ${D.live ? '' : 'disabled'}>Gửi qua Telegram</button>
      <span class="small mute">${!D.live ? '' : S.settings.dgOn && tgReady() ? `Tự gửi qua Telegram mỗi ngày sau ${dgH()} giờ sáng${sent ? `, hôm nay đã gửi lúc ${fmtT(sent).slice(0, 5)}` : ''}.` : 'Bật gửi bản tin mỗi sáng qua Telegram ở thẻ Cảnh báo.'}</span></div>`;
}
// Mỗi ngày một lần, sau giờ đã chọn, khi đã quét xong toàn sàn với giá thật: thông báo trên máy và (nếu bật) gửi Telegram
const dgH = () => { const v = S.settings.dgHour; return v == null || v === '' || isNaN(+v) ? 7 : +v; };
function digestCheck() {
  if (!D.live || D.scanning || !D.scanned.length || D.stale) return;
  const s = S.settings, key = 'dg-' + today(), now = Date.now();
  if (new Date().getHours() < dgH() || S.fired[key]) return;
  for (const x in S.fired) if (/^(dg|zone)-/.test(x) && now - S.fired[x] > 7 * 864e5) delete S.fired[x];
  const dg = digestData(); if (!dg) return;
  S.fired[key] = now; S.log.unshift({ t: now, msg: `☀️ Bản tin hôm nay: ${dg.nL} tín hiệu LONG, ${dg.nS} tín hiệu SHORT.` }); S.log = S.log.slice(0, 100); save();
  push('☀️ Bản tin hôm nay', `${dg.nL} tín hiệu LONG, ${dg.nS} tín hiệu SHORT. Mở app để xem 3 lệnh đáng chú ý nhất mỗi phía.`, 'digest');
  if (s.dgOn && tgReady()) telegram(digestText(dg));
  if (view === 'ideas') renderIdeas();
}

/* ---------- Xác suất chạm chốt lời trước cắt lỗ (từ bảng điểm) ---------- */
function lrSet() { const sc = S.score; return sc && sc.lr && !!sc.sim === !D.live ? sc.lr : null; }
function btcAl(id, L) { return BTC_T && id !== 'BTC' && BTC_T.dir !== 'flat' ? (L === (BTC_T.dir === 'up') ? 1 : -1) : 0; }
// Bản 21: model = 'ml' hoặc 'lr' (mô hình chi tiết đạt kiểm tra), 'rr' (theo R:R tại giá vào dự kiến, chỉ cộng phần lợi thế chắc chắn của hướng),
// false = tỷ lệ chung của mọi lệnh cùng hướng (src 'all': ghi rõ trên bảng, không tô màu, không dùng để bật đèn xanh).
// Mức cần để có lãi tính tại giá vào dự kiến ef (giá hiện tại khi trong vùng vào, mép gần khi chờ giá); rf = R:R tại giá đó.
function winP(g) {
  const lr = lrSet(); if (!lr || g.level < 2 || !(g.st[0] === 'in' || g.st[0] === 'wait')) return null;
  // Bản 21.1: lp = mô hình chi tiết đã qua bài kiểm tra có bỏ 30 ngày trước mỗi mốc (kết quả lệnh cần tới 30 ngày mới biết,
  // nếu không bỏ thì lúc kiểm tra mô hình đã thấy trước một phần kết quả). Chưa có lp thì không dùng mô hình chi tiết.
  const v21 = S.score.yv === 21, ed = v21 ? S.score.ed : null, lp = v21 && !!S.score.lp, ml = lp ? mlSet() : null;
  const model = ml ? 'ml' : lp && lr.ok && lr.m && lr.m.mu.length === Q.LR_F.length ? 'lr' : Q.edgeOk(ed, g.L) ? 'rr' : false, sideR = g.L ? lr.long : lr.short;
  if (!model && !(sideR && sideR.n >= 30)) return null;
  const vg = Q.volFit(g.a.tfs['4h'].c, 500), rg = regOf(g.id), cv = cvdFor(g.id), vq = Q.vpRel(vpFor(g.id), g.plan, g.L);
  const x = Q.lrRow({ sc: g.sc, ad: Math.abs(g.a.scoreL - g.a.score), lv: g.level, L: g.L, rr: g.plan.rr[0], slPct: g.plan.slPct, conf: g.conf, st: g.st[0], al: btcAl(g.id, g.L), vr: vg ? vg.vr : 1, ra: Q.regAlign(rg, g.L), cf: Q.cvdFlow(cv, g.L), cd: Q.cvdDiv(cv, g.L), vs: vq && vq.sup ? 1 : 0, vo: vq && vq.obs != null ? 1 : 0 });
  const tp = g.plan.targets[0], e0 = Q.entryAt(g.plan, g.L, g.st[0], g.price > 0 ? g.price : price(g.id)), r0 = Q.rrAt(g.L, e0, g.plan.sl, tp), ef = r0 > 0 ? e0 : g.plan.entry, rf = r0 > 0 ? r0 : g.plan.rr[0];
  const p = model === 'ml' ? Q.calP(ml.cal, Q.gbmPred(ml.m, x)) : model === 'lr' ? Q.calP(lr.cal, Q.lrPred(lr.m, x)) : model === 'rr' ? Q.edgePred(g.L ? ed.aL : ed.aS, rf) : sideR.rate, fee = g.L && !isFut(g.id) ? Q.FEE.spot : Q.FEE.fut;
  return { p, model, src: model || 'all', x, ef, rf, ...Q.evR(p, ef, g.plan.sl, tp, fee) };
}
const wp = g => g.w === undefined ? (g.w = winP(g)) : g.w;
// Bản 21.19: số đo thật của các tín hiệu trên bảng (bài kiểm 514 coin, chạy lại trên Mac 25/12): con số tỷ lệ thắng chưa phải lợi thế đã kiểm chứng
// Bản 21.22: số của cả 5 giai đoạn đã kiểm (vòng kiểm 7, 26/12/2026; cùng số với ghi chú 🧪 dưới tiêu đề bảng); 21.23: 413–514 coin tùy giai đoạn
// Bản 21.25: 7 giai đoạn (thêm 1/7–23/10/2024 và 1/11/2024–21/2/2025 của vòng kiểm 8, 26/12/2026)
// Bản 21.28: 9 giai đoạn (thêm 1/7–30/11/2023 và 8/12/2023–3/6/2024 của vòng kiểm 9, 26/12/2026)
const MEAS514 = 'bài kiểm trên nến Binance thật ở 9 giai đoạn (7/2023–12/2026, 183–514 coin tùy giai đoạn): tín hiệu LONG/SHORT trừ đèn đỏ thắng 70–73.5% số lệnh nhưng lỗ sau phí ở cả 9 giai đoạn (−0.06% tới −0.24% mỗi lệnh khi chốt lời +1.5%, cắt lỗ −4%) và kém vào lệnh ngẫu nhiên cùng lúc ở 6 trong 9 giai đoạn';
const LV3NOTE = 'bài kiểm 514 coin trên nến Binance thật (20/8–16/12/2026) chưa thấy tín hiệu mức mạnh thắng nhiều hơn mức thường; riêng SHORT mạnh đã có nến xác nhận còn lỗ sau phí (trung bình −0.43% mỗi lệnh)';
// Nhãn trên bảng Tín hiệu (bản 18): tỷ lệ thắng nếu vào lệnh theo hướng tín hiệu, cạnh mức cần vượt để hòa vốn sau phí.
// Bản 21.19: không tô xanh khi ước tính cao hơn mức cần (số đo thật chưa cho thấy lãi sau phí); vẫn tô đỏ khi thấp hơn
function pwTag(g) {
  const w = g.w, P = Math.round(w.p * 100), BE = Math.round(w.be * 100), side = g.L ? 'LONG' : 'SHORT';
  const at = w.ef > 0 && w.rf > 0 ? `vào ở ${fmtP(w.ef)} (${g.st && g.st[0] === 'in' ? 'giá hiện tại' : 'mép vùng vào'}) thì R:R ${w.rf.toFixed(1)}` : '';
  if (!w.model) return `<small class="pw" title="Tỷ lệ chung: khả năng chạm chốt lời 1 trước cắt lỗ của mọi lệnh ${side} có tín hiệu trong quá khứ, chưa tính riêng R:R của mã này nên không dùng để bật đèn xanh. Với kế hoạch của mã này${at ? ', ' + at : ''}, cần thắng trên ${BE}% số lần mới có lãi sau phí."><span class="pwp">Tỷ lệ chung ~${P}%</span> <span class="pwbe">(chưa tính riêng mã này; cần trên ${BE}% mới có lãi)</span></small>`;
  const how = w.model === 'rr' ? `ước tính thận trọng theo R:R tại giá vào dự kiến, chỉ cộng phần lợi thế chắc chắn của các lệnh ${side} có tín hiệu trước đây` : 'mô hình học từ các lệnh quá khứ';
  const tt = `Tỷ lệ thắng nếu vào lệnh ${side} theo tín hiệu: khả năng giá chạm chốt lời 1 trước khi chạm cắt lỗ, nếu giữ lệnh tới khi chạm một trong hai mức (${how}). ${at ? `Tính tại giá vào dự kiến: ${at}, cần` : 'Cần'} thắng trên ${BE}% số lần mới có lãi sau phí. Chưa phải lợi thế đã kiểm chứng: ${MEAS514}.`;
  return `<small class="pw ${w.ev < -0.05 ? 'dn' : ''}" title="${tt}"><span class="pwp">Tỷ lệ thắng ~${P}%</span> <span class="pwbe">(cần trên ${BE}% mới có lãi)</span></small>`;
}
// Vì sao bảng mới có tỷ lệ chung cho hướng L (bản 21)
function allWhy(L) {
  const sc = S.score, ed = sc && sc.ed, n = ed ? (L ? ed.nL : ed.nS) : 0;
  if (!sc || sc.yv !== 21) return 'Bảng điểm hiện có được chấm theo cách cũ (chỉ theo dõi 5 ngày), app sẽ tự chấm lại.';
  if (n < Q.ED_MIN) return `Mới có ${nVi(n)} lệnh ${L ? 'LONG' : 'SHORT'} có tín hiệu đã có kết quả trong bảng điểm, cần ít nhất ${Q.ED_MIN} lệnh để tính theo R:R.`;
  return 'Cách tính theo R:R chưa dự đoán tốt hơn tỷ lệ chung trên dữ liệu mới.';
}
// Giá vào dự kiến và R:R tại đó; R:R ghi trên kế hoạch tính từ giữa vùng vào nên có thể cao hơn
function atTxt(g, w) {
  const a = w.rf.toFixed(1), b = g.plan.rr[0].toFixed(1);
  return `Nếu vào ở ${g.st[0] === 'in' ? 'giá hiện tại' : 'mép vùng vào'} ${fmtP(w.ef)} thì R:R là ${a}${a !== b ? ` (kế hoạch ghi ${b} vì tính từ giữa vùng vào)` : ''}`;
}
// Ví dụ 100 lệnh bằng tiền (bản 21.13): tách "trung bình mỗi lệnh" thành phần thắng và phần thua, theo số tiền rủi ro mỗi lệnh trong Cài đặt.
// Số lệnh thắng = tỷ lệ thắng làm tròn (đúng số % đang hiện); tiền mỗi lệnh làm tròn tới cent như khi hiện, nên phép cộng trên màn hình tự khớp.
function ex100(p, win, loss, r$, c) {
  if (!(p > 0 && p < 1) || !(win > 0) || !(loss < 0) || !(r$ > 0)) return '';
  const rd = v => Math.round(v * 100) / 100, m2 = v => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), k = Math.round(p * 100), w$ = rd(win * r$), l$ = rd(-loss * r$);
  const A = Math.round(k * w$ * 100) / 100, Bt = Math.round((100 - k) * l$ * 100) / 100, T = Math.round((A - Bt) * 100) / 100;
  return `Ví dụ 100 lệnh như vậy, mỗi lệnh rủi ro ${fmtU(r$)}: thắng ${k} lệnh × ${m2(w$)} = +${fmtU(A)}, thua ${100 - k} lệnh × ${m2(l$)} = −${fmtU(Bt)}, cộng lại <b class="${c}">${T >= 0 ? '+' : '−'}${fmtU(Math.abs(T))}</b>${c === 'warn' ? ' (sát hòa vốn)' : ''}. ${w$ < l$ ? 'Mỗi lệnh thắng được ít hơn mỗi lệnh thua mất, nên phải thắng nhiều lần mới bù được.' : 'Mỗi lệnh thắng được nhiều hơn mỗi lệnh thua mất, nhưng chốt lời xa nên khó chạm trước hơn.'}`;
}
function risk$() { return (+S.settings.account || 10000) * (+S.settings.risk || 1) / 100; }
function winBox(g) {
  const w = wp(g); if (!w) return '';
  const lr = lrSet(), P = Math.round(w.p * 100), BE = Math.round(w.be * 100), side = g.L ? 'LONG' : 'SHORT', at = atTxt(g, w);
  const def = '(thắng nghĩa là giá chạm chốt lời 1 trước khi chạm cắt lỗ, nếu giữ lệnh tới khi chạm một trong hai mức)';
  if (!w.model) return `<div class="pwbox"><b>🎯 Tỷ lệ chung của các lệnh ${side} có tín hiệu: khoảng ${P}%</b> ${def}. Con số này chưa tính riêng mã này. ${at}; với phí Binance cần trên ${BE}% mới có lãi. App không dùng tỷ lệ chung để bật đèn xanh.
    <span class="mute">${allWhy(g.L)} Vẫn là xác suất, không phải chắc chắn.</span></div>`;
  const v = w.ev > 0.05 ? ['up', 'kỳ vọng dương'] : w.ev < -0.05 ? ['dn', 'kỳ vọng âm'] : ['warn', 'quanh mức hòa vốn'], ed = S.score.ed;
  const how = w.model === 'rr' ? `Ước tính thận trọng: lấy R:R tại giá vào dự kiến (mục tiêu càng xa càng khó chạm trước) rồi chỉ cộng phần lợi thế chắc chắn của ${nVi(g.L ? ed.nL : ed.nS)} lệnh ${side} có tín hiệu trong quá khứ (mức thấp của khoảng tin cậy, xét cả 60 ngày gần nhất), nên con số thường thấp hơn mức trung bình đã đo. Mô hình chi tiết chưa dự đoán tốt hơn trên dữ liệu mới nên app dùng cách đơn giản này.`
    : `Ước tính từ ${nVi(lr.n)} lệnh quá khứ của ${S.score.ids.length} coin bằng ${w.model === 'ml' ? 'mô hình học máy (cây quyết định)' : 'hồi quy logistic'}; mô hình đã được kiểm tra trên giai đoạn mới mà nó chưa thấy.`;
  return `<div class="pwbox"><b>🎯 Tỷ lệ thắng nếu vào lệnh ${side} theo tín hiệu: khoảng ${P}%</b> ${def}. ${at}; với phí Binance cần trên ${BE}% mới có lãi, nên lệnh này <b class="${v[0]}">${v[1]} (${fmtR(w.ev)} mỗi lệnh)</b>.
    <span class="pwex" style="display:block;margin-top:4px">${ex100(w.p, w.win, w.loss, risk$(), v[0])}</span>
    <span class="mute">${how} Đo thật: ${MEAS514}, nên con số này chưa phải lợi thế đã kiểm chứng. Vẫn là xác suất, không phải chắc chắn.</span></div>`;
}
/* ---------- Bản 21.18: 🪜 kế hoạch nhồi lệnh 3 bậc theo quy tắc 25/12/2026 cho tín hiệu LONG/SHORT (tham khảo) ---------- */
// Lệnh gốc ở cùng giá vào với ô 🎯 (giá hiện tại nếu đang trong vùng vào, nếu không thì mép vùng vào). Chỉ cho mã có hợp đồng vĩnh cửu USDT trên Futures
// (Q.hasPerp: null khi chưa biết, ví dụ chế độ giả lập, thì vẫn hiện).
function dcaOf(g) {
  if (!g || g.level < 2 || !(g.st[0] === 'in' || g.st[0] === 'wait') || Q.hasPerp(g.id) === false) return null;
  const pl = g.plan, e0 = Q.entryAt(pl, g.L, g.st[0], g.price > 0 ? g.price : price(g.id)), e = Q.rrAt(g.L, e0, pl.sl, pl.targets[0]) > 0 ? e0 : pl.entry;
  return dcaRule(g.L, e, pl.sl, pl.targets[0], g.id);
}
// Bản 21.36: đòn bẩy tối đa và MMR bậc 1 của từng mã cho ô 🪜, cùng file Binance 26/12 với bảng 📐 (levOf). Mã không có trong file
// (giá giả lập, mã niêm yết sau ngày đó) thì vẫn dùng mức cao nhất quy tắc cho phép như trước. cvOk: mã đạt điều kiện quy tắc 25/12.
function dcaLev(id) { try { const b = Q.perpOf(id); return b ? levOf(b + 'USDT') : null; } catch { return null; } }
function dcaRule(L, e, sl1, tp1, id) {
  const v = dcaLev(id), d = Q.dcaLadder(L, e, sl1, tp1, v && v.mmr >= 0 && v.mmr < 0.5 ? { mmr: v.mmr } : {});
  if (d) { d.cv = v; d.cvOk = v ? v.lev >= Q.DCA_RULE.lev && v.mmr <= Q.DCA_RULE.mmr + 1e-9 : null; }
  return d;
}
// Mã quy tắc 25/12 loại (đòn bẩy tối đa dưới 8x hoặc MMR bậc 1 trên 2.5%): ghi rõ vì sao, không hiện bảng nhồi
function dcaOut(d, coin, where) {
  const v = d.cv, R = Q.DCA_RULE, side = d.L ? 'LONG' : 'SHORT', lowLev = v.lev < R.lev, hiMmr = v.mmr > R.mmr + 1e-9;
  const why = [lowLev ? `đòn bẩy tối đa ${v.lev}x, cần từ ${R.lev}x` : '', hiMmr ? `MMR bậc 1 ${pcV(v.mmr)}, quy tắc cho tới ${pcV(R.mmr)}` : ''].filter(Boolean).join('; ');
  const nx = j => j < d.n - 1 ? d.P[j + 1] : d.sl, j = d.st.findIndex((x, k) => d.L ? x.liq > nx(k) : x.liq < nx(k));
  const who = j === 0 ? `lệnh gốc ${side} Isolated ${R.lev}x` : j === d.n - 1 ? `lệnh đã khớp đủ 4 phần (Isolated ${R.lev}x)` : `lệnh gốc cùng ${j} bậc nhồi (Isolated ${R.lev}x)`;
  const mm = lowLev ? `<p class="small">Đòn bẩy tối đa ${v.lev}x thấp hơn ${R.lev}x, nên không đặt được lệnh Isolated ${R.lev}x như quy tắc.</p>`
    : j < 0 ? `<p class="small">Ở MMR ${pcV(v.mmr)}, giá thanh lý vẫn nằm ngoài các bậc nhồi, nhưng MMR vượt mức quy tắc cho phép nên quy tắc vẫn loại mã này.</p>`
    : `<p class="small">Ở MMR ${pcV(v.mmr)}, ${who} bị thanh lý (sàn tự đóng lệnh) ở giá khoảng <b>${fmtP(d.st[j].liq)}</b>, trước khi giá tới ${j < d.n - 1 ? `bậc nhồi ${j + 1} (${fmtP(d.P[j + 1])})` : `giá cắt lỗ (${fmtP(d.sl)})`}${j < d.n - 1 ? ', nên không nhồi đủ 3 bậc' : ', nên sàn đóng lệnh trước khi tới cắt lỗ của quy tắc'}.</p>`;
  return `<details class="ckd dcad dcaout"${where === 'coin' ? ' open' : ''}><summary>🪜 Nhồi 3 bậc theo quy tắc 25/12 cho lệnh ${side} này: <b class="dn">quy tắc loại mã này</b> (${why})</summary>
    <p class="small">Quy tắc 25/12 chỉ nhồi 3 bậc trên mã có đòn bẩy tối đa từ ${R.lev}x và MMR bậc 1 tới ${pcV(R.mmr)} (MMR là tỷ lệ ký quỹ tối thiểu phải giữ, Binance đặt riêng cho từng mã), để lệnh Isolated ${R.lev}x còn chỗ nhồi đủ 3 bậc trước khi bị thanh lý. Mã ${esc(coin)}: đòn bẩy tối đa ${v.lev}x, MMR bậc 1 ${pcV(v.mmr)} (file Binance ngày ${LEV26.at}).</p>
    ${mm}
    <p class="small mute">${where === 'board' ? 'Tín hiệu của app cho mã này vẫn hiện như thường; ô 🎯 ở trên là lệnh vào 1 lần.' : 'Tín hiệu của app cho mã này vẫn hiện như thường trên bảng Tín hiệu (lệnh vào 1 lần).'} Chỉ cách nhồi 3 bậc là quy tắc 25/12 không dùng cho mã này. Đây là xác suất kỹ thuật, không phải lời khuyên đầu tư.</p>
  </details>`;
}
const pc1 = x => (x * 100).toFixed(1) + '%', pcV = x => +(x * 100).toFixed(3) + '%', pc2 = x => (x * 100).toFixed(2) + '%';
function dcaHtml(d, coin, where) {
  if (!d) return '';
  if (d.cv && d.cvOk === false) return dcaOut(d, coin, where);   // bản 21.36
  const side = d.L ? 'LONG' : 'SHORT', last = d.st[d.n - 1], up = d.L ? '+' : '−', dn = d.L ? '−' : '+', r = d.r;
  const rows = d.st.map((x, j) => `<tr><td>${j ? `Nhồi bậc ${j}<small class="mute">${dn}${pcV(r.lv[j - 1])} so với giá vào</small>` : 'Lệnh gốc<small class="mute">phần 1, ở giá vào</small>'}</td><td><b>${fmtP(x.px)}</b></td>`
    + `<td><b class="up">${fmtP(x.tp)}</b><small class="mute">${j ? `giá trung bình ${fmtP(x.avg)} ${up} ${pcV(r.tpf)}` : `giá vào ${up} ${pcV(r.tp0)}`}; lãi ròng +${fmtU(x.win)}</small></td></tr>`).join('');
  const one = d.one, cmp = !one ? '' : `<div class="dcat"><table><thead><tr><th></th><th>Vào 1 lần<small class="mute">cắt lỗ và chốt lời 1 của tín hiệu</small></th><th>Nhồi 3 bậc<small class="mute">theo quy tắc</small></th></tr></thead><tbody>
    <tr><td>Chạm chốt lời trước cắt lỗ, nếu giá đi ngẫu nhiên</td><td>${pc1(one.pWin)}</td><td><b>${pc1(d.pWin)}</b></td></tr>
    <tr><td>Cần thắng trên, để có lãi (đã tính phí)</td><td>${pc1(one.need)}</td><td><b>${pc1(d.need)}</b></td></tr>
    <tr><td>Lãi mỗi lần thắng</td><td class="up">+${fmtU(one.win)}</td><td class="up">+${fmtU(d.st[0].win)} đến +${fmtU(last.win)}</td></tr>
    <tr><td>Mất mỗi lần thua</td><td class="dn">−${fmtU(d.loss)}</td><td class="dn">−${fmtU(d.loss)}</td></tr>
    <tr><td>Trung bình mỗi lệnh, nếu giá đi ngẫu nhiên</td><td class="${one.ev < 0 ? 'dn' : 'up'}">${fmtU(one.ev)}</td><td class="${d.ev < 0 ? 'dn' : 'up'}">${fmtU(d.ev)}</td></tr>
    </tbody></table></div><p class="small mute">Vào 1 lần ở đây có cỡ lệnh để chạm cắt lỗ cũng mất ${fmtU(d.loss)}, cho dễ so.</p>`;
  const ref = where === 'board' ? 'Ô 🎯 ở trên là tỷ lệ thắng của lệnh vào 1 lần theo bảng điểm.' : 'Tỷ lệ thắng trên bảng Tín hiệu là của lệnh vào 1 lần.';
  const liqWarn = d.liq0Pct < d.liqMin ? `<p class="warnbox small">⚠ Với lệnh ${side}, MMR bậc 1 của mã phải từ ${pc2(d.mmrMax0)} trở xuống thì giá thanh lý của lệnh gốc mới cách giá vào từ ${pct(d.liqMin)} trở lên như quy tắc yêu cầu. Ở MMR ${pcV(d.mmr)}, lệnh gốc thanh lý khi giá đi ngược ${pctS(d.liq0Pct * 100)}%.</p>` : '';
  return `<details class="ckd dcad"${where === 'coin' ? ' open' : ''}><summary>🪜 Nhồi 3 bậc theo quy tắc 25/12 cho lệnh ${side} này: chạm chốt lời khoảng <b>${pc1(d.pWin)}</b> số lần, nhưng cần trên <b>${pc1(d.need)}</b> mới có lãi</summary>
    <p class="small">Quy tắc nhồi lệnh 3 bậc (25/12/2026, Binance Futures, Isolated ${d.lev}x, tức ký quỹ riêng cho từng lệnh và đòn bẩy ${d.lev} lần): 4 phần cùng ký quỹ. Lệnh gốc vào ở giá vào; nếu giá đi ngược, nhồi 3 bậc ở ${dn}${pcV(r.lv[0])}, ${dn}${pcV(r.lv[1])} và ${dn}${pcV(r.lv[2])} so với giá vào. Chưa nhồi thì chốt lời khi giá đi đúng hướng ${pcV(r.tp0)}; đã nhồi thì chốt lời ở giá trung bình ${up} ${pcV(r.tpf)}. Cắt lỗ đặt để khớp đủ 4 phần rồi chạm cắt lỗ thì mất ${fmtU(r.slUsd)}.</p>
    <div class="dcat"><table><thead><tr><th>Bước</th><th>Giá</th><th>Chốt lời lúc đó</th></tr></thead><tbody>${rows}
    <tr><td>Cắt lỗ<small class="mute">khi đã khớp đủ 4 phần</small></td><td><b class="dn">${fmtP(d.sl)}</b></td><td class="dn">mất khoảng ${fmtU(d.loss)}<small class="mute">gồm ${fmtU(r.slUsd)} theo quy tắc và phí</small></td></tr></tbody></table></div>
    <p class="small">Mỗi phần: ký quỹ ${fmtU(d.margin)} × ${d.lev} = khoảng <b>${fmtU(d.leg)}</b> (lệnh gốc ≈ ${fmtQ(d.q[0])} ${esc(coin)}). Khớp đủ 4 phần: ký quỹ ${fmtU(d.margin * d.n)}, giá trị khoảng ${fmtU(d.total)}, giá trung bình ${fmtP(d.avg)}. Phí tính theo lệnh Limit (lệnh chờ ở giá đặt sẵn) cho vào lệnh và chốt lời (${pc2(r.mk)}), lệnh Market (khớp ngay theo giá đang có) cho cắt lỗ (${pc2(r.tk)}).</p>
    ${d.cv ? `<p class="small">Giá thanh lý (giá mà sàn tự đóng lệnh vì ký quỹ không còn đủ) với Isolated ${d.lev}x và MMR bậc 1 ${pcV(d.mmr)} của mã này (MMR là tỷ lệ ký quỹ tối thiểu phải giữ, Binance đặt riêng cho từng mã; theo file Binance ngày ${LEV26.at}, mã có đòn bẩy tối đa ${d.cv.lev}x, đạt điều kiện quy tắc: từ ${Q.DCA_RULE.lev}x và MMR tới ${pcV(Q.DCA_RULE.mmr)}): lệnh gốc khoảng <b>${fmtP(d.liq0)}</b>, khớp đủ 4 phần khoảng <b>${fmtP(d.liqAll)}</b>, cách giá cắt lỗ ${pctS(d.slGap * 100)}%.</p>`
      : `<p class="small">Giá thanh lý (giá mà sàn tự đóng lệnh vì ký quỹ không còn đủ) với Isolated ${d.lev}x, nếu MMR bậc 1 của mã là ${pcV(d.mmr)} (MMR là tỷ lệ ký quỹ tối thiểu phải giữ, Binance đặt riêng cho từng mã; ${pcV(d.mmr)} là mức cao nhất quy tắc cho phép): lệnh gốc khoảng <b>${fmtP(d.liq0)}</b>, khớp đủ 4 phần khoảng <b>${fmtP(d.liqAll)}</b>, chỉ cách giá cắt lỗ ${pctS(d.slGap * 100)}%. MMR thật của mã thấp hơn thì giá thanh lý xa hơn. ${D.live ? `Mã này chưa có trong file đòn bẩy và MMR của Binance ngày ${LEV26.at} (có thể mới niêm yết sau ngày đó), nên app dùng mức cao nhất quy tắc cho phép.` : `Ở chế độ giá giả lập app dùng mức này; với giá thật, app dùng MMR bậc 1 của từng mã theo file Binance ngày ${LEV26.at}.`}</p>`}
    ${liqWarn}${cmp}
    <p class="small">Nếu giá đi ngẫu nhiên: khoảng ${pct(d.st[1].reach)} số lệnh phải nhồi ít nhất 1 bậc, ${pct(last.reach)} phải nhồi đủ 3 bậc, và ${pc1(d.pSl)} chạm cắt lỗ. Một lần cắt lỗ mất bằng khoảng ${isFinite(d.ratio) ? d.ratio.toFixed(0) : '—'} lần chốt lời của lệnh gốc.</p>
    <p class="warnbox small">⚠ Nhồi giá không làm tín hiệu đúng hướng hơn. Tỷ lệ chạm chốt lời cao vì chốt lời gần và có thêm chỗ nhồi, nhưng một lần cắt lỗ mất bằng nhiều lần chốt lời, nên mức cần thắng để có lãi cũng cao theo. Nếu giá đi ngẫu nhiên, nhồi hay không thì trung bình mỗi lệnh vẫn lỗ khoảng bằng phí.</p>
    <p class="small dcahist"><b>Đo trên giá quá khứ</b> (28 coin của quy tắc, 25/3–25/12/2026, tối đa 6 coin cùng lúc, đã tính phí và funding): chốt lời 89.0% số lệnh khớp, vào ngẫu nhiên cùng giờ 89.2%; trung bình −$0.10 mỗi lệnh, chưa hơn vào ngẫu nhiên; có lúc sụt $3,828 so với đỉnh. Bản kéo cắt lỗ vào trong giá thanh lý cho kết quả y hệt; giới hạn 3 hoặc 2 coin cùng lúc cũng chưa hơn vào ngẫu nhiên. Kiểm lại khoảng 22/1/2027.</p>
    <p class="small mute">${ref} Các số trong bảng trên tính theo giá đi ngẫu nhiên. Đây là xác suất kỹ thuật, không phải lời khuyên đầu tư.</p>
  </details>`;
}
/* ---------- 🩺 Chẩn đoán khả năng thắng cho cả Long và Short (bản 17) ---------- */
function dxSet() { const sc = S.score; return sc && sc.dx && sc.dx.n && !!sc.sim === !D.live ? sc.dx : null; }
// Lý do cho phía đang có tín hiệu: dùng đúng mô hình của bảng Tín hiệu (học máy hoặc hồi quy logistic)
function sigWhy(w) {
  const lr = lrSet(); if (!w || (w.model !== 'ml' && w.model !== 'lr') || !w.x || !lr || !lr.m || lr.m.mu.length !== Q.LR_F.length) return [];
  const ml = mlSet(), pred = w.model === 'ml' && ml ? v => Q.calP(ml.cal, Q.gbmPred(ml.m, v)) : v => Q.calP(lr.cal, Q.lrPred(lr.m, v));
  return Q.pwWhy(pred, w.x, lr.m.mu, Q.LR_K, 0.015);
}
// Chẩn đoán một phía của một mã: khả năng chạm chốt lời 1 trước cắt lỗ, mức cần để hòa vốn, kỳ vọng mỗi lệnh và lý do.
// Phía đang có tín hiệu LONG/SHORT dùng đúng con số của bảng Tín hiệu. Phía còn lại và lúc chưa có tín hiệu (bản 21.2): cùng cách tính thận trọng
// với bảng Tín hiệu, R:R tại giá vào dự kiến và chỉ cộng phần lợi thế chắc chắn, học từ lệnh vào ngẫu nhiên cùng hướng (edx); chưa đủ thì tỷ lệ chung.
// Không dùng mô hình chẩn đoán (hồi quy logistic) nữa: khi kiểm tra trên dữ liệu thật ngày 22/12/2026 nó báo lệnh Long cao hơn thực tế.
function dxSide(id, L) {
  const g = signalOf(id); if (!g) return { L, err: 'data' };
  const a = g.a, mine = g.L === L, pl = mine ? g.plan : plan4h(a, L ? 'long' : 'short');
  if (!(pl && pl.entry > 0 && pl.sl > 0 && pl.targets && pl.targets[0] > 0)) return { L, err: 'data' };
  const st = mine ? g.st : stOf(pl, L, price(id)), sc = L ? a.scoreL : a.score;
  const o = { id, L, pl, st, sc, lv: mine ? g.level : 0, fee: L && !isFut(id) ? Q.FEE.spot : Q.FEE.fut };
  if (st[0] === 'x' || st[0] === 'past') return { ...o, err: st[0] };
  if (mine && g.level >= 2) {
    const w = wp(g), lr = lrSet();
    if (w) return { ...o, ...w, src: 'sig', avg: lr ? (L ? lr.long : lr.short).rate : null, why: sigWhy(w) };
  }
  if (!S.score || !!S.score.sim !== !D.live) return { ...o, err: 'noscore' };
  const dx = dxSet(); if (!dx || S.score.yv !== 21) return { ...o, err: 'old' };
  const sideR = L ? dx.long : dx.short, edx = S.score.edx, er = Q.edgeOk(edx, L);
  if (!er && !(sideR && sideR.n >= 30)) return { ...o, err: 'few' };
  const e0 = Q.entryAt(pl, L, st[0], price(id)), r0 = Q.rrAt(L, e0, pl.sl, pl.targets[0]), ef = r0 > 0 ? e0 : pl.entry, rf = r0 > 0 ? r0 : pl.rr[0];
  const p = er ? Q.edgePred(L ? edx.aL : edx.aS, rf) : sideR.rate;
  return { ...o, p, model: er ? 'rr' : false, src: 'dx', ef, rf, avg: sideR ? sideR.rate : null, why: [], ...Q.evR(p, ef, pl.sl, pl.targets[0], o.fee) };
}
// Vì sao phía chưa có tín hiệu chỉ có tỷ lệ chung (bản 21.2)
function dxWhy(L) {
  const ed = S.score && S.score.edx, n = ed ? (L ? ed.nL : ed.nS) || 0 : 0;
  return n < Q.ED_MIN ? `Mới có ${nVi(n)} lệnh ${L ? 'Long' : 'Short'} vào ngẫu nhiên đã có kết quả trong bảng điểm, cần ít nhất ${Q.ED_MIN} lệnh để tính theo R:R cho phía này.` : 'Cách tính theo R:R chưa dự đoán tốt hơn tỷ lệ chung trên dữ liệu mới.';
}
// Nút ở đầu phần chi tiết mỗi mã, kèm sẵn % của hai phía
function dxBtn(g) {
  const q = [true, false].map(L => { const s = dxSide(g.id, L); return s.p != null ? `<b class="${s.model ? Q.dxVerdict(s.ev).c : ''}">${L ? 'Long' : 'Short'} ${Math.round(s.p * 100)}%${s.model ? '' : ' (tỷ lệ chung)'}</b>` : ''; }).filter(Boolean);
  return `<button type="button" class="dxbtn" data-act="dx">🔍 Kiểm tra mã: khả năng thắng${q.length ? `<small>${q.join(' · ')}</small>` : ''}</button>`;
}
const DX_ERR = { x: 'Giá đã chạm mức cắt lỗ của kế hoạch phía này: không vào.', past: 'Giá đã chạy qua vùng vào của phía này: không đuổi theo, chờ kế hoạch mới.', data: 'Chưa đủ dữ liệu giá để lập kế hoạch cho phía này.', few: 'Chưa đủ lệnh quá khứ để ước tính (cần ít nhất 30 lệnh).', noscore: 'Chưa có số liệu.', old: 'Chưa có số liệu theo cách tính mới.' };
function dxCard(s) {
  const L = s.L, hd = `<div class="dxh"><b class="${L ? 'up' : 'dn'}">${L ? 'LONG' : 'SHORT'}</b><span class="small mute">${s.lv ? sigLabel({ level: s.lv, L }) : 'chưa có tín hiệu'}${s.sc != null ? ` · điểm ${s.sc}` : ''}</span></div>`;
  if (s.p == null) return `<div class="dxs">${hd}<p class="small ${s.err === 'noscore' || s.err === 'old' ? 'mute' : 'warn'}" style="margin:0">${DX_ERR[s.err] || DX_ERR.data}</p></div>`;
  const P = Math.round(s.p * 100), BE = Math.round(s.be * 100), v = s.model ? Q.dxVerdict(s.ev) : { c: 'warn', t: 'tỷ lệ chung' }, pl = s.pl, rf = s.rf ?? pl.rr[0], ef = s.ef ?? pl.entry;
  const r$ = risk$(), e$ = s.ev * r$;
  const up = s.why.filter(x => x.d > 0).slice(0, 3), dn = s.why.filter(x => x.d < 0).slice(0, 3);
  return `<div class="dxs v-${v.c}">${hd}
    <div class="dxp"><b class="${v.c}">${P}%</b><span>${s.model ? 'khả năng thắng' : 'tỷ lệ chung'}</span></div>
    <div class="dxbar" role="img" aria-label="Khả năng thắng ${P}%, cần trên ${BE}% mới có lãi"><i class="${v.c}" style="width:${Math.min(100, P)}%"></i><s style="left:${Math.min(100, BE)}%"></s></div>
    <div class="small">${s.model ? `Cần trên <b>${BE}%</b> mới có lãi: <b class="${v.c}">${v.t}</b>, trung bình ${fmtR(s.ev)} mỗi lệnh (khoảng ${e$ >= 0 ? '+' : '−'}${fmtU(Math.abs(e$))} khi mỗi lệnh rủi ro ${fmtU(r$)}).` : `Đây là <b>tỷ lệ chung</b> của mọi lệnh ${L ? 'Long' : 'Short'} trong quá khứ, chưa tính riêng R:R ${rf.toFixed(1)} của phía này (với R:R này cần trên <b>${BE}%</b> mới có lãi), nên app chưa kết luận.`}</div>
    ${s.model ? `<div class="small dxex">${ex100(s.p, s.win, s.loss, r$, v.c)}</div>` : ''}
    <div class="small mute">Vào ${fmtZ(pl.eLo, pl.eHi)} · cắt lỗ ${fmtP(pl.sl)} · chốt lời 1 ${fmtP(pl.targets[0])} · vào ở ${s.st[0] === 'in' ? 'giá hiện tại' : 'mép vùng'} ${fmtP(ef)} thì lãi gấp ${rf.toFixed(1)} lần lỗ${rf.toFixed(1) !== pl.rr[0].toFixed(1) ? ` (tính từ giữa vùng: ${pl.rr[0].toFixed(1)} lần)` : ''}${s.st[0] === 'wait' ? ` · ${esc(s.st[1])}` : ''}</div>
    ${s.avg != null && s.model ? `<div class="small mute">Trung bình ${s.src === 'sig' ? `các lệnh có tín hiệu ${L ? 'LONG' : 'SHORT'}` : `mọi lệnh ${L ? 'Long' : 'Short'}`} trong quá khứ: ${pct(s.avg)}</div>` : ''}
    ${up.length || dn.length ? `<ul class="dxw">${up.map(x => `<li class="up">▲ +${Math.round(x.d * 100)}%: ${esc(x.t)}</li>`).join('')}${dn.map(x => `<li class="dn">▼ −${Math.round(-x.d * 100)}%: ${esc(x.t)}</li>`).join('')}</ul>` : s.model === 'rr' ? `<p class="small mute" style="margin:0">${s.src === 'sig' ? 'Ước tính thận trọng theo R:R tại giá vào dự kiến của phía này (R:R là lãi gấp mấy lần lỗ; mục tiêu càng xa càng khó chạm trước), chỉ cộng phần lợi thế chắc chắn của các lệnh cùng hướng trước đây, vì mô hình chi tiết chưa dự đoán tốt hơn trên dữ liệu mới.' : `Ước tính thận trọng, cùng cách tính với bảng Tín hiệu: R:R tại giá vào dự kiến của phía này (R:R là lãi gấp mấy lần lỗ; mục tiêu càng xa càng khó chạm trước), chỉ cộng phần lợi thế chắc chắn của các lệnh ${L ? 'Long' : 'Short'} vào ngẫu nhiên trước đây.`}</p>` : s.model ? '' : `<p class="small mute" style="margin:0">${s.src === 'sig' ? allWhy(L) : dxWhy(L)}</p>`}
  </div>`;
}
function dxHTML(id) {
  const g = signalOf(id);
  if (!g) return `<p class="mute">${D.scanning ? 'Đang quét toàn sàn, mã này sẽ có dữ liệu sau ít phút.' : `Chưa có dữ liệu nến của ${esc(id)}.`}</p>`;
  const SS = [dxSide(id, true), dxSide(id, false)], sc = S.score, ok = SS.filter(s => s.p != null);
  const need = SS.find(s => s.err === 'noscore' || s.err === 'old');
  const ask = !need ? '' : scoreBusy ? `<div class="warnbox">Đang chấm điểm tín hiệu trên dữ liệu quá khứ: <span id="dxProg">${esc(scoreProg)}</span></div>`
    : `<div class="warnbox">${need.err === 'noscore' ? 'App cần chấm điểm tín hiệu trên dữ liệu quá khứ trước khi kiểm tra (khoảng 1–2 phút).' : 'Bảng điểm hiện có được chấm theo cách tính cũ, nên chưa có số liệu cho phía chưa có tín hiệu. Chấm lại một lần (khoảng 1–2 phút).'}
      <div class="row" style="margin-top:6px"><button type="button" class="sm pri" id="dxRun">Chấm điểm ngay</button></div></div>`;
  // Sự kiện mà con số chưa tính: hủy niêm yết, ngừng hợp đồng, nhãn theo dõi, tin vĩ mô Mỹ sắp ra
  const fl = flagOf(id), dead = !!(fl && fl.del), rw = [...new Set([...riskWarns(id, true), ...riskWarns(id, false)])];
  const warnB = rw.length ? `<div class="warnbox">${rw.map(w => '⚠ ' + esc(w)).join('<br>')}<br><span class="small">Khả năng thắng ở trên chưa tính các sự kiện này.</span></div>` : '';
  const good = ok.filter(s => s.model && s.ev > 0.05).sort((a, b) => b.ev - a.ev), best = dead ? null : good[0];
  const concl = !ok.length ? '' : dead ? `<div class="warnbox dxc">⛔ Không nên mở lệnh mới với ${esc(id)} vì Binance ${fl.del > Date.now() ? 'sắp hủy' : 'đã hủy'} niêm yết, dù con số ở trên thế nào.</div>` : best
    ? `<div class="okbox dxc">${good.length > 1 ? 'Cả hai phía đều có lợi thế trên số liệu quá khứ, phía' : 'Nếu vào lệnh, phía'} <b>${best.L ? 'LONG' : 'SHORT'}</b> ${good.length > 1 ? 'tốt hơn' : 'có lợi thế'}: khả năng thắng ${pct(best.p)}, cần trên ${pct(best.be)} mới có lãi. Vẫn có thể thua; luôn đặt cắt lỗ ngay khi vào lệnh.</div>`
    : !ok.some(s => s.model) ? `<div class="warnbox dxc">Bảng điểm chưa đủ dữ liệu để tính riêng cho mã này, nên app chưa kết luận phía nào có lợi thế. Người mới nên đứng ngoài, chờ tín hiệu tốt hơn.</div>`
    : `<div class="warnbox dxc">${ok.length > 1 ? 'Cả hai phía' : `Phía ${ok[0].L ? 'Long' : 'Short'}`} chưa có lợi thế: khả năng thắng chưa vượt rõ mức cần để có lãi. Người mới nên đứng ngoài, chờ tín hiệu tốt hơn.</div>`;
  const ck = best ? ckPlan(id, best.L, best.pl) : null, sd = best ? (best.L ? 'long' : 'short') : '';
  const lr = lrSet(), dx = dxSet(), src = new Set(ok.map(s => s.src)), notes = ['Thắng nghĩa là giá chạm chốt lời 1 trước khi chạm cắt lỗ, nếu giữ lệnh tới khi chạm một trong hai mức (app theo dõi tối đa 30 ngày; phần lớn lệnh chạm trong vài ngày). Khả năng thắng và mức cần đều tính tại giá vào dự kiến: giá hiện tại khi đang trong vùng vào, mép vùng khi chờ giá. Mức cần để có lãi đã tính phí Binance (Futures 0.05%, Spot 0.1% mỗi chiều).'];
  if (src.has('sig') && lr) notes.push(`Phía có tín hiệu LONG/SHORT dùng đúng con số trên bảng Tín hiệu, học từ ${nVi(lr.n)} lệnh có tín hiệu trong quá khứ.`);
  if (src.has('dx') && dx) notes.push(`${src.has('sig') ? 'Phía còn lại chưa có tín hiệu nên' : 'Khi chưa có tín hiệu LONG/SHORT,'} con số học từ ${nVi(dx.n)} lệnh vào ngẫu nhiên trong quá khứ của ${sc.ids.length} coin (mỗi 8 giờ app chọn ngẫu nhiên Long hoặc Short và vào theo kế hoạch của app)${ok.some(s => s.src === 'dx' && s.model === 'rr') ? ', cùng cách tính thận trọng với bảng Tín hiệu' : ''}.`);
  if (ok.some(s => s.why && s.why.length)) notes.push('Con số sau ▲ ▼ cho biết điều đó làm khả năng thắng cao hoặc thấp hơn bao nhiêu so với một tình huống trung bình; đây là quan hệ thống kê của giai đoạn đã chấm, có thể đổi khi thị trường đổi.');
  if (sc && ok.length) notes.push(`Bảng điểm chấm lúc ${fmtT(sc.t)}${D.live ? '' : ', trên giá giả lập'}. Tín hiệu chạy lại không dùng funding, hợp đồng mở và tỷ lệ Long/Short.`);
  return `<div class="dxtop"><b>${esc(id)}</b> ${fmtP(g.price)} · ${sigLabel(g)}${D.live ? '' : ' · <b class="dn">GIÁ GIẢ LẬP</b>'}</div>
    ${ask}<div class="dxg">${SS.map(dxCard).join('')}</div>${warnB}${concl}
    ${ck ? `<details class="ckd"><summary>📋 Bảng hỏi 5 câu trước khi vào lệnh ${best.L ? 'Long' : 'Short'}: <b class="${ck.verdict.c}">${ck.ok}/5 đạt</b></summary>${ckHTML(ck, false)}</details>` : ''}
    ${best ? `<div class="row"><button type="button" class="sm" data-dx="paper" data-side="${sd}">🧪 Giao dịch thử ${best.L ? 'Long' : 'Short'}</button><button type="button" class="sm" data-dx="calc" data-side="${sd}">🧮 Tính khối lượng</button></div>` : ''}
    <p class="small mute" style="margin:0">${notes.join(' ')}</p>
    <p class="small mute" style="margin:0">${DISC}</p>`;
}
let dxId = null;
function dxRender() { const el = $('dxOut'); if (el && dxId) el.innerHTML = dxHTML(dxId); }
function dxRefresh() { if ($('dDx').open) dxRender(); }
function openDx(id) {
  dxId = id && known(id) ? id : known(selCoin) ? selCoin : 'BTC';
  $('dxCoin').value = dxId; dxRender();
  if (!$('dDx').open) $('dDx').showModal();
}
async function dxGo() {
  const id = readCoin('dxCoin'); if (!id) return;
  $('dxCoin').value = id; dxId = id;
  if (!D.analysis[id]) { $('dxOut').innerHTML = `<p class="mute">Đang tải dữ liệu ${esc(id)}…</p>`; extraView.add(id); await loadCoin(Q.makeCoin(id), D.live); analyze(); }
  dxRender();
}
$('dxCoin').addEventListener('change', dxGo);
$('dxGo').onclick = dxGo;
$('dxX').onclick = $('dxClose').onclick = () => $('dDx').close();
$('dxOut').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'dxRun') { runScore(); dxRender(); return; }
  if (b.dataset.dx) { const id = dxId, side = b.dataset.side; $('dDx').close(); return b.dataset.dx === 'paper' ? openPaper({ id, side }) : openCalc({ id, side }); }
});
if ($('dxOpen')) $('dxOpen').onclick = () => { const q = ($('bdQ') && $('bdQ').value.trim().toUpperCase().replace(/USDT$/, '')) || ''; openDx(q && known(q) ? q : expId && known(expId) ? expId : selCoin); };
$('plDx').onclick = () => openDx(selCoin);
// Bảng điểm: nút Chẩn đoán cho phía chưa có tín hiệu. Bản 21.2: cùng cách tính thận trọng với bảng Tín hiệu, học từ lệnh vào ngẫu nhiên (edx);
// mô hình chẩn đoán (dx) chỉ còn cho tỷ lệ chung của từng hướng, không dùng cho con số nữa
function dxScoreHTML(sc) {
  const dx = sc.dx, ex = sc.edx; if (!dx || !dx.n) return '';
  const h = '<h4 style="margin:12px 0 4px">🔍 Nút Kiểm tra mã: phía chưa có tín hiệu</h4>';
  const side = L => {
    const k = L ? 'L' : 'S', nm = L ? 'LONG' : 'SHORT', n = ex ? ex['n' + k] || 0 : 0, aR = ex ? ex['a' + k + 'R'] : null, gen = pct((L ? dx.long : dx.short).rate);
    if (!Q.edgeOk(ex, L)) return `${nm}: ${n < Q.ED_MIN ? `mới có ${nVi(n)} lệnh đã có kết quả (cần ${Q.ED_MIN})` : 'cách tính theo R:R chưa tốt hơn tỷ lệ chung'}, nên nút ghi tỷ lệ chung ${gen}`;
    return `${nm} ${nVi(n)} lệnh: ở R:R 1 đo được ${pct(Q.edgePred(ex['a' + k + '0'], 1))}${aR != null ? `, riêng 60 ngày gần nhất ${pct(Q.edgePred(aR, 1))}` : ''}, app dùng ${pct(Q.edgePred(ex['a' + k], 1))}`;
  };
  const intro = `<p class="small" style="margin:0 0 6px">Phía đang có tín hiệu LONG/SHORT dùng đúng con số của bảng Tín hiệu. Phía còn lại học từ lệnh vào ngẫu nhiên: mỗi 8 giờ trong quá khứ, app chọn ngẫu nhiên Long hoặc Short và vào theo kế hoạch của app (${nVi(dx.n)} lệnh đã có kết quả). Từ bản 21.2 nút dùng cùng cách tính thận trọng với bảng Tín hiệu: lấy R:R tại giá vào dự kiến (nếu giá đi ngẫu nhiên, R:R 1 là 50%, R:R 2 là 33%) rồi chỉ cộng phần lợi thế chắc chắn của các lệnh cùng hướng (mức thấp của khoảng tin cậy 95%, lấy số thấp hơn giữa toàn bộ lệnh và 60 ngày gần nhất). ${side(true)}; ${side(false)}.</p>`;
  const old = '<p class="small mute" style="margin:4px 0 0">Trước bản 21.2, nút dùng một mô hình chi tiết (hồi quy logistic) cho phía này. Khi kiểm tra trên dữ liệu thật, mô hình đó báo lệnh Long cao hơn thực tế, nên app bỏ nó để nút Chẩn đoán và bảng Tín hiệu cùng một cách tính.</p>';
  if (!ex || ex.why) return h + intro + `<p class="small mute" style="margin:0">Chưa đủ lệnh để kiểm tra cách tính trên giai đoạn mới${ex ? ` (đang có ${nVi(ex.n)} lệnh đã có kết quả)` : ''}.</p>` + old;
  const sk = ex.skill, skT = Math.abs(sk * 100).toFixed(1).replace('.', ',') + '%', on = `Trên ${nVi(ex.nTest)} lệnh vào ngẫu nhiên ở giai đoạn mới (từ ${fmtDay(ex.testFrom, 1)})`;
  const v = !ex.nOk ? ['warnbox', `${on}, chưa hướng nào đủ ${Q.ED_MIN} lệnh để tính theo R:R ở thời điểm đó, nên chưa so được với tỷ lệ chung.`]
    : sk > 0.005 ? ['okbox', `${on}, cách tính của app có sai số thấp hơn tỷ lệ chung ${skT}.`]
    : sk >= -0.01 ? ['warnbox', `${on}, sai số của cách tính của app gần bằng tỷ lệ chung (${sk >= 0 ? 'thấp hơn' : 'cao hơn'} ${skT}). App vẫn dùng cách này vì tỷ lệ chung bỏ qua khoảng cách tới chốt lời.`]
    : ['warnbox', `${on}, cách tính của app có sai số cao hơn tỷ lệ chung ${skT}, nên nút ghi tỷ lệ chung.`];
  const sd = (ex.sideTab || []).map((x, j) => x.n ? `${j ? 'SHORT' : 'LONG'} ${nVi(x.n)} lệnh: thực tế ${pct(x.rate)}, app tính ${pct(x.pred)}, tỷ lệ chung ${pct(x.base)}` : '').filter(Boolean).join('; ');
  const rows = (ex.rrTab || []).map((x, j) => `<tr><td>${Q.ED_RR[j][2]}</td><td>${x.n}</td><td>${x.n ? pct(x.rate) : '—'}</td><td>${x.n ? pct(x.pred) : '—'}</td><td>${x.n ? pct(x.base) : '—'}</td></tr>`).join('');
  return h + intro + `<div class="${v[0]}">${v[1]} Mỗi đợt kiểm tra chỉ học từ những lệnh đã đủ 30 ngày để biết kết quả, như app lúc đó.</div>
    ${sd ? `<p class="small" style="margin:6px 0">Ở những lệnh vào ngẫu nhiên app đã tính theo R:R: ${sd}. App tính cao hơn thực tế nghĩa là đang lạc quan quá.</p>` : ''}
    <div class="scroll"><table class="sctab"><thead><tr><th>R:R tại giá vào</th><th>Số lệnh</th><th>Thực tế chạm chốt lời 1 trước</th><th>App tính (thận trọng)</th><th>Tỷ lệ chung</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="small mute" style="margin:4px 0 0">Chạm chốt lời dễ hơn thường đi kèm chốt lời gần (lãi ít hơn), nên nút Kiểm tra mã luôn so khả năng thắng với mức cần để có lãi của từng lệnh.</p>${old}`;
}

function detail(g) {
  const b = betaFor(g.id);
  const fc = (g.f.median / g.price - 1) * 100;
  return `<div class="bd" data-id="${esc(g.id)}">
    ${lightBox(g)}
    ${peBox(g)}
    ${dxBtn(g)}
    <p class="small dkpi"><span><span class="k">Điểm tín hiệu</span> <b>${g.sc}/100</b> <span class="mute">(không phải % thắng)</span></span><span><span class="k">Lãi/Lỗ</span> <b>${g.plan.rr[0].toFixed(1)}x</b>${tipB('rr')}</span><span><span class="k">Vốn hóa</span> ${capCell(g.id)}</span><span><span class="k">24h tới</span> ${pB(g.f.median)} <b class="${cls(fc)}">${fmtPct(fc)}</b></span></p>
    ${g.level === 3 && lightOf(g).c !== 'r' ? `<p class="small mute lv3n">Chữ “mạnh” nghĩa là điểm cao hơn, chưa phải thắng nhiều hơn: ${LV3NOTE}.</p>` : ''}
    ${flagBox(g.id)}${fwNote(g)}${macBox()}${ckDetail(g)}
    ${winBox(g)}${dcaHtml(dcaOf(g), g.id, 'board')}
    <p style="margin:0">${explain(g)}</p>
    <div class="sides">${['long', 'short'].map(sd => sideBox(g.a, g.id, sd, sd === g.side && g.level > 0)).join('')}</div>
    ${capBox(g.id)}
    ${extTable(g.id)}
    ${sfBox(g.id)}
    <div class="fcm">${g.F.map(([lab, f]) => `<div><span class="k">${lab} tới</span> <b>${fmtP(f.median)}</b> <span class="${cls(f.median - f.price)}">${fmtPct((f.median / f.price - 1) * 100)}</span><br><span class="k">80%:</span> ${fmtP(f.r80[0])} – ${fmtP(f.r80[1])}</div>`).join('')}</div>
    ${b ? `<p class="small" style="margin:0">${betaWords(g.id, b)}.</p>` : ''}
    ${flowLines(g)}
    ${liqBox(g)}
    ${pdBox(g.id)}
    <div class="row"><button class="sm pri" data-act="chart">Xem biểu đồ và bằng chứng</button><button class="sm" data-act="watch">${S.watch.includes(g.id) ? 'Bỏ theo dõi' : '+ Theo dõi'}</button><button class="sm" data-act="paper">🧪 Giao dịch thử</button><button class="sm" data-act="calc">🧮 Tính khối lượng</button><button class="sm" data-act="journal">Ghi vào nhật ký</button></div>
  </div>`;
}
function boardRow(g) {
  const pl = g.plan, f = g.f, fc = (f.median / g.price - 1) * 100, c24 = ch24(g.id), qv = D.tick[g.id]?.qv, x = ext(g.id, S.bdH);
  const kind = g.level ? (g.L ? 'long' : 'short') : 'wait', open = expId === g.id, lt = lightOf(g), ac = actLabel(g, lt);
  return `<div class="br is-${kind} lv${g.level} lt-${lt.c}${pzOf(g.price, pl.eLo, pl.eHi, pl.sl, pl.targets[0], pl.targets[1], f.median, x && x.pHi, x && x.pLo)} ${open ? 'open' : ''}" data-id="${esc(g.id)}" tabindex="0" role="button" aria-expanded="${open}">
    <span class="c-top"><span class="c-m"><i class="lamp ${lt.c}" title="${esc(lt.label)}"></i><b>${esc(g.id)}</b>${rgIcon(g.id)}${S.watch.includes(g.id) ? '<i class="star" title="Đang theo dõi">★</i>' : ''}${futTag(g.id)}${flagTag(g.id)}${D.live && qv && qv < 2e6 ? '<em class="lowl">Thanh khoản thấp</em>' : ''}${fwTag(g)}</span>
    <span class="c-p">${pB(g.price)} <b class="${cls(c24)}">${fmtPct(c24)}</b></span>
    <span class="c-cap" data-l="Vốn hóa">${capCell(g.id)}</span>
    <span class="c-s"><b class="pill ${kind} l${lt.c === 'r' ? Math.min(g.level, 2) : g.level}">${sigLabel(g, lt)}</b><span class="sc" title="Điểm tín hiệu từ 0 đến 100, không phải % thắng">${g.sc}<small> điểm</small></span>${g.level ? (g.conf ? '<small class="lean ok">đã xác nhận</small>' : '') : g.gate ? gateTag(g) : `<small class="lean">phía ${g.L ? 'Long' : 'Short'}</small>`}</span><span class="c-act ${ac.k}"><b>${ac.ic} ${ac.t}</b>${ac.sub ? `<small>${ac.sub}</small>` : ''}${!g.level && g.gate ? gateTag(g) : ''}</span></span>
    ${lt.c === 'r' ? `<span class="c-why">🔴 Nên tránh: ${esc(lt.why[0])}</span>` : ''}
    <span class="c-e" data-l="Vào">${zB(pl.eLo, pl.eHi)}</span>
    <span class="c-sl" data-l="Cắt lỗ">${pB(pl.sl)}${pl.wide ? volw(pl) : ''}</span>
    <span class="c-tp" data-l="Chốt lời">${pl.targets.slice(0, 2).map(pB).join(' · ')}</span>
    <span class="c-rr" data-l="Lãi/Lỗ">${pl.rr[0].toFixed(1)}x</span>
    <span class="c-st st-${g.st[0]}"><span class="stx">${g.st[1]}</span>${g.level >= 2 && wp(g) ? pwTag(g) : ''}</span>
    <span class="c-fc" data-l="24h tới">${pB(f.median)} <b class="${cls(fc)}">${fc >= 0 ? '▲' : '▼'}${Math.abs(fc).toFixed(1)}%</b></span>
    <span class="c-hi" data-l="Cao nhất ${hlName(S.bdH)}">${x ? `${pB(x.pHi)} <b class="up">+${pctS(x.upPct)}%</b>` : '—'}</span>
    <span class="c-lo" data-l="Thấp nhất ${hlName(S.bdH)}">${x ? `${pB(x.pLo)} <b class="dn">−${pctS(x.dnPct)}%</b>` : '—'}</span>
    ${rgRow(g.id)}${peRow(g)}${sfRow(g.id)}
  </div>${open ? detail(g) : ''}`;
}
function infoRow(id) {
  const t = D.tick[id], sk = D.skip[id];
  const why = sk?.why === 'new' ? `Mới niêm yết: mới có ${sk.bars} nến 4H, cần khoảng 60 nến (10 ngày) để chấm điểm Long/Short.`
    : sk?.why === 'err' ? 'Chưa tải được dữ liệu nến, app sẽ thử lại ở lần quét sau.'
    : D.scanning ? 'Đang quét toàn sàn, mã này sẽ có tín hiệu sau ít phút.' : 'Chưa quét tới mã này. Bấm nút 🔄 (quét lại toàn sàn) ở trên.';
  return `<div class="br is-none" data-id="${esc(id)}"><span class="c-m"><b>${esc(id)}</b>${futTag(id)}${flagTag(id)}</span><span class="c-p">${fmtP(t?.price)} <b class="${cls(t?.ch24)}">${fmtPct(t?.ch24)}</b></span><span class="c-note">${why}</span></div>`;
}
function renderIdeas() {
  if ($('qlBoard')) return;
  $('help').open = !S.helpClosed;
  $('bdF').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.f === bdF));
  BTC_T = Q.btcTrend(D.candles['BTC1d']);
  renderBtcBar(); renderDayBar(); renderMacBar(); renderScore();
  const all = Object.keys(D.analysis).map(signalOf).filter(Boolean);
  if (!all.length) { $('board').innerHTML = '<p class="mute">Đang tải dữ liệu…</p>'; return; }
  const n = (side, lv) => all.filter(g => g.level >= lv && (side === 'long') === g.L).length;
  const nFut = D.allIds.filter(isFut).length;
  const capsOk = Object.keys(D.caps).length > 0;
  $('bdSum').innerHTML = sumLine(all);
  $('bdSum2').innerHTML = `<b>${all.length}</b> mã đang phân tích, khung 4H${nFut ? ` (Binance có ${D.allIds.length} mã: ${D.allIds.length - nFut} Spot, ${nFut} chỉ có trên Futures)` : ''} · <b class="up">${n('long', 2)} LONG</b> · <b class="dn">${n('short', 2)} SHORT</b> · <b class="warn">${all.filter(g => g.level >= 2 && g.st[0] === 'in').length} đang trong vùng vào</b>${D.live ? ` · ${capsOk ? `<b class="bigcap">${D.allIds.filter(isBig).length}</b> mã vốn hóa trên 1 tỷ $` : D.capsBusy ? 'đang tải vốn hóa…' : 'chưa tải được vốn hóa, app sẽ tự thử lại'}` : ''}`;
  let list = all;
  const q = bdQ.trim().toUpperCase().replace(/USDT$/, '');
  let extra = [], gone = [];
  if (q) {
    list = list.filter(g => g.id.includes(q));
    const have = new Set(list.map(g => g.id));
    extra = D.allIds.filter(id => id.includes(q) && !have.has(id) && !D.analysis[id]).sort((a, b) => b.startsWith(q) - a.startsWith(q));
    if (D.live) gone = Q.excludedIds().filter(id => id.includes(q) && !D.tick[id]).sort((a, b) => (b === q) - (a === q) || b.startsWith(q) - a.startsWith(q) || a.length - b.length).slice(0, 8);
  }
  // Chưa có vốn hóa (đang tải hoặc CoinGecko lỗi): tạm chỉ giữ coin giao dịch trên 100 triệu $/ngày để chế độ người mới không trống
  if (S.bdNewbie) list = list.filter(g => (!D.live || (capsOk ? isBig(g.id) : (D.tick[g.id]?.qv || 0) >= 1e8)) && !g.plan.wide && !isIdx(g.id) && (!D.live || (D.tick[g.id]?.qv || 0) >= 1e7));
  if (bdF === 'long') list = list.filter(g => g.L && g.level >= 1);
  if (bdF === 'short') list = list.filter(g => !g.L && g.level >= 1);
  if (bdF === 'in') list = list.filter(g => g.level >= 1 && g.st[0] === 'in');
  if (bdF === 'watch') list = list.filter(g => S.watch.includes(g.id));
  // Bản 21.5: đếm và lọc theo màu đèn, dùng chung được với LONG/SHORT/Trong vùng vào
  const LTC = new Map(), ltOf = g => { let c = LTC.get(g.id); if (!c) LTC.set(g.id, c = lightOf(g).c); return c; };
  const ltN = { g: 0, y: 0, r: 0 }; for (const g of list) ltN[ltOf(g)]++;
  $('bdLt').innerHTML = [['g', '🟢', 'xanh'], ['y', '🟡', 'vàng'], ['r', '🔴', 'đỏ']].map(([k, ic, t]) => `<button type="button" data-lt="${k}" class="${bdLt === k ? 'on' : ''}" aria-pressed="${bdLt === k}">${ic} <span class="lw">Đèn </span>${t} <b>${ltN[k]}</b></button>`).join('') + tipB('lt');
  fitLt();
  if (bdLt) list = list.filter(g => ltOf(g) === bdLt);
  const qv = id => D.tick[id]?.qv || 0, act = g => g.level ? 0 : 1;
  const by = {
    strong: (x, y) => y.level - x.level || y.sc - x.sc,
    near: (x, y) => act(x) - act(y) || Math.abs(x.dist) - Math.abs(y.dist),
    rr: (x, y) => act(x) - act(y) || y.plan.rr[0] - x.plan.rr[0],
    vol: (x, y) => qv(y.id) - qv(x.id),
    move: (x, y) => Math.abs(ch24(y.id) || 0) - Math.abs(ch24(x.id) || 0),
    hi: (x, y) => (ext(y.id, S.bdH)?.upPct || 0) - (ext(x.id, S.bdH)?.upPct || 0),
    lo: (x, y) => (ext(x.id, S.bdH)?.dnPct || 0) - (ext(y.id, S.bdH)?.dnPct || 0),
    cap: (x, y) => capOf(y.id) - capOf(x.id),
    ev: (x, y) => (wp(y)?.model ? wp(y).ev : -9) - (wp(x)?.model ? wp(x).ev : -9) || y.level - x.level || y.sc - x.sc
  };
  const cmp = by[bdSort] || by.strong, big = {}, lo = {};
  if (S.bdCapFirst && D.live) for (const g of list) big[g.id] = isBig(g.id) ? 1 : 0;
  if (S.bdNewbie) for (const g of list) lo[g.id] = { g: 0, y: 1, r: 2 }[ltOf(g)];
  list.sort((x, y) => (S.bdNewbie ? lo[x.id] - lo[y.id] : 0) || (S.bdCapFirst && D.live ? big[y.id] - big[x.id] : 0) || cmp(x, y));
  $('bhHi').textContent = `Cao nhất ${hlName(S.bdH)}`; $('bhLo').textContent = `Thấp nhất ${hlName(S.bdH)}`;
  $('board').classList.toggle('cmp', S.bdCmp !== false); renderTlBtn(); $('gdBtn').classList.toggle('news', !$('macBar').hidden);
  const none = q && !list.length && !extra.length
    ? `<p class="mute">Không tìm thấy mã “${esc(q)}” trên Binance (cả Spot và Futures USDⓈ-M)${D.live ? '' : ' trong danh sách giả lập'}. Kiểm tra lại tên mã.</p>`
    : `<p class="mute">Không có mã nào khớp bộ lọc${S.bdNewbie ? ' trong chế độ người mới (chỉ coin vốn hóa trên 1 tỷ $, thanh khoản trên 10 triệu $/ngày, cắt lỗ không quá xa)' : ''}${bdLt ? `. Đang lọc ${{ g: '🟢 Đèn xanh', y: '🟡 Đèn vàng', r: '🔴 Đèn đỏ' }[bdLt]}: bấm lại nút đó để bỏ lọc` : ''}.</p>`;
  $('board').innerHTML = (list.length || extra.length ? list.slice(0, bdLimit).map(boardRow).join('') + extra.slice(0, 20).map(infoRow).join('') : gone.length ? '' : none) + gone.map(whyRow).join('');
  const more = $('bdMore'); more.hidden = list.length <= bdLimit; more.textContent = `Xem thêm (${list.length - bdLimit} mã nữa)`;
  lastAll = all; liveRows(list.slice(0, bdLimit)); renderDigest(all);
  renderScanStatus();
}
let lastAll = null;
function renderBtcBar() {
  const el = $('btcBar'); if (!el) return;
  const b = BTC_T; el.hidden = !b;
  if (!b) return;
  const txt = b.dir === 'up' ? `<b class="up">Tăng</b>: giá cao hơn đường trung bình 50 ngày ${b.gap.toFixed(1)}% và đường này đang đi lên. Thuận lợi hơn cho Long; Short altcoin lúc này ngược xu hướng.`
    : b.dir === 'down' ? `<b class="dn">Giảm</b>: giá thấp hơn đường trung bình 50 ngày ${Math.abs(b.gap).toFixed(1)}% và đường này đang đi xuống. Long altcoin lúc này rủi ro hơn, app không bật đèn xanh cho lệnh Long ngược xu hướng.`
    : `<b class="warn">Đi ngang</b>: giá quanh đường trung bình 50 ngày (${b.gap >= 0 ? '+' : ''}${b.gap.toFixed(1)}%). Thị trường chưa có hướng rõ, nên vào lệnh nhỏ.`;
  const rg = regOf('BTC');
  el.innerHTML = `<span class="k">Xu hướng BTC (khung ngày)</span> ${txt}${rg ? ` <span class="k">Mấy ngày gần đây (khung 4H)</span> <b class="rgc ${rg.key}">${rg.icon} ${rg.name}</b>.` : ''}`;
}
async function openDetail(id, side) {
  if (!D.candles[id + '1d'] && !CL().some(c => c.id === id)) {
    extraView.add(id); toast('Đang tải đủ dữ liệu ' + id + '…');
    await loadCoin(Q.makeCoin(id), D.live); analyze();
  }
  selCoin = id; pkSide = side;
  if (location.hash === '#peak') renderPeak(); else location.hash = 'peak';
}
const ROADMAP = [
  ['Đã có', 'Gợi ý Short và Long kèm vùng vào, cắt lỗ, mục tiêu chốt lời, lãi gấp mấy lần lỗ, khối lượng'],
  ['Đã có', 'Chạy thử công thức trên giá quá khứ cho cả tín hiệu đỉnh và đáy, tự hiệu chỉnh trọng số'],
  ['Đã có', 'Bảng tín hiệu toàn sàn: mỗi mã một dòng, lọc, sắp xếp, hướng dẫn cách đọc'],
  ['Đã có', 'Toàn bộ cặp USDT trên Binance: tìm kiếm, danh sách theo dõi, quét toàn sàn, thông báo gợi ý Short/Long'],
  ['Đã có', 'Tiên đoán giá 24h / 7 ngày / 30 ngày: giá dự kiến, vùng 50% và 80%, xác suất chạm kháng cự và hỗ trợ'],
  ['Đã có', 'Thêm các mã chỉ có trên Binance Futures, tìm kiếm báo rõ lý do khi mã chưa có tín hiệu'],
  ['Đã có', 'Giá cao nhất và thấp nhất dự kiến trong 1 đến 6 tháng'],
  ['Đã có', 'Cắt lỗ không xa quá 20%, cảnh báo mã biến động quá mạnh, mục tiêu chốt lời luôn là giá dương'],
  ['Đã có', 'Rà soát toàn bộ Binance: bỏ cổ phiếu token hóa và mã đã ngừng giao dịch, thêm chỉ số BTCDOM và ALL, tìm kiếm báo rõ lý do'],
  ['Đã có', 'Vốn hóa, lượng lưu hành, tổng cung, lịch mở khóa token; coin vốn hóa trên 1 tỷ $ xếp lên đầu'],
  ['Đã có', 'Công cụ người mới: chế độ chỉ coin lớn, đèn xanh/vàng/đỏ kèm lý do, lọc theo xu hướng BTC, cảnh báo mở khóa lớn'],
  ['Đã có', 'Giao dịch thử bằng tiền ảo theo giá thật: tự khớp lệnh, chốt lời từng phần, dời cắt lỗ về hòa vốn, tính phí Binance'],
  ['Đã có', 'Bảng điểm tín hiệu: chạy lại công thức trên 5 tháng dữ liệu của 30 coin lớn, so với vào lệnh ngẫu nhiên, theo đèn, hướng, xu hướng BTC; sổ tự ghi tín hiệu thật'],
  ['Đã có', 'Máy tính khối lượng và đòn bẩy cho từng lệnh: ký quỹ, giá thanh lý ước tính, đòn bẩy nên dùng; giới hạn lỗ tối đa mỗi ngày và số lệnh thua liên tiếp'],
  ['Đã có', 'Tiên đoán giá theo biến động thay đổi (GARCH) và đuôi dày (Student-t); tự chấm vùng 50/80/95% trên dữ liệu thật và tự hiệu chỉnh độ rộng; tắt độ nghiêng nếu không đoán hướng tốt hơn tung đồng xu'],
  ['Đã có', 'Xác suất chạm chốt lời trước cắt lỗ cho từng lệnh (một công thức thống kê, kiểm tra trên giai đoạn mới) và kỳ vọng lãi/lỗ theo R; sắp xếp bảng theo kỳ vọng'],
  ['Đã có', 'Đi theo BTC: độ nhạy beta, tương quan, kịch bản khi BTC tăng hoặc giảm mạnh trong 7 ngày'],
  ['Đã có', 'Cảnh báo khi các lệnh đang mở (giao dịch thử và nhật ký) chạy cùng một hướng hoặc triệt tiêu nhau; số lệnh độc lập thực tế'],
  ['Đã có', 'Nhật ký có ô chốt lời; báo khi giá tới gần hoặc chạm cắt lỗ, chốt lời của lệnh thật đang mở'],
  ['Đã có', 'Chế độ thị trường của từng coin (xu hướng tăng, giảm, đi ngang, nén chặt, biến động mạnh); bảng điểm theo từng chế độ'],
  ['Đã có', 'Dòng tiền mua/bán chủ động và CVD từ nến Binance, phát hiện phân kỳ CVD; đưa vào mô hình xác suất thắng'],
  ['Đã có', 'Giá, trạng thái và tiên đoán 24h trên bảng cập nhật từng giây khi app đang mở; đếm ngược nến 4H, tự tính lại tín hiệu khi nến đóng; báo ngay khi giá mã đang theo dõi vào vùng vào'],
  ['Đã có', 'Hồ sơ khối lượng (POC, vùng giá trị 70%, vùng giao dịch dày và mỏng) trên biểu đồ, trong chi tiết, bảng điểm và mô hình xác suất'],
  ['Đã có', 'So sánh 5 cách thoát lệnh và khoảng cắt lỗ trong bảng điểm (mức lỗ và mức lãi lớn nhất trong lúc giữ lệnh); cắt lỗ trượt theo mức dao động trung bình một nến cho giao dịch thử; gợi ý dời cắt lỗ cho lệnh thật đang lãi'],
  ['Đã có', 'Bản tin sáng: xu hướng BTC, 3 lệnh LONG và 3 lệnh SHORT đáng chú ý nhất, mở khóa token, lệnh của bạn; gửi Telegram mỗi ngày'],
  ['Đã có', 'Thanh lý trực tiếp toàn sàn Binance Futures (1 giờ, 24 giờ, từng coin) và vùng thanh lý ước tính trên biểu đồ, trong chi tiết'],
  ['Đã có', 'Lịch tin vĩ mô Mỹ (FOMC, CPI, NFP) theo giờ máy bạn: nhắc trước 2 ngày, cảnh báo khi vào lệnh, bảng điểm cho lệnh mở sát giờ tin'],
  ['Đã có', 'Cảnh báo mã bị Binance gắn nhãn theo dõi (Monitoring), sắp hủy niêm yết Spot hoặc ngừng hợp đồng Futures; báo ngay nếu bạn đang theo dõi hoặc có lệnh'],
  ['Đã có', 'Mô hình học máy (60 cây quyết định) chạy ngay trong trình duyệt, chỉ dùng khi bảng điểm cho thấy tốt hơn công thức thống kê đang dùng, trên dữ liệu mới'],
  ['Đã có', 'Bảng hỏi 5 câu trước khi vào lệnh (xu hướng, tin tức và sự kiện, cắt lỗ và chốt lời, khối lượng, giới hạn lỗ hôm nay) trong máy tính khối lượng, giao dịch thử, chi tiết mã và nhật ký; so lệnh đạt với lệnh không đạt'],
  ['Đã có', 'Lịch sử funding và hợp đồng mở trong bảng điểm (funding là phí phe Long và phe Short trả nhau trên Futures): so lệnh vào lúc funding quá cao, hợp đồng mở tăng hay giảm mạnh; đèn chỉ đổi khi bảng điểm cho thấy funding quá cao làm lệnh kém hơn'],
  ['Đã có', 'Nút 🩺 Chẩn đoán khả năng thắng cho cả Long và Short ở mọi mã, cả lúc chưa có tín hiệu: % thắng, mức cần để hòa vốn, kỳ vọng mỗi lệnh; từ bản 21.2 dùng cùng cách tính thận trọng với bảng Tín hiệu, nên cùng một mã thì hai chỗ cùng một con số'],
  ['Đã có', 'Bảng Tín hiệu ghi rõ “Tỷ lệ thắng ~N% (cần trên M% mới có lãi)” cho lệnh theo hướng tín hiệu và “điểm” sau số điểm; thẻ trên điện thoại không còn chữ đè lên giá'],
  ['Đã có', 'Giá coin rất nhỏ (SHIB, PEPE, BONK…) không còn bị bẻ đôi hay đè sang cột bên cạnh trên máy tính; giá dưới 0.000001 viết đủ số 0 thay vì kiểu 4.5e-7'],
  ['Đã có', 'Chỉ gắn Nghiêng/LONG/SHORT khi cùng chiều xu hướng 4 giờ của coin (đo 9 tháng trên 60 coin: lệnh ngược xu hướng thua sau phí); ngược xu hướng thì ghi CHỜ kèm lý do. Đèn xanh không bật khi tỷ lệ thắng thấp hơn mức cần để có lãi'],
  ['Đã có', 'Giải thích chữ chuyên môn ngay tại chỗ cho người mới: RSI, ATR, năng lượng, độ rộng Bollinger, funding, hợp đồng mở, tỷ lệ Long/Short, các trạng thái đỉnh (Yên tĩnh, Đang chồng chập, Đã sụp đổ); % xác suất ghi rõ “khả năng” để không nhầm với % giá tăng giảm (bản 21.3)'],
  ['Đã có', 'Short khi giá đã thấp hơn đường EMA20 khung 4 giờ từ 3 lần ATR trở lên ghi CHỜ kèm dòng “Short khi giá đã rơi xa” (đo 4 tháng trên 513 coin Binance: Short vào lúc đó thắng khoảng 62%, dưới mức cần để hòa vốn khoảng 74.5%, với chốt lời 1.5%/cắt lỗ 4% và lỗ 0.7% mỗi lệnh sau phí) (bản 21.4)'],
  ['Đã có', 'Bảng Cao nhất/Thấp nhất có thêm 1 giờ, 4 giờ, hôm nay (24 giờ) cùng 1–6 tháng, hiệu chỉnh và kiểm chứng trên nến Binance thật (1 giờ, 4 giờ chạm 44–53% số lần; 24 giờ 42–57%; 1–6 tháng trung bình 45–65%, công thức cũ 31–74%); giao diện gọn cho điện thoại: dòng tóm tắt, nút 📖 Bản tin & Hướng dẫn, nút lọc 🟢🟡🔴, ⚙️ Bộ lọc, 🔄, thẻ coin gọn với nhãn lớn và biên độ 1 giờ/4 giờ/24 giờ, nút ? giải thích, dòng Lưu ý thu gọn, 🔍 Kiểm tra mã, Lãi/Lỗ thay R:R (bản 21.5)'],
  ['Đã có', 'Bảng Cao nhất/Thấp nhất trong chi tiết mỗi mã có thêm mức gần (khoảng 8/10 khả năng chạm) và mức xa (khoảng 2/10) cho mọi khung từ 1 giờ đến 6 tháng; kiểm chứng trên nến Binance thật: mức gần được chạm 73–84% số lần (1–6 tháng trung bình 77–91%), mức xa 15–27% (1–6 tháng 18–31%); thẻ coin trên bảng giữ nguyên (bản 21.6)'],
  ['Đã có', 'Bảng 📈 Top 5 nến 4h tăng mạnh nhất ngay trên bảng Tín hiệu: 5 hợp đồng Futures USDT vĩnh cửu có giá hiện tại cao hơn giá mở của nến 4h đang chạy nhiều nhất, kèm giá hiện tại, giá mở nến, giờ mở và đóng nến, giờ cập nhật; tự làm mới 5 phút một lần khi app đang mở, chỉ chạy với giá thật (bản 21.7)'],
  ['Đã có', 'Dòng ghi chú ngay dưới bảng 📈 Top 5 nến 4h: kiểm thử 20/8–21/12/2026 trên 514 hợp đồng cho thấy Short các mã trong bảng thắng 72.8%, thấp hơn Short mã ngẫu nhiên cùng giờ (73.2%) và dưới mức cần để hòa vốn (74.5%), lỗ ròng trung bình 0.10% mỗi lệnh sau phí; đặt Limit cao hơn giá hay trên đỉnh nến 4h còn kém hơn (bản 21.8)'],
  ['Đã có', 'Bảng 📈 Coin tăng từ 5% trong nến đang chạy thay cho Top 5 nến 4h: mọi hợp đồng Futures USDT vĩnh cửu tăng từ 5% trở lên so với giá mở nến, có nút chọn khung 4h, 6h, 12h, 1 ngày, 3 ngày, 1 tháng, 2 tháng, 3 tháng kèm số mã mỗi khung; cách tính giống bản tin mỗi giờ (nến 2 tháng, 3 tháng ghép từ nến tháng theo lịch; nến 3 ngày đọc riêng từng mã); giá mở chỉ tải lại khi nến đổi, giá làm mới 5 phút một lần (bản 21.9)'],
  ['Đã có', 'Bảng 📈 Coin tăng từ 5% hiện ngay khi mở app: danh sách lần trước hiện liền kèm giờ cập nhật; giá mở nến lấy qua luồng trực tiếp của Binance, không tốn lượt gọi; mã nào luồng không trả mới tải từng mã như cũ (bản 21.10; đo trên giá thật ngày 24/12, luồng chỉ kịp trả khoảng 1/5 số mã, bản 21.14 sửa)'],
  ['Đã có', 'Bảng 📉 Coin giảm từ 5% trong nến đang chạy ngay dưới bảng tăng: cùng 8 khung nến từ 4h đến 3 tháng, xếp từ mã giảm nhiều nhất; dùng chung giá mở và giá hiện tại với bảng tăng nên không tốn thêm lượt gọi Binance; mỗi bảng nhớ khung đã chọn và trạng thái mở/thu gọn riêng (bản 21.11)'],
  ['Đã có', 'Lời giải thích dễ hiểu hơn cho người mới: ba đường EMA20, EMA50, EMA200 trên biểu đồ, R:R trong hộp 🩺 Chẩn đoán, ATR trong Giao dịch thử, backtest trong Cài đặt; tỷ lệ thắng trong lộ trình ghi kèm mức cần để hòa vốn (bản 21.12)'],
  ['Đã có', 'Ví dụ 100 lệnh bằng tiền ngay dưới tỷ lệ thắng (hộp 🩺 Chẩn đoán và ô 🎯 trong chi tiết mã): thắng bao nhiêu lệnh, mỗi lệnh được bao nhiêu, thua bao nhiêu lệnh, mỗi lệnh mất bao nhiêu và cộng lại, theo số tiền rủi ro mỗi lệnh trong Cài đặt; không đổi công thức (bản 21.13)'],
  ['Đã có', 'Bảng 📈 tăng và 📉 giảm từ 5%: nghe luồng trực tiếp của Binance lâu hơn (khoảng 10 giây, rồi thêm khoảng 17 giây cho mã ít giao dịch) nên khi sang nến mới phần lớn mã có số ngay, mã còn lại mới tải từng mã; dòng tóm tắt ghi “chưa đủ số liệu, đang tải tiếp” khi bảng mới có một phần số liệu (bản 21.14)'],
  ['Đã có', 'Lần đầu mở app trên một máy (chưa có số lưu sẵn), bảng 📈 tăng và 📉 giảm từ 5% có đủ khung 3 ngày và 1 tháng sớm hơn, còn khung 2 tháng và 3 tháng hiện dần trong lúc tải, thay vì chờ khoảng 2 phút rồi mới hiện cùng lúc (đo trên giá thật ngày 24/12: khung 4h đến 1 ngày đủ sau khoảng 40 giây) (bản 21.15)'],
  ['Đã có', 'Bảng 📈 tăng và 📉 giảm từ 5%: nếu app bị đóng hay tải lại trang khi bảng đang tải dở, lần mở sau app tải tiếp ngay phần còn thiếu thay vì để bảng thiếu mã tới 5 phút; mở app ở hai thẻ cùng lúc thì thẻ sau chờ thẻ đang tải và hiện bảng của thẻ đó; Binance vừa báo giới hạn lượt gọi thì app vẫn chờ đủ 5 phút dù mở lại (lỗi thấy khi đo trên giá thật ngày 24/12) (bản 21.16)'],
  ['Đã có', 'Form 🧪 Giao dịch thử ghi rõ cần thắng trên bao nhiêu % số lệnh như vậy mới có lãi (đã tính phí), tính từ chính giá vào, chốt lời và cắt lỗ bạn nhập, kèm “mỗi lần cắt lỗ mất bằng khoảng mấy lần chốt lời” khi cắt lỗ xa'],
  ['Đã có', '🪜 Kế hoạch nhồi lệnh 3 bậc theo quy tắc 25/12 cho mỗi tín hiệu LONG/SHORT có Futures (chi tiết mã và trang coin): giá các bậc nhồi, giá trung bình, chốt lời, cắt lỗ, tiền lãi và lỗ, giá thanh lý ước tính, và so với vào 1 lần: tỷ lệ chạm chốt lời và mức cần thắng để có lãi'],
  ['Đã có', 'Ô 🪜 nhồi 3 bậc (bản 21.36) dùng đòn bẩy tối đa và MMR bậc 1 của từng mã theo file Binance 26/12 (như bảng 📐) để tính giá thanh lý; mã có đòn bẩy tối đa dưới 8x hoặc MMR bậc 1 trên 2.5% thì ô ghi rõ quy tắc 25/12 loại mã đó và vì sao, không hiện bảng nhồi'],
  ['Đã có', 'Theo quy tắc 25/12: bảng 📐 dưới hai bảng 📈/📉 cho biết mã nào trong 28 coin của quy tắc đang có nến 4h tăng hoặc giảm quá 2%, kèm từng bộ lọc đạt hay không (chuỗi nến 1 giờ, khối lượng, giá Futures chênh giá chỉ số, funding, hợp đồng mở) và khung 20 phút đầu mỗi nến 4h (bản 21.24, chỉ hiển thị, chưa kiểm chứng)'],
  ['Đã có', 'Cảnh báo coin có phí funding cao (bản 21.25): bảng 💸 dưới bảng 📐 cho biết phe nào đang trả (funding dương: Long trả, âm: Short trả), chu kỳ thu của từng mã (1, 4 hoặc 8 giờ), funding quy về 8 giờ, phí ước tính cho lệnh $100 mỗi ngày và giờ thu tới; tín hiệu LONG/SHORT mà phe đó đang trả từ 0.1% mỗi 8 giờ có nhãn 💸. Chỉ để xem, không đổi tín hiệu, điểm hay màu đèn'],
  ['Đã có', 'Giao diện sáng ánh kim (bản 21.26): nền ngà, thẻ trắng, tiêu đề, viền và nút chính vàng ánh kim có vệt sáng, thanh trên cùng nâu đen giữ logo vàng; xanh/đỏ Long/Short và màu đèn giữ ý nghĩa, cảnh báo màu cam; ⚙️ Cài đặt › Giao diện đổi được sang Tối ánh kim hoặc Tối xanh như trước'],
  ['Đã có', 'Giao diện xanh navy vàng kim (bản 21.27, mặc định, theo bảng màu chủ app chọn): thanh trên cùng xanh navy bo tròn đáy, thẻ tóm tắt và thẻ danh mục vàng ánh kim có vệt sáng, nền xám xanh nhạt, thẻ trắng, nút chính xanh dương đậm, nút phụ xanh nhạt, nhãn nhỏ nền nhạt xanh lá / đỏ / vàng kem; ⚙️ Cài đặt › Giao diện chọn lại được Sáng ánh kim, Tối ánh kim hoặc Tối xanh'],
  ['Đã có', '⏱ Giá sau 30 phút, 1 giờ, 4 giờ trên từng tín hiệu (bản 21.28): khoảng giá có 8/10 khả năng chứa giá lúc hết thời gian, dự kiến, khả năng tăng, và 12 dấu hiệu nhận biết đang bật ở mỗi mã kèm số đã đo trên nến Binance thật (vòng kiểm thử 10). Hướng chỉ khác 50/50 khi có dấu hiệu qua được cả hai lần đo; Long/Short, điểm và đèn không đổi'],
  ['Đã có', 'Quy tắc 26/12 (bản 21.29, theo tài liệu bina gửi chủ app): bảng 📐 có 4 tab: ⚡ Top 30 phút và 🕓 Top 4 giờ (mã tăng hay giảm mạnh nhất từ 2% trong đúng 30 phút hoặc 4 giờ gần nhất, lọc đòn bẩy tối đa, MMR bậc 1, khối lượng và funding theo chiều, kèm các mốc giá Cỡ A), 📐 28 coin (thêm đòn bẩy, MMR, funding theo chiều và mã khớp quy tắc mỗi chiều) và 📚 toàn bộ quy tắc cùng số nghiên cứu của bina (app chưa đo lại)'],
  ['Đã có', 'Bộ lọc an toàn trước khi vào lệnh (bản 21.35, vòng nghiên cứu 4 ngày 26/12/2026): nhãn ĐẠT hoặc CẢNH BÁO RỦI RO trên thẻ tín hiệu và trong 4 tab của ô 📐, tính từ API công khai Binance Futures (ATR 1 giờ của BTC, taker 1 giờ ngược chiều, lợi suất 4 giờ BTC ngược chiều, khối lượng 4 giờ nội suy, khoảng cách VWAP 24 giờ ngược chiều, vị trí giá trong biên 24 giờ, ATR 4 giờ). Chỉ để xem, chưa chặn lệnh, không đổi tín hiệu, điểm, đèn hay các bộ lọc đòn bẩy / MMR / funding / khối lượng / nghỉ 4 giờ'],
  ['Đã có', 'Theo quy tắc 25/12: đã đo quy tắc trên giá quá khứ của 28 coin (25/3–25/12/2026) với tiêu chí ghi trước; kết quả ghi trong ô 🪜: chốt lời 89.0%, vào ngẫu nhiên cùng giờ 89.2%, trung bình −$0.10 mỗi lệnh sau phí, chưa hơn vào ngẫu nhiên'],
  ['Đã có', 'Mã đèn đỏ không còn ghi “mạnh”: nhãn to là ⛔ Nên tránh; dòng “Tỷ lệ thắng” không tô xanh vì số đo thật trên 514 coin chưa cho thấy lãi sau phí; chi tiết ghi rõ “mạnh” là điểm cao, chưa phải thắng nhiều hơn'],
  ['Đã có', 'Ô 🔎 Bơm, xả và lệnh lớn trên sàn trong chi tiết mỗi mã và trang coin: khối lượng 5 phút và 1 giờ so với bình thường, mua/bán chủ động, cỡ lệnh trung bình, lệnh lớn vừa khớp, lệnh chờ trong sổ lệnh ±1%, hợp đồng mở 1 giờ và 4 giờ; bấm để tải, tự làm mới mỗi phút. Chỉ để xem, chưa đổi tín hiệu'],
  ['Đã có', 'Logo mới: chữ Q vàng với quỹ đạo và ngôi sao trên nền xanh đen, dùng chung cho đầu trang, biểu tượng trên màn hình chính và tab trình duyệt'],
  ['Đã có', '🧪 Ghi chú độ tin cậy ngay dưới tiêu đề bảng tín hiệu: số đã kiểm trên 9 giai đoạn (7/2023–12/2026, 183–514 coin tùy giai đoạn) cho thấy tín hiệu thắng 70–73.5%, cần trên 74.5% mới có lãi, nên vẫn lỗ sau phí, giải thích vì sao, kèm số của đèn đỏ'],
  ['Đã có', 'Bảng 🔻 R-1425 Short hạng 4–6 trên trang Tín hiệu (bản 21.39): đo rolling 2h từ Binance, giữ mã có lợi suất 72h ≤ +15%, ghi rõ mã hạng 4–6 bị loại và vì sao. Đây là kết quả điểm cao nhất trên dữ liệu gần đây; lịch sử cũ hơn 7 ngày kém cổng +10%; lệnh bot live vẫn dùng cổng +10%. App không đặt lệnh'],
  ['Tiếp theo', 'Theo dõi bơm, xả và lệnh lớn: kiểm thử trên dữ liệu chưa dùng xem khối lượng đột biến, mua/bán chủ động và cỡ lệnh có giúp tín hiệu thắng hơn sau phí không. Chỉ khi qua kiểm thử mới dùng để đổi tín hiệu LONG/SHORT'],
  ];
function renderRoadmap() { $('roadmap').innerHTML = ROADMAP.map(([s, t]) => `<div class="li"><span class="badge ${s === 'Đã có' ? 'forming' : ''}">${s}</span><div class="grow">${t}</div></div>`).join(''); }
function renderBT() {
  const out = $('btOut'), b = S.btInfo;
  if (!b) { out.innerHTML = '<p class="mute small">Chưa chạy backtest. Trọng số đang dùng mặc định.</p>'; return; }
  const br = b.base.n ? b.base.w / b.base.n : 0, brL = b.baseL?.n ? b.baseL.w / b.baseL.n : 0;
  const isL = k => k in Q.SIGNALS_L;
  const rows = Object.entries(b.stats).filter(([k, v]) => v.n && Q.ALL_SIGNALS[k]).sort((x, y) => isL(x[0]) - isL(y[0]) || y[1].w / y[1].n - x[1].w / x[1].n);
  out.innerHTML = `<p class="small">Lần chạy: ${esc(b.when)} · ${esc(b.coins)} · khung ${esc(b.tf)} · ${b.base.n} mẫu · tỷ lệ thắng nền Short <b>${pct(br)}</b>, Long <b>${pct(brL)}</b>${b.sim ? ' · <span class="warn">trên dữ liệu giả lập</span>' : ''}</p>
  <div class="scroll"><table><thead><tr><th>Tín hiệu</th><th>Phía</th><th>Số lần</th><th>Tỷ lệ thắng</th><th>Hệ số</th></tr></thead><tbody>${rows.map(([k, v]) => `<tr><td>${Q.ALL_SIGNALS[k].name}</td><td>${isL(k) ? 'Long' : 'Short'}</td><td>${v.n}</td><td class="${v.w / v.n > (isL(k) ? brL : br) ? 'up' : 'dn'}">${pct(v.w / v.n)}</td><td>×${(S.btWeights?.[k] ?? 1).toFixed(2)}</td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:12px">Tỷ lệ thắng Short theo dải Điểm Xác Suất Đỉnh</h3>
  ${b.buckets.map((x, j) => `<div class="hb"><span>${j * 20}–${j * 20 + 19}${j === 4 ? '+' : ''}</span><div class="bar"><i style="width:${x.n ? x.w / x.n * 100 : 0}%;background:var(--acc)"></i></div><span>${x.n ? pct(x.w / x.n) : '—'}</span></div>`).join('')}
  <p class="small mute">Số mẫu mỗi dải: ${b.buckets.map(x => x.n).join(' / ')}. Điểm càng cao mà tỷ lệ thắng càng tăng thì mô hình đang có ích.</p>`;
}
async function runBT() {
  const btn = $('btRun'); btn.disabled = true; btn.textContent = 'Đang chạy…';
  await new Promise(r => setTimeout(r, 30));
  const agg = { stats: {}, base: { n: 0, w: 0 }, baseL: { n: 0, w: 0 }, buckets: [0, 0, 0, 0, 0].map(() => ({ n: 0, w: 0 })) };
  for (const s in Q.ALL_SIGNALS) agg.stats[s] = { n: 0, w: 0 };
  let sim = false;
  for (const c of CL()) {
    const k = D.candles[c.id + btTF]; if (!k) continue; sim = sim || !!k.sim;
    const r = Q.backtest(k.slice(0, k.at(-1).closed === false ? -1 : undefined), 12, 2);
    for (const s in r.stats) { agg.stats[s].n += r.stats[s].n; agg.stats[s].w += r.stats[s].w; }
    agg.base.n += r.base.n; agg.base.w += r.base.w; agg.baseL.n += r.baseL.n; agg.baseL.w += r.baseL.w;
    r.buckets.forEach((b, j) => { agg.buckets[j].n += b.n; agg.buckets[j].w += b.w; });
    btn.textContent = 'Đang chạy… ' + c.id; await new Promise(r => setTimeout(r, 0));
  }
  S.btWeights = Q.calibrate(agg);
  S.btInfo = { ...agg, tf: btTF.toUpperCase(), coins: CL().length + ' coin', when: new Date().toLocaleString('vi-VN'), sim };
  save(); analyze(); btn.disabled = false; btn.textContent = 'Chạy kiểm tra'; render();
  toast('Đã hiệu chỉnh trọng số theo backtest.');
}

/* ---------- Danh mục ---------- */
const daily = () => Object.fromEntries(CL().map(c => [c.id, (D.candles[c.id + '1d'] || []).slice(-120)]));
function renderFolio() {
  renderPaper();
  const P = Q.portfolio(S.trades, prices());
  $('pfSum').innerHTML = `<div class="big">${fmtU(P.value)}</div>
    <div class="kpis"><div class="kpi"><b class="${cls(P.unreal)}">${fmtU(P.unreal)}</b><span>Chưa thực hiện (${fmtPct(P.unrealPct)})</span></div><div class="kpi"><b class="${cls(P.realized)}">${fmtU(P.realized)}</b><span>Đã thực hiện</span></div><div class="kpi"><b>${fmtU(P.cost)}</b><span>Giá vốn đang giữ</span></div></div>
    <p class="small mute">Tổng phí đã trả ${fmtU(P.fees)}. Giá vốn tính theo phương pháp bình quân (average cost).</p>`;
  const held = P.rows.filter(r => r.qty > 0 && r.value > 0);
  // biểu đồ tròn
  let a0 = -Math.PI / 2; const R = 70;
  const arcs = held.map(r => { const a1 = a0 + r.weight * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0
    const d = r.weight > 0.999 ? `M80 10 A70 70 0 1 1 79.99 10Z` : `M80 80 L${80 + R * Math.cos(a0)} ${80 + R * Math.sin(a0)} A${R} ${R} 0 ${large} 1 ${80 + R * Math.cos(a1)} ${80 + R * Math.sin(a1)}Z`; a0 = a1; return `<path d="${d}" fill="${colorOf(r.coin)}" style="stroke:var(--panel)" stroke-width="2"/>`; }).join('');
  $('pfPie').innerHTML = held.length ? `<svg viewBox="0 0 160 160">${arcs}<circle cx="80" cy="80" r="38" style="fill:var(--panel)"/></svg><div>${held.sort((x, y) => y.weight - x.weight).map(r => `<div class="small" style="margin:4px 0"><span class="sw" style="background:${colorOf(r.coin)}"></span><b>${r.coin}</b> ${pct(r.weight)} <span class="mute">${fmtU(r.value)}</span></div>`).join('')}</div>` : '<p class="mute">Chưa có vị thế.</p>';
  $('pfPos').innerHTML = P.rows.length ? `<table class="stack"><thead><tr><th>Coin</th><th>Số lượng</th><th>Giá vốn TB</th><th>Giá hiện tại</th><th>Giá trị</th><th>Lãi/lỗ chưa TH</th><th>Đã TH</th></tr></thead><tbody>${P.rows.map(r => `<tr><td><b>${r.coin}</b></td><td>${+r.qty.toPrecision(6)}</td><td>${fmtP(r.avg)}</td><td>${fmtP(r.price)}</td><td>${fmtU(r.value)}</td><td class="${cls(r.unreal)}">${fmtU(r.unreal)} (${fmtPct(r.unrealPct)})</td><td class="${cls(r.realized)}">${fmtU(r.realized)}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">Thêm giao dịch mua đầu tiên để bắt đầu theo dõi.</p>';
  // rủi ro
  const dd = daily(), eq = Q.equityCurve(S.trades, dd);
  const top = held[0], warns = [];
  if (top && top.weight > 0.5) warns.push(`${top.coin} chiếm ${pct(top.weight)} danh mục, mức tập trung cao.`);
  if (P.hhi > 0.4 && held.length > 1) warns.push(`Chỉ số tập trung HHI ${P.hhi.toFixed(2)} (trên 0.40 là tập trung quá mức).`);
  const ids = held.map(r => r.coin), C = ids.length > 1 ? Q.correlation(dd, ids) : null;
  if (C) { const hi = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (C[ids[i]][ids[j]] > 0.85) hi.push(ids[i] + '–' + ids[j]); if (hi.length) warns.push('Các cặp tương quan rất cao (trên 0.85), đa dạng hóa kém: ' + hi.join(', ') + '.'); }
  $('pfRisk').innerHTML = `<div class="kpis"><div class="kpi"><b class="dn">${(eq.mdd * 100).toFixed(1)}%</b><span>Sụt giảm tối đa 120 ngày (max drawdown)</span></div><div class="kpi"><b>${P.hhi ? P.hhi.toFixed(2) : '—'}</b><span>Mức dồn vốn HHI (0 đến 1, trên 0.40 là dồn quá nhiều vào ít coin)</span></div><div class="kpi"><b>${held.length}</b><span>Số coin</span></div></div>
    ${spark(eq.curve)}
    <div style="margin-top:10px">${warns.length ? warns.map(w => `<div class="warnbox" style="margin-top:6px">${esc(w)}</div>`).join('') : held.length ? '<div class="okbox">Mức tập trung danh mục chấp nhận được.</div>' : ''}</div>`;
  $('pfCorr').innerHTML = C ? `<table class="heat"><thead><tr><th></th>${ids.map(i => `<th>${i}</th>`).join('')}</tr></thead><tbody>${ids.map(a => `<tr><td><b>${a}</b></td>${ids.map(b => { const v = C[a][b]; return `<td style="background:rgba(${v > 0 ? '255,77,94' : '31,207,122'},${Math.abs(v) * 0.55})">${isFinite(v) ? v.toFixed(2) : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>` : '<p class="mute small">Cần ít nhất 2 coin đang nắm giữ.</p>';
  const tr = [...S.trades].sort((x, y) => (y.date || '').localeCompare(x.date || '') || y.ts - x.ts);
  $('pfTrades').innerHTML = tr.length ? tr.map(t => `<div class="li"><span class="badge ${t.side === 'buy' ? '' : 'super'}">${t.side === 'buy' ? 'Mua' : 'Bán'}</span><div class="grow"><b>${esc(t.coin)}</b> ${+(+t.qty).toPrecision(6)} @ ${fmtP(+t.price)}<div class="small mute">${esc(t.date)} · phí ${fmtU(+t.fee || 0)}</div></div><button class="sm ghost" data-edit="${t.id}">Sửa</button><button class="sm ghost" data-del="${t.id}">Xóa</button></div>`).join('') : '<p class="mute">Chưa có giao dịch.</p>';
}
function spark(curve, cap = 'Giá trị danh mục theo ngày (tái dựng từ giao dịch và giá đóng cửa)') {
  const c = curve.filter(p => p.v > 0); if (c.length < 3) return '';
  const mx = Math.max(...c.map(p => p.v)), mn = Math.min(...c.map(p => p.v)), W = 300, H = 60;
  const pts = c.map((p, i) => `${(i / (c.length - 1) * W).toFixed(1)},${(H - (p.v - mn) / (mx - mn || 1) * (H - 4) - 2).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:60px;margin-top:10px"><polyline points="${pts}" fill="none" stroke="#4f8dff" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg><div class="small mute">${cap}</div>`;
}
let editId = null;
function openTrade(t) {
  editId = t?.id || null;
  $('dTradeT').textContent = t ? 'Sửa giao dịch' : 'Thêm giao dịch';
  $('tSide').value = t?.side || 'buy'; $('tCoin').value = t?.coin || selCoin; $('tQty').value = t?.qty ?? ''; $('tPrice').value = t?.price ?? (price(selCoin)?.toPrecision(6) || ''); $('tDate').value = t?.date || today(); $('tFee').value = t?.fee ?? 0;
  $('dTrade').showModal();
}
$('fTrade').addEventListener('submit', e => {
  e.preventDefault();
  const t = { id: editId || 't' + Date.now(), ts: Date.now(), side: $('tSide').value, coin: readCoin('tCoin'), qty: +$('tQty').value, price: +$('tPrice').value, date: $('tDate').value, fee: +$('tFee').value || 0 };
  if (!t.coin) return;
  if (!(t.qty > 0 && t.price > 0)) { toast('Số lượng và giá phải lớn hơn 0.'); return; }
  if (editId) S.trades = S.trades.map(x => x.id === editId ? { ...t, ts: x.ts } : x); else S.trades.push(t);
  save(); $('dTrade').close(); render(); toast('Đã lưu giao dịch.'); if (!D.candles[t.coin + '4h']) loadCoin(Q.makeCoin(t.coin), D.live).then(() => { analyze(); render(); });
});
$('tCancel').onclick = () => $('dTrade').close();
$('tCoin').addEventListener('change', () => { const id = $('tCoin').value.trim().toUpperCase().replace(/USDT$/, ''); const p = price(id); if (p && !editId) $('tPrice').value = +p.toPrecision(6); });
$('pfTrades').addEventListener('click', e => {
  const ed = e.target.dataset.edit, del = e.target.dataset.del;
  if (ed) openTrade(S.trades.find(t => t.id === ed));
  if (del) { const old = S.trades.find(t => t.id === del); S.trades = S.trades.filter(t => t.id !== del); save(); render(); toast('Đã xóa giao dịch.', () => { S.trades.push(old); save(); render(); }); }
});
$('addTrade').onclick = () => openTrade();

/* ---------- Giao dịch thử bằng tiền ảo ---------- */
const PWHY = { trail: 'Cắt lỗ trượt theo ATR', tp2: 'Chốt lời 2', tp1: 'Chốt lời', be: 'Hòa vốn sau chốt lời 1', sl: 'Cắt lỗ', manual: 'Đóng tay', exp: 'Hết 24 giờ, đã hủy', user: 'Đã hủy' };
const pLive = () => S.paper.list.filter(p => p.st === 'open' || p.st === 'wait');
const pStart = () => S.paper.start || (S.paper.start = +S.settings.account || 10000);
const pBal = () => pStart() + S.paper.list.reduce((s, p) => s + (p.st === 'closed' ? p.pnl : 0), 0);
const pEq = () => pBal() + S.paper.list.reduce((s, p) => s + (p.st === 'open' ? Q.paperOpenPnl(p, price(p.id)) : 0), 0);
const pR = p => p.risk0 ? p.pnl / p.risk0 : 0;
const fmtR = r => (r >= 0 ? '+' : '−') + Math.abs(r).toFixed(2) + 'R';
const fmtT = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${fmtDay(t)}`; };
const sideName = p => (p.side === 'long' ? 'Long' : 'Short') + ' ' + p.id;
function paperNote(msg, tag) {
  S.log.unshift({ t: Date.now(), msg: '🧪 ' + msg }); S.log = S.log.slice(0, 100);
  toast('🧪 ' + msg); push('Giao dịch thử', msg, tag);
}
// Mỗi lần làm mới giá: khớp lệnh chờ, chốt lời, cắt lỗ theo nến 1H đã đóng và giá hiện tại
function paperTick() {
  if (!D.live) return;
  let ch = false;
  for (const p of pLive()) {
    const st0 = p.st, ex0 = p.exits.length;
    if (!Q.paperStep(p, D.candles[p.id + '1h'], price(p.id))) continue;
    ch = true;
    if (st0 === 'wait' && p.st !== 'cancel') paperNote(`Lệnh chờ ${sideName(p)} đã khớp ở ${fmtP(p.fill)}.`, p.pid);
    if (p.st === 'cancel') paperNote(`Lệnh chờ ${sideName(p)} hết 24 giờ mà giá chưa tới ${fmtP(p.entry)}, app đã tự hủy.`, p.pid);
    if (p.st === 'open' && p.exits.slice(ex0).some(e => e.why === 'tp1')) paperNote(`${sideName(p)} chạm chốt lời 1 (${fmtP(p.tp[0])}): đã chốt một nửa, cắt lỗ phần còn lại dời về giá vào ${fmtP(p.fill)}.`, p.pid);
    if (p.st === 'closed') paperNote(`${sideName(p)} đã đóng (${PWHY[p.why]}): ${p.pnl >= 0 ? 'lãi' : 'lỗ'} ${fmtU(Math.abs(p.pnl))}, ${fmtR(pR(p))}.`, p.pid);
  }
  if (ch) { trimPaper(); save(); dayWatch(); }
}
function trimPaper() {
  const old = S.paper.list.filter(p => p.st !== 'open' && p.st !== 'wait').sort((a, b) => b.closedAt - a.closedAt);
  if (old.length > 300) { const drop = new Set(old.slice(300)); S.paper.list = S.paper.list.filter(p => !drop.has(p)); }
}
function renderPaper() {
  renderExposure();
  const el = $('ppBox'); if (!el) return;
  const st = Q.paperStats(S.paper.list, pStart()), live = pLive(), eq = pEq(), start = pStart();
  const risk = pOpenRisk(), day = dayInfo();
  const hist = S.paper.list.filter(p => p.st === 'closed' || p.st === 'cancel').sort((a, b) => b.closedAt - a.closedAt);
  const tip = !st.n ? `<div class="okbox">Tập vào lệnh bằng <b>tiền ảo ${fmtU(start)}</b> theo giá thật của Binance, không mất tiền thật. Cách làm: thẻ <b>Tín hiệu</b> › bấm vào một mã › <b>🧪 Giao dịch thử</b>. App tự khớp lệnh, chốt lời, cắt lỗ và trừ phí như sàn thật.</div>`
    : st.n < 20 ? `<div class="warnbox">Mới có ${st.n} lệnh đã đóng. Hãy thử ít nhất 20 lệnh: nếu sau 20 lệnh “R trung bình” vẫn dương thì cách vào lệnh của bạn đang có lợi thế; nếu âm thì chưa nên dùng tiền thật.</div>`
    : st.avgR > 0 ? `<div class="okbox">Sau ${st.n} lệnh, trung bình mỗi lệnh ${fmtR(st.avgR)} sau phí. Kết quả tốt, nhưng khi chuyển sang tiền thật vẫn nên bắt đầu thật nhỏ.</div>`
    : `<div class="warnbox">Sau ${st.n} lệnh, trung bình mỗi lệnh ${fmtR(st.avgR)}: đang lỗ. Chưa nên dùng tiền thật; xem lại các lệnh thua ở lịch sử bên dưới.</div>`;
  const row = p => {
    const px = price(p.id), L = p.side === 'long', pn = p.st === 'open' ? Q.paperOpenPnl(p, px) : 0;
    const head = `<span class="badge ${L ? 'forming' : 'super'}">${L ? 'Long' : 'Short'}</span><div class="grow"><b>${esc(p.id)}</b> <span class="small mute">${p.acct === 'spot' ? 'Spot' : 'Futures'}</span>${ckMini(p.ck)}`;
    if (p.st === 'wait') return `<div class="li">${head} · <span class="warn">Chờ khớp ở ${fmtP(p.entry)}</span>
      <div class="small">Cắt lỗ ${fmtP(p.sl)} · Chốt lời ${p.tp.map(fmtP).join(' / ')} · giá hiện tại ${fmtP(px)}</div><div class="small mute">Tự hủy lúc ${fmtT(p.exp)} nếu giá không tới</div></div><button class="sm ghost" data-pcancel="${p.pid}">Hủy</button></div>`;
    return `<div class="li">${head} · đang mở từ ${fmtT(p.filledAt)}
      <div class="small">Vào ${fmtP(p.fill)} · Cắt lỗ ${fmtP(p.slNow)}${p.tp1Hit ? (p.trail ? ` <span class="up">(cắt lỗ trượt ${p.trail} ATR, chỉ dời theo hướng có lợi)</span>` : ' <span class="up">(đã dời về hòa vốn)</span>') : p.trail ? ' <span class="mute">(sau chốt lời 1 sẽ trượt theo giá)</span>' : ''} · Chốt lời ${(p.trail ? p.tp.slice(0, 1) : p.tp).map((t, i) => p.tp1Hit && !i ? `<s>${fmtP(t)}</s>` : fmtP(t)).join(' / ')}</div>
      <div class="small">Giá hiện tại ${fmtP(px)} · <b class="${cls(pn)}">${pn >= 0 ? '+' : '−'}${fmtU(Math.abs(pn))} (${fmtR(p.risk0 ? pn / p.risk0 : 0)})</b>${p.tp1Hit ? ' <span class="mute">gồm phần đã chốt</span>' : ''}</div></div>
      <button class="sm" data-pclose="${p.pid}">Đóng</button></div>`;
  };
  const simNote = D.updated && !D.live ? '<div class="warnbox" style="margin-bottom:8px">App đang dùng giá giả lập nên giao dịch thử tạm dừng (lệnh cũ giữ nguyên, không cập nhật). Mở app bằng trình duyệt với giá thật để tiếp tục.</div>' : '';
  el.innerHTML = `${simNote}${day ? `<div class="btcbar small${day.hit ? ' hit' : ''}" id="ppDay">${day.html}</div>` : ''}${tip}
    <div class="kpis"><div class="kpi"><b>${fmtU(eq)}</b><span>Số dư ảo (gồm lệnh đang mở)</span></div><div class="kpi"><b class="${cls(st.pnl)}">${st.pnl >= 0 ? '+' : '−'}${fmtU(Math.abs(st.pnl))}</b><span>Lãi/lỗ đã chốt (${fmtPct(st.pnl / start * 100)})</span></div><div class="kpi"><b>${st.n ? pct(st.rate) : '—'}</b><span>Tỷ lệ thắng (${st.wins}/${st.n} lệnh)</span></div>
      <div class="kpi"><b class="${cls(st.avgR)}">${st.n ? fmtR(st.avgR) : '—'}</b><span>Trung bình mỗi lệnh, tính theo R (1R = tiền rủi ro 1 lệnh)</span></div><div class="kpi"><b class="${st.mdd > 0.1 ? 'dn' : ''}">${st.n ? (st.mdd * 100).toFixed(1) + '%' : '—'}</b><span>Sụt giảm tối đa</span></div><div class="kpi"><b>${live.length}</b><span>Đang mở, rủi ro ${fmtU(risk)} (${(risk / Math.max(1, eq) * 100).toFixed(1)}%)</span></div></div>
    ${st.n >= 2 ? spark(st.curve, 'Số dư ảo sau mỗi lệnh đã đóng') : ''}
    ${ckLine(S.paper.list.filter(p => p.st === 'closed').map(p => ({ ck: p.ck, r: p.risk0 ? p.pnl / p.risk0 : null, win: p.pnl > 0 })), 'lệnh thử đã đóng')}
    ${risk / Math.max(1, eq) > 0.05 ? '<div class="warnbox" style="margin-top:8px">Tổng rủi ro các lệnh đang mở trên 5% số dư: nếu tất cả cùng chạm cắt lỗ sẽ mất nhiều. Nên mở ít lệnh hơn hoặc giảm % rủi ro.</div>' : ''}
    <h3 style="margin:14px 0 6px">Đang mở và lệnh chờ</h3>
    <div class="list">${live.length ? live.map(row).join('') : '<p class="small mute">Chưa có lệnh nào đang mở.</p>'}</div>
    <h3 style="margin:14px 0 6px">Lịch sử</h3>
    <div class="list">${hist.length ? hist.slice(0, 30).map(p => `<div class="li"><span class="badge ${p.side === 'long' ? 'forming' : 'super'}">${p.side === 'long' ? 'Long' : 'Short'}</span><div class="grow"><b>${esc(p.id)}</b> · ${PWHY[p.why] || ''}
      <div class="small mute">${p.st === 'cancel' ? `đặt ${fmtT(p.at)}, chờ ở ${fmtP(p.entry)}` : `${fmtT(p.filledAt)} → ${fmtT(p.closedAt)} · vào ${fmtP(p.fill)}, ra ${p.exits.map(e => fmtP(e.px)).join(' và ')} · phí ${fmtU(p.fees)}`}</div></div>
      ${p.st === 'closed' ? `<b class="${cls(p.pnl)}" style="text-align:right">${p.pnl >= 0 ? '+' : '−'}${fmtU(Math.abs(p.pnl))}<br><small>${fmtR(pR(p))}</small></b>` : ''}</div>`).join('') : '<p class="small mute">Chưa có lệnh nào đã đóng.</p>'}</div>
    <p class="small mute" style="margin-top:10px">Cách app khớp lệnh thử: vào ngay theo giá hiện tại, hoặc lệnh chờ ở giá bạn chọn (tự hủy sau 24 giờ). Chạm chốt lời 1: chốt một nửa và dời cắt lỗ về giá vào; chạm chốt lời 2 hoặc cắt lỗ: đóng hết. Nếu chọn cắt lỗ trượt: sau chốt lời 1, phần còn lại đóng khi giá quay đầu chạm mức giá tốt nhất trừ (Long) hoặc cộng (Short) 2–3 lần ATR (mức dao động trung bình của một nến). Nếu một nến 1 giờ chạm cả cắt lỗ và chốt lời, app tính cắt lỗ trước. Phí Binance: Spot 0.1%, Futures 0.05% mỗi chiều. App chỉ cập nhật khi đang mở, lúc mở lại sẽ tự soát các nến đã qua. Số dư ban đầu lấy theo ô Vốn trong Cài đặt. Giới hạn lỗ mỗi ngày (Cài đặt): chạm giới hạn thì app khóa lệnh thử mới tới hết ngày.</p>
    <div class="row"><button class="sm ghost" id="ppReset">Làm lại từ đầu</button></div>`;
}
let ppArm = 0;
$('ppBox').addEventListener('click', e => {
  const c = e.target.dataset.pclose, x = e.target.dataset.pcancel;
  if (c || x) {
    const p = S.paper.list.find(q => q.pid === (c || x)); if (!p) return;
    if (c && !(price(p.id) > 0)) return toast('Chưa có giá hiện tại của ' + p.id + '.');
    Q.paperClose(p, price(p.id), Date.now());
    save(); renderPaper(); if (c) dayWatch();
    toast(p.st === 'cancel' ? `Đã hủy lệnh chờ ${sideName(p)}.` : `Đã đóng ${sideName(p)}: ${p.pnl >= 0 ? 'lãi' : 'lỗ'} ${fmtU(Math.abs(p.pnl))} (${fmtR(pR(p))}).`);
    return;
  }
  if (e.target.id === 'ppReset') {
    if (Date.now() - ppArm > 4000) { ppArm = Date.now(); e.target.textContent = 'Bấm lần nữa để xóa hết lệnh thử'; setTimeout(() => { if ($('ppReset')) $('ppReset').textContent = 'Làm lại từ đầu'; }, 4000); return; }
    S.paper = { start: +S.settings.account || 10000, list: [] }; save(); renderPaper(); toast('Đã làm lại từ đầu với ' + fmtU(S.paper.start) + ' tiền ảo.');
  }
});
$('ppAdd').onclick = () => openPaper({ id: selCoin });
function openPaper(o = {}) {
  if (!D.live) return toast(D.updated ? 'Giao dịch thử chỉ chạy với giá thật của Binance. Hãy mở app bằng trình duyệt (trang Netlify hoặc file index.html trong thư mục QuantumOracle).' : 'Đang tải dữ liệu, thử lại sau vài giây.');
  const id = o.id && known(o.id) ? o.id : 'BTC';
  $('ppCoin').value = id; $('ppRisk').value = o.risk || S.paper.risk || S.settings.risk || 1; $('ppExit').value = S.paper.exit === 'trail' ? 'trail' : 'tp2';
  fillPaper(id, o.side);
  if (o.entry > 0) {   // số liệu từ máy tính khối lượng
    const px = price(id);
    $('ppHow').value = px > 0 && Math.abs(o.entry - px) / px <= 0.002 ? 'market' : 'limit';
    if (+$('ppTP1').value !== +o.tp1) $('ppTP2').value = '';
    $('ppEntry').value = o.entry; $('ppSL').value = o.sl || ''; $('ppTP1').value = o.tp1 || '';
    if (o.acct) $('ppAcct').value = o.acct;
    $('ppPlanNote').textContent = 'Đã điền theo máy tính khối lượng. Giao dịch thử tính % rủi ro trên số dư ảo.';
    paperPreview();
  }
  $('dPaper').showModal();
}
let ppLast = '';
// Kế hoạch 4H của app cho một mã và một hướng: giá vào (ngay hoặc chờ ở mép vùng vào), cắt lỗ, chốt lời
function planFill(id, side) {
  const a = D.analysis[id], g = a ? signalOf(id) : null, px = price(id);
  side = side || g?.side || 'long';
  const L = side === 'long', pl = a ? plan4h(a, side) : null;
  const f = { side, L, acct: !L || isFut(id) ? 'fut' : 'spot', how: 'market', entry: px > 0 ? +px.toPrecision(6) : '', sl: '', tp1: '', tp2: '' };
  if (pl && px > 0) {
    const tol = pl.atr * 0.15, wait = L ? px > pl.eHi + tol : px < pl.eLo - tol;
    Object.assign(f, { how: wait ? 'limit' : 'market', entry: +(wait ? (L ? pl.eHi : pl.eLo) : px).toPrecision(6), sl: +pl.sl.toPrecision(6), tp1: +pl.targets[0].toPrecision(6), tp2: pl.targets[1] ? +pl.targets[1].toPrecision(6) : '' });
  }
  const sg = !g ? '' : g.level >= 2 && g.side === side ? ` (tín hiệu ${sigLabel(g)} ${g.sc}/100)` : g.level >= 1 && g.side !== side ? ` (lưu ý: tín hiệu hiện tại là ${sigLabel(g)}, ngược hướng bạn chọn)` : ` (lưu ý: tín hiệu hiện tại là ${sigLabel(g)}, chưa đủ mạnh)`;
  f.note = pl ? `Đã điền sẵn theo kế hoạch ${L ? 'Long' : 'Short'} khung 4H của app${sg}. Bạn có thể sửa.` : 'Chưa có kế hoạch của app cho mã này: hãy tự nhập cắt lỗ và chốt lời.';
  return f;
}
function fillPaper(id, side) {
  ppLast = id;
  const f = planFill(id, side);
  $('ppSide').value = f.side; $('ppAcct').value = f.acct; $('ppHow').value = f.how;
  $('ppEntry').value = f.entry; $('ppSL').value = f.sl; $('ppTP1').value = f.tp1; $('ppTP2').value = f.tp2;
  $('ppPlanNote').textContent = f.note;
  paperPreview();
}
function paperForm() {
  const id = $('ppCoin').value.trim().toUpperCase().replace(/USDT$/, ''), L = $('ppSide').value === 'long', acct = $('ppAcct').value;
  const px = price(id), sl = +$('ppSL').value, tp1 = +$('ppTP1').value, tp2 = +$('ppTP2').value || 0, fee = Q.FEE[acct];
  const risk = Math.min(5, Math.max(0.1, +$('ppRisk').value || 1)), bal = pBal(), errs = [], warns = [];
  const trail = $('ppExit').value === 'trail' ? trailMul() : 0, a4 = D.analysis[id]?.tfs['4h'], atr = a4 ? a4.A[a4.A.length - 1] : 0;
  let market = $('ppHow').value === 'market', entry = market ? px : +$('ppEntry').value;
  if (!(px > 0)) errs.push(`Chưa có giá hiện tại của ${id || 'mã này'}.`);
  else if (!market && entry > 0 && (L ? entry >= px : entry <= px)) { market = true; entry = px; warns.push('Giá hiện tại đã tốt hơn giá chờ, lệnh sẽ khớp ngay theo giá hiện tại.'); }
  if (!(entry > 0)) errs.push('Nhập giá vào.');
  if (!(sl > 0)) errs.push('Nhập giá cắt lỗ.');
  if (!(tp1 > 0)) errs.push('Nhập giá chốt lời 1.');
  if (entry > 0 && sl > 0 && (L ? sl >= entry : sl <= entry)) errs.push(L ? 'Long: cắt lỗ phải thấp hơn giá vào.' : 'Short: cắt lỗ phải cao hơn giá vào.');
  if (entry > 0 && tp1 > 0 && (L ? tp1 <= entry : tp1 >= entry)) errs.push(L ? 'Long: chốt lời phải cao hơn giá vào.' : 'Short: chốt lời phải thấp hơn giá vào.');
  if (tp2 && tp1 > 0 && (L ? tp2 <= tp1 : tp2 >= tp1)) errs.push('Chốt lời 2 phải xa hơn chốt lời 1.');
  if (!L && acct === 'spot') errs.push('Spot không Short được. Chọn Futures.');
  if (acct === 'spot' && isFut(id)) errs.push(`${id} chỉ có trên Futures. Chọn Futures.`);
  if (!(bal > 0)) errs.push('Số dư ảo đã hết. Bấm “Làm lại từ đầu”.');
  if (trail && !(atr > 0)) errs.push('Chưa có dữ liệu ATR của mã này để tính cắt lỗ trượt. Chọn “Chốt ở chốt lời 2”.');
  const day = pDay();
  if (day.hit) errs.push(`Hôm nay đã chạm giới hạn lỗ (${dayWhy(day)}). Nghỉ tới ngày mai để giữ kỷ luật; có thể đổi hoặc tắt giới hạn trong Cài đặt.`);
  let qty = 0, notional = 0, lev = 0, ck = null;
  if (!errs.length) {
    // Khối lượng sao cho chạm cắt lỗ thì lỗ cả phí đúng bằng % rủi ro
    const sz = Q.sizeCalc({ acc: bal, riskPct: risk, entry, sl, side: L ? 'long' : 'short', acct, mmr: Q.mmrOf(id) });
    qty = sz.qty;
    if (sz.capped) warns.push(`Spot chỉ mua được tối đa bằng số dư (${fmtU(bal)}), nên khối lượng bị giới hạn và rủi ro thật nhỏ hơn ${risk}%.`);
    notional = sz.notional; lev = sz.need;
    if (isFinite(day.left) && pOpenRisk() + sz.loss > day.left + 0.01) warns.push(`Nếu lệnh này và các lệnh đang mở cùng chạm cắt lỗ, lỗ hôm nay sẽ vượt giới hạn ${fmtU(day.cap)} (còn ${fmtU(day.left)}). Nên giảm % rủi ro.`);
    if (acct === 'fut' && lev > 3) warns.push(`Cần đòn bẩy khoảng ${Math.ceil(lev)} lần vì cắt lỗ rất gần giá vào. Người mới nên giữ dưới 3 lần: giảm % rủi ro hoặc chọn lệnh có cắt lỗ xa hơn.`);
    if (!L && Q.hasPerp(id) === false) warns.push(`Binance không có hợp đồng Futures cho ${id}, ngoài đời không Short được mã này. Vẫn có thể thử để học.`);
    const rr = Math.abs(tp1 - entry) / Math.abs(entry - sl);
    if (rr < 1.5) warns.push(`Lãi ở chốt lời 1 chỉ bằng ${rr.toFixed(1)} lần mức lỗ, nên chọn lệnh từ 1.5 lần trở lên.`);
    if (Math.abs(entry - sl) / entry > 0.15) warns.push(`Cắt lỗ cách giá vào ${(Math.abs(entry - sl) / entry * 100).toFixed(0)}%: giá biến động rất mạnh.`);
    const cw = corrWarn(id, L); if (cw) warns.push(cw);
    warns.push(...riskWarns(id, L));
    ck = Q.preTrade(ckInput(id, L, { entry, sl, tp: tp1, acct, risk, lev: acct === 'fut' ? lev : 0, over: isFinite(day.left) && pOpenRisk() + sz.loss > day.left + 0.01, corr: cw || '', paper: true }));
  }
  return { id, L, market, px, entry, sl, tp: tp2 ? [tp1, tp2] : [tp1], fee, risk, bal, qty, notional, lev, errs, warns, acct, trail, atr, ck };
}
function paperPreview() {
  const f = paperForm(), el = $('ppPrev'), mk = $('ppHow').value === 'market';
  $('ppEntry').disabled = mk;
  if (mk && f.px > 0) $('ppEntry').value = +f.px.toPrecision(6);
  $('ppOk').disabled = !!f.errs.length;
  if (f.errs.length) { el.innerHTML = f.errs.map(x => `<div class="dn">${esc(x)}</div>`).join(''); return; }
  const q = f.qty, e = f.entry, [t1, t2] = f.tp, h = t2 || f.trail ? 0.5 : 1, fin = q * e * f.fee;
  const lossSL = q * Math.abs(e - f.sl) + fin + q * f.sl * f.fee;
  const gain1 = q * h * Math.abs(t1 - e) - fin - q * h * t1 * f.fee - (t2 || f.trail ? q * 0.5 * e * f.fee : 0);
  const gain2 = t2 ? q * 0.5 * (Math.abs(t1 - e) + Math.abs(t2 - e)) - fin - q * 0.5 * (t1 + t2) * f.fee : 0;
  // Bản 21.17: thắng = chạm chốt lời 1 trước cắt lỗ (cùng nghĩa với bảng Tín hiệu). Cần thắng trên lỗ / (lỗ + lãi) số lệnh mới hòa vốn;
  // có chốt lời 2 hoặc cắt lỗ trượt thì tính theo lần thắng ít nhất (chạm chốt lời 1 rồi quay về giá vào).
  const need = gain1 > 0 ? lossSL / (lossSL + gain1) : 0, need2 = t2 && gain2 > gain1 && gain1 > 0 ? lossSL / (lossSL + gain2) : 0;
  el.innerHTML = `<div><span class="k">Số dư ảo</span> <b>${fmtU(f.bal)}</b> · <span class="k">rủi ro ${f.risk}%</span> = ${fmtU(f.bal * f.risk / 100)}</div>
    <div><span class="k">Khối lượng</span> <b>${fmtQ(q)} ${esc(f.id)}</b> ≈ ${fmtU(f.notional)}${f.acct === 'fut' ? ` · ${f.lev <= 1 ? 'không cần đòn bẩy' : `cần đòn bẩy khoảng ${f.lev.toFixed(1)} lần`}` : ''}</div>
    <div><span class="k">Nếu chạm cắt lỗ</span> <b class="dn">−${fmtU(lossSL)}</b> (gồm phí)</div>
    <div><span class="k">${t2 || f.trail ? 'Chạm chốt lời 1 rồi quay về giá vào' : 'Nếu chạm chốt lời'}</span> <b class="${gain1 >= 0 ? 'up' : 'dn'}">${gain1 >= 0 ? '+' : '−'}${fmtU(Math.abs(gain1))}</b></div>
    ${f.trail ? `<div><span class="k">Phần còn lại</span> chạy theo cắt lỗ trượt ${f.trail} ATR (cách giá tốt nhất khoảng ${fmtP(f.trail * f.atr)}): giá đi càng xa càng lãi thêm, tệ nhất là hòa vốn.</div>` : t2 ? `<div><span class="k">Chạm cả chốt lời 2</span> <b class="up">+${fmtU(gain2)}</b></div>` : ''}
    ${need > 0 ? `<div class="ppneed"><span class="k">Cần thắng</span> trên <b>${pct(need)}</b> số lệnh như vậy mới có lãi (đã tính phí)${t2 || f.trail ? ', tính theo lần thắng ít nhất (chạm chốt lời 1 rồi quay về giá vào)' : ''}${need2 > 0 ? `; nếu thường chạm cả chốt lời 2 thì chỉ cần trên ${pct(need2)}` : ''}.${!(t2 || f.trail) && lossSL >= 1.5 * gain1 ? ` Mỗi lần cắt lỗ mất bằng khoảng ${(lossSL / gain1).toFixed(1)} lần chốt lời.` : ''}</div>` : `<div class="warn ppneed">⚠ Chốt lời 1 quá gần giá vào: sau phí, chạm chốt lời cũng không có lãi.</div>`}
    <div class="small mute">${f.market ? 'Khớp ngay theo giá hiện tại.' : `Lệnh chờ: khớp khi giá ${f.L ? 'giảm về' : 'tăng lên'} ${fmtP(e)}, tự hủy sau 24 giờ nếu giá không tới.`}${t2 || f.trail ? ' Chạm chốt lời 1: app chốt một nửa và dời cắt lỗ về giá vào, phần còn lại không thể lỗ nữa.' : ''}</div>
    ${f.ck ? ckHTML(f.ck) : ''}${f.warns.map(w => `<div class="warn">⚠ ${esc(w)}</div>`).join('')}`;
}
for (const id of ['ppSide', 'ppHow', 'ppAcct', 'ppExit']) $(id).addEventListener('change', () => { if (id === 'ppSide') fillPaper($('ppCoin').value.trim().toUpperCase().replace(/USDT$/, ''), $('ppSide').value); else paperPreview(); });
for (const id of ['ppEntry', 'ppSL', 'ppTP1', 'ppTP2', 'ppRisk']) $(id).addEventListener('input', paperPreview);
$('ppCoin').addEventListener('change', async () => {
  const id = readCoin('ppCoin'); if (!id) return;
  $('ppCoin').value = id;
  if (id === ppLast) return paperPreview();
  if (!D.analysis[id] || !D.candles[id + '1h']) { $('ppPrev').textContent = 'Đang tải dữ liệu ' + id + '…'; extraView.add(id); await loadCoin(Q.makeCoin(id), D.live); analyze(); }
  fillPaper(id);
});
$('ppCancel').onclick = () => $('dPaper').close();
$('fPaper').addEventListener('submit', e => {
  e.preventDefault();
  const f = paperForm(); if (f.errs.length) return toast(f.errs[0]);
  if (!known(f.id)) return toast(`Không tìm thấy mã ${f.id} trên Binance.`);
  const now = Date.now();
  const p = Q.paperNew({ id: f.id, side: f.L ? 'long' : 'short', market: f.market, entry: f.entry, sl: f.sl, tp: f.tp, qty: f.qty, fee: f.fee, at: now, exp: now + 24 * 3600e3, trail: f.trail, atr: f.trail ? f.atr : 0 });
  Object.assign(p, { pid: 'pp' + now, acct: f.acct, riskPct: f.risk }, f.ck ? { ck: f.ck.code } : {});
  S.paper.list.push(p); S.paper.risk = f.risk; S.paper.exit = f.trail ? 'trail' : 'tp2'; save();
  $('dPaper').close();
  toast(`Đã ${f.market ? 'mở' : 'đặt lệnh chờ'} ${f.L ? 'Long' : 'Short'} ${f.id} bằng tiền ảo. Theo dõi ở thẻ Danh mục.`);
  if (!D.candles[f.id + '1h']) loadCoin(Q.makeCoin(f.id), D.live).then(() => { analyze(); render(); });
  render();
});

/* ---------- Giới hạn lỗ mỗi ngày ---------- */
// Tính theo giờ trên máy. Giao dịch thử: theo số dư ảo lúc đầu ngày, chạm giới hạn thì khóa lệnh thử mới tới hết ngày.
// Lệnh thật: theo nhật ký (R × % rủi ro mỗi lệnh ≈ % vốn), app chỉ nhắc vì không can thiệp được vào sàn.
const dayLim = () => ({ loss: Math.max(0, +S.settings.dayLoss || 0), streak: Math.max(0, Math.round(+S.settings.dayStreak || 0)) });
const pOpenRisk = () => pLive().reduce((s, p) => s + (p.st === 'open' ? p.qty * p.left * Math.abs(p.fill - p.slNow) : p.qty * Math.abs(p.entry - p.sl)), 0);
function pDay() {
  const d = Q.paperDay(S.paper.list, pStart()), lim = dayLim();
  const lostPct = d.pnl < 0 ? -d.pnl / Math.max(1e-9, d.bal0) * 100 : 0, cap = lim.loss ? d.bal0 * lim.loss / 100 : Infinity;
  return { ...d, ...Q.dayCheck(lostPct, d.streak, lim), lim, lostPct, cap, left: Math.max(0, cap + Math.min(0, d.pnl)) };
}
function jDay() {
  const risk = +S.settings.risk || 1, d = Q.journalDay(S.journal, today(), risk), lim = dayLim(), lostPct = d.pct < 0 ? -d.pct : 0;
  return { ...d, ...Q.dayCheck(lostPct, d.streak, lim), lim, lostPct, risk };
}
const sPct = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%';
const dayWhy = d => [d.byLoss && `lỗ ${d.lostPct.toFixed(1)}%, giới hạn ${d.lim.loss}%`, d.byStreak && `thua ${d.streak} lệnh liên tiếp`].filter(Boolean).join(', ');
// Nội dung thanh "hôm nay"; null khi hôm nay chưa có lệnh nào đóng hoặc đã tắt giới hạn
function dayInfo() {
  const lim = dayLim(); if (!lim.loss && !lim.streak) return null;
  const pd = pDay(), jd = jDay(), rows = [];
  const capTxt = lim.loss ? ` · giới hạn lỗ ${fmtU(pd.cap)} (${lim.loss}%), còn ${fmtU(pd.left)}` : '';
  const stk = d => lim.streak && d.streak ? ` · thua liên tiếp ${d.streak}/${lim.streak}` : '';
  if (pd.n || pd.hit) rows.push(`<div><span class="k">🧪 Giao dịch thử hôm nay</span> <b class="${cls(pd.pnl)}">${pd.pnl >= 0 ? '+' : '−'}${fmtU(Math.abs(pd.pnl))}</b> sau ${pd.n} lệnh${capTxt}${stk(pd)}</div>`);
  if (jd.n) rows.push(`<div><span class="k">📒 Lệnh thật trong nhật ký hôm nay</span> <b class="${cls(jd.r)}">${fmtR(jd.r)}</b> ≈ ${sPct(jd.pct)} vốn (${jd.n} lệnh, rủi ro ${jd.risk}% mỗi lệnh)${stk(jd)}</div>`);
  if (!rows.length) return null;
  if (pd.hit) rows.push(`<div class="dn"><b>⛔ Giao dịch thử đã chạm giới hạn hôm nay</b> (${dayWhy(pd)}): app khóa lệnh thử mới tới hết ngày.</div>`);
  if (jd.hit) rows.push(`<div class="dn"><b>⛔ Lệnh thật đã chạm giới hạn hôm nay</b> (${dayWhy(jd)}): nên dừng giao dịch, đóng app sàn và quay lại vào ngày mai.</div>`);
  return { html: rows.join(''), hit: pd.hit || jd.hit };
}
function renderDayBar() {
  const el = $('dayBar'); if (!el) return;
  const d = dayInfo(); el.hidden = !d;
  if (d) { el.innerHTML = d.html; el.classList.toggle('hit', d.hit); }
}
// Báo một lần mỗi ngày khi chạm giới hạn (không gửi Telegram, giống thông báo giao dịch thử)
function dayWatch() {
  const k = Q.dayStart(), now = Date.now();
  const fire = (key, msg) => {
    if (S.fired[key]) return;
    for (const x in S.fired) if (/^day[PJ]/.test(x) && now - S.fired[x] > 3 * 864e5) delete S.fired[x];
    S.fired[key] = now; S.log.unshift({ t: now, msg }); S.log = S.log.slice(0, 100); save();
    toast(msg); push('Giới hạn lỗ hôm nay', msg, key);
  };
  const pd = pDay(), jd = jDay();
  if (pd.hit) fire('dayP' + k, `⛔ Giao dịch thử đã chạm giới hạn lỗ hôm nay (${dayWhy(pd)}). App khóa lệnh thử mới tới hết ngày.`);
  if (jd.hit) fire('dayJ' + k, `⛔ Theo nhật ký, lệnh thật hôm nay đã chạm giới hạn (${dayWhy(jd)}). Nên dừng giao dịch tới ngày mai.`);
  if (pd.hit || jd.hit) { if (view === 'ideas') renderDayBar(); }
}

/* ---------- Máy tính khối lượng và đòn bẩy ---------- */
const LST = { ok: ['up', 'An toàn'], tight: ['warn', 'Thanh lý khá gần cắt lỗ'], liq: ['dn', 'Bị thanh lý trước khi chạm cắt lỗ'], cash: ['mute', 'Không đủ vốn ký quỹ'] };
let ccLast = '';
function openCalc(o = {}) {
  const id = o.id && known(o.id) ? o.id : known(selCoin) ? selCoin : 'BTC';
  $('ccCoin').value = id; $('ccAcc').value = +S.settings.account || 10000; $('ccRisk').value = +S.settings.risk || 1;
  fillCalc(id, o.side);
  $('dCalc').showModal();
}
function fillCalc(id, side) {
  ccLast = id;
  const f = planFill(id, side);
  $('ccSide').value = f.side; $('ccAcct').value = f.acct;
  $('ccEntry').value = f.entry; $('ccSL').value = f.sl; $('ccTP').value = f.tp1;
  $('ccNote').textContent = f.note;
  calcOut();
}
function calcForm() {
  const id = $('ccCoin').value.trim().toUpperCase().replace(/USDT$/, ''), side = $('ccSide').value, acct = $('ccAcct').value;
  return { id, side, acct, sz: Q.sizeCalc({ acc: +$('ccAcc').value, riskPct: +$('ccRisk').value, entry: +$('ccEntry').value, sl: +$('ccSL').value, tp: +$('ccTP').value || 0, side, acct, mmr: Q.mmrOf(id) }) };
}
function calcOut() {
  const { id, side, acct, sz: z } = calcForm(), el = $('ccOut'), L = side === 'long', fut = acct === 'fut';
  $('ccPaper').disabled = $('ccJ').disabled = !!z.errs.length;
  if (z.errs.length) {
    const M = { acc: 'Nhập vốn tài khoản.', risk: 'Nhập % rủi ro mỗi lệnh, ví dụ 1.', entry: 'Nhập giá vào.', sl: 'Nhập giá cắt lỗ.',
      slSide: L ? 'Long: cắt lỗ phải thấp hơn giá vào.' : 'Short: cắt lỗ phải cao hơn giá vào.', tpSide: L ? 'Long: chốt lời phải cao hơn giá vào.' : 'Short: chốt lời phải thấp hơn giá vào.', spotShort: 'Spot không Short được. Chọn Futures.' };
    el.innerHTML = z.errs.map(k => `<div class="dn">${M[k]}</div>`).join(''); return;
  }
  const sid = esc(id), px = price(id), lim = px > 0 && Math.abs(z.e - px) / px > 0.002, warns = [];
  const perp = fut ? Q.perpOf(id) : null, mult = perp && perp !== id ? Q.capKey(perp).mult : 1;
  const r = z.rec, top = Math.min(z.safe, 20);
  if (z.slPct > 0.15) warns.push(`Cắt lỗ cách giá vào ${(z.slPct * 100).toFixed(0)}%: giá biến động rất mạnh, người mới nên bỏ qua.`);
  if (z.tp && z.rr < 1.5) warns.push(`Lãi ở chốt lời chỉ bằng ${z.rr.toFixed(1)} lần mức lỗ, nên chọn lệnh từ 1.5 lần trở lên.`);
  if (z.risk > 2) warns.push(`Rủi ro ${z.risk}% mỗi lệnh là cao. Người mới nên dùng 0.5–1%: thua 5 lệnh liên tiếp chỉ mất khoảng 5% vốn.`);
  if (z.capped) warns.push(`Spot chỉ mua được tối đa bằng vốn, nên nếu chạm cắt lỗ bạn mất ${fmtU(z.loss)}, ít hơn mức ${z.risk}% đã chọn.`);
  if (fut && r && r.lev > 3) warns.push(`Cắt lỗ chỉ cách giá vào ${(z.slPct * 100).toFixed(1)}% nên cần đòn bẩy ${r.lev} lần. Giá dao động nhẹ cũng chạm cắt lỗ; người mới nên chọn lệnh có cắt lỗ xa hơn hoặc giảm % rủi ro.`);
  if (acct === 'spot' && isFut(id)) warns.push(`${sid} chỉ có trên Binance Futures, không mua được trên Spot. Chọn Futures.`);
  if (fut && Q.hasPerp(id) === false) warns.push(`Binance không có hợp đồng Futures cho ${sid}: chỉ mua được trên Spot, không Short được.`);
  const cw = corrWarn(id, L); if (cw) warns.push(esc(cw));
  warns.push(...riskWarns(id, L).map(esc));
  const jd = jDay(), dl = dayLim();
  const ck = Q.preTrade(ckInput(id, L, { entry: z.e, sl: z.sl, tp: z.tp, acct, risk: z.risk, lev: fut && r ? r.lev : 0, safe: fut ? (r ? r.lev : false) : null, over: !!(dl.loss && jd.lostPct + z.loss / z.acc * 100 > dl.loss + 1e-9), corr: cw || '' }));
  const table = fut ? `<div class="scroll"><table class="cctab"><thead><tr><th>Đòn bẩy</th><th>Ký quỹ cần</th><th>Giá thanh lý ≈</th><th>Đánh giá</th></tr></thead><tbody>${z.rows.map(x => `<tr class="${r && x.lev === r.lev ? 'rec' : ''}"><td>${x.lev}x${r && x.lev === r.lev ? ' ★' : ''}</td><td>${fmtU(x.margin)}<br><small class="mute">${(x.margin / z.acc * 100).toFixed(x.margin < z.acc / 100 ? 1 : 0)}% vốn</small></td><td>${x.liq > 0 ? `${fmtP(x.liq)}<br><small class="mute">${L ? '−' : '+'}${(x.dist * 100).toFixed(1)}%</small>` : 'Không bị thanh lý'}</td><td class="${LST[x.st][0]}">${LST[x.st][1]}</td></tr>`).join('')}</tbody></table></div>` : '';
  const advice = !fut ? `<div class="okbox">Spot không dùng đòn bẩy và không bị thanh lý: cần ${fmtU(z.notional)} tiền mặt để mua.</div>`
    : r ? `<div class="okbox">Nên dùng <b>đòn bẩy ${r.lev}x, chế độ Isolated</b>, ký quỹ khoảng <b>${fmtU(r.margin)}</b>. Đòn bẩy không làm thay đổi số tiền mất khi chạm cắt lỗ (vẫn là ${fmtU(z.loss)}); nó chỉ quyết định bạn phải đặt cọc bao nhiêu và giá thanh lý gần hay xa. Không dùng quá ${top}x.</div>`
    : `<div class="warnbox">Không có mức đòn bẩy nào an toàn cho lệnh này: cắt lỗ quá gần hoặc khối lượng quá lớn so với vốn. Giảm % rủi ro hoặc chọn lệnh khác.</div>`;
  const q = fmtQ(z.qty / mult), pr = v => fmtP(v * mult);
  const unit = mult > 1 ? ` Trên Futures mã này tên là <b>${esc(perp)}</b> (mỗi đơn vị = ${mult.toLocaleString('en-US')} ${sid}), nên giá và khối lượng đã quy đổi theo đơn vị đó.` : '';
  const steps = fut ? `<div class="small"><b>Cách đặt trên Binance Futures:</b> ① Chọn <b>Isolated</b> và đòn bẩy <b>${r ? r.lev : 1}x</b>. ② Chọn lệnh <b>${lim ? 'Limit ở giá ' + pr(z.e) : 'Market'}</b>, nhập khối lượng <b>${q} ${esc(perp || id)}</b>. ③ Tích ô <b>TP/SL</b>: cắt lỗ <b>${pr(z.sl)}</b>${z.tp ? `, chốt lời <b>${pr(z.tp)}</b>` : ''}. ④ Bấm <b>${L ? 'Mua/Long' : 'Bán/Short'}</b>. Luôn đặt cắt lỗ ngay lúc vào lệnh.${unit}</div>`
    : `<div class="small"><b>Cách đặt trên Binance Spot:</b> ① ${lim ? `Đặt lệnh Limit mua ở ${fmtP(z.e)}` : 'Mua theo giá thị trường'} <b>${fmtQ(z.qty)} ${sid}</b>. ② Khớp xong, đặt ngay lệnh bán ${z.tp ? `<b>OCO</b>: giá chốt lời ${fmtP(z.tp)}, giá kích hoạt cắt lỗ ${fmtP(z.sl)}` : `<b>Stop-Limit</b> kích hoạt ở ${fmtP(z.sl)}`}.</div>`;
  const dayTxt = dl.loss || dl.streak ? `<div class="small"><span class="k">Giới hạn lỗ mỗi ngày</span> ${dl.loss ? `${dl.loss}% vốn = ${fmtU(z.acc * dl.loss / 100)}, tức khoảng ${Math.max(1, Math.floor(dl.loss / z.risk + 1e-9))} lệnh thua với rủi ro ${z.risk}%` : ''}${dl.loss && dl.streak ? '; ' : ''}${dl.streak ? `nghỉ sau ${dl.streak} lệnh thua liên tiếp` : ''}. Hôm nay theo nhật ký: ${jd.n ? `${fmtR(jd.r)} ≈ ${sPct(jd.pct)} vốn sau ${jd.n} lệnh` : 'chưa có lệnh đã đóng'}.</div>`
    + (jd.hit ? `<div class="dn">⛔ Hôm nay bạn đã chạm giới hạn (${dayWhy(jd)}). Nên dừng giao dịch thật tới ngày mai.</div>`
      : dl.loss && jd.lostPct + z.loss / z.acc * 100 > dl.loss + 1e-9 ? `<div class="warn">⚠ Nếu lệnh này chạm cắt lỗ, tổng lỗ hôm nay sẽ vượt giới hạn ${dl.loss}%.</div>` : '') : '';
  el.innerHTML = `<div class="ccbig"><span class="k">Khối lượng nên vào</span> <b>${fmtQ(z.qty)} ${sid}</b> ≈ ${fmtU(z.notional)}${fut ? ` · ${z.need <= 1 ? 'vốn đủ, không cần đòn bẩy' : `bằng ${z.need.toFixed(1)} lần vốn`}` : ''}</div>
    <div><span class="k">Nếu chạm cắt lỗ</span> (cách giá vào ${(z.slPct * 100).toFixed(z.slPct < 0.1 ? 1 : 0)}%) <b class="dn">−${fmtU(z.loss)}</b> = ${(z.loss / z.acc * 100).toFixed(2)}% vốn, đã gồm phí</div>
    ${z.tp ? `<div><span class="k">Nếu chạm chốt lời</span> <b class="up">+${fmtU(z.gain)}</b> · lãi gấp ${z.rr.toFixed(1)} lần lỗ</div>` : ''}
    ${table}${advice}${ckHTML(ck)}${steps}${warns.map(w => `<div class="warn">⚠ ${w}</div>`).join('')}${dayTxt}
    <div class="small mute">Khối lượng = số tiền chấp nhận mất ÷ (khoảng cách từ giá vào tới cắt lỗ + phí mua và bán). Phí Binance: Futures 0.05%, Spot 0.1% mỗi chiều.${fut ? ` Giá thanh lý ước tính cho chế độ Isolated với tỷ lệ ký quỹ duy trì ${(z.mmr * 100).toFixed(1)}%; giá thật trên Binance có thể lệch một chút, đòn bẩy tối đa mỗi coin cũng khác nhau.` : ''}</div>`;
}
for (const id of ['ccAcc', 'ccRisk', 'ccEntry', 'ccSL', 'ccTP']) $(id).addEventListener('input', calcOut);
$('ccAcct').addEventListener('change', calcOut);
$('ccSide').addEventListener('change', () => fillCalc($('ccCoin').value.trim().toUpperCase().replace(/USDT$/, ''), $('ccSide').value));
$('ccCoin').addEventListener('change', async () => {
  const id = readCoin('ccCoin'); if (!id) return;
  $('ccCoin').value = id;
  if (id === ccLast) return calcOut();
  if (!D.analysis[id]) { $('ccOut').textContent = 'Đang tải dữ liệu ' + id + '…'; extraView.add(id); await loadCoin(Q.makeCoin(id), D.live); analyze(); }
  fillCalc(id);
});
$('ccX').onclick = $('ccClose').onclick = () => $('dCalc').close();
$('ccPaper').onclick = () => {
  const { id, side, acct, sz: z } = calcForm(); if (z.errs.length) return;
  if (!D.live) return openPaper();
  $('dCalc').close();
  openPaper({ id, side, entry: z.e, sl: z.sl, tp1: z.tp || '', risk: Math.min(5, z.risk), acct });
};
$('ccJ').onclick = () => {
  const { id, side, sz: z } = calcForm(); if (z.errs.length) return;
  $('dCalc').close();
  openJ({ coin: id, dir: side, entry: z.e, sl: z.sl, tp: z.tp || null, signals: [] });
};
$('plCalc').onclick = () => openCalc({ id: selCoin, side: pkSide });
$('calcOpen').onclick = () => openCalc({ id: selCoin });

/* ---------- Bảng điểm tín hiệu ---------- */
// Sổ tự ghi tín hiệu thật: mỗi tín hiệu LONG/SHORT mới (giá trong vùng vào hoặc đang chờ tới vùng) được ghi lại,
// rồi chấm bằng nến 4H sau đó với cùng luật vào và thoát lệnh như bảng điểm. Lưu riêng để không làm nặng bản sao lưu.
const SIGKEY = 'qo.sig.v1';
let SIG = null;
try { SIG = JSON.parse(localStorage.getItem(SIGKEY)); } catch {}
if (!SIG || !Array.isArray(SIG.open) || !Array.isArray(SIG.done)) SIG = { since: Date.now(), open: [], done: [], nofill: 0, last: {} };
const saveSig = () => { try { localStorage.setItem(SIGKEY, JSON.stringify(SIG)); } catch {} };
function sigTrack() {
  if (!D.live) return;
  const now = Date.now(), DAY = 864e5; let ch = false;
  SIG.open = SIG.open.filter(e => {
    const k = D.candles[e.id + '4h'] || D.analysis[e.id]?.tfs['4h']?.k;
    if (!k) { if (now - e.t > 12 * DAY) { ch = true; return false; } return true; }
    const r = Q.evalTrade(k.filter(b => b.t >= e.t && b.closed !== false), e.p0, e, e.L, { W: 6, H: 30, fee: e.fee, tol: e.tol });
    if (r.out === 'open') { if (now - e.t < 12 * DAY) return true; ch = true; return false; }
    ch = true;
    if (r.out === 'nofill') SIG.nofill = (SIG.nofill || 0) + 1;
    else if (r.out !== 'past') SIG.done.push([e.t, e.id, e.L ? 1 : 0, e.lv, Math.round(r.r * 1000) / 1000, e.lt, e.big]);
    return false;
  });
  const busy = new Set(SIG.open.map(e => e.id));
  for (const id of Object.keys(D.analysis)) {
    if (busy.has(id) || isIdx(id)) continue;
    const g = signalOf(id); if (!g || g.level < 2 || (g.st[0] !== 'in' && g.st[0] !== 'wait')) continue;
    const key = id + (g.L ? 'L' : 'S');
    if (SIG.last[key] && now - SIG.last[key] < DAY) continue;
    const pl = g.plan;
    SIG.open.push({ id, t: now, L: g.L, lv: g.level, p0: g.price, eLo: pl.eLo, eHi: pl.eHi, sl: pl.sl, tp: pl.targets[0], tol: pl.atr * 0.15, fee: g.L && !isFut(id) ? Q.FEE.spot : Q.FEE.fut, lt: lightOf(g).c, big: isBig(id) ? 1 : 0 });
    SIG.last[key] = now; ch = true;
  }
  if (SIG.done.length > 3000) SIG.done = SIG.done.slice(-3000);
  if (SIG.open.length > 600) SIG.open = SIG.open.slice(-600);
  for (const k in SIG.last) if (now - SIG.last[k] > 2 * DAY) delete SIG.last[k];
  if (ch) saveSig();
}
let scoreBusy = false, scoreProg = '', scoreErrAt = 0;
function autoScore() {
  if ($('qlBoard')) return;
  if (!D.live || scoreBusy || document.hidden) return;
  if (S.score && !S.score.sim && Date.now() - S.score.t < 24 * 3600e3 && S.score.dx && S.score.tg === 2 && S.score.yv === 21 && S.score.lp) return;   // tg: đã chấm theo bộ lọc xu hướng 4 giờ (bản 20); yv 21: thắng = chạm chốt lời 1 trước khi giữ tới lúc chạm (bản 21); lp: kiểm tra mô hình có bỏ 30 ngày trước mỗi mốc (bản 21.1)
  if (Date.now() - scoreErrAt < 3600e3) return;
  runScore(true);
}
async function runScore(auto) {
  if (scoreBusy) return;
  scoreBusy = true; scoreProg = 'Đang chuẩn bị…'; renderScore();
  const live = D.live;
  try {
    const capsOk = Object.keys(D.caps).length > 0;
    const ids = D.allIds.filter(id => !isIdx(id) && (live || Q.COINS.some(c => c.id === id)))
      .sort((a, b) => capsOk ? capOf(b) - capOf(a) : (D.tick[b]?.qv || 0) - (D.tick[a]?.qv || 0)).slice(0, live ? 30 : 12);
    const B = Q.makeCoin('BTC');
    const btc = live ? (D.candles.BTC1d?.length >= 200 && !D.candles.BTC1d.sim ? D.candles.BTC1d : await Q.fetchCandles(B, '1d', 400)) : Q.simCandles(B, '1d', 400);
    const opt = { btc, weights: weights(), account: +S.settings.account || 10000, risk: +S.settings.risk || 1, atrMult: +S.settings.atrMult || 0.5 };
    const runs = []; let done = 0;
    await pool(ids.map(id => async () => {
      const c = Q.makeCoin(id);
      try {
        const k4 = live ? await Q.fetchHistory(c, '4h', 1000) : Q.simCandles(c, '4h', 1000);
        const k1 = live ? await Q.fetchHistory(c, '1h', 3200) : null;
        let d1 = null; try { d1 = live ? await Q.fetchCandles(c, '1d', 1000) : Q.simCandles(c, '1d', 1000); } catch {}
        await new Promise(r => setTimeout(r, 0));
        if (k4.length >= 300) {
          let fr = null, oi = null;   // lịch sử funding và hợp đồng mở (chỉ với giá thật, mã có hợp đồng Futures)
          if (live && Q.hasPerp(id)) { try { fr = await Q.fetchFunding(id); } catch {} try { oi = await Q.fetchOI4h(id); } catch {} }
          const run = Q.replayCoin(id, { k4, k1, fr, oi }, { ...opt, futOnly: isFut(id) });
          if (d1 && d1.length >= 160) run.fcs.push(...Q.fcDaily(d1));
          runs.push(run);
        }
      } finally { scoreProg = `Đang chấm ${++done}/${ids.length} coin…`; renderScoreHead(); }
    }), 3);
    if (runs.length < Math.min(5, ids.length)) throw new Error('few');
    const fc = Q.fcCalib(runs.flatMap(r => r.fcs || []));
    // Bản 21: học trên kết quả khi giữ lệnh tới lúc chạm chốt lời 1 hoặc cắt lỗ (theo dõi tối đa 30 ngày), không còn tính lệnh hết 5 ngày là thua
    const rows = runs.flatMap(r => r.trades.filter(x => x.f && x.yl != null).map(x => ({ t: x.t, f: x.f, y: x.yl, r: x.rl })));
    // Bản 21.1: kết quả giữ lệnh cần tới 30 ngày mới biết, nên khi kiểm tra bỏ các lệnh vào trong 30 ngày ngay trước mỗi mốc
    const lr = Q.lrWalk(rows, { lag: Q.ED_LAG });
    scoreProg = 'Đang thử mô hình học máy…'; renderScoreHead(); await new Promise(r => setTimeout(r, 30));
    let ml = null; try { ml = Q.mlWalk(rows, { lag: Q.ED_LAG }); } catch {}
    scoreProg = 'Đang học mô hình chẩn đoán…'; renderScoreHead(); await new Promise(r => setTimeout(r, 30));
    let dx = null; try { dx = Q.lrWalk(runs.flatMap(r => r.base.filter(x => x.f && x.yl != null).map(x => ({ t: x.t, f: x.f, y: x.yl, r: x.rl }))), { li: 4, lag: Q.ED_LAG }); } catch {}
    // Tỷ lệ thắng theo R:R tại giá khớp thật, cách tính thận trọng (khi mô hình chi tiết chưa đạt): ed cho lệnh có tín hiệu, edx cho lệnh
    // vào ngẫu nhiên (phía chưa có tín hiệu). now = nến 4 giờ mới nhất, để biết 60 ngày gần nhất
    let ed = null, edx = null; const tl = runs.map(r => r.to).filter(Number.isFinite), now = tl.length ? Math.max(...tl) : Date.now();
    try { ed = Q.edgeWalk(runs.flatMap(r => r.trades.map(x => ({ t: x.t, L: x.L, rr: x.rf, y: x.yl, r: x.rl }))), { now }); } catch {}
    try { edx = Q.edgeWalk(runs.flatMap(r => r.base.filter(x => x.f).map(x => ({ t: x.t, L: x.L, rr: x.rf, y: x.yl, r: x.rl }))), { now }); } catch {}
    S.score = { t: Date.now(), sim: !live, ids: runs.map(r => r.id), res: Q.scorecard(runs), fc, lr, ml, dx, ed, edx, tg: 2, yv: 21, lp: 1 };
    save();
  } catch { scoreErrAt = Date.now(); if (!auto) toast('Chưa chấm điểm được (lỗi mạng hoặc Binance giới hạn). Thử lại sau ít phút.'); }
  scoreBusy = false; renderScore(); dxRefresh();
}
function renderScoreHead() {
  const el = $('scHead'); if (!el) return;
  const R = S.score?.res;
  const dp = $('dxProg'); if (dp && scoreBusy) dp.textContent = scoreProg;
  el.textContent = scoreBusy ? scoreProg
    : !R ? (D.live ? 'Chưa chấm. Bấm để xem cách chấm, app sẽ tự chấm sau khi quét xong.' : 'Chưa chấm. Bấm để xem.')
    : `${S.score.sim ? 'Dữ liệu giả lập. ' : ''}Vào mọi tín hiệu ${Math.round((R.to - R.from) / 864e5 / 30)} tháng qua: thắng ${pct(R.all.rate)}, trung bình ${fmtR(R.all.avgR)} mỗi lệnh (vào ngẫu nhiên: ${fmtR(R.base.avgR)})`;
}
function fcScoreHTML(sc) {
  const fc = sc.fc; if (!fc || !fc.h24) return '';
  const K = [['h24', '24 giờ'], ['d7', '7 ngày'], ['d30', '30 ngày']].filter(([k]) => fc[k]);
  const x = fc.h24, o = x.oos[80] ?? x.raw[80];
  const v = Math.abs(o - 0.8) <= 0.03 ? ['okbox', `Vùng 80% của tiên đoán 24 giờ chứa giá thật <b>${pct(o)}</b> số lần ở giai đoạn gần nhất: đáng tin đúng như mô tả.`]
    : o < 0.8 ? ['warnbox', `Vùng 80% của tiên đoán 24 giờ chỉ chứa giá thật <b>${pct(o)}</b> số lần ở giai đoạn gần nhất${o < 0.72 ? ': thị trường đang biến động khác thường, hãy coi vùng giá hẹp hơn thực tế' : ', hơi hẹp: giá thật hay ra ngoài vùng hơn mô tả một chút'}. App đã nới vùng theo kết quả này.`]
    : ['warnbox', `Vùng 80% của tiên đoán 24 giờ chứa giá thật <b>${pct(o)}</b> số lần: vùng đang hơi rộng (thiên về an toàn).`];
  const rows = K.map(([k, lab]) => { const y = fc[k]; return `<tr><td>${lab}</td><td>${nVi(y.n)}</td><td>${pct(y.raw[50])} · ${pct(y.raw[80])} · ${pct(y.raw[95])}</td><td>${y.oos[80] != null ? `<b>${pct(y.oos[80])}</b>` : '—'}</td></tr>`; }).join('');
  const dir = [['h24', '24 giờ'], ['d7', '7 ngày']].filter(([k]) => fc[k]?.dir?.nSure).map(([k, lab]) => { const d = fc[k].dir;
    return `${lab}: khi nghiêng rõ về một phía, đoán đúng hướng ${pct(d.hit)} trong ${nVi(d.nSure)} lần (tung đồng xu: 50%), ${d.ok ? 'nên app giữ độ nghiêng' : 'chưa hơn tung đồng xu nên app tắt độ nghiêng, giá dự kiến bằng giá hiện tại'}`; });
  const mo = fc.d30 ? Math.round((fc.d30.to - fc.d30.from) / 864e5 / 30) : 0;
  return `<h4 style="margin:12px 0 4px">Tiên đoán giá có chuẩn không?</h4>
    <div class="${v[0]}">${v[1]}</div>
    <div class="scroll"><table class="sctab fctab"><thead><tr><th>Tầm</th><th>Lần kiểm tra</th><th>Vùng 50 · 80 · 95% trúng (chưa hiệu chỉnh)</th><th>Vùng 80% sau hiệu chỉnh, giai đoạn mới</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="small mute">Vùng chuẩn thì trúng gần đúng 50%, 80% và 95% số lần. Trúng ít hơn là vùng quá hẹp (tự tin quá mức), nhiều hơn là quá rộng. App học độ rộng trên 60% thời gian đầu rồi kiểm tra trên 40% còn lại, sau đó hiệu chỉnh vùng giá đang hiển thị bằng toàn bộ dữ liệu.${mo ? ` Tầm 30 ngày chấm bằng khoảng ${mo} tháng nến ngày.` : ''}${dir.length ? ' Đoán hướng tăng/giảm: ' + dir.join('; ') + '.' : ''}</p>`;
}
function topFactors(m) {
  const e = m.w.slice(1).map((w, j) => [Q.LR_F[j], w]).filter(x => x[0] && Math.abs(x[1]) >= 0.05).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const up = e.filter(x => x[1] > 0).slice(0, 3).map(x => x[0]), dn = e.filter(x => x[1] < 0).slice(0, 3).map(x => x[0]);
  return up.length || dn.length ? `<p class="small mute">Theo dữ liệu này, ${up.length ? 'làm tăng khả năng chạm chốt lời: ' + up.join(', ') : ''}${up.length && dn.length ? '; ' : ''}${dn.length ? 'làm giảm: ' + dn.join(', ') : ''}. Đây là quan hệ thống kê của giai đoạn đã chấm, có thể đổi khi thị trường đổi.</p>` : '';
}
// Bản 21: tỷ lệ thắng theo R:R tại giá vào thật (cách tính thận trọng), so trên giai đoạn mới mà cách tính chưa thấy
function edScoreHTML(sc) {
  const ed = sc.ed; if (!ed || sc.yv !== 21) return '';
  const h = '<h4 style="margin:12px 0 4px">Tỷ lệ thắng theo R:R: mục tiêu càng xa càng khó chạm trước</h4>';
  const side = L => {
    const k = L ? 'L' : 'S', n = ed['n' + k], nm = L ? 'LONG' : 'SHORT', aR = ed['a' + k + 'R'];
    if (!n) return `${nm} chưa có lệnh`;
    return `${nm} ${nVi(n)} lệnh: ở R:R 1 đo được ${pct(Q.edgePred(ed['a' + k + '0'], 1))}${aR != null ? `, riêng 60 ngày gần nhất ${pct(Q.edgePred(aR, 1))}` : ''}, app dùng ${pct(Q.edgePred(ed['a' + k], 1))}`;
  };
  const intro = `<p class="small" style="margin:0 0 6px">Thắng nghĩa là chạm chốt lời 1 trước cắt lỗ khi giữ lệnh tới lúc chạm (theo dõi tối đa 30 ngày). R:R tính tại giá vào thật: giá hiện tại khi đang trong vùng vào, mép vùng khi chờ giá (R:R ghi trên kế hoạch tính từ giữa vùng nên thường cao hơn). Nếu giá đi ngẫu nhiên, khả năng thắng là 1/(1 + R:R): R:R 1 là 50%, R:R 2 là 33%. Khi mô hình chi tiết chưa đạt, app lấy mức này rồi chỉ cộng phần lợi thế chắc chắn của các lệnh có tín hiệu cùng hướng: mức thấp của khoảng tin cậy 95%, lấy số thấp hơn giữa toàn bộ lệnh và 60 ngày gần nhất, vì lợi thế đổi theo giai đoạn thị trường. ${side(true)}; ${side(false)} (nếu giá đi ngẫu nhiên: 50%). Mỗi hướng cần ít nhất ${Q.ED_MIN} lệnh đã có kết quả, nếu không bảng Tín hiệu ghi “Tỷ lệ chung”.</p>`;
  if (ed.why) return h + intro + `<p class="small mute" style="margin:0">Chưa đủ lệnh để kiểm tra trên giai đoạn mới (đang có ${nVi(ed.n)} lệnh đã có kết quả).</p>`;
  const sk = ed.skill, skT = Math.abs(sk * 100).toFixed(1).replace('.', ',') + '%', on = `Trên ${nVi(ed.nTest)} lệnh giai đoạn mới (từ ${fmtDay(ed.testFrom, 1)})`;
  const v = !ed.nOk ? ['warnbox', `${on}, chưa hướng nào đủ ${Q.ED_MIN} lệnh để app tính theo R:R ở thời điểm đó, nên chưa so được với tỷ lệ chung.`]
    : sk > 0.005 ? ['okbox', `${on}, cách tính của app có sai số thấp hơn tỷ lệ chung ${skT}.`]
    : sk >= -0.01 ? ['warnbox', `${on}, sai số của cách tính của app gần bằng tỷ lệ chung (${sk >= 0 ? 'thấp hơn' : 'cao hơn'} ${skT}). App vẫn dùng cách này vì tỷ lệ chung bỏ qua khoảng cách tới chốt lời; so từng nhóm R:R ở bảng dưới.`]
    : ['warnbox', `${on}, cách tính của app có sai số cao hơn tỷ lệ chung ${skT}, nên bảng Tín hiệu ghi “Tỷ lệ chung”.`];
  const sd = (ed.sideTab || []).map((x, j) => x.n ? `${j ? 'SHORT' : 'LONG'} ${nVi(x.n)} lệnh: thực tế ${pct(x.rate)}, app tính ${pct(x.pred)}, tỷ lệ chung ${pct(x.base)}` : '').filter(Boolean).join('; ');
  const rows = ed.rrTab.map((x, j) => `<tr><td>${Q.ED_RR[j][2]}</td><td>${x.n}</td><td>${x.n ? pct(x.rate) : '—'}</td><td>${x.n ? pct(x.pred) : '—'}</td><td>${x.n ? pct(x.base) : '—'}</td></tr>`).join('');
  return h + intro + `<div class="${v[0]}">${v[1]} Mỗi đợt kiểm tra chỉ học từ những lệnh đã đủ 30 ngày để biết kết quả, như app lúc đó.</div>
    ${sd ? `<p class="small" style="margin:6px 0">Ở những lệnh app đã tính theo R:R: ${sd}. App tính cao hơn thực tế nghĩa là đang lạc quan quá.</p>` : ''}
    <div class="scroll"><table class="sctab"><thead><tr><th>R:R tại giá vào</th><th>Số lệnh</th><th>Thực tế chạm chốt lời 1 trước</th><th>App tính (thận trọng)</th><th>Tỷ lệ chung</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="small mute">Học trên lệnh cũ rồi so trên lệnh mới hơn mà cách tính chưa thấy. Lợi thế của từng hướng thay đổi theo giai đoạn thị trường, nên đây là con số quá khứ, không bảo đảm cho tháng tới.</p>`;
}
function lrScoreHTML(sc) {
  const lr = sc.lr; if (!lr) return '';
  const h = '<h4 style="margin:12px 0 4px">Xác suất thắng của từng lệnh</h4>';
  if (lr.why) return h + `<p class="small" style="margin:0">${lr.why === 'fewTest' ? `Chưa đủ lệnh để kiểm tra mô hình trên giai đoạn mới (${nVi(lr.nTest || 0)} lệnh, cần ít nhất 40)` : `Mới có ${lr.n} lệnh quá khứ (cần khoảng 120 trở lên)`} nên app chưa học được mô hình xác suất. Tỷ lệ chung: LONG chạm chốt lời 1 trước cắt lỗ ${pct(lr.long.rate)} (${lr.long.n} lệnh), SHORT ${pct(lr.short.rate)} (${lr.short.n} lệnh).</p>`;
  const G = lr.groups, lab = ['Nhóm app chấm thấp', 'Nhóm giữa', 'Nhóm app chấm cao'];
  const rows = G.map((g, j) => `<tr><td>${lab[j]} <small class="mute">(${pct(g.pLo)}–${pct(g.pHi)})</small></td><td>${g.n}</td><td>${pct(g.pred)}</td><td>${pct(g.rate)}</td><td class="${cls(g.avgR)}">${fmtR(g.avgR)}</td></tr>`).join('');
  const v = lr.ok && !sc.lp && sc.yv === 21 ? ['warnbox', `Bài kiểm tra của lần chấm này chưa bỏ khoảng 30 ngày ngay trước mỗi mốc, nên mô hình có thể đã thấy trước một phần kết quả. App tạm không dùng mô hình này: bảng Tín hiệu tính tỷ lệ thắng theo R:R tại giá vào của từng mã (xem mục dưới). App sẽ tự chấm lại khi mở với giá thật.`]
    : lr.ok ? ['okbox', `Mô hình đang được dùng: ở giai đoạn mới (từ ${fmtDay(lr.testFrom, 1)}), nhóm app chấm cao thực tế chạm chốt lời ${pct(G[2].rate)}, nhóm chấm thấp ${pct(G[0].rate)}. Sai số dự đoán thấp hơn ${Math.max(1, Math.round(lr.skill * 100))}% so với chỉ dùng tỷ lệ chung.`]
    : ['warnbox', `Mô hình chưa dự đoán tốt hơn tỷ lệ chung ở giai đoạn mới (tỷ lệ chung: LONG ${pct(lr.long.rate)}, SHORT ${pct(lr.short.rate)} chạm chốt lời 1 trước cắt lỗ), nên ${sc.yv === 21 ? 'bảng Tín hiệu tính tỷ lệ thắng theo R:R tại giá vào của từng mã (xem mục dưới)' : 'app chỉ hiện tỷ lệ chung'}.`];
  return h + `<p class="small" style="margin:0 0 6px">App học từ ${nVi(lr.n)} lệnh quá khứ ở trên xem kiểu lệnh nào hay chạm chốt lời 1 trước cắt lỗ (hồi quy logistic).${sc.yv === 21 ? ' Thắng tính khi giữ lệnh tới lúc chạm chốt lời 1 hoặc cắt lỗ (theo dõi tối đa 30 ngày; lệnh vào trong 30 ngày gần nhất chưa đủ thời gian nên chưa tính).' : ''} Học trên lệnh cũ${sc.lp ? ' (bỏ các lệnh vào trong 30 ngày ngay trước mỗi mốc, vì cần tới 30 ngày mới biết kết quả của chúng)' : ''} rồi chấm trên ${nVi(lr.nTest)} lệnh mới hơn mà mô hình chưa thấy.</p>
    <div class="${v[0]}">${v[1]}</div>
    <div class="scroll"><table class="sctab"><thead><tr><th>Lệnh giai đoạn mới</th><th>Số lệnh</th><th>App dự đoán</th><th>Thực tế chạm chốt lời</th><th>TB mỗi lệnh</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${lr.m ? topFactors(lr.m) : ''}`;
}
function renderScore() {
  renderScoreHead();
  const box = $('scOut'); if (!box) return;
  const sc = S.score, R = sc?.res;
  const fd = SIG.done, fs = a => Q.rStats(a.map(x => ({ r: x[4] })));
  const F = { all: fs(fd), green: fs(fd.filter(x => x[5] === 'g')), big: fs(fd.filter(x => x[6])) };
  const line = (lab, x, base) => `<tr${base ? ' class="base"' : ''}><td>${lab}${x.n && x.n < 30 ? ' <small class="mute">(ít mẫu)</small>' : ''}</td><td>${x.n}</td><td>${x.n ? pct(x.rate) : '—'}</td><td class="${x.n ? cls(x.avgR) : ''}">${x.n ? fmtR(x.avgR) : '—'}</td></tr>`;
  let body = '';
  if (R) {
    const A = R.all, Bs = R.base, G = R.green, cmp = [];
    const v = A.n < 30 ? ['warnbox', `Mới có ${A.n} lệnh, chưa đủ để kết luận.`]
      : A.avgR > 0.05 && A.avgR - Bs.avgR > 0.05 ? ['okbox', `Trong giai đoạn này, tín hiệu của app tốt hơn vào lệnh ngẫu nhiên (${fmtR(A.avgR)} so với ${fmtR(Bs.avgR)} mỗi lệnh). Vẫn chỉ là xác suất: chuỗi thua 5 đến 8 lệnh liền vẫn có thể xảy ra.`]
      : A.avgR > 0 ? ['warnbox', `Tín hiệu có lãi nhẹ (${fmtR(A.avgR)} mỗi lệnh) nhưng chưa hơn rõ vào lệnh ngẫu nhiên (${fmtR(Bs.avgR)}). Nên giao dịch thử bằng tiền ảo trước khi dùng tiền thật.`]
      : ['warnbox', `Trong giai đoạn này, vào mọi tín hiệu sẽ lỗ sau phí (${fmtR(A.avgR)} mỗi lệnh; vào ngẫu nhiên ${fmtR(Bs.avgR)}). Chưa nên dùng tiền thật theo tín hiệu, chỉ nên giao dịch thử bằng tiền ảo.`];
    if (G.n >= 20) cmp.push(G.avgR > A.avgR + 0.05 ? `Chỉ vào lệnh đèn xanh cho kết quả tốt hơn (${fmtR(G.avgR)} mỗi lệnh).` : G.avgR < A.avgR - 0.05 ? `Lọc đèn xanh chưa giúp kết quả tốt hơn trong giai đoạn này (${fmtR(G.avgR)} mỗi lệnh).` : `Lệnh đèn xanh cho kết quả tương tự (${fmtR(G.avgR)} mỗi lệnh).`);
    if (R.aligned.n >= 20 && R.against.n >= 20) cmp.push(R.aligned.avgR > R.against.avgR ? `Lệnh cùng chiều xu hướng BTC tốt hơn lệnh ngược chiều (${fmtR(R.aligned.avgR)} so với ${fmtR(R.against.avgR)}).` : `Lệnh ngược chiều xu hướng BTC lại tốt hơn trong giai đoạn này (${fmtR(R.against.avgR)} so với ${fmtR(R.aligned.avgR)}).`);
    if (R.long.n >= 20 && R.short.n >= 20) cmp.push(`LONG ${fmtR(R.long.avgR)}, SHORT ${fmtR(R.short.avgR)} mỗi lệnh.`);
    if (R.gated && R.gated.n >= 20) cmp.push(`Tín hiệu app ghi CHỜ (ngược hoặc chưa rõ xu hướng 4 giờ, hoặc Short khi giá đã rơi quá xa) cho ${fmtR(R.gated.avgR)} mỗi lệnh, ${R.gated.avgR < A.avgR ? 'kém hơn' : 'không kém'} các tín hiệu còn giữ.`);
    body = `${sc.sim ? '<div class="simbar" style="margin:0 0 8px;border-radius:10px">Đây là kết quả trên <b>dữ liệu giả lập</b>, không nói gì về thị trường thật. Mở app với giá thật để chấm điểm thật.</div>' : ''}
      <p class="small" style="margin:0 0 8px">App chạy lại đúng công thức tín hiệu trên nến 4H và 1H từ <b>${fmtDay(R.from, 1)}</b> tới <b>${fmtDay(R.to, 1)}</b> của <b>${R.coins} coin</b> ${sc.sim ? '' : 'vốn hóa lớn nhất'}, giả sử bạn vào <b>mọi</b> tín hiệu LONG/SHORT (chỉ tín hiệu cùng chiều xu hướng 4 giờ, như bảng Tín hiệu) đúng kế hoạch: vào trong vùng vào (hoặc lệnh chờ ở mép vùng, chờ tối đa 1 ngày), thoát hết ở chốt lời 1 hoặc cắt lỗ, giữ tối đa 5 ngày, đã trừ phí Binance.${sc.yv === 21 ? ' Riêng tỷ lệ thắng trên bảng Tín hiệu tính khi giữ lệnh tới lúc chạm chốt lời 1 hoặc cắt lỗ, tại giá vào dự kiến (xem mục “Tỷ lệ thắng theo R:R” bên dưới).' : ''}</p>
      <div class="${v[0]}">${v[1]}${cmp.length ? ' ' + cmp.join(' ') : ''}</div>
      <div class="scroll"><table class="sctab"><thead><tr><th>Nhóm lệnh</th><th>Số lệnh</th><th>Thắng</th><th>TB mỗi lệnh</th></tr></thead><tbody>
        ${line('Tất cả tín hiệu LONG/SHORT', A)}${line('🟢 Chỉ lệnh đèn xanh', G)}${line('Đèn vàng hoặc đỏ', R.notGreen)}${line('LONG', R.long)}${line('SHORT', R.short)}${line('Mức mạnh', R.strong)}${line('Mức thường', R.normal)}${line('Cùng chiều xu hướng BTC', R.aligned)}${line('Ngược chiều xu hướng BTC', R.against)}${line('R:R từ 1.5 trở lên', R.rr15)}${R.gated ? line('Đã chặn: ngược hoặc chưa rõ xu hướng 4 giờ, Short khi giá đã rơi xa (không tính ở trên)', R.gated) : ''}
        ${line('Vào ngẫu nhiên (để so sánh)', Bs, 1)}${line('Ngẫu nhiên, chỉ Long', R.baseLong, 1)}${line('Ngẫu nhiên, chỉ Short', R.baseShort, 1)}
      </tbody></table></div>
      <p class="small mute"><b>R là gì?</b> 1R là số tiền bạn chấp nhận mất nếu chạm cắt lỗ. ${fmtR(0.1)} mỗi lệnh nghĩa là: nếu mỗi lệnh bạn rủi ro 10 $, trung bình mỗi lệnh lãi 1 $ sau phí. Tỷ lệ thắng dưới 50% vẫn có thể có lãi nếu mỗi lần thắng được nhiều hơn mỗi lần thua.</p>
      ${regScoreHTML(R, line)}${vpScoreHTML(R, line)}${exitScoreHTML(R)}${macScoreHTML(R, line)}${ckScoreHTML(R, line)}${frScoreHTML(R, line, sc.sim)}${fcScoreHTML(sc)}${lrScoreHTML(sc)}${edScoreHTML(sc)}${dxScoreHTML(sc)}${mlScoreHTML(sc)}
      <p class="small mute">Cách chấm: ở mỗi mốc 8 giờ, app tính tín hiệu chỉ bằng dữ liệu có tới lúc đó (không nhìn trước tương lai), mỗi coin một lệnh mỗi lúc. Tín hiệu chạy lại không dùng funding, OI và tỷ lệ Long/Short (công thức hiện tại có dùng) nên điểm có thể hơi khác bảng hiện tại. Nếu một nến chạm cả cắt lỗ và chốt lời, app tính là thua. Phí: Spot 0.1%, Futures 0.05% mỗi chiều. “Vào ngẫu nhiên” là chọn Long hoặc Short bằng tung đồng xu ở mọi mốc, cùng cách vào và thoát lệnh. ${R.nofill ? `${R.nofill} lệnh chờ không khớp trong 1 ngày nên không tính.` : ''} Kết quả quá khứ không bảo đảm tương lai.</p>`;
  } else body = `<p class="small" style="margin:0 0 8px">Bảng điểm trả lời câu hỏi: <b>nếu vào mọi tín hiệu LONG/SHORT của app thì thắng bao nhiêu, lãi hay lỗ sau phí, có hơn vào lệnh ngẫu nhiên không?</b> App tải khoảng 5 tháng nến 4H và 1H (và gần 3 năm nến ngày) của 30 coin lớn nhất từ Binance, chạy lại công thức rồi chấm, đồng thời kiểm tra vùng tiên đoán giá có chứa giá thật đúng tỷ lệ không, học xác suất thắng của từng kiểu lệnh, xem tín hiệu hợp với chế độ thị trường nào và cách thoát lệnh nào tốt nhất. Mất khoảng một phút.</p>`;
  const fwd = `<h4 style="margin:12px 0 4px">Sổ theo dõi tín hiệu thật</h4><p class="small" style="margin:0">${fd.length
    ? `App tự ghi mỗi tín hiệu LONG/SHORT mới khi đang mở (từ ${fmtDay(SIG.since, 1)}) rồi chấm khi có kết quả. Đã có kết quả <b>${F.all.n}</b> lệnh: thắng <b>${pct(F.all.rate)}</b>, trung bình <b class="${cls(F.all.avgR)}">${fmtR(F.all.avgR)}</b> mỗi lệnh.${F.green.n ? ` Đèn xanh: ${F.green.n} lệnh, ${fmtR(F.green.avgR)}.` : ''}${F.big.n ? ` Coin trên 1 tỷ $: ${F.big.n} lệnh, ${fmtR(F.big.avgR)}.` : ''}`
    : `App tự ghi mỗi tín hiệu LONG/SHORT mới khi đang mở (từ ${fmtDay(SIG.since, 1)}) rồi chấm khi có kết quả (thường sau 1 đến 5 ngày).`} Đang chờ kết quả: ${SIG.open.length}.${SIG.nofill ? ` Lệnh chờ không khớp: ${SIG.nofill}.` : ''}${F.all.n < 20 ? ' Cần thêm thời gian để đủ mẫu.' : ''}</p>`;
  box.innerHTML = body + fwd + `<div class="row" style="margin-top:10px"><button class="sm ${R ? '' : 'pri'}" id="scRun" ${scoreBusy ? 'disabled' : ''}>${scoreBusy ? esc(scoreProg) : R ? 'Chấm điểm lại' : 'Chấm điểm ngay'}</button><span class="small mute">${R ? `Lần chấm: ${fmtT(sc.t)}.` : ''} ${D.live ? 'App tự chấm lại mỗi ngày khi mở với giá thật.' : ''}</span></div>`;
}
if ($('scOut')) $('scOut').addEventListener('click', e => { if (e.target.id === 'scRun') runScore(false); });

/* ---------- Cảnh báo ---------- */
function renderAlerts() {
  const s = S.settings;
  $('alLevel').checked = s.alLevel; $('alScore').value = s.alScore; $('alCollapse').checked = s.alCollapse; $('alLoss1').value = s.loss1; $('alLoss2').value = s.loss2;
  $('alSig').checked = s.sigOn; $('alSigScore').value = s.sigScore; $('alJ').checked = s.alJ; $('alDg').checked = s.dgOn; { const h = String(dgH()), sel = $('alDgH'); if (![...sel.options].some(o => o.value === h)) sel.add(new Option(h + ' giờ', h)); sel.value = h; }
  $('tgToken').value = s.tgToken; $('tgChat').value = s.tgChat;
  $('paList').innerHTML = S.priceAlerts.length ? S.priceAlerts.map(a => `<div class="li"><div class="grow"><b>${esc(a.coin)}</b> ${a.dir === 'above' ? 'vượt lên' : 'xuống dưới'} ${fmtP(+a.price)} <span class="small mute">hiện ${fmtP(price(a.coin))}</span></div><button class="sm ghost" data-pdel="${a.id}">Xóa</button></div>`).join('') : '<p class="small mute">Chưa có cảnh báo giá tùy chỉnh.</p>';
  $('alLog').innerHTML = S.log.length ? S.log.slice(0, 40).map(l => `<div class="li"><div class="grow">${esc(l.msg)}<div class="small mute">${esc(new Date(l.t).toLocaleString('vi-VN'))}</div></div></div>`).join('') : '<p class="small mute">Chưa có cảnh báo nào được kích hoạt.</p>';
  const perm = typeof Notification === 'undefined' ? 'không hỗ trợ' : Notification.permission === 'granted' ? 'đã bật' : Notification.permission === 'denied' ? 'bị chặn' : 'chưa bật';
  $('notifSt').textContent = 'Trạng thái: ' + perm;
}
for (const [id, key, num] of [['alLevel', 'alLevel'], ['alScore', 'alScore', 1], ['alCollapse', 'alCollapse'], ['alLoss1', 'loss1', 1], ['alLoss2', 'loss2', 1], ['tgToken', 'tgToken'], ['tgChat', 'tgChat'], ['alSig', 'sigOn'], ['alSigScore', 'sigScore', 1], ['alJ', 'alJ'], ['alDg', 'dgOn'], ['alDgH', 'dgHour', 1], ['cfLive', 'liveTick'], ['cfLiq', 'liqOn'], ['cfScanMax', 'scanMax', 1], ['cfScanEvery', 'scanEvery', 1],
  ['cfSkin', 'skin'], ['cfMode', 'mode'], ['cfDayLoss', 'dayLoss', 1], ['cfDayStreak', 'dayStreak', 1], ['cfEvery', 'every', 1], ['cfAcc', 'account', 1], ['cfRisk', 'risk', 1], ['cfAtr', 'atrMult', 1], ['cfUseBT', 'useBT'], ['cfUseJ', 'useJ'], ['plAcc', 'account', 1], ['plRisk', 'risk', 1]]) {
  $(id).addEventListener('change', e => {
    const el = e.target; S.settings[key] = el.type === 'checkbox' ? el.checked : num ? +el.value : el.value.trim(); if (key === 'skin') S.settings.skinSet = 1; save();
    if (key === 'skin') skinApply(); else if (key === 'mode') load(); else if (key === 'liveTick' || key === 'liqOn') liveSync(); else if (key === 'every') schedule(); else if (key === 'scanMax') scan(); else if (key === 'useBT' || key === 'useJ') { analyze(); }
    if (view === 'peak') renderPlan();
    if (view === 'ideas') renderIdeas();
  });
}
$('paAdd').onclick = () => { const p = +$('paPrice').value; if (!(p > 0)) return toast('Nhập mức giá hợp lệ.'); const pc = readCoin('paCoin'); if (!pc) return; S.priceAlerts.push({ id: 'p' + Date.now(), coin: pc, dir: $('paDir').value, price: p }); $('paPrice').value = ''; save(); renderAlerts(); };
$('paList').addEventListener('click', e => { const id = e.target.dataset.pdel; if (id) { S.priceAlerts = S.priceAlerts.filter(a => a.id !== id); save(); renderAlerts(); } });
$('notifBtn').onclick = async () => {
  if (typeof Notification === 'undefined') return toast('Trình duyệt này không hỗ trợ thông báo.');
  try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Đã bật thông báo.' : 'Thông báo chưa được cho phép.'); } catch { toast('Không bật được thông báo ở chế độ xem này. Hãy mở app trực tiếp trong trình duyệt.'); }
  renderAlerts();
};
/* ---------- Telegram: token và chat id chỉ lưu trên máy người dùng ---------- */
// Token có dạng 123456789:AAH… (chỉ chữ, số, “:”, “_”, “-”) nên đặt thẳng vào đường dẫn, không mã hóa “:”.
const TG_TOK = /^\d{5,}:[A-Za-z0-9_-]{20,}$/, TG_CHAT = /^(-?\d{3,}|@[A-Za-z0-9_]{5,})$/;
const tgWhy = d => d.error_code === 401 || d.error_code === 404 ? 'Token sai: chép lại đúng dòng token mà BotFather đã gửi.'
  : /chat not found/i.test(d.description || '') ? 'Không tìm thấy chat: kiểm tra chat id, và nhớ mở chat với bot của bạn rồi bấm Start.'
  : /blocked|deactivated/i.test(d.description || '') ? 'Bạn đang chặn bot: mở lại chat với bot và bấm Start (hoặc Restart).'
  : 'Telegram báo lỗi: ' + (d.description || d.error_code || 'không rõ') + '.';
async function telegram(text) {
  const t = (S.settings.tgToken || '').trim(), c = (S.settings.tgChat || '').trim();
  if (!TG_TOK.test(t) || !TG_CHAT.test(c)) return { ok: false, why: !t || !c ? 'Chưa nhập đủ token và chat id.' : !TG_TOK.test(t) ? 'Token không đúng dạng (ví dụ 123456789:AAH…, không có khoảng trắng).' : 'Chat id không đúng dạng (một dãy số; nhóm thì có dấu - phía trước).' };
  try {
    // Gửi dạng form: là yêu cầu “đơn giản” nên trình duyệt không phải hỏi trước (preflight). Telegram giới hạn 4096 ký tự mỗi tin.
    const r = await fetch(`https://api.telegram.org/bot${t}/sendMessage`, { method: 'POST', body: new URLSearchParams({ chat_id: c, text: text.slice(0, 4000) }) });
    const d = await r.json().catch(() => ({ ok: r.ok, error_code: r.status }));
    return d.ok ? { ok: true } : { ok: false, why: tgWhy(d) };
  } catch { return { ok: false, why: 'Không kết nối được Telegram: kiểm tra mạng rồi thử lại.' }; }
}
$('tgTest').onclick = async () => { const r = await telegram('Quantum Oracle: kết nối Telegram thành công.'); toast(r.ok ? 'Đã gửi tin thử. Mở Telegram để xem.' : 'Gửi Telegram thất bại. ' + r.why); };
// Tự tìm chat id: sau khi người dùng bấm Start với bot, tin đó nằm trong getUpdates của bot
$('tgFind').onclick = async () => {
  const t = $('tgToken').value.trim();
  if (!TG_TOK.test(t)) return toast(t ? 'Token không đúng dạng (ví dụ 123456789:AAH…). Chép lại từ BotFather.' : 'Dán token từ BotFather vào ô Telegram bot token trước.');
  S.settings.tgToken = t; save();
  try {
    const d = await (await fetch(`https://api.telegram.org/bot${t}/getUpdates`)).json();
    if (!d.ok) return toast(tgWhy(d));
    const m = [...d.result].reverse().map(u => u.message || u.edited_message || u.my_chat_member || u.channel_post).find(x => x && x.chat);
    if (!m) return toast('Chưa thấy tin nào gửi tới bot. Mở chat với bot của bạn, bấm Start (hoặc gửi một tin bất kỳ), rồi bấm lại nút này.');
    S.settings.tgChat = String(m.chat.id); $('tgChat').value = S.settings.tgChat; save();
    toast(`Đã điền chat id ${m.chat.id}${m.chat.first_name ? ' (' + m.chat.first_name + ')' : m.chat.title ? ' (' + m.chat.title + ')' : ''}. Bấm “Gửi thử Telegram” để kiểm tra.`);
  } catch { toast('Không kết nối được Telegram: kiểm tra mạng rồi thử lại.'); }
};
const due = (key, hours) => !(S.fired[key] && Date.now() - S.fired[key] < hours * 3600e3);
async function push(title, body, tag) {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) reg.showNotification(title, { body, icon: 'icon-192.png', tag }); else new Notification(title, { body, tag });
    }
  } catch {}
}
async function notify(key, msg, hours = 4) {
  if (!due(key, hours)) return;
  S.fired[key] = Date.now(); S.log.unshift({ t: Date.now(), msg }); S.log = S.log.slice(0, 100); save();
  toast('🔔 ' + msg); push('Quantum Oracle', msg, key); telegram('Quantum Oracle: ' + msg);
}
// Nhiều tín hiệu cùng lúc: gộp thành một thông báo thay vì gửi dồn dập
function notifyMany(items) {
  if (items.length === 1) return notify(items[0].key, items[0].msg, 8);
  const now = Date.now();
  for (const it of items) { S.fired[it.key] = now; S.log.unshift({ t: now, msg: it.msg }); }
  S.log = S.log.slice(0, 100); save();
  const tags = items.map(i => i.tag).join(', ');
  toast(`🔔 ${items.length} tín hiệu mới: ${tags}. Xem ở thẻ Tín hiệu.`);
  push(`${items.length} tín hiệu Long/Short mới`, tags, 'sig-batch');
  const body = items.slice(0, 15).map(i => i.msg).join('\n\n') + (items.length > 15 ? `\n\n…và ${items.length - 15} mã khác, xem trong app.` : '');
  telegram(`Quantum Oracle: ${items.length} tín hiệu mới\n\n` + body);
}
const prevState = {};
function checkAlerts() {
  const s = S.settings, sigs = [];
  for (const id of Object.keys(D.analysis)) {
    const c = Q.makeCoin(id), a = D.analysis[id]; if (!a) continue; const p = price(c.id);
    if (!$('qlBoard') && s.sigOn && a.verdict !== 'wait') {
      const L = a.verdict === 'long', sc = L ? a.scoreL : a.score, conf = L ? a.stateL === 'confirmed' : a.state === 'collapsed';
      if (sc >= s.sigScore || conf) {
        const key = `sig-${id}-${a.verdict}`;
        if (due(key, 8)) {
          const pl = plan4h(a, a.verdict), f = forecasts(id)[0][1], g = signalOf(id), w = g && g.L === L && wp(g);
          sigs.push({ key, tag: `${L ? 'LONG' : 'SHORT'} ${id}`, msg: `${L ? 'LONG' : 'SHORT'} ${id} (điểm ${sc}${conf ? ', đã xác nhận' : ''}): vào ${fmtZ(pl.eLo, pl.eHi)}, cắt lỗ ${fmtP(pl.sl)}, chốt lời ${pl.targets.slice(0, 2).map(fmtP).join(' / ')}.${pl.wide ? ` ⚠ Biến động rất mạnh, cắt lỗ cách giá vào ${pl.slPct.toFixed(0)}%.` : ''} Tiên đoán 24h ${fmtP(f.median)} (80%: ${fmtP(f.r80[0])}–${fmtP(f.r80[1])}).${w && w.model ? ` Tỷ lệ thắng ~${Math.round(w.p * 100)}% (chạm chốt lời 1 trước cắt lỗ; cần trên ${Math.round(w.be * 100)}% mới có lãi).` : ''}` });
        }
      }
    }
    if (a.scanned) continue;
    if ($('qlBoard')) continue;
    if (a.score >= s.alScore) notify('score-' + c.id, `${c.id}: Điểm Xác Suất Đỉnh ${a.score} vượt ngưỡng ${s.alScore}.`);
    if (s.alCollapse && a.state === 'collapsed' && prevState[c.id] !== 'collapsed') notify('col-' + c.id, `${c.id}: tín hiệu chuyển sang “Đã sụp đổ” (nến đóng cửa xác nhận).`);
    prevState[c.id] = a.state;
    if (a.scoreL >= s.alScore) notify('scoreL-' + c.id, `${c.id}: Điểm Xác Suất Đáy ${a.scoreL} vượt ngưỡng ${s.alScore}, cân nhắc kế hoạch Long.`);
    if (s.alCollapse && a.stateL === 'confirmed' && prevState['L' + c.id] !== 'confirmed') notify('conf-' + c.id, `${c.id}: đáy đã xác nhận (nến đóng cửa vượt đỉnh nến tạo đáy).`);
    prevState['L' + c.id] = a.stateL;
    if (s.alLevel) for (const z of a.tfs['4h'].lv) if (z.strength >= 60 && p >= z.lo && p <= z.hi) notify(`lv-${c.id}-${Math.round(z.price)}`, `${c.id} đang chạm vùng ${z.type === 'R' ? 'kháng cự' : 'hỗ trợ'} mạnh ${fmtP(z.price)} (${z.strength} điểm).`);
  }
  if (sigs.length) notifyMany(sigs);
  journalAlerts();
  priceAlertCheck();
  if (S.trades.length) {
    const P = Q.portfolio(S.trades, prices());
    if (P.unrealPct <= s.loss2) notify('loss2', `Danh mục đang lỗ ${P.unrealPct.toFixed(1)}%, vượt ngưỡng ${s.loss2}%.`, 12);
    else if (P.unrealPct <= s.loss1) notify('loss1', `Danh mục đang lỗ ${P.unrealPct.toFixed(1)}%, vượt ngưỡng ${s.loss1}%.`, 12);
  }
}

/* ---------- Nhật ký ---------- */
function renderJournal() {
  const js = Q.journalStats(S.journal);
  $('jSum').innerHTML = js.n ? `<div class="kpis"><div class="kpi"><b class="${js.rate >= 0.5 ? 'up' : 'dn'}">${pct(js.rate)}</b><span>Tỷ lệ thắng (${js.w}/${js.n})</span></div><div class="kpi"><b class="${cls(js.avgR)}">${js.avgR.toFixed(2)}R</b><span>R trung bình</span></div><div class="kpi"><b>${S.journal.length - js.n}</b><span>Lệnh đang mở</span></div></div>
    <p class="small">${summary(js)}</p>` : '<p class="mute">Ghi lệnh đã đóng (có giá thoát) để app tự tóm tắt thắng/thua.</p>';
  $('jSum').insertAdjacentHTML('beforeend', exWarnLine());
  $('jSum').insertAdjacentHTML('beforeend', ckLine(js.res.map(e => ({ ck: e.ck, r: e.r, win: e.win })), 'lệnh thật đã đóng'));
  const pw = personal();
  $('jW').innerHTML = Object.keys(pw).length ? Object.entries(pw).map(([k, v]) => `<div class="hb"><span style="grid-column:1/3">${Q.ALL_SIGNALS[k].name}</span><b class="${v > 1 ? 'up' : v < 1 ? 'dn' : ''}">×${v.toFixed(2)}</b></div>`).join('') + `<p class="small mute">Hệ số nhân vào trọng số tín hiệu khi tính Điểm Xác Suất Đỉnh${S.settings.useJ ? '' : ' (đang tắt trong Cài đặt)'}. Mẫu nhỏ được co về ×1.</p>` : '<p class="mute small">Khi bạn đánh dấu tín hiệu đã dùng trong từng lệnh, app sẽ tự tăng trọng số tín hiệu hiệu quả và giảm tín hiệu kém cho riêng bạn.</p>';
  const sig = Object.entries(js.bySig).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n);
  $('jSig').innerHTML = sig.length ? sig.map(([k, v]) => `<div class="hb"><span>${Q.ALL_SIGNALS[k].name}</span><div class="bar"><i style="width:${v.w / v.n * 100}%;background:var(--up)"></i></div><span>${pct(v.w / v.n)} · ${v.n}</span></div>`).join('') : '<p class="mute small">Chưa có dữ liệu.</p>';
  const mis = Object.entries(js.byMis).sort((a, b) => b[1].n - a[1].n);
  $('jMis').innerHTML = mis.length ? mis.map(([k, v]) => `<div class="hb"><span style="grid-column:1/3">${Q.MISTAKES[k]} <span class="mute">· ${v.n} lần, thắng ${pct(v.w / v.n)}</span></span><b class="dn">${v.n}</b></div>`).join('') : '<p class="mute small">Chưa ghi nhận sai lầm nào.</p>';
  const list = [...S.journal].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  $('jList').innerHTML = list.length ? list.map(e => {
    const r = js.res.find(x => x.id === e.id), im = img.get(e.id);
    return `<div class="li" style="display:block"><div class="row"><span class="badge ${e.dir === 'short' ? 'super' : ''}">${e.dir === 'short' ? 'Short' : 'Long'}</span><b>${esc(e.coin)}</b>${ckMini(e.ck)}<span class="small mute">${esc(e.date || '')}</span><span class="sp"></span>${r ? `<b class="${r.win ? 'up' : 'dn'}">${fmtPct(r.pnlPct)}${r.r != null ? ' · ' + r.r.toFixed(2) + 'R' : ''}</b>` : '<span class="badge">Đang mở</span>'}<button class="sm ghost" data-jedit="${e.id}">Sửa</button><button class="sm ghost" data-jdel="${e.id}">Xóa</button></div>
      <div class="small">Vào ${fmtP(+e.entry)}${e.sl ? ' · SL ' + fmtP(+e.sl) : ''}${e.tp ? ' · TP ' + fmtP(+e.tp) : ''}${e.exit ? ' · Thoát ' + fmtP(+e.exit) : ''}${e.emotion ? ' · Cảm xúc: ' + esc(e.emotion) : ''}</div>
      ${!e.exit ? `<div class="jlive" data-jid="${esc(e.id)}">${jBar(e)}</div>` : ''}
      ${e.signals?.length ? `<div class="small mute">Tín hiệu: ${e.signals.map(s => Q.ALL_SIGNALS[s]?.name).join(', ')}</div>` : ''}
      ${e.mistakes?.length ? `<div class="small dn">Sai lầm: ${e.mistakes.map(m => Q.MISTAKES[m]).join(', ')}</div>` : ''}
      ${e.why ? `<div class="small">Lý do vào: ${esc(e.why)}</div>` : ''}${e.out ? `<div class="small">Lý do thoát: ${esc(e.out)}</div>` : ''}
      ${im && im.startsWith('data:image/') ? `<img class="shot" alt="Ảnh chart" src="${im}">` : ''}</div>`;
  }).join('') : '<p class="mute">Chưa có lệnh nào trong nhật ký.</p>';
}
function summary(js) {
  const parts = [];
  const sig = Object.entries(js.bySig).filter(([, v]) => v.n >= 2).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n);
  if (sig.length) parts.push(`Tín hiệu hiệu quả nhất: ${Q.ALL_SIGNALS[sig[0][0]].name} (thắng ${pct(sig[0][1].w / sig[0][1].n)} trong ${sig[0][1].n} lệnh).`);
  if (sig.length > 1) { const w = sig.at(-1); parts.push(`Kém nhất: ${Q.ALL_SIGNALS[w[0]].name} (${pct(w[1].w / w[1].n)}).`); }
  const mis = Object.entries(js.byMis).sort((a, b) => b[1].n - a[1].n)[0];
  if (mis) parts.push(`Sai lầm lặp lại nhiều nhất: ${Q.MISTAKES[mis[0]].toLowerCase()} (${mis[1].n} lần, tỷ lệ thắng các lệnh đó ${pct(mis[1].w / mis[1].n)}).`);
  const emo = Object.entries(js.byEmo).filter(([, v]) => v.n >= 2).sort((a, b) => a[1].w / a[1].n - b[1].w / b[1].n)[0];
  if (emo) parts.push(`Khi “${esc(emo[0])}” bạn thắng ${pct(emo[1].w / emo[1].n)}.`);
  const sh = js.res.filter(e => e.dir === 'short'); if (sh.length) parts.push(`Lệnh short: ${sh.filter(e => e.win).length} thắng / ${sh.length - sh.filter(e => e.win).length} thua.`);
  return parts.join(' ') || 'Cần thêm lệnh để có nhận xét.';
}
let jEdit = null;
function openJ(e) {
  jEdit = e?.id || null;
  $('jCoin').value = e?.coin || selCoin; $('jDir').value = e?.dir || 'short'; $('jEntry').value = e?.entry ?? ''; $('jSL').value = e?.sl ?? ''; $('jTP').value = e?.tp ?? ''; $('jExit').value = e?.exit ?? ''; $('jDate').value = e?.date || today();
  $('jWhy').value = e?.why || ''; $('jOut').value = e?.out || ''; $('jEmo').value = e?.emotion || ''; $('jImg').value = '';
  document.querySelectorAll('#jSigs input').forEach(x => x.checked = !!e?.signals?.includes(x.value));
  document.querySelectorAll('#jMists input').forEach(x => x.checked = !!e?.mistakes?.includes(x.value));
  jCkRender();
  $('dJ').showModal();
}
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const sc = Math.min(1, 720 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
    cv.width = im.width * sc; cv.height = im.height * sc; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.7);
  } finally { URL.revokeObjectURL(url); }
}
$('fJ').addEventListener('submit', async ev => {
  ev.preventDefault();
  const e = { id: jEdit || 'j' + Date.now(), coin: readCoin('jCoin'), dir: $('jDir').value, entry: +$('jEntry').value, sl: +$('jSL').value || null, tp: +$('jTP').value || null, exit: +$('jExit').value || null, date: $('jDate').value,
    why: $('jWhy').value.trim(), out: $('jOut').value.trim(), emotion: $('jEmo').value,
    signals: [...document.querySelectorAll('#jSigs input:checked')].map(x => x.value), mistakes: [...document.querySelectorAll('#jMists input:checked')].map(x => x.value) };
  if (!e.coin) return;
  if (!(e.entry > 0)) return toast('Nhập giá vào lệnh.');
  const jL = e.dir === 'long';
  if (e.sl && (jL ? e.sl >= e.entry : e.sl <= e.entry)) return toast(jL ? 'Long: cắt lỗ phải thấp hơn giá vào.' : 'Short: cắt lỗ phải cao hơn giá vào.');
  if (e.tp && (jL ? e.tp <= e.entry : e.tp >= e.entry)) return toast(jL ? 'Long: chốt lời phải cao hơn giá vào.' : 'Short: chốt lời phải thấp hơn giá vào.');
  { const ck = jCk(); if (ck) e.ck = ck.keep || ck.code; }
  const f = $('jImg').files[0];
  if (f) { try { if (!img.set(e.id, await shrink(f))) toast('Ảnh quá lớn so với bộ nhớ trình duyệt, chưa lưu được ảnh.'); } catch { toast('Không đọc được ảnh.'); } }
  if (jEdit) S.journal = S.journal.map(x => x.id === jEdit ? e : x); else S.journal.push(e);
  _pw = null; save(); analyze(); $('dJ').close(); render(); toast('Đã lưu vào nhật ký.'); dayWatch();
});
$('jCancel').onclick = () => $('dJ').close();
$('addJ').onclick = () => openJ();
$('jList').addEventListener('click', ev => {
  const ed = ev.target.dataset.jedit, del = ev.target.dataset.jdel;
  if (ed) openJ(S.journal.find(x => x.id === ed));
  if (del) { const old = S.journal.find(x => x.id === del); S.journal = S.journal.filter(x => x.id !== del); _pw = null; save(); analyze(); render(); toast('Đã xóa lệnh.', () => { S.journal.push(old); _pw = null; save(); analyze(); render(); }); }
});

/* ---------- Cài đặt ---------- */
// Bản 21.26: giao diện sáng ánh kim, tối ánh kim, hoặc tối xanh như trước; dòng script đầu index.html đặt sẵn trước khi vẽ (không nháy màu), hàm này đổi ngay khi chọn lại
// Bản 21.27: thêm xanh navy vàng kim, làm mặc định. Bản 21.26 lưu sẵn 'light' cho mọi người (lấy từ mặc định), nên 'light' chỉ được giữ khi đã tự chọn (skinSet)
function skinOf() { const s = S.settings, k = s.skin; if (k === 'light' && !s.skinSet) return 'navy'; return k === 'light' || k === 'gold' || k === 'classic' ? k : 'navy'; }
function skinApply() { const k = skinOf(); document.documentElement.dataset.skin = k; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = k === 'navy' ? '#0b1633' : k === 'light' ? '#1a140c' : '#0a0e13'; }
// màu biểu đồ theo giao diện: đọc biến CSS --cv-*, không có thì dùng đúng màu cũ
function cvc(n, d) { const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || d; }
function renderConfig() {
  renderRoadmap();
  const s = S.settings;
  $('cfSkin').value = skinOf(); $('cfMode').value = s.mode; $('cfScanMax').value = s.scanMax; $('cfScanEvery').value = s.scanEvery; $('cfEvery').value = s.every; $('cfAcc').value = s.account; $('cfRisk').value = s.risk; $('cfAtr').value = s.atrMult; $('cfUseBT').checked = s.useBT; $('cfUseJ').checked = s.useJ; $('cfDayLoss').value = s.dayLoss; $('cfDayStreak').value = s.dayStreak; $('cfLive').checked = s.liveTick !== false; $('cfLiq').checked = s.liqOn !== false;
}
$('bkCopy').onclick = async () => {
  const data = JSON.stringify({ app: 'quantum-oracle', v: 1, ...S, settings: { ...S.settings, tgToken: '' } });
  $('bkText').value = data;
  try { await navigator.clipboard.writeText(data); toast('Đã sao chép bản sao lưu (không gồm ảnh và token Telegram).'); } catch { $('bkText').select(); toast('Hãy tự sao chép nội dung trong ô.'); }
};
$('bkLoad').onclick = () => {
  try { const d = JSON.parse($('bkText').value); if (d.app !== 'quantum-oracle') throw 0; const tok = S.settings.tgToken; delete d.app; delete d.v; S = { ...structuredClone(DEF), ...d, settings: { ...DEF.settings, ...d.settings, tgToken: tok } }; _pw = null; save(); analyze(); render(); toast('Đã khôi phục dữ liệu.'); }
  catch { toast('Bản sao lưu không hợp lệ.'); }
};
let resetArm = 0;
$('bkReset').onclick = () => {
  if (Date.now() - resetArm > 4000) { resetArm = Date.now(); $('bkReset').textContent = 'Bấm lần nữa để xác nhận xóa'; setTimeout(() => $('bkReset').textContent = 'Xóa toàn bộ dữ liệu', 4000); return; }
  S.journal.forEach(e => img.del(e.id)); S = structuredClone(DEF); SIG = { since: Date.now(), open: [], done: [], nofill: 0, last: {} }; saveSig(); _pw = null; save(); analyze(); render(); toast('Đã xóa toàn bộ dữ liệu.');
};
$('bkDemo').onclick = () => {
  const p = id => price(id) || Q.makeCoin(id).base, d = n => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  S.trades = [
    { id: 'd1', ts: 1, side: 'buy', coin: 'BTC', qty: 0.08, price: +(p('BTC') * 0.9).toPrecision(6), date: d(80), fee: 4 },
    { id: 'd2', ts: 2, side: 'buy', coin: 'ETH', qty: 1.5, price: +(p('ETH') * 1.05).toPrecision(6), date: d(60), fee: 2 },
    { id: 'd3', ts: 3, side: 'buy', coin: 'SOL', qty: 12, price: +(p('SOL') * 0.85).toPrecision(6), date: d(45), fee: 1.5 },
    { id: 'd4', ts: 4, side: 'sell', coin: 'BTC', qty: 0.02, price: +(p('BTC') * 0.97).toPrecision(6), date: d(20), fee: 1 },
    { id: 'd5', ts: 5, side: 'buy', coin: 'LINK', qty: 60, price: +(p('LINK') * 1.1).toPrecision(6), date: d(15), fee: 1 }];
  const J = (id, coin, dir, e, sl, x, sig, mis, emo, why) => ({ id, coin, dir, entry: +e.toPrecision(6), sl: +sl.toPrecision(6), exit: x ? +x.toPrecision(6) : null, date: d(30 - id.length), signals: sig, mistakes: mis, emotion: emo, why, out: '' });
  const b = p('BTC'), s = p('SOL'), e = p('ETH');
  S.journal = [
    J('j1', 'BTC', 'short', b * 1.04, b * 1.06, b * 1.0, ['failBO', 'bearDiv'], [], 'Bình tĩnh', 'Phá vỡ thất bại ở kháng cự 4H, chờ nến đóng cửa xác nhận.'),
    J('j22', 'SOL', 'short', s * 1.08, s * 1.11, s * 1.12, ['rsiHot'], ['early', 'moveSL'], 'Sợ lỡ cơ hội (FOMO)', 'RSI 78 nhưng chưa có xác nhận.'),
    J('j333', 'ETH', 'short', e * 1.03, e * 1.05, e * 0.98, ['failBO', 'funding'], [], 'Tự tin', 'Funding cao 3 kỳ liên tiếp, phá vỡ thất bại.'),
    J('j4444', 'SOL', 'short', s * 1.02, s * 1.05, s * 1.05, ['absorb', 'rsiHot'], ['early'], 'Hồi hộp', 'Volume lớn ở kháng cự.'),
    J('j55555', 'BTC', 'short', b * 1.01, b * 1.03, null, ['bearDiv', 'oiHot'], [], 'Bình tĩnh', 'Phân kỳ âm 1H và 4H.')];
  _pw = null; save(); analyze(); render(); toast('Đã nạp dữ liệu mẫu. Xóa bất cứ lúc nào ở mục này.');
};

/* ---------- Tiện ích ---------- */
let toastT;
function toast(msg, undo) {
  document.querySelector('.toast')?.remove(); clearTimeout(toastT);
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = msg;
  if (undo) { const b = document.createElement('button'); b.className = 'sm'; b.style.marginLeft = '10px'; b.textContent = 'Hoàn tác'; b.onclick = () => { undo(); el.remove(); }; el.append(b); }
  document.body.append(el); toastT = setTimeout(() => el.remove(), undo ? 6000 : 3500);
}
let timer;
function schedule() { clearInterval(timer); timer = setInterval(load, Math.max(30, +S.settings.every || 120) * 1000); }

/* ---------- Khởi tạo ---------- */
function fillDatalist() { $('allSyms').innerHTML = D.allIds.map(id => `<option value="${esc(id)}">`).join(''); }
// ô nhập mã: chuẩn hóa và kiểm tra có trên Binance
function readCoin(id) { const v = $(id).value.trim().toUpperCase().replace(/USDT$/, '').replace(/[\s/._-]/g, ''); if (!v || (D.allIds.length && !known(v))) { toast(`Không tìm thấy mã ${v || '(trống)'} trên Binance.`); return null; } return v; }
$('jSigs').innerHTML = Object.entries(Q.ALL_SIGNALS).map(([k, v]) => `<label><input type="checkbox" value="${k}">${v.name}</label>`).join('');
$('jMists').innerHTML = Object.entries(Q.MISTAKES).map(([k, v]) => `<label><input type="checkbox" value="${k}">${v}</label>`).join('');
$('coinList').addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (!c) return; selCoin = c.dataset.c; renderMarket(); $('chart').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
$('coinList').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.click(); });
$('pkPick').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { selCoin = b.dataset.c; renderPeak(); } });
$('tfSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; chartTF = b.dataset.tf; $('tfSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderChart(); });
$('rgSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; chartN = +b.dataset.n; $('rgSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderChart(); });
$('btTF').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; btTF = b.dataset.tf; $('btTF').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
$('btRun').onclick = runBT;
/* ---------- Tìm mã ---------- */
function renderScanStatus() {
  const el = $('scanSt'); if (!el) return;
  const bar = $('scanBar'), every = +S.settings.scanEvery || 30, sb = $('scanBtn');
  if (sb) sb.classList.toggle('spin', !!D.scanning);
  if (D.scanning) { el.textContent = `Đang quét toàn sàn: ${D.scanDone || 0}/${D.scanTotal || 0} mã…`; bar.hidden = false; bar.firstElementChild.style.width = (D.scanTotal ? D.scanDone / D.scanTotal * 100 : 0) + '%'; return; }
  bar.hidden = true;
  el.textContent = D.lastScan ? `Đã quét ${D.scanTotal || 0} mã ngoài danh sách theo dõi lúc ${new Date(D.lastScan).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}, tự quét lại sau ${every} phút.` : 'Chưa quét toàn sàn.';
}
function renderSearch() {
  const q = $('sQ').value.trim().toUpperCase().replace(/USDT$/, '');
  const ids = D.allIds.filter(id => !q || id.includes(q)).sort((a, b) => (b.startsWith(q) - a.startsWith(q)) || 0).slice(0, 40);
  const nF = D.allIds.filter(isFut).length;
  $('sCount').textContent = `${D.allIds.length} mã USDT trên Binance${nF ? ` (${nF} mã chỉ có trên Futures)` : ''}${D.live ? '' : ' (danh sách giả lập)'}`;
  $('sRes').innerHTML = ids.length ? ids.map(id => {
    const t = D.tick[id], a = D.analysis[id], w = S.watch.includes(id);
    return `<div class="li"><div class="grow"><b>${esc(id)}</b>${futTag(id)} <span class="small mute">${fmtP(t?.price)}</span> <b class="small ${cls(t?.ch24)}">${fmtPct(t?.ch24)}</b>
      ${a ? `<div class="small"><span class="dn">Đỉnh ${a.score}</span> · <span class="up">Đáy ${a.scoreL}</span> · <span class="verdict ${a.verdict}">${VERDICT[a.verdict]}</span></div>` : ''}</div>
      <button class="sm" data-view="${esc(id)}">Xem</button><button class="sm ${w ? '' : 'pri'}" data-watch="${esc(id)}">${w ? 'Bỏ theo dõi' : '+ Theo dõi'}</button></div>`;
  }).join('') : '<p class="mute">Không có mã nào khớp.</p>';
}
$('searchBtn').onclick = () => { $('sQ').value = ''; renderSearch(); $('dS').showModal(); setTimeout(() => $('sQ').focus(), 50); };
$('addCoin').onclick = $('searchBtn').onclick;
$('sQ').addEventListener('input', renderSearch);
$('sClose').onclick = () => $('dS').close();
$('sRes').addEventListener('click', async e => {
  const v = e.target.dataset.view, w = e.target.dataset.watch;
  if (w) {
    if (S.watch.includes(w)) S.watch = S.watch.filter(x => x !== w); else S.watch.push(w);
    save(); renderSearch();
    if (!D.candles[w + '1d']) { e.target.textContent = 'Đang tải…'; await loadCoin(Q.makeCoin(w), D.live); analyze(); renderSearch(); }
    render();
  }
  if (v) {
    e.target.textContent = 'Đang tải…';
    if (!D.candles[v + '1d']) { extraView.add(v); await loadCoin(Q.makeCoin(v), D.live); analyze(); }
    selCoin = v; $('dS').close(); if (location.hash === '#peak') renderPeak(); else location.hash = 'peak';
  }
});
if ($('scanBtn')) $('scanBtn').onclick = () => scan();
$('sideSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pkSide = b.dataset.s; renderPeak(); } });
if ($('bdF')) $('bdF').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { bdF = b.dataset.f; bdLimit = 150; renderIdeas(); } });
if ($('bdSort')) $('bdSort').addEventListener('change', e => { bdSort = e.target.value; bdLimit = 150; renderIdeas(); });
if ($('bdQ')) $('bdQ').addEventListener('input', e => { bdQ = e.target.value; bdLimit = 150; renderIdeas(); });
if ($('bdNewbie')) { $('bdNewbie').checked = S.bdNewbie; $('bdNewbie').addEventListener('change', e => { S.bdNewbie = e.target.checked; save(); bdLimit = 150; renderIdeas(); }); }
if ($('bdCapFirst')) { $('bdCapFirst').checked = S.bdCapFirst; $('bdCapFirst').addEventListener('change', e => { S.bdCapFirst = e.target.checked; save(); renderIdeas(); }); }
if ($('bdH')) { $('bdH').value = String(S.bdH); $('bdH').addEventListener('change', e => { const v = e.target.value; S.bdH = HL_NAME[v] ? v : +v || 1; save(); renderIdeas(); if (view === 'market') renderForecast(); }); }
if ($('bdLt')) $('bdLt').addEventListener('click', e => { const b = e.target.closest('button[data-lt]'); if (!b) return; bdLt = bdLt === b.dataset.lt ? '' : b.dataset.lt; bdLimit = 150; renderIdeas(); });
if ($('bdCmp')) { $('bdCmp').checked = S.bdCmp !== false; $('bdCmp').addEventListener('change', e => { S.bdCmp = e.target.checked; save(); renderIdeas(); }); }
if ($('bdTlBtn')) $('bdTlBtn').onclick = () => { $('bdTl').hidden = !$('bdTl').hidden; renderTlBtn(); };
if ($('gdBtn')) $('gdBtn').onclick = () => setGd($('gdBox').hidden);
if ($('gdClose')) $('gdClose').onclick = () => setGd(false, true);
discSet(S.discMin);
// Chiều cao thanh thẻ dưới cùng (nhãn “Vùng Đỉnh/Đáy” có thể xuống 2 dòng): dòng Lưu ý đặt ngay trên đó
const navH = () => { const n = $('tabs'); if (n && n.offsetHeight) document.documentElement.style.setProperty('--navh', n.offsetHeight + 'px'); };
navH(); addEventListener('resize', navH); addEventListener('resize', fitLt); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(navH).observe($('tabs'));
$('discX').onclick = e => { e.stopPropagation(); S.discMin = true; save(); discSet(true); };
$('discBtn').onclick = () => { S.discMin = false; save(); discSet(false); };
$('disc').addEventListener('click', () => $('disc').classList.toggle('full'));
// Nút ? giải thích nhanh: bắt ở pha capture để không mở hay đóng dòng của bảng
document.addEventListener('click', e => {
  const b = e.target.closest('.tip'); if (b) { e.preventDefault(); e.stopPropagation(); showTip(b); return; }
  const t = $('tipPop'); if (t && !t.hidden && !e.target.closest('#tipPop')) { e.preventDefault(); e.stopPropagation(); hideTip(); }   // chạm ra ngoài: chỉ đóng giải thích
}, true);
addEventListener('scroll', hideTip, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });
if ($('bdMore')) $('bdMore').onclick = () => { bdLimit += 150; renderIdeas(); };
if ($('help')) $('help').addEventListener('toggle', () => { const c = !$('help').open; if (c !== !!S.helpClosed) { S.helpClosed = c; save(); } });
if ($('board')) $('board').addEventListener('click', async e => {
  const go = e.target.closest('[data-go]');
  if (go) return openDetail(go.dataset.go, go.dataset.side);
  const btn = e.target.closest('[data-act]');
  if (btn) {
    const id = btn.closest('.bd').dataset.id, g = signalOf(id); if (!g) return;
    if (btn.dataset.act === 'pd') return loadPd(id, true);   // bản 21.20
    if (btn.dataset.act === 'chart') return openDetail(id, g.side);
    if (btn.dataset.act === 'dx') return openDx(id);
    if (btn.dataset.act === 'paper') return openPaper({ id, side: g.side });
    if (btn.dataset.act === 'calc') return openCalc({ id, side: g.side });
    if (btn.dataset.act === 'journal') return openJ({ coin: id, dir: g.side, entry: +g.plan.entry.toPrecision(6), sl: +g.plan.sl.toPrecision(6), tp: +g.plan.targets[0].toPrecision(6), signals: [] });
    if (btn.dataset.act === 'watch') {
      if (S.watch.includes(id)) S.watch = S.watch.filter(x => x !== id); else S.watch.push(id);
      save(); renderIdeas();
      if (S.watch.includes(id) && !D.candles[id + '1d']) { await loadCoin(Q.makeCoin(id), D.live); analyze(); renderIdeas(); }
      return;
    }
  }
  const row = e.target.closest('.br:not(.is-none)');
  if (row) { expId = expId === row.dataset.id ? null : row.dataset.id; renderIdeas(); }
});
if ($('pkPd')) $('pkPd').addEventListener('click', e => { if (e.target.closest('[data-act="pd"]')) loadPd(selCoin, true); });   // bản 21.20
if ($('board')) $('board').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.br,[data-go]')) e.target.click(); });
$('refresh').onclick = () => load();
const ro = new ResizeObserver(() => { if (view === 'market') renderChart(); if (view === 'peak') renderPlan(); });
ro.observe($('chart')); ro.observe($('pkChart'));
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - D.updated > 60e3) load(); });
document.addEventListener('visibilitychange', liveSync);
document.addEventListener('visibilitychange', () => { if (document.hidden) liqSave(); });
addEventListener('pagehide', liqSave);
setInterval(liveSec, 1000);
if ($('dgBox')) $('dgBox').addEventListener('toggle', () => { const c = $('dgBox').open ? '' : today(); if ((S.dgClosed || '') !== c) { S.dgClosed = c; save(); } if ($('dgBox').open && lastAll) renderDigest(lastAll); });
if ($('dgOut')) $('dgOut').addEventListener('click', async e => {
  if (e.target.id === 'dgCopy') { const dg = digestData(lastAll); if (!dg) return; try { await navigator.clipboard.writeText(digestText(dg)); toast('Đã sao chép bản tin.'); } catch { toast('Không sao chép được, hãy chọn chữ và sao chép bằng tay.'); } }
  if (e.target.id === 'dgSend') {
    if (!D.live) return toast('Đang dùng giá giả lập nên không gửi bản tin.');
    if (!tgReady()) return toast('Chưa cài Telegram: điền token và chat id ở thẻ Cảnh báo.');
    const dg = digestData(lastAll); if (!dg) return;
    e.target.disabled = true; const r = await telegram(digestText(dg)); e.target.disabled = false;
    toast(r && r.ok ? 'Đã gửi bản tin qua Telegram.' : 'Chưa gửi được: ' + (r?.why || 'lỗi không rõ'));
  }
});
/* ---------- Coin tăng từ 5% trong nến đang chạy (bản 21.9; thay bảng Top 5 nến 4h của bản 21.7) ---------- */
// 8 khung nến (4h, 6h, 12h, 1 ngày, 3 ngày, 1 tháng, 2 tháng, 3 tháng), cách tính giống bản tin mỗi giờ (xem Q.upOpens).
// Tự làm mới giá 5 phút một lần khi app đang mở; giá mở nến chỉ tải lại khi nến đổi. Chỉ chạy với giá thật, tắt khi dùng giá giả lập.
// Bản 21.10: chạy ngay khi mở app (danh sách lần trước hiện liền); giá mở lấy qua luồng trực tiếp của Binance (Q.upOpensWs), phần còn thiếu mới dùng lượt gọi.
// Bản 21.14: nghe luồng hai đợt cho cả 6 khung (luồng chỉ gửi khi mã có lệnh khớp); dòng tóm tắt báo khi bảng mới có một phần số liệu.
// Bản 21.15: phần tải từng mã theo thứ tự nến 1 giờ, nến 3 ngày, nến tháng; bảng đăng dần mỗi 100 mã (đo 24/12: lần đầu mở trên máy mới,
// khung 3 ngày đến 3 tháng phải chờ khoảng 2 phút vì nến tháng tải cho cả 514 mã mà bảng chỉ đăng khi xong).
// Bản 21.16: lần tải dở (app bị đóng hay tải lại giữa chừng) thì lần mở sau tải tiếp ngay, trừ khi thẻ khác của app đang tải; Binance vừa báo
// giới hạn lượt gọi thì chờ đủ 5 phút kể cả khi mở lại app (đo trên giá thật 24/12: tải lại trang lúc đang tải, khung 6h đứng ở 294/514 mã gần 5 phút).
// Bản 21.11: thêm bảng 📉 Coin giảm từ 5% ngay dưới, dùng chung giá mở và giá hiện tại (không gọi Binance thêm lượt nào); mỗi bảng nhớ khung và nút "Xem đủ" riêng.
const T4 = { busy: false, last: null, err: null, errT: 0, tryT: 0, prog: null, cache: null, all: {}, allDn: {}, wsOff: 0, wsLast: null };
// Bản 21.16: mỗi thẻ có mã riêng (giữ qua lần tải lại trang). Thẻ đang tải ghi giờ vào qo.uprun.v1 mỗi 5 giây; Binance báo 418/429 thì ghi giờ vào qo.upstop.v1.
const T4_TAB = (() => { const n = () => Math.random().toString(36).slice(2, 10); try { let x = sessionStorage.getItem('qo.tab.v1'); if (!x) sessionStorage.setItem('qo.tab.v1', x = n()); return x; } catch { return n(); } })();
const t4Peer = () => { try { const j = JSON.parse(localStorage.getItem('qo.uprun.v1') || 'null'); return j && j.id !== T4_TAB ? +j.t || 0 : 0; } catch { return 0; } };   // giờ thẻ khác báo đang tải
const t4Stop = () => { try { return +localStorage.getItem('qo.upstop.v1') || 0; } catch { return 0; } };   // giờ Binance báo giới hạn lượt gọi lần gần nhất
const t4Near = (now, t, ms) => t > 0 && now >= t && now - t < ms;
try { localStorage.removeItem('qo.t4open.v1'); localStorage.removeItem('qo.t4last.v1'); } catch {}
try { const L = JSON.parse(localStorage.getItem('qo.uplast.v1') || 'null'); if (L && L.v === 1 && L.list && L.list['4h']) T4.last = L; } catch {}
const t4hm = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const t4dm = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${t4hm(t)} ${z(d.getDate())}/${z(d.getMonth() + 1)}`; };
const t4Sim = () => S.settings.mode === 'sim' || (!!D.updated && !D.live);
const t4Why = e => { const m = String((e && e.message) || e || ''); return /HTTP (418|429)/.test(m) ? 'Binance đang giới hạn số lượt gọi' : /abort/i.test(m + (e && e.name)) ? 'mạng chậm, hết thời gian chờ' : /fetch|network/i.test(m) ? 'không kết nối được Binance' : m || 'lỗi không rõ'; };
const UP_SHOW = 20;
const upTf = () => Q.UP_TF.includes(S.upTf) ? S.upTf : '4h';
const dnTf = () => Q.UP_TF.includes(S.dnTf) ? S.dnTf : '4h';
const upHm = tf => /^(4h|6h|12h)$/.test(tf) ? t4hm : t4dm;   // nến từ 1 ngày trở lên: ghi cả ngày
// Hai bảng cùng một cách vẽ: 'up' = tăng từ 5% (y như bản 21.10), 'dn' = giảm từ 5% (bản 21.11)
const T4K = {
  up: { head: 't4Head', out: 't4Out', tf: upTf, all: 'all', rows: 'rows', col: 'Tăng từ đầu nến', verb: 'tăng', cls: 'up', aria: 'Chọn khung nến' },
  dn: { head: 'dnHead', out: 'dnOut', tf: dnTf, all: 'allDn', rows: 'down', col: 'Giảm từ đầu nến', verb: 'giảm', cls: 'dn', aria: 'Chọn khung nến cho bảng giảm' },
};
function renderT4() { t4Panel('up'); t4Panel('dn'); }
function t4Panel(kind) {
  const K = T4K[kind], up = kind === 'up', head = $(K.head), out = $(K.out); if (!head || !out) return;
  const now = Date.now(), L = T4.last;
  if (t4Sim()) {
    head.textContent = 'Tắt khi dùng giá giả lập.';
    out.innerHTML = '<p class="small warn t4cap">Đang dùng giá giả lập nên bảng này tạm tắt. Bảng chỉ chạy với giá thật từ Binance Futures.</p>';
    return;
  }
  const prog = T4.busy && T4.prog ? (T4.prog[3] === 'ws' ? `Đang lấy giá mở nến ${T4.prog[2]} qua luồng trực tiếp của Binance${T4.prog[1] ? ` (đã có ${Math.min(100, Math.round(100 * T4.prog[0] / T4.prog[1]))}%)` : ''}…` : `Đang tải giá mở nến ${T4.prog[2]}: ${T4.prog[0]}/${T4.prog[1]} mã (mỗi nến chỉ tải một lần)…`) : T4.busy ? 'Đang làm mới…' : '';
  if (!L) {
    head.textContent = T4.busy ? 'Đang tải…' : T4.err ? 'Chưa tải được.' : 'Đang chờ giá thật…';
    out.innerHTML = `<p class="small ${T4.err && !T4.busy ? 'warn' : 'mute'} t4cap">${esc(prog || (T4.err ? `Chưa tải được: ${T4.err}. App sẽ thử lại sau 5 phút.` : 'Đang chờ giá thật từ Binance…'))}</p>`;
    return;
  }
  const tf = K.tf(), nm = Q.UP_NAME[tf], X = L.list[tf] || { rows: [], down: [], n: 0, best: null, worst: null, t: null }, R = X[K.rows];   // R chưa có: danh sách lưu từ bản 21.10
  const cnt = k => { const x = L.list[k]; return x && x.n > 0 && x[K.rows] ? String(x[K.rows].length) : '…'; };
  const age = now - L.t, old = age > 11 * 60e3, rolled = Q.UP_TF.filter(k => k !== '3d' && L.list[k] && L.list[k].t != null && L.list[k].t !== Q.upOpenT(k, now));
  // Bản 21.14: khung nào mới có số liệu một phần (thiếu hơn 2% số mã, ít nhất 5 mã) thì dòng tóm tắt nói rõ, để không đọc nhầm là đủ.
  const ns = Q.UP_TF.map(k => (L.list[k] && L.list[k].n) || 0).filter(n => n > 0), lo = ns.length ? Math.min(...ns) : 0;
  const part = L.total > 0 && lo > 0 && L.total - lo > Math.max(5, Math.round(L.total * 0.02)) ? (T4.busy ? '· chưa đủ số liệu, đang tải tiếp' : `· còn thiếu số liệu ${L.total - lo} mã`) : '';
  head.innerHTML = `<span class="t4list">${Q.UP_TF.map(k => `<span class="t4i">${Q.UP_NAME[k]}: <b>${cnt(k)}</b></span>`).join(' · ')}</span> <span class="${old || rolled.length ? 'warn' : 'mute'} t4when">· cập nhật ${t4hm(L.t)}</span>${part ? ` <span class="warn t4part">${part}</span>` : ''}`;
  const warn = [];
  if (rolled.includes(tf)) warn.push(`⚠ Nến ${nm} mới đã mở lúc ${upHm(tf)(Q.upOpenT(tf, now))}; danh sách dưới đây vẫn là của nến trước${T4.busy ? ', đang làm mới' : ''}.`);
  else if (old) warn.push(`⚠ Dữ liệu cũ: cập nhật lần cuối lúc ${t4hm(L.t)} (${Math.round(age / 60e3)} phút trước).`);
  if (T4.err && !T4.busy) warn.push(`Lần làm mới lúc ${t4hm(T4.errT)} chưa được: ${esc(T4.err)}. App sẽ thử lại sau 5 phút.`);
  else if (!T4.busy && t4Near(now, t4Stop(), Q.T4_EVERY)) warn.push(`Lần làm mới lúc ${t4hm(t4Stop())} chưa được: Binance đang giới hạn số lượt gọi. App sẽ thử lại sau 5 phút.`);   // bản 21.16
  const when = tf === '3d' ? 'Nến 3 ngày của Binance mở vào ngày khác nhau tùy mã (giờ mở ghi dưới giá mở nến)'
    : X.t != null ? `Nến ${nm} đang chạy: mở ${upHm(tf)(X.t)}, đóng ${upHm(tf)(Q.upCloseT(tf, X.t))} (giờ trên máy bạn)` : `Nến ${nm} đang chạy`;
  const glue = tf === '2M' ? ' Binance không có nến 2 tháng nên app ghép từ nến tháng theo lịch (tháng 1–2, 3–4, …, 11–12).'
    : tf === '3M' ? ' Binance không có nến 3 tháng nên app ghép từ nến tháng theo quý (tháng 1–3, 4–6, 7–9, 10–12).' : '';
  const miss = L.total > X.n ? ` (${L.total - X.n} mã chưa có số liệu, không tính)` : '';
  const all = T4[K.all], rows = !R ? [] : all[tf] ? R : R.slice(0, UP_SHOW), star = rows.some(r => r.star);
  const none = up ? `Chưa có mã nào tăng từ 5% trong nến ${nm} đang chạy.${X.best ? ` Tăng nhiều nhất lúc này: ${esc(X.best.id)} ${fmtPct(X.best.pct)}.` : ''}`
    : `Chưa có mã nào giảm từ 5% trong nến ${nm} đang chạy.${X.worst && X.worst.pct < 0 ? ` Giảm nhiều nhất lúc này: ${esc(X.worst.id)} ${fmtPct(X.worst.pct)}.` : ''}`;
  const body = !X.n ? `<p class="small ${T4.busy ? 'mute' : 'warn'} t4cap t4none">Chưa có số liệu nến ${nm}${T4.busy ? ', đang tải' : '; app sẽ thử lại sau 5 phút'}.</p>`
    : !R ? `<p class="small mute t4cap t4none">Danh sách mã giảm có sau lần làm mới tới (vài giây sau khi mở app).</p>`
    : !R.length ? `<p class="small mute t4cap t4none">${none}</p>`
    : `<div class="t4wrap"><table><thead><tr><th>#</th><th>Mã</th><th class="t4r">${K.col}</th><th class="t4r">Giá hiện tại</th><th class="t4r">Giá mở nến</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td><b>${esc(r.id)}</b>${r.star ? '<span class="t4star" title="Niêm yết sau lúc nến mở">*</span>' : ''}</td><td class="t4r ${K.cls}"><b>${fmtPct(r.pct)}</b></td><td class="t4r">${fmtP(r.price)}</td><td class="t4r">${fmtP(r.open)}${tf === '3d' && r.t ? `<span class="t4sub">mở ${t4dm(r.t)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>`
      + (R.length > UP_SHOW ? `<button type="button" class="sm ghost upMore" data-tf="${tf}">${all[tf] ? 'Thu gọn' : `Xem đủ ${R.length} mã`}</button>` : '');
  out.innerHTML = `<div class="upTabs" role="tablist" aria-label="${K.aria}">${Q.UP_TF.map(k => `<button type="button" role="tab" class="upTab${k === tf ? ' on' : ''}" aria-selected="${k === tf}" data-tf="${k}">${Q.UP_NAME[k]} <b>${cnt(k)}</b></button>`).join('')}</div>
  <p class="small mute t4cap">${when}. “${K.col}” là giá hiện tại so với giá mở của nến này.${glue}${R ? ` Có ${R.length} trong ${X.n} hợp đồng Futures USDT vĩnh cửu của Binance ${K.verb} từ 5% trở lên${miss}.` : ''} Cập nhật lúc ${t4hm(L.t)}, tự làm mới 5 phút một lần khi app đang mở.</p>${warn.length ? `<p class="small warn t4cap">${warn.join(' ')}</p>` : ''}${prog ? `<p class="small mute t4cap">${esc(prog)}</p>` : ''}
  ${body}${star ? '<p class="small mute t4cap t4legend">* Mã niêm yết sau lúc nến mở: % tính từ giá đầu tiên khi niêm yết.</p>' : ''}
  ${up && tf === '4h' ? '<p class="small t4test">⚠ Kiểm thử trên dữ liệu 20/8–21/12/2026 (514 hợp đồng, chốt lời 1.5%, cắt lỗ 4%, giữ tối đa 48 giờ): Short 5 mã tăng mạnh nhất nến 4h thắng 72.8%, thấp hơn Short mã ngẫu nhiên cùng giờ (73.2%) và dưới mức cần để hòa vốn (74.5%); lỗ ròng trung bình 0.10% mỗi lệnh sau phí. Đặt Limit cao hơn giá hay trên đỉnh nến 4h còn kém hơn. Đừng dùng danh sách này làm tín hiệu Short riêng.</p>' : ''}
  <p class="small mute t4note">${up ? 'Đây là số liệu thị trường, không phải gợi ý vào lệnh. Mã vừa tăng mạnh thường dao động rất mạnh theo cả hai chiều.' : 'Đây là số liệu thị trường, không phải gợi ý vào lệnh. Mã vừa giảm mạnh thường dao động rất mạnh theo cả hai chiều. App chưa kiểm thử việc vào lệnh theo danh sách này.'}</p>`;
}
async function t4Run() {
  if (T4.busy) return;
  T4.busy = true; T4.tryT = Date.now(); renderT4();
  const beat = () => { try { localStorage.setItem('qo.uprun.v1', JSON.stringify({ id: T4_TAB, t: Date.now() })); } catch {} }, hb = setInterval(beat, 5e3);   // bản 21.16: báo các thẻ khác là thẻ này đang tải
  beat();
  try {
    const syms = await Q.t4Syms();
    if (!syms.length) throw new Error('chưa có danh sách hợp đồng Futures');
    let c = T4.cache;
    if (!c) { try { c = JSON.parse(localStorage.getItem('qo.upopen.v1') || 'null'); } catch {} }
    c = T4.cache = Q.upPrune(c);
    const keep = () => { try { localStorage.setItem('qo.upopen.v1', JSON.stringify(c)); } catch {} };
    let px = null, pxT = 0;   // giá hiện tại: một lượt gọi cho cả lượt chạy, lấy lại ở cuối nếu đã quá 20 giây
    const publish = async (fresh, done) => {   // bản 21.16: done = lượt chạy đã xong hết (lần mở sau không cần tải tiếp)
      if (!px || (fresh && Date.now() - pxT > 20e3)) { px = await Q.t4Prices(); pxT = Date.now(); }
      const list = Q.upList(px, c, syms);
      if (!Q.UP_TF.some(k => list[k].n > 0)) throw new Error('chưa có giá');
      T4.last = { v: 1, t: Date.now(), list, total: syms.length, done: !!done }; T4.err = null;
      try { localStorage.setItem('qo.uplast.v1', JSON.stringify(T4.last)); } catch {}
    };
    const NM = { a: '4h, 6h, 12h, 1 ngày', c: '1, 2 và 3 tháng', b: '3 ngày', w: '4h đến 1 tháng' };
    // Bản 21.14: luồng trực tiếp của Binance trước, cả 6 khung cùng lúc, nghe hai đợt (Q.UP_WS_STEPS): đợt 1 xong thì đối chiếu vài mã
    // với lượt gọi rồi mới đăng; đợt 2 chỉ nghe các luồng còn thiếu (mã ít giao dịch). Không tốn lượt gọi.
    if (!(T4.wsOff > Date.now())) {
      const tfs = Q.UP_WS_TF, nm = NM.w; let w0 = 0, g0 = 0;
      for (const [step, wait] of Q.UP_WS_STEPS.entries()) {
        T4.prog = [g0, w0, nm, 'ws']; renderT4();
        const before = JSON.stringify(c), r = await Q.upOpensWs(syms, c, { tfs, wait, onProgress: (x, y) => { T4.prog = [g0 + x, w0 || y, nm, 'ws']; renderT4(); } });
        if (!r.want) break;
        if (!step) { w0 = r.want; T4.wsLast = Object.assign(r, { tfs: tfs.join(','), at: Date.now() }); } else T4.wsLast2 = Object.assign(r, { at: Date.now() });
        if (!r.got) { if (!step) T4.wsOff = Date.now() + 30 * 60e3; break; }   // đợt 1 không nhận được tin nào (mạng chặn WebSocket?): 30 phút tới dùng lượt gọi như bản 21.9
        if (!step) {   // Đối chiếu vài mã với cách cũ trước khi đăng. Lệch: bỏ số của luồng, 24 giờ tới dùng lượt gọi như bản 21.9.
          const k = T4.wsChk = Object.assign(await Q.upWsCheck(c, JSON.parse(before), syms, tfs), { tfs: tfs.join(','), at: Date.now() });
          if (!k.ok) {
            const b = JSON.parse(before); for (const x of Object.keys(c)) delete c[x]; Object.assign(c, b); keep();
            if (k.stop) throw k.stop;   // Binance báo giới hạn lượt gọi: báo lỗi, 5 phút sau thử lại (luồng vẫn dùng được)
            T4.wsOff = Date.now() + 24 * 3600e3; break;
          }
        }
        g0 += r.got; keep(); await publish();
        if (g0 >= w0) break;
      }
    }
    // Phần còn thiếu (mã luồng không trả, nến tháng trước cho khung 2 và 3 tháng): lượt gọi như bản 21.9, chờ bảng tín hiệu tải xong trước
    // để không chồng lượt gọi. Bản 21.15: nhóm nến 1 giờ trước, rồi nến 3 ngày, rồi nến tháng; trong nhóm nến tháng, mã còn thiếu giá mở
    // tháng này đi trước. Xong mỗi nhóm thì đăng bảng; nhóm dài thì cứ 100 mã đăng một lần (giá hiện tại lấy lại nếu đã quá 20 giây).
    const need = Q.upNeed(c, syms), lab = g => g !== 'c' || need.c.some(s => !(c['1M'].o[s] > 0)) ? NM[g] : '2 và 3 tháng';
    need.c.sort((x, y) => (c['1M'].o[x] > 0) - (c['1M'].o[y] > 0));
    if (need.a.length || need.b.length || need.c.length) for (let i = 0; i < 180 && !D.updated; i++) await new Promise(z => setTimeout(z, 500));
    const G = ['a', 'b', 'c'];
    for (const [gi, g] of G.entries()) {
      if (!need[g].length) continue;
      T4.prog = [0, need[g].length, lab(g)]; renderT4();
      let pub = Promise.resolve();
      const r = await Q.upOpens(g, need[g], c, { onProgress: (x, y) => {
        T4.prog = [x, y, lab(g)];
        if (x % 100 === 0) { keep(); if (x < y) pub = pub.then(() => publish(true)).then(() => renderT4()).catch(() => {}); }
        if (x % 25 === 0 || x === y) renderT4();
      } });
      await pub;
      Q.upMark(c, r.bad); keep();
      if (r.stop) throw r.stop;
      if (G.slice(gi + 1).some(h => need[h].length)) await publish(true);
    }
    await publish(true, true);
  } catch (e) {
    T4.err = t4Why(e); T4.errT = Date.now();
    if (/HTTP (418|429)/.test(String((e && e.message) || e || ''))) try { localStorage.setItem('qo.upstop.v1', String(T4.errT)); } catch {}   // bản 21.16: nhớ qua lần mở lại app
  } finally {
    clearInterval(hb);
    try { const j = JSON.parse(localStorage.getItem('qo.uprun.v1') || 'null'); if (j && j.id === T4_TAB) localStorage.removeItem('qo.uprun.v1'); } catch {}
    T4.busy = false; T4.prog = null; renderT4();
  }
}
// Đến lượt làm mới: chưa có bảng, có nến vừa đổi, lần tải trước chưa xong, hoặc đã 5 phút. Không thử dày hơn 1 phút; sau lỗi chờ 5 phút.
function t4Due(now) {
  const L = T4.last, gap = now - T4.tryT;
  if (gap < 60e3 || (T4.err && gap < Q.T4_EVERY)) return false;
  if (t4Near(now, t4Stop(), Q.T4_EVERY)) return false;   // bản 21.16: Binance vừa báo giới hạn lượt gọi, kể cả trước lần mở lại app: chờ đủ 5 phút
  if (!L || !L.list) return true;
  if (Q.UP_TF.some(k => L.list[k] && !L.list[k].down)) return true;   // bản 21.11: danh sách lưu từ bản 21.10 chưa có mã giảm (giá mở đã lưu, chỉ 1 lượt gọi giá)
  if (Q.UP_TF.some(k => k !== '3d' && L.list[k] && L.list[k].t != null && L.list[k].t !== Q.upOpenT(k, now))) return true;
  if (!L.done && !t4Near(now, t4Peer(), 30e3)) return true;   // bản 21.16: lần tải trước chưa xong (app bị đóng hay tải lại giữa chừng) và không thẻ nào khác đang tải
  return now - L.t >= Q.T4_EVERY - 5e3;
}
function t4Tick() {   // bản 21.10: không chờ bảng tín hiệu tải xong
  if (!$('t4Box')) return;
  if (T4.busy || t4Sim() || !t4Due(Date.now())) return renderT4();
  t4Run();
}
if ($('t4Out')) $('t4Out').addEventListener('click', e => {
  const btn = e.target.closest('button'); if (!btn) return;
  const k = btn.dataset.tf;
  if (btn.classList.contains('upTab') && Q.UP_TF.includes(k)) { if (S.upTf !== k) { S.upTf = k; save(); } t4Panel('up'); }
  else if (btn.classList.contains('upMore') && Q.UP_TF.includes(k)) { T4.all[k] = !T4.all[k]; t4Panel('up'); }
});
if ($('dnOut')) $('dnOut').addEventListener('click', e => {   // bản 21.11: bảng giảm chọn khung riêng
  const btn = e.target.closest('button'); if (!btn) return;
  const k = btn.dataset.tf;
  if (btn.classList.contains('upTab') && Q.UP_TF.includes(k)) { if (S.dnTf !== k) { S.dnTf = k; save(); } t4Panel('dn'); }
  else if (btn.classList.contains('upMore') && Q.UP_TF.includes(k)) { T4.allDn[k] = !T4.allDn[k]; t4Panel('dn'); }
});
// Mở sẵn trên màn hình rộng; trên điện thoại thu gọn thành một dòng số mã mỗi khung (bấm để mở). Nhớ lựa chọn của người dùng.
const t4Def = () => innerWidth >= 700;
if ($('t4Box')) { $('t4Box').open = S.t4Open ?? t4Def();
$('t4Box').addEventListener('toggle', () => { const o = $('t4Box').open; if (S.t4Open === undefined && o === t4Def()) return; if (S.t4Open !== o) { S.t4Open = o; save(); } }); }
// Bảng giảm: lúc chưa chọn thì mở hay thu gọn theo bảng tăng
const dnDef = () => S.t4Open ?? t4Def();
if ($('dnBox')) { $('dnBox').open = S.dnOpen ?? dnDef();
$('dnBox').addEventListener('toggle', () => { const o = $('dnBox').open; if (S.dnOpen === undefined && o === dnDef()) return; if (S.dnOpen !== o) { S.dnOpen = o; save(); } }); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) t4Tick(); });
addEventListener('storage', e => {   // bản 21.16
  if (e.key !== 'qo.uplast.v1' || !e.newValue || T4.busy) return;
  try { const L = JSON.parse(e.newValue); if (L && L.v === 1 && L.list && L.list['4h']) { T4.last = L; T4.cache = null; renderT4(); } } catch {}
});
setInterval(t4Tick, 30e3);
/* ---------- Bản 21.24: 📐 28 coin theo quy tắc 25/12, nến 4h quá ±2% và từng bộ lọc (chỉ để xem, chưa kiểm chứng) ---------- */
// Lộ trình "Theo quy tắc 25/12" mục 2 (chủ app 25/12 10:03). Không đổi tín hiệu, điểm hay màu đèn. Chỉ tải khi bảng đang mở;
// tự làm mới mỗi phút khi bảng mở và app ở phía trước. Mỗi lượt: premiumIndex (10 trọng số), nến 1 giờ 28 × 1 trọng số,
// 28 lượt openInterestHist; fundingInfo 1 lần mỗi giờ. Binance báo 418/429: ghi giờ vào qo.upstop.v1 (dùng chung với 📈/📉 và 🔎), dừng 5 phút.
const R25 = {
  COINS: ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'ADA', 'TRX', 'AVAX', 'LINK', 'SUI', 'XLM', 'HBAR', 'LTC', 'BCH', 'DOT', 'UNI', 'AAVE', 'NEAR', 'APT', 'ARB', 'ATOM', 'ETC', 'FIL', 'ICP', 'POL', 'HYPE', 'XMR'],
  MOVE: 0.02, WAIT: 20 * 60e3, H4: 4 * 36e5, RUN: 5, VOL: 1e7, BASIS: 0.015, FUND: 0.005, OI1H: 0.15, OIMC: 0.30, EVERY: 60e3, POOL: 6,
  FAPI: 'https://fapi.binance.com'
};
const RLC = { st: 'idle', r: null, err: null, tryAt: 0, fi: null, fiAt: 0, html: '', head: '' };
const r25K = v => `${+(v * 100).toFixed(3)}%`;
const r25Hm = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const r25Win = now => { const t4 = Math.floor(now / R25.H4) * R25.H4; return { t4, end: t4 + R25.H4, open: t4 + R25.WAIT, inWin: now - t4 < R25.WAIT }; };
// Bản 21.31: số đo quá 10 phút là số cũ (bảng đóng thì app không đo; số lưu sẵn giữ tới 24 giờ): dòng phụ và bảng ghi rõ, không trình bày như tín hiệu lúc này
const rlOld = t => Date.now() - t > R26.OLD;
const rlOldAt = t => { const d = new Date(t); return r25Hm(t) + (d.toDateString() === new Date().toDateString() ? '' : ` ngày ${d.getDate()}/${d.getMonth() + 1}`); };
const rlOldTail = (busy, err, prog) => busy ? `đang đo lại${prog ? ' ' + prog : ''}…` : !($('rlBox') || {}).open ? 'mở bảng để đo lại' : pdStopLeft() > 0 ? 'Binance đang giới hạn số lượt gọi' : err ? `chưa đo lại được (${esc(err)})` : 'sắp đo lại';
const rlOldNote = (t, busy) => `<p class="warn rlold">⚠ Số trong bảng đo lúc ${rlOldAt(t)}, đã cũ hơn 10 phút nên chưa phải tín hiệu lúc này. ${busy ? 'App đang đo lại.' : pdStopLeft() > 0 ? 'App sẽ đo lại khi Binance hết giới hạn số lượt gọi.' : 'App tự đo lại khi bảng đang mở.'}</p>`;
// Một coin. kl: nến 1 giờ Binance Futures [mở lúc, giá mở, cao, thấp, đóng, KL coin, đóng lúc, KL $, …]; oi: openInterestHist 5 phút (13 điểm = 1 giờ);
// pi: { mark, index, r } từ premiumIndex; fh: số giờ giữa hai lần thu funding; cap: vốn hóa $ lúc này.
function r25Row(kl, oi, pi, fh, now, cap) {
  const H = 36e5, t4 = Math.floor(now / R25.H4) * R25.H4, w0 = now - 24 * H;
  const o = { ch4: NaN, up: 0, dn: 0, q24: NaN, oi1h: NaN, oiV: NaN, basis: NaN, f8: NaN, oimc: NaN, side: '', r: NaN, fh: fh > 0 ? fh : 8, p: NaN };
  const k = (Array.isArray(kl) ? kl : []).map(x => ({ t: +x[0], o: +x[1], c: +x[4], q: +x[7], ct: +x[6] })).filter(x => x.t > 0 && x.o > 0 && x.c > 0).sort((a, b) => a.t - b.t);
  if (k.length) {
    const first = k.find(x => x.t >= t4 && x.t < t4 + H), last = k[k.length - 1];   // nến 1 giờ đầu của nến 4h đang chạy
    if (first) o.ch4 = last.c / first.o - 1;
    o.p = last.c;   // bản 21.29: giá mới nhất, cho các mốc giá Cỡ A
    const closed = k.filter(x => x.ct < now);   // chuỗi nến cùng màu chỉ tính nến 1 giờ đã đóng
    for (let i = closed.length - 1; i >= 0; i--) { const x = closed[i]; if (x.c > x.o && !o.dn) o.up++; else if (x.c < x.o && !o.up) o.dn++; else break; }
    if (k[0].t <= w0) { let q = 0; for (const x of k) { const a = Math.max(x.t, w0), b = Math.min(x.t + H, now); if (b > a && x.q >= 0) q += x.q * (x.t < w0 ? (b - a) / H : 1); } o.q24 = q; }
  }
  const h = (Array.isArray(oi) ? oi : []).map(x => ({ t: +x.timestamp, n: +x.sumOpenInterest, v: +x.sumOpenInterestValue })).filter(x => x.t > 0 && x.n > 0).sort((a, b) => a.t - b.t);
  if (h.length >= 2 && h[h.length - 1].t - h[0].t >= 55 * 60e3) o.oi1h = h[h.length - 1].n / h[0].n - 1;
  if (h.length) o.oiV = h[h.length - 1].v;
  if (pi && pi.mark > 0 && pi.index > 0) o.basis = pi.mark / pi.index - 1;
  if (pi && isFinite(pi.r)) { o.r = pi.r; o.f8 = pi.r * 8 / (fh > 0 ? fh : 8); }
  if (cap > 0 && o.oiV > 0) o.oimc = o.oiV / cap;
  o.side = o.ch4 > R25.MOVE ? 'S' : o.ch4 < -R25.MOVE ? 'L' : '';
  return o;
}
// Bộ lọc của quy tắc cho phía đang xét (S: nến 4h tăng quá 2% thì xét Short; L: giảm quá 2% thì xét Long). ok: true đạt, false không đạt, null thiếu số liệu.
function r25Checks(o) {
  const sh = o.side === 'S', fin = v => v != null && isFinite(v), n = sh ? o.up : o.dn, col = sh ? 'xanh' : 'đỏ';
  return [
    { k: 'run', ok: n < R25.RUN, t: n >= R25.RUN ? `Đã có ${n} nến 1 giờ ${col} liền (quy tắc bỏ ${sh ? 'Short' : 'Long'} từ ${R25.RUN} nến)` : `Chưa tới ${R25.RUN} nến 1 giờ ${col} liền (đang ${n})` },
    { k: 'vol', ok: fin(o.q24) ? o.q24 >= R25.VOL : null, t: `Khối lượng 24 giờ ${fin(o.q24) ? fmtUsd(o.q24) : 'chưa có'} (cần từ ${fmtUsd(R25.VOL)})` },
    { k: 'basis', ok: fin(o.basis) ? Math.abs(o.basis) <= R25.BASIS : null, t: `Giá Futures chênh giá chỉ số ${fin(o.basis) ? pctM(o.basis * 100) : 'chưa có'} (cần trong ±${r25K(R25.BASIS)})` },
    rlFund(sh, o.f8, o.r, o.fh),   // bản 21.29: funding theo chiều của quy tắc 26/12, thay cho ±0.5% của quy tắc 25/12
    { k: 'oi1h', ok: fin(o.oi1h) ? o.oi1h <= R25.OI1H : null, t: `Hợp đồng mở trong 1 giờ ${fin(o.oi1h) ? pctM(o.oi1h * 100) : 'chưa có'} (tăng tối đa ${r25K(R25.OI1H)})` },
    { k: 'oimc', ok: fin(o.oimc) ? o.oimc <= R25.OIMC : null, t: `Hợp đồng mở bằng ${fin(o.oimc) ? (o.oimc * 100).toFixed(1) + '%' : '—'} vốn hóa (tối đa ${r25K(R25.OIMC)})` },
    rlLevCk(o.sym),   // bản 21.29: đòn bẩy tối đa từ 8x và MMR bậc 1 tới 2.5% (file Binance 26/12)
  ];
}
function r25Parts() {
  const R = RLC.r, rows = R ? R.rows.filter(x => x && !x.err && isFinite(x.ch4)) : [];
  return { R, hit: rows.filter(x => x.side).sort((a, b) => b.ch4 - a.ch4), rest: rows.filter(x => !x.side).sort((a, b) => b.ch4 - a.ch4), bad: R ? R.rows.filter(x => x && (x.err || !isFinite(x.ch4))) : [] };
}
function r25Head() {
  if (!D.live) return 'Cần dữ liệu thật từ Binance';
  const { R, hit } = r25Parts(), w = r25Win(Date.now());
  if (!R) return RLC.st === 'busy' ? 'Đang tải từ Binance…' : RLC.err ? `Chưa tải được (${esc(RLC.err)})` : 'Nến 4h quá ±2% và từng bộ lọc · mở bảng để tải từ Binance';
  if (rlOld(R.at)) return `Nến 4h ±2%: <b class="warn">số cũ</b> lúc ${rlOldAt(R.at)} · ${rlOldTail(RLC.st === 'busy', RLC.err, '')}`;
  return `${hit.length ? `<b>${hit.length} mã</b> quá ±2% trong nến 4h` : 'Chưa mã nào quá ±2% trong nến 4h'} · ${w.inWin ? `<b class="warn">đang trong 20 phút đầu</b> (tới ${r25Hm(w.open)})` : 'đã qua 20 phút đầu'} · số lúc ${r25Hm(R.at)}`;
}
function r25Inner() {
  if (!D.live) return '<p class="mute">Bảng này cần dữ liệu thật từ Binance (app đang dùng dữ liệu giả lập).</p>';
  const now = Date.now(), w = r25Win(now), left = pdStopLeft(), { R, hit, rest, bad } = r25Parts();
  const stopMsg = left > 0 ? `<p class="warn">Binance đang giới hạn số lượt gọi. App sẽ thử lại sau khoảng ${Math.max(1, Math.ceil(left / 60000))} phút.</p>` : '';
  const intro = '<p>Nguồn 2 của quy tắc 26/12 (28 coin CLASSIC, 2 chiều): khi nến 4h đang chạy của một trong 28 coin <b class="up">tăng quá 2%</b> thì quy tắc xét <b>Short</b>, <b class="dn">giảm quá 2%</b> thì xét <b>Long</b>, tối đa 1 Short và 1 Long mỗi lượt, nếu đạt đủ các bộ lọc bên dưới. Bảng áp dụng đúng quy tắc: cho biết từng điều kiện đang đạt hay không và tính sẵn các mốc giá theo Cỡ A cho mã khớp quy tắc, không đặt lệnh giúp bạn.</p>';
  const win = w.inWin
    ? `<p class="rlwin warnbox">⏱ Nến 4h này mở lúc ${r25Hm(w.t4)}. Đang trong 20 phút đầu: quy tắc không vào lệnh mới tới ${r25Hm(w.open)}.</p>`
    : `<p class="rlwin">⏱ Nến 4h này mở lúc ${r25Hm(w.t4)}, đóng lúc ${r25Hm(w.end)}. Đã qua 20 phút đầu (quy tắc chỉ xét vào lệnh từ ${r25Hm(w.open)}).</p>`;
  if (!R) return intro + win + (RLC.st === 'busy' ? '<p class="mute">Đang tải số liệu 28 coin từ Binance…</p>' : RLC.err ? `<p class="dn">Chưa tải được số liệu (${esc(RLC.err)}).</p>` : '') + stopMsg;
  const okAll = x => r25Checks(x).every(z => z.ok === true);
  const sS = hit.filter(x => x.side === 'S'), sL = hit.filter(x => x.side === 'L').reverse();   // Short: tăng nhiều nhất trước; Long: giảm nhiều nhất trước
  const pk = { S: sS.find(okAll) || null, L: sL.find(okAll) || null };
  const card = x => {
    const ck = r25Checks(x), fail = ck.filter(z => z.ok === false).length, miss = ck.filter(z => z.ok == null).length, sh = x.side === 'S', me = pk[x.side] === x;
    const v = fail ? `<p class="rlv dn">${fail} trong ${ck.length} bộ lọc chưa đạt: theo quy tắc thì chưa vào lệnh.</p>`
      : miss ? `<p class="rlv warn">${ck.length - miss} trong ${ck.length} bộ lọc đạt, ${miss} bộ lọc chưa có số liệu.</p>`
      : `<p class="rlv">Đạt cả ${ck.length}/${ck.length} bộ lọc app kiểm được${w.inWin ? ', nhưng đang trong 20 phút đầu nến 4h' : ''}${me ? '' : `; ${esc(pk[x.side].id)} ${sh ? 'tăng' : 'giảm'} mạnh hơn nên là mã khớp quy tắc của chiều này`}.</p>`;
    const tag = me ? ` <span class="rltag">${w.inWin ? 'Khớp quy tắc, chờ hết 20 phút đầu' : 'Khớp quy tắc'}</span>` : '';
    return `<div class="rlrow${me ? ' rlpick' : ''}" data-rl="${esc(x.id)}"><p class="rlh"><b>${esc(x.id)}</b> <b class="${sh ? 'up' : 'dn'}">${pctM(x.ch4 * 100)}</b> trong nến 4h → quy tắc xét <b>${sh ? 'SHORT' : 'LONG'}</b>${tag}</p>
      ${peBadge(x.id, !sh, x.p)}
      <ul class="rlck">${ck.map(z => `<li class="${z.ok === false ? 'no' : z.ok ? 'ok' : 'na'}" data-k="${z.k}">${z.ok === false ? '✗' : z.ok ? '✓' : '?'} ${z.t}</li>`).join('')}</ul>${v}${me ? rlLadder(x.p, !sh, (levOf(x.sym) || {}).mmr, x.id) : ''}</div>`;
  };
  const grp = (a, sh) => a.length ? `<p class="rlst">${sh ? 'Xét <b>SHORT</b> (nến 4h tăng quá 2%)' : 'Xét <b>LONG</b> (nến 4h giảm quá 2%)'}</p>${a.map(card).join('')}` : '';
  const list = hit.length ? grp(sS, true) + grp(sL, false) : '<p class="rlnone">Lúc này chưa mã nào trong 28 coin có nến 4h tăng hoặc giảm quá 2%, nên theo quy tắc thì chưa có lệnh mới.</p>';
  const others = rest.length ? `<p class="small mute rlrest">Còn lại (nến 4h trong khoảng ±2%): ${rest.map(x => `${esc(x.id)} ${pctM(x.ch4 * 100)}`).join(' · ')}</p>` : '';
  const fails = bad.length ? `<p class="small mute">Chưa tải được: ${bad.map(x => `${esc(x.id)}${x.err ? ` (${esc(x.err)})` : ''}`).join(', ')}</p>` : '';
  const busy = RLC.st === 'busy' ? ' · đang làm mới…' : '', lastErr = RLC.err ? ` · lần làm mới gần nhất chưa được (${esc(RLC.err)})` : '';
  return `${intro}${win}${rlOld(R.at) ? rlOldNote(R.at, RLC.st === 'busy') : ''}${list}${others}${fails}${stopMsg}
    <p class="small mute">Chưa kiểm trong app (cần tài khoản của bạn): số dư trống từ $250 trước khi mở mã mới, tối đa 20 mã cùng lúc, nghỉ 4 giờ sau khi đóng cùng mã. Đòn bẩy tối đa và MMR bậc 1 lấy từ file Binance ngày ${LEV26.at}.</p>
    <p class="small mute">Cách đọc: giá chỉ số là giá trung bình của coin trên các sàn Spot lớn, giá Futures chênh xa giá này là đang bị đẩy lệch; funding là phí phe Long và phe Short trả nhau, quy về mỗi 8 giờ; hợp đồng mở là tổng vị thế Futures đang mở; khối lượng 24 giờ ước tính từ nến 1 giờ.</p>
    <p class="small warnbox">⚠ Nến 4h ±2% trên 28 coin (quy tắc 25/12) đã được app đo trên giá quá khứ (25/3–25/12/2026): chưa hơn vào lệnh ngẫu nhiên cùng giờ sau phí (xem ô 🪜 trong chi tiết tín hiệu). bina đo 60 ngày gần đây (27/10–26/12/2026) thấy lời +$1,029, app chưa đo lại (xem tab 📚).</p>
    <p class="small mute rlsrc">Nguồn: Binance Futures, số lúc ${pdT(R.at)}${busy}${lastErr}; tự làm mới mỗi phút khi tab này đang mở. Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.</p>`;
}
function r25Paint() { rlPaint(); }   // bản 21.29: vẽ theo tab đang chọn của ô 📐
async function r25Load() {
  const c = RLC;
  if (!D.live || c.st === 'busy' || pdStopLeft() > 0) return r25Paint();
  c.st = 'busy'; c.tryAt = Date.now(); r25Paint();
  const F = R25.FAPI, get = async u => { try { return await Q.getJSON(u, 10000); } catch (e) { if (/HTTP (418|429)/.test(e && e.message)) e.limit = true; throw e; } };
  try {
    const now = Date.now();
    if (!c.fi || now - c.fiAt > 36e5) {
      try { const fi = await get(`${F}/fapi/v1/fundingInfo`), m = {}; for (const x of Array.isArray(fi) ? fi : []) if (x && x.symbol && +x.fundingIntervalHours > 0) m[x.symbol] = +x.fundingIntervalHours; c.fi = m; c.fiAt = now; }
      catch (e) { if (e && e.limit) throw e; c.fi = c.fi || {}; }
    }
    const pi = await get(`${F}/fapi/v1/premiumIndex`), P = {};
    for (const x of Array.isArray(pi) ? pi : []) if (x && x.symbol) P[x.symbol] = { mark: +x.markPrice, index: +x.indexPrice, r: x.lastFundingRate === '' || x.lastFundingRate == null ? NaN : +x.lastFundingRate };
    const rows = new Array(R25.COINS.length); let k = 0, lim = null;
    const one = async i => {
      const id = R25.COINS[i], sym = (Q.perpOf(id) || id) + 'USDT', s = encodeURIComponent(sym);
      try {
        const [kl, oi] = await Promise.all([
          get(`${F}/fapi/v1/klines?symbol=${s}&interval=1h&limit=26`),
          get(`${F}/futures/data/openInterestHist?symbol=${s}&period=5m&limit=13`).catch(e => { if (e && e.limit) throw e; return null; })
        ]);
        rows[i] = { id, sym, ...r25Row(kl, oi, P[sym], c.fi[sym] || 8, now, capOf(id)) };
      } catch (e) { if (e && e.limit) lim = e; rows[i] = { id, sym, err: e && e.limit ? 'Binance giới hạn lượt gọi' : /HTTP 400/.test(String(e && e.message)) ? 'không có hợp đồng' : 'lỗi mạng' }; }
    };
    const work = async () => { while (k < R25.COINS.length && !lim) await one(k++); };
    await Promise.all(Array.from({ length: R25.POOL }, work));
    if (lim) throw lim;
    c.r = { at: now, rows }; c.err = null;
  } catch (e) {
    if (e && e.limit) try { localStorage.setItem('qo.upstop.v1', String(Date.now())); } catch {}
    c.err = e && e.limit ? 'Binance báo giới hạn số lượt gọi' : String((e && e.message) || e).slice(0, 60);
  }
  c.st = 'idle'; r25Paint();
}
const r25Due = () => !RLC.tryAt || Date.now() - RLC.tryAt >= R25.EVERY - 2000;
/* ---------- Bản 21.29: 📐 quy tắc 26/12, 4 nguồn tín hiệu (tài liệu của bina, chủ app gửi 26/12 15:48) ---------- */
// Chủ app 26/12 15:48: "triển khai đầy đủ cả 4 hạng mục vào Quantum Oracle"; 16:16: "Bạn áp dụng tài liệu từ bina đưa lên Quantum Oracle nhé".
// Chỉ để xem: không đặt lệnh, không đổi tín hiệu, điểm hay màu đèn của bảng. Số nghiên cứu trong tab 📚 là của bina, app chưa đo lại
// (kiểm thử tạm dừng từ 26/12 16:15 theo yêu cầu của chủ app). Đòn bẩy tối đa và MMR bậc 1: file chủ app gửi 26/12 15:53 (944 mã USDT-M).
// Tab Top 30 phút và Top 4 giờ dùng chung một lượt đo: ticker 24 giờ (40 trọng số), premiumIndex (10), rồi nến 5 phút (52 nến, 1 trọng số)
// của mỗi mã đạt lọc cơ bản (khoảng 400 mã). Đo lại 15 giây sau mỗi lần nến 5 phút đóng, chỉ khi bảng đang mở ở một trong hai tab đó
// và app ở phía trước. Binance báo 418/429: ghi giờ vào qo.upstop.v1 (dùng chung với 📈/📉, 🔎 và tab 28 coin), dừng 5 phút.
const LEV26 = { at: '26/12/2026 15:53', n: 944, s: '0GUSDT:50:1.5,1000000BOBUSDT:10:5,1000000MOGUSDT:50:1.5,1000BONKUSDT:75:1,1000BTTCUSDT:25:1,1000CATUSDT:20:2.5,1000CHEEMSUSDT:25:2,1000FLOKIUSDT:75:1,1000LUNCUSDT:75:1,1000PEPEUSDT:75:0.65,1000RATSUSDT:40:2,1000SATSUSDT:25:2,1000SHIBUSDT:75:0.65,1000WHYUSDT:5:10,1000XECUSDT:75:1,1000XUSDT:10:5,1INCHUSDT:75:1,1MBABYDOGEUSDT:50:1.5,2ZUSDT:50:1.5,42USDT:10:5,4USDT:20:2.5,A2ZUSDT:10:5,AAOIUSDT:20:2.5,AAPLUSDT:25:2,AAVEUSDT:75:1,ABBVUSDT:20:2.5,ACEUSDT:20:2.5,ACHUSDT:50:1.5,ACNUSDT:20:2.5,ACTUSDT:10:5,ACUUSDT:10:5,ACXUSDT:20:4,ADAUSDT:75:0.5,ADBEUSDT:20:2.5,AEROUSDT:75:1,AEVOUSDT:50:1.5,AGIXUSDT:25:2,AGLDUSDT:25:2,AGPUUSDT:20:2.5,AGTUSDT:10:5,AI16ZUSDT:50:1.5,AIAUSDT:10:5,AIGENSYNUSDT:25:2,AINUSDT:10:5,AIOTUSDT:20:3,AIOUSDT:20:2.5,AIUSDT:10:5,AIXBTUSDT:50:1.5,AKAMUSDT:20:2.5,AKEUSDT:10:5,AKROUSDT:50:1.2,AKTUSDT:50:1.5,ALABUSDT:20:2.5,ALCHUSDT:10:5,ALGOUSDT:75:1,ALICEUSDT:25:2,ALLOUSDT:25:2,ALLUSDT:75:1,ALPACAUSDT:5:8,ALPHAUSDT:25:2,ALPINEUSDT:10:5,ALTUSDT:50:1.5,AMATUSDT:20:2.5,AMBUSDT:8:2.5,AMCUSDT:20:2.5,AMDLUSDT:20:2.5,AMDUSDT:25:2,AMGNUSDT:20:2.5,AMZNUSDT:20:2.5,ANCUSDT:25:1,ANDDUSDT:20:2.5,ANETUSDT:20:2.5,ANIMEUSDT:20:2.5,ANKRUSDT:50:1.5,ANTHROPICUSDT:20:2.5,ANTUSDT:20:2.5,ANUUUSDT:20:2.5,APEUSDT:50:1.5,API3USDT:50:1.5,APLDUSDT:20:2.5,APPUSDT:25:2,APRUSDT:25:2,APTUSDT:75:1,ARBUSDT:75:0.6,ARCUSDT:20:2.5,ARIAUSDT:10:5,ARKMUSDT:50:1.5,ARKUSDT:10:5,ARMUSDT:20:2.5,ARPAUSDT:50:1.5,ARTYUSDT:20:2.5,ARUSDT:75:1,ARXUSDT:20:2.5,ASEUSDT:20:2.5,ASMLUSDT:20:2.5,ASRUSDT:10:5,ASTERUSDT:75:1,ASTRUSDT:50:1.5,ASTSUSDT:20:2.5,ATAUSDT:10:5,ATHUSDT:50:1.5,ATOMUSDT:75:0.6,ATUSDT:50:1.5,AUCTIONUSDT:50:1.5,AUDIOUSDT:20:2,AUSDT:75:1,AVAAIUSDT:10:5,AVAUSDT:10:5,AVAXUSDT:75:0.5,AVGOUSDT:20:2.5,AVNTUSDT:50:1.5,AWEUSDT:10:5,AXLUSDT:50:1.5,AXSUSDT:75:1,AXTIUSDT:20:2.5,AZTECUSDT:25:2,B2USDT:20:2.5,B3USDT:10:5,BABAUSDT:20:2.5,BABYUSDT:50:1.5,BACUSDT:20:2.5,BADGERUSDT:10:1.5,BAKEUSDT:10:5,BALUSDT:10:1,BANANAS31USDT:25:2,BANANAUSDT:25:2,BANDUSDT:50:1.5,BANKUSDT:25:2,BANUSDT:25:2,BARDUSDT:25:2,BASEDUSDT:25:2,BASUSDT:10:5,BATUSDT:50:1.5,BBUSDT:25:2,BBXUSDT:20:2.5,BCHUSDT:75:0.5,BEAMXUSDT:50:1.5,BEATUSDT:10:5,BELUSDT:10:5,BERAUSDT:50:1.5,BEUSDT:25:2,BICOUSDT:10:5,BIDUSDT:10:5,BIGTIMEUSDT:50:1.5,BILLUSDT:20:2.5,BIOUSDT:50:1.5,BIRBUSDT:50:1.5,BITOUSDT:25:2,BLESSUSDT:40:2,BLUAIUSDT:10:5,BLUEBIRDUSDT:11:1,BLURUSDT:20:2.5,BLZUSDT:10:2.5,BMNRUSDT:25:2,BMTUSDT:20:2.5,BNBUSDT:75:0.5,BNCUSDT:10:5,BNTUSDT:50:1.5,BNXUSDT:5:5,BOBUSDT:10:5,BOMEUSDT:50:1.5,BONDUSDT:10:1.5,BOTUSDT:10:5,BRETTUSDT:50:1.5,BREVUSDT:50:1.5,BRKBUSDT:20:2.5,BROCCOLI714USDT:25:2,BROCCOLIF3BUSDT:10:5,BRUSDT:25:2,BSBUSDT:10:5,BSPUSDT:10:5,BSVUSDT:75:1,BSWUSDT:25:2,BTCDOMUSDT:20:1,BTCUSDT:150:0.4,BTRUSDT:10:5,BTSUSDT:50:1,BTTUSDT:25:1,BTWUSDT:10:5,BULLAUSDT:5:10,BUSDT:20:2.5,BWETUSDT:20:2.5,BXUSDT:20:2.5,BYDUSDT:20:2.5,BZRXUSDT:25:1,BZUSDT:100:0.5,C98USDT:25:2,CAKEUSDT:75:1,CAPUSDT:10:5,CARVUSDT:50:1.5,CATIUSDT:50:1.5,CATUSDT:25:2,CBRSUSDT:25:2,CCJUSDT:20:2.5,CCUSDT:75:1,CEGUSDT:20:2.5,CELOUSDT:50:1.5,CELRUSDT:25:2,CETUSUSDT:50:1.5,CFGUSDT:50:1.5,CFXUSDT:75:1,CGPTUSDT:50:1.5,CHESSUSDT:5:10,CHILLGUYUSDT:10:5,CHIPUSDT:50:1.5,CHRUSDT:25:2,CHZUSDT:75:1,CIENUSDT:20:2.5,CKBUSDT:50:1.5,CLANKERUSDT:25:2,CLOUSDT:10:5,CLUSDT:100:0.5,COAIUSDT:10:5,COCOSUSDT:8:2,COHRUSDT:25:2,COINUSDT:20:2.5,COLLECTUSDT:20:2.5,COMBOUSDT:7:2.5,COMMONUSDT:5:10,COMPUSDT:75:1,COOKIEUSDT:10:5,COPPERUSDT:100:0.5,COSTUSDT:20:2.5,COSUSDT:10:5,COTIUSDT:50:1.5,COWUSDT:50:1.5,CRCLUSDT:50:1,CRDOUSDT:20:2.5,CRMLUSDT:20:2.5,CRMUSDT:20:2.5,CROSSUSDT:40:2,CRVUSDT:75:0.65,CRWDUSDT:25:2,CRWVUSDT:25:2,CSCOUSDT:20:2.5,CSOPSAMSUNG2LUSDT:10:5,CSOPSKHYNIX2LUSDT:20:2.5,CTKUSDT:25:2,CTRUSDT:20:2.5,CTSIUSDT:50:1.5,CTUSDT:20:2.5,CUDISUSDT:5:10,CUSDT:50:1.5,CVCUSDT:25:2,CVNAUSDT:20:2.5,CVXUSDT:75:1,CXMTUSDT:20:2.5,CYBERUSDT:50:1.5,CYPHUSDT:20:2.5,CYSUSDT:10:5,DAMDUSDT:20:2.5,DAMUSDT:10:5,DARUSDT:50:1,DASHUSDT:75:1,DATAIPUSDT:20:2.5,DDOGUSDT:20:2.5,DEEPUSDT:50:1.5,DEFIUSDT:20:1,DEGENUSDT:10:5,DEGOUSDT:10:5,DELLUSDT:20:2.5,DENTUSDT:10:5,DEXEUSDT:20:2.5,DFUSDT:5:10,DGBUSDT:11:2,DIAUSDT:25:2,DISUSDT:20:2.5,DJTUSDT:20:2.5,DKNGUSDT:20:2.5,DMCUSDT:10:5,DODOUSDT:50:1,DODOXUSDT:20:2.5,DOGEUSDT:75:0.65,DOGSUSDT:50:1.5,DOLOUSDT:10:5,DOODUSDT:25:2,DOSUSDT:10:5,DOTECOUSDT:20:1.2,DOTUSDT:75:0.65,DRAMUSDT:50:1,DRIFTUSDT:10:5,DUSDT:10:5,DUSKUSDT:50:1.5,DYDXUSDT:75:1,DYMUSDT:10:5,EBAYUSDT:20:2.5,EDENUSDT:20:2.5,EDGEUSDT:50:1.5,EDUUSDT:50:1.5,EGLDUSDT:75:1,EIDOUSDT:20:2.5,EIGENUSDT:75:1,ELSAUSDT:20:2.5,ENAUSDT:75:1,ENJUSDT:50:1.5,ENSOUSDT:25:2,ENSUSDT:75:1,EOSUSDT:50:1.5,EPICUSDT:10:5,EPTUSDT:5:10,EQTUSDT:20:2.5,ERAUSDT:25:2,ESPORTSUSDT:10:5,ESPUSDT:25:2,ETCUSDT:75:0.5,ETHFIUSDT:75:1,ETHUSDT:150:0.4,ETHWUSDT:50:1.5,ETNUSDT:20:2.5,EULUSDT:25:2,EVAAUSDT:10:5,EWJUSDT:20:2.5,EWTUSDT:20:2.5,EWYUSDT:50:1,EWZSUSDT:20:2.5,EWZUSDT:20:2.5,FARTCOINUSDT:75:1,FETUSDT:75:1,FFUSDT:20:2.5,FHEUSDT:10:5,FIDAUSDT:25:2,FIGHTUSDT:20:2.5,FILUSDT:75:1,FIOUSDT:10:5,FISUSDT:10:5,FLEXUSDT:25:2,FLMUSDT:10:5,FLNCUSDT:20:2.5,FLOCKUSDT:50:1.5,FLOWUSDT:10:5,FLUIDUSDT:75:1,FLUXUSDT:50:1.5,FOGOUSDT:50:1.5,FOLKSUSDT:50:1.5,FOOTBALLUSDT:11:2,FORMUSDT:50:1.5,FORTHUSDT:20:4,FOXCONNUSDT:20:2.5,FRAXUSDT:50:1.5,FRHCUSDT:20:2.5,FRONTUSDT:21:1.5,FTMUSDT:10:0.6,FTNTUSDT:20:2.5,FTTUSDT:8:2.5,FUNUSDT:20:2.5,FUSDT:25:2,FWDIUSDT:10:5,FXSUSDT:10:5,GAIBUSDT:40:2,GALAUSDT:75:1,GALUSDT:11:2,GASUSDT:50:1.5,GDXUSDT:20:2.5,GENIUSUSDT:50:1.5,GEVUSDT:25:2,GHSTUSDT:5:10,GIGADEVUSDT:20:2.5,GIGGLEUSDT:50:1.5,GLMRUSDT:20:3,GLMUSDT:50:1.5,GLWUSDT:20:2.5,GMEUSDT:20:2.5,GMTUSDT:50:1.5,GMXUSDT:50:1.5,GOATUSDT:20:2.5,GOOGLUSDT:50:1,GPROUSDT:20:2.5,GPSUSDT:50:1.5,GRAMUSDT:50:1.5,GRASSUSDT:75:1,GRIFFAINUSDT:20:2.5,GRTUSDT:75:1,GRVTUSDT:25:2,GSUSDT:20:2.5,GTCUSDT:10:5,GTLBUSDT:20:2.5,GUAUSDT:10:8,GUNUSDT:10:5,GUSDT:50:1.5,GWEIUSDT:50:1.5,HAEDALUSDT:10:5,HANAUSDT:10:5,HANMIUSDT:20:2.5,HBARUSDT:75:1,HDUSDT:20:2.5,HEIUSDT:10:5,HEMIUSDT:20:2.5,HFTUSDT:10:5,HIFIUSDT:10:5,HIGHUSDT:10:5,HIMSUSDT:20:2.5,HIPPOUSDT:10:5,HIVEUSDT:25:2,HK0625USDT:20:2.5,HK0700USDT:25:2,HK0992USDT:20:2.5,HK1810USDT:25:2,HK1888USDT:20:2.5,HMSTRUSDT:10:5,HNTUSDT:10:2,HOLOUSDT:50:1.5,HOMEUSDT:50:1.5,HOODUSDT:20:2.5,HOOKUSDT:10:5,HOTUSDT:50:1.5,HPEUSDT:20:2.5,HUMAUSDT:25:2,HUSDT:10:5,HUTUSDT:20:2.5,HYPERUSDT:50:1.5,HYPEUSDT:75:1,HYUNDAIUSDT:25:2,IBITUSDT:20:2.5,IBKRUSDT:20:2.5,IBMUSDT:20:2.5,ICNTUSDT:50:1.5,ICPUSDT:75:1,ICXUSDT:10:5,IDEXUSDT:20:2,IDOLUSDT:20:2.5,IDUSDT:50:1.5,IGVUSDT:20:2.5,ILVUSDT:50:1.5,IMXUSDT:75:1,INITUSDT:25:2,INJUSDT:75:1,INTCUSDT:25:2,INTWUSDT:25:2,INUSDT:20:2.5,INXUSDT:20:2.5,IONQUSDT:20:2.5,IOSTUSDT:50:1.5,IOTAUSDT:75:1,IOTXUSDT:50:1.5,IOUSDT:50:1.5,IPUSDT:25:2,IRENUSDT:25:2,IRUSDT:10:5,IRYSUSDT:20:2.5,IVVUSDT:20:2.5,IWMUSDT:20:2.5,JASMYUSDT:50:1.5,JCTUSDT:20:4,JDUSDT:20:2.5,JELLYJELLYUSDT:20:2.5,JNJUSDT:20:2.5,JOEUSDT:25:2,JPMUSDT:20:2.5,JSTUSDT:75:1,JTOUSDT:75:1,JUPUSDT:75:1,KAIAUSDT:75:1,KAITOUSDT:75:1,KASUSDT:75:1,KATUSDT:25:2,KAVAUSDT:50:1.5,KDAUSDT:10:5,KEEPUSDT:25:1,KERNELUSDT:25:2,KEYUSDT:10:2,KGENUSDT:50:1.5,KITEUSDT:10:5,KLACUSDT:20:2.5,KLAYUSDT:50:1.5,KMNOUSDT:50:1.5,KNCUSDT:50:1.5,KODEX200USDT:20:2.5,KOMAUSDT:10:5,KORUUSDT:10:2,KOUSDT:20:2.5,KSMUSDT:50:1.5,KSTRUSDT:25:2,KUAISHOUUSDT:20:2.5,LABUSDT:10:5,LAUSDT:25:2,LAYERUSDT:50:1.5,LDOUSDT:75:0.6,LENDUSDT:50:1,LEVERUSDT:20:2.5,LGELECTRONICSUSDT:20:2.5,LIGHTUSDT:10:5,LINAUSDT:7:2.5,LINEAUSDT:50:1.5,LINKUSDT:75:0.5,LISTAUSDT:50:1.5,LITEUSDT:25:2,LITUSDT:75:1,LLYUSDT:20:2.5,LOKAUSDT:40:2,LOOMUSDT:10:3,LPTUSDT:50:1.5,LQTYUSDT:50:1.5,LRCUSDT:20:3,LRCXUSDT:20:2.5,LSKUSDT:20:2.5,LTCUSDT:75:0.5,LUMIAUSDT:10:5,LUNA2USDT:50:1.5,LUNAUSDT:8:1,LYNUSDT:5:10,LYTEUSDT:20:2.5,MAGICUSDT:50:1.5,MAGMAUSDT:20:2.5,MANAUSDT:75:1,MANTAUSDT:50:1.5,MANTRAUSDT:50:1.5,MARAUSDT:20:2.5,MARSCOINUSDT:20:2.5,MASKUSDT:50:1.5,MATICUSDT:51:0.6,MAVIAUSDT:10:5,MAVUSDT:10:5,MBLUSDT:21:1.5,MBOXUSDT:10:5,MCDUSDT:20:2.5,MDBUSDT:20:2.5,MDTUSDT:20:2.5,MEDIATEKUSDT:20:2.5,MEGAUSDT:50:1.5,MEITUANUSDT:20:2.5,MELANIAUSDT:75:1,MELIUSDT:20:2.5,MEMEFIUSDT:20:2.5,MEMEUSDT:50:1.5,MERLUSDT:50:1.5,METAUSDT:20:2.5,METISUSDT:50:1.5,METUSDT:50:1.5,MEUSDT:50:1.5,MEWUSDT:50:1.5,MILKUSDT:10:5,MINAUSDT:50:1.5,MINIMAXUSDT:25:2,MIRAUSDT:50:1.5,MITOUSDT:10:5,MKRUSDT:75:0.6,MLNUSDT:10:5,MMTUSDT:50:1.5,MOCAUSDT:50:1.5,MONUSDT:75:1,MOODENGUSDT:50:1.5,MOONSHOTUSDT:20:2.5,MORPHOUSDT:75:1,MOVEUSDT:10:5,MOVRUSDT:10:5,MPUSDT:20:2.5,MRKUSDT:20:2.5,MRNAUSDT:20:2.5,MRVLUSDT:50:1,MSFTUSDT:20:2.5,MSTRUSDT:50:1,MSTUUSDT:20:2.5,MTLUSDT:50:1.5,MUBARAKUSDT:25:2,MUSDT:10:5,MUUSDT:50:1,MUUUSDT:25:2,MVLLUSDT:20:2.5,MYROUSDT:10:5,MYXUSDT:10:5,NAORISUSDT:10:5,NATGASUSDT:100:0.5,NAVERUSDT:20:2.5,NBISUSDT:25:2,NEARUSDT:75:1,NEIROETHUSDT:5:10,NEIROUSDT:50:1.5,NEOUSDT:75:1,NETUSDT:20:2.5,NEWTUSDT:25:2,NFLXUSDT:20:2.5,NFPUSDT:5:10,NIGHTUSDT:50:1.5,NILUSDT:50:1.5,NIOUSDT:20:2.5,NKEUSDT:20:2.5,NKNUSDT:5:10,NMRUSDT:50:1.5,NOKUSDT:20:2.5,NOMUSDT:10:5,NOTUSDT:50:1.5,NOWUSDT:20:2.5,NTRNUSDT:10:5,NULSUSDT:10:1,NUUSDT:20:2.5,NVDAUSDT:50:1,NVDLUSDT:7:2.5,NVDUSDT:7:2.5,NVOUSDT:20:2.5,NXPCUSDT:50:1.5,OBOLUSDT:10:5,OCEANUSDT:25:2,OGNUSDT:25:2,OGUSDT:25:2,OKLOUSDT:20:2.5,OLUSDT:10:5,OMGUSDT:10:1.5,OMNIUSDT:75:1,OMUSDT:20:3,ONDOUSDT:75:1,ONDSUSDT:20:2.5,ONEUSDT:50:1.5,ONGUSDT:50:1.5,ONTUSDT:50:1.5,ONUSDT:50:1.5,OPENAIUSDT:20:2.5,OPENUSDT:75:1,OPGUSDT:20:2.5,OPNUSDT:20:2.5,OPUSDT:75:0.6,ORBSUSDT:10:1,ORCAUSDT:50:1.5,ORCLUSDT:20:2.5,ORDERUSDT:25:2,ORDIUSDT:50:1.5,OURAUSDT:20:2.5,OUSDT:10:5,OXTUSDT:20:3.5,OXYUSDT:20:2.5,PANWUSDT:25:2,PARTIUSDT:25:2,PATHUSDT:20:2.5,PAXGUSDT:75:1,PAYPUSDT:20:2.5,PDDUSDT:20:2.5,PENDLEUSDT:75:1,PENGUSDT:10:5,PENGUUSDT:75:1,PEOPLEUSDT:50:1.5,PERPUSDT:10:5,PFEUSDT:20:2.5,PHAROSUSDT:20:2.5,PHAUSDT:50:1.5,PHBUSDT:10:5,PIEVERSEUSDT:20:2.5,PIPPINUSDT:25:2,PIXELUSDT:25:2,PLAYUSDT:10:5,PLTRUSDT:20:2.5,PLUMEUSDT:75:1,PNUTUSDT:50:1.5,POLUSDT:75:1,POLYXUSDT:50:1.5,PONKEUSDT:10:5,PONSUSDT:20:2.5,POPCATUSDT:50:1.5,POPMARTUSDT:25:2,PORT3USDT:20:3,PORTALUSDT:10:5,POWERUSDT:20:2.5,POWRUSDT:50:1.5,PREDICTUSDT:25:2,PRLUSDT:20:2.5,PROMPTUSDT:20:4,PROMUSDT:50:1.5,PROVEUSDT:75:1,PTBUSDT:10:5,PUFFERUSDT:10:5,PUMPBTCUSDT:10:5,PUMPUSDT:75:1,PUNDIXUSDT:50:1.5,PYPLUSDT:20:2.5,PYTHUSDT:75:1,QCOMUSDT:20:2.5,QNTUSDT:75:1,QNTXUSDT:10:5,QQQUSDT:25:2,QTUMUSDT:75:1,QUICKUSDT:10:5,QUSDT:20:2.5,RADUSDT:20:2,RAMUSDT:20:2.5,RAREUSDT:10:5,RAVEUSDT:10:5,RAYSOLUSDT:75:1,RAYUSDT:25:1,RBLXUSDT:20:2.5,RDDTUSDT:20:2.5,RDNTUSDT:20:3,RDWUSDT:20:2.5,RECALLUSDT:20:2.5,REDUSDT:50:1.5,REEFUSDT:10:2,REIUSDT:10:5,RENDERUSDT:75:1,RENUSDT:16:1.5,RESOLVUSDT:10:5,REUSDT:50:1.5,REZUSDT:50:1.5,RIFUSDT:50:1.5,RIVERUSDT:50:1.5,RIVNUSDT:20:2.5,RKLBUSDT:20:2.5,RLCUSDT:50:1.5,RLSUSDT:10:5,RNDRUSDT:26:1.5,ROBOUSDT:20:2.5,RONINUSDT:50:1.5,ROSEUSDT:50:1.5,RPLUSDT:50:1.5,RSRUSDT:75:1,RUMUSDT:20:2.5,RUNEUSDT:75:1,RVNUSDT:50:1.5,RVVUSDT:5:10,SAFEUSDT:50:1.5,SAGAUSDT:20:2.5,SAHARAUSDT:25:2,SAMSUNGEMUSDT:20:2.5,SAMSUNGUSDT:25:2,SANDUSDT:75:1,SANTOSUSDT:10:5,SAPIENUSDT:25:2,SCRTUSDT:10:5,SCRUSDT:10:5,SCUSDT:50:1,SECZUSDT:20:2.5,SEIUSDT:75:1,SENTUSDT:75:1,SFPUSDT:75:1,SHAZUSDT:10:5,SHELLUSDT:10:5,SHOPUSDT:20:2.5,SIGNUSDT:25:2,SIRENUSDT:10:5,SKATEUSDT:10:5,SKDDUSDT:7:2.5,SKHYNIXUSDT:50:1,SKHYUSDT:50:1,SKLUSDT:50:1.5,SKRUSDT:20:2.5,SKUUUSDT:20:2.5,SKYAIUSDT:10:5,SKYUSDT:75:1,SLERFUSDT:5:10,SLPUSDT:50:1.5,SLXUSDT:25:2,SMCIUSDT:20:2.5,SMHUSDT:20:2.5,SMRUSDT:20:2.5,SNDKUSDT:75:0.65,SNOWUSDT:25:2,SNPSUSDT:20:2.5,SNTUSDT:21:1.5,SNXUSDT:75:1,SNXXUSDT:25:2,SOFIUSDT:25:2,SOLUSDT:100:0.5,SOLVUSDT:20:3,SOMIUSDT:50:1.5,SONICUSDT:10:5,SONYUSDT:20:2.5,SOONUSDT:50:1.5,SOPHUSDT:10:5,SOXLUSDT:11:1,SOXSUSDT:10:2,SOXXUSDT:20:2.5,SPACEUSDT:50:1.5,SPCXUSDT:75:0.65,SPELLUSDT:25:2,SPKUSDT:50:1.5,SPORTFUNUSDT:10:5,SPXUSDT:75:1,SPYUSDT:50:1,SQDUSDT:50:1.5,SQQQUSDT:20:2.5,SRMUSDT:8:2.5,SSVUSDT:50:1.5,STABLEUSDT:75:1,STARUSDT:10:5,STBLUSDT:25:2,STEEMUSDT:25:2,STGUSDT:20:4,STMUSDT:20:2.5,STMXUSDT:8:2.5,STORJUSDT:10:5,STOUSDT:20:2.5,STPTUSDT:21:1.5,STRAXUSDT:11:3,STRCUSDT:25:2,STRKUSDT:75:1,STXUSDT:50:1.5,STXXUSDT:20:2.5,SUIUSDT:75:1,SUNUSDT:50:1.5,SUPERUSDT:50:1.5,SUSDT:75:1,SUSHIUSDT:75:1,SWARMSUSDT:20:3,SWELLUSDT:10:5,SXTUSDT:25:2,SYNUSDT:10:5,SYRUPUSDT:25:2,SYSUSDT:10:5,TACUSDT:10:5,TAGUSDT:25:2,TAIKOUSDT:20:2.5,TAKEUSDT:10:5,TANSSIUSDT:10:5,TAOUSDT:75:1,TAUSDT:10:5,TBTUSDT:25:2,TEAMUSDT:20:2.5,TEMUSDT:20:2.5,TENCENTUSDT:25:2,TERUSDT:25:2,THETAUSDT:75:1,THEUSDT:10:5,TIAUSDT:75:1,TLMUSDT:10:5,TMFUSDT:25:2,TNSRUSDT:20:2.5,TOKENUSDT:10:5,TOMOUSDT:8:2.5,TONUSDT:75:1,TOSHIUSDT:50:1.5,TOWNSUSDT:10:5,TQQQUSDT:20:2.5,TRADOORUSDT:10:5,TRBUSDT:50:1.5,TREEUSDT:10:5,TRIAUSDT:20:2.5,TROYUSDT:10:1,TRUMPUSDT:75:1,TRUSTUSDT:10:5,TRUTHUSDT:20:2.5,TRUUSDT:10:5,TRXUSDT:75:0.65,TSLAUSDT:25:2,TSLLUSDT:20:2.5,TSMCUSDT:20:2.5,TSMUSDT:20:2.5,TSTUSDT:20:3,TTWOUSDT:25:2,TURBOUSDT:50:1.5,TURTLEUSDT:10:5,TUSDT:50:1.5,TUTUSDT:10:5,TWSTUSDT:20:2.5,TWTUSDT:75:1,TXNUSDT:25:2,TZAUSDT:25:2,UAIUSDT:20:2.5,UBERUSDT:20:2.5,UBUSDT:50:1.5,UMAUSDT:50:1.5,UNFIUSDT:11:2.5,UNHUSDT:20:2.5,UNITREEUSDT:20:2.5,UNIUSDT:75:0.6,URNMUSDT:20:2.5,USARUSDT:20:2.5,USDBRLUSDT:100:0.5,USDCUSDT:50:0.6,USDEXUSDT:20:2.5,USELESSUSDT:50:1.5,USTCUSDT:50:1.5,USUALUSDT:50:1.5,USUSDT:10:5,UVXYUSDT:20:2.5,UXLINKUSDT:5:10,VANAUSDT:50:1.5,VANRYUSDT:20:4,VELODROMEUSDT:10:5,VELVETUSDT:10:5,VETUSDT:75:0.6,VFYUSDT:5:10,VICUSDT:10:5,VIDTUSDT:7:2.5,VINEUSDT:20:4.5,VIRTUALUSDT:75:1,VKTXUSDT:20:2.5,VOXELUSDT:10:5,VRTUSDT:25:2,VSTUSDT:20:2.5,VTHOUSDT:50:1.5,VUSDT:20:2.5,VVVUSDT:25:2,WALUSDT:75:1,WAVESUSDT:21:1.5,WAXPUSDT:20:2.5,WCTUSDT:25:2,WDCUSDT:20:2.5,WENUSDT:20:2.5,WETUSDT:25:2,WIFUSDT:75:1,WLDUSDT:75:1,WLFIUSDT:10:1,WMTUSDT:20:2.5,WOOUSDT:50:1.5,WUSDT:50:1.5,XAGUSDT:100:0.5,XAIUSDT:25:2,XANUSDT:25:2,XAUTUSDT:75:1,XAUUSDT:100:0.5,XBIUSDT:25:2,XCNUSDT:10:5,XEMUSDT:10:2,XIAOMIUSDT:20:2.5,XLEUSDT:20:2.5,XLMUSDT:75:1,XMRUSDT:75:1,XNYUSDT:10:5,XOMUSDT:20:2.5,XPDUSDT:100:0.5,XPINUSDT:50:1.5,XPLUSDT:75:1,XPTUSDT:100:0.5,XRPUSDT:100:0.5,XTZUSDT:75:1,XVGUSDT:50:1.5,XVSUSDT:50:1.5,YALAUSDT:5:10,YBUSDT:20:2.5,YFIIUSDT:50:1,YFIUSDT:75:1,YGGUSDT:50:1.5,ZAMAUSDT:50:1.5,ZBTUSDT:50:1.5,ZCSHUSDT:20:2.5,ZECUSDT:75:1,ZENUSDT:75:1,ZEREBROUSDT:10:5,ZESTUSDT:10:5,ZETAUSDT:50:1.5,ZHIPUUSDT:25:2,ZHONGJIUSDT:20:2.5,ZILUSDT:25:2,ZKCUSDT:25:2,ZKJUSDT:10:5,ZKPUSDT:40:2,ZKUSDT:75:1,ZMUSDT:20:2.5,ZORAUSDT:50:1.5,ZRCUSDT:10:5,ZROUSDT:75:1,ZRXUSDT:50:1.5,ZSUSDT:20:2.5,哈基米USDT:3:16.67,币安人生USDT:10:5,我踏马来了USDT:20:3,牛来USDT:10:5,龙虾USDT:10:5' };
let levM = null;
function levOf(sym) {
  if (!levM) { levM = new Map(); for (const x of LEV26.s.split(',')) { const [k, a, b] = x.split(':'); if (k && +a > 0 && +b >= 0) levM.set(k, { lev: +a, mmr: +b / 100 }); } }
  return levM.get(sym) || null;
}
const R26 = {
  OLD: 10 * 60e3, MOVE: 0.02, VOL: 2e6, LEV: 8, MMR: 0.025, F8: 0.001, FPER: 0.0002, FH: 2, L0: 0.003, L0MIN: 30, K5: 300e3, LAG: 15e3, POOL: 6, TOP: 5, KEEP: 8,
  EXCL: ['BTWUSDT', '龙虾USDT', 'FRAXUSDT'], WIN: { r30: { n: 6, t: '30 phút', src: 3 }, r4h: { n: 48, t: '4 giờ', src: 4 } }
};
const levPass = v => !!v && v.lev >= R26.LEV && v.mmr <= R26.MMR + 1e-9;
const rlF = v => ((v > 0 ? '+' : '') + (v * 100).toFixed(3) + '%').replace('-', '−');   // bản 21.30: dấu trừ "−"
// Funding theo chiều vào lệnh (quy tắc 26/12): bỏ Short khi funding quy về 8 giờ dưới −0.1% (phe Short trả quá 0.1%), hoặc mã thu mỗi 2 giờ
// hay nhanh hơn mà kỳ này phe Short trả quá 0.02%; Long ngược lại. f8: funding quy về 8 giờ; r: funding kỳ này; fh: số giờ giữa hai lần thu.
function rlFund(sh, f8, r, fh) {
  const h = fh > 0 ? fh : 8, side = sh ? 'Short' : 'Long';
  if (f8 == null || !isFinite(f8)) return { k: 'fund', ok: null, t: 'Funding chưa có số liệu' };
  const pay = sh ? -f8 : f8, payR = sh ? -r : r, fast = h <= R26.FH;
  const bad = pay > R26.F8 + 1e-12 || (fast && isFinite(r) && payR > R26.FPER + 1e-12);
  const who = f8 > 0 ? 'phe Long trả' : f8 < 0 ? 'phe Short trả' : 'không phe nào trả';
  const rule = `bỏ ${side} khi phe ${side} trả quá ${pcV(R26.F8)} mỗi 8 giờ${fast ? ` hoặc quá ${pcV(R26.FPER)} mỗi kỳ` : ''}`;
  return { k: 'fund', ok: !bad, t: `Funding 8 giờ ${rlF(f8)} (${who}, thu mỗi ${h} giờ${fast && isFinite(r) ? `, kỳ này ${rlF(r)}` : ''}; ${rule})` };
}
function rlLevCk(sym) {
  const v = levOf(sym);
  if (!v) return { k: 'lev', ok: null, t: `Chưa có đòn bẩy tối đa và MMR bậc 1 của mã này (file ngày ${LEV26.at.slice(0, 10)})` };
  return { k: 'lev', ok: levPass(v), t: `Đòn bẩy tối đa ${v.lev}x, MMR bậc 1 ${pcV(v.mmr)} (cần từ ${R26.LEV}x và tới ${pcV(R26.MMR)})` };
}
// Các mốc giá theo Cỡ A cho một mã: L0 Limit ở giá lúc đo ±0.3%, 3 bậc nhồi, chốt lời từng bước, giá thanh lý từng bước, cắt lỗ −$180 khi đủ 4 phần.
function rlLadder(p, L, mmr, id) {
  const e = p * (L ? 1 - R26.L0 : 1 + R26.L0), d = p > 0 ? Q.dcaLadder(L, e, 0, 0, { mmr: mmr > 0 ? mmr : Q.DCA_RULE.mmr }) : null;
  if (!d) return '<p class="small mute">Chưa tính được các mốc giá cho mã này.</p>';
  const r = d.r, up = L ? '+' : '−', dn = L ? '−' : '+', s = L ? 1 : -1, room = s * (d.P[d.n - 1] - d.liq0) > 0;
  const rows = d.st.map((x, j) => `<tr><td>${j ? `Nhồi bậc ${j}<small class="mute">Limit, ${dn}${pcV(r.lv[j - 1])} so với L0</small>` : `L0 Limit<small class="mute">giá lúc đo ${dn}${pcV(R26.L0)}; hủy nếu ${R26.L0MIN} phút chưa khớp</small>`}</td>`
    + `<td><b>${fmtP(x.px)}</b><small class="mute">thanh lý ${fmtP(x.liq)}</small></td>`
    + `<td><b class="up">${fmtP(x.tp)}</b><small class="mute">${j ? `giá trung bình ${fmtP(x.avg)} ${up} ${pcV(r.tpf)}` : `L0 ${up} ${pcV(r.tp0)}`}; lãi ròng +${fmtU(x.win)}</small></td></tr>`).join('');
  return `<div class="dcat rllad"><table><thead><tr><th>Lệnh ${L ? 'LONG' : 'SHORT'}</th><th>Giá</th><th>Chốt lời lúc đó</th></tr></thead><tbody>${rows}
    <tr><td>Cắt lỗ kế hoạch<small class="mute">Market theo giá Mark, khi đã khớp đủ 4 phần</small></td><td><b class="dn">${fmtP(d.sl)}</b></td><td class="dn">mất khoảng ${fmtU(d.loss)}<small class="mute">gồm ${fmtU(r.slUsd)} theo quy tắc và phí</small></td></tr></tbody></table></div>
    <p class="small mute rlsz">Cỡ A: Isolated ${d.lev}x, mỗi phần ký quỹ ${fmtU(d.margin)} (giá trị khoảng ${fmtU(d.leg)}; L0 ≈ ${fmtQ(d.q[0])} ${esc(id)}), đủ 4 phần ký quỹ ${fmtU(d.margin * d.n)}. Trước khi khớp đủ 4 phần, cắt lỗ bảo vệ đặt sát ngay trong giá thanh lý của bước đang có, tính lại sau mỗi bậc nhồi. Giá thanh lý tính với MMR bậc 1 ${pcV(d.mmr)}.</p>
    ${room ? '' : `<p class="warnbox small">⚠ Giá thanh lý của L0 (${fmtP(d.liq0)}) đến trước bậc nhồi 3 (${fmtP(d.P[d.n - 1])}): không đủ chỗ nhồi đủ 3 bậc.</p>`}`;
}
const RL = { st: 'idle', r: null, err: null, tryAt: 0, done: 0, total: 0, open: new Set() };
const rlSlot = t => Math.floor((t - R26.LAG) / R26.K5);
const rlNext = t => (rlSlot(t) + 1) * R26.K5 + R26.LAG;
try { const c = JSON.parse(localStorage.getItem('qo.rl26.v1') || 'null'); if (c && c.v === 1 && c.w && c.t > Date.now() - 864e5) RL.r = c; } catch {}
// Một mã: nến 5 phút Binance Futures [mở lúc, o, h, l, đóng, KL, đóng lúc, …]. Chỉ dùng nến đã đóng; giá cách đó đúng 30 phút và 4 giờ
// tìm theo giờ mở nến (6 và 48 nến trước nến cuối), không theo vị trí trong mảng.
function rlMove(kl, now) {
  const k = (Array.isArray(kl) ? kl : []).map(x => ({ t: +x[0], c: +x[4], ct: +x[6] })).filter(x => x.t > 0 && x.c > 0 && x.ct < now);
  if (!k.length) return null;
  const last = k.reduce((a, b) => b.t > a.t ? b : a), by = new Map(k.map(x => [x.t, x.c]));
  const back = n => { const c = by.get(last.t - n * R26.K5); return c > 0 ? last.c / c - 1 : NaN; };
  return { at: last.ct + 1, p: last.c, r30: back(R26.WIN.r30.n), r4h: back(R26.WIN.r4h.n) };
}
const rlGet = async u => { try { return await Q.getJSON(u, 10000); } catch (e) { if (/HTTP (418|429)/.test(e && e.message)) e.limit = true; throw e; } };
async function rlFi(now) {   // chu kỳ thu funding từng mã: tải 1 lần mỗi giờ, dùng chung với tab 28 coin
  const c = RLC; if (c.fi && now - c.fiAt <= 36e5) return c.fi;
  try { const fi = await rlGet(`${R25.FAPI}/fapi/v1/fundingInfo`), m = {}; for (const x of Array.isArray(fi) ? fi : []) if (x && x.symbol && +x.fundingIntervalHours > 0) m[x.symbol] = +x.fundingIntervalHours; c.fi = m; c.fiAt = now; }
  catch (e) { if (e && e.limit) throw e; c.fi = c.fi || {}; }
  return c.fi;
}
function rlBuild(uni, now, cnt, bad) {
  const keep = x => ({ sym: x.sym, id: x.id, p: x.p, q24: x.q24, lev: x.lev, mmr: x.mmr, r: x.r, fh: x.fh, f8: x.f8 }), w = {};
  for (const k of Object.keys(R26.WIN)) {
    const rows = uni.filter(x => isFinite(x[k])), by = s => (a, b) => s * (b[k] - a[k]) || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0);
    w[k] = { n: rows.length, up: rows.slice().sort(by(1)).slice(0, R26.KEEP).map(x => ({ ...keep(x), ch: x[k] })), dn: rows.slice().sort(by(-1)).slice(0, R26.KEEP).map(x => ({ ...keep(x), ch: x[k] })) };
  }
  return { v: 1, t: now, at: uni.reduce((a, x) => Math.max(a, x.at || 0), 0), n: uni.length, cnt, bad, w };
}
async function rlScan() {
  const c = RL;
  if (!D.live || c.st === 'busy' || pdStopLeft() > 0) return rlPaint();
  c.st = 'busy'; c.tryAt = Date.now(); c.done = 0; c.total = 0; rlPaint();
  const F = R25.FAPI;
  try {
    const now = Date.now(), fi = await rlFi(now);
    const [syms, tk, pi] = await Promise.all([Q.t4Syms(), rlGet(`${F}/fapi/v1/ticker/24hr`), rlGet(`${F}/fapi/v1/premiumIndex`)]);
    const V = new Map(), P = new Map(), cnt = { all: 0, ex: 0, nolev: 0, lev: 0, vol: 0 }, uni = [];
    for (const t of Array.isArray(tk) ? tk : []) if (t && t.symbol) V.set(t.symbol, +t.quoteVolume);
    for (const x of Array.isArray(pi) ? pi : []) if (x && x.symbol) P.set(x.symbol, x.lastFundingRate === '' || x.lastFundingRate == null ? NaN : +x.lastFundingRate);
    for (const sym of syms) {
      cnt.all++;
      if (R26.EXCL.includes(sym)) { cnt.ex++; continue; }
      const v = levOf(sym); if (!v) { cnt.nolev++; continue; } if (!levPass(v)) { cnt.lev++; continue; }
      const q = V.get(sym); if (!(q >= R26.VOL)) { cnt.vol++; continue; }
      const r = P.has(sym) ? P.get(sym) : NaN, fh = fi[sym] || 8;
      uni.push({ sym, id: sym.slice(0, -4), q24: q, lev: v.lev, mmr: v.mmr, r, fh, f8: isFinite(r) ? r * 8 / fh : NaN });
    }
    c.total = uni.length; rlPaint();
    let k = 0, lim = null, bad = 0;
    const one = async x => {
      try { const m = rlMove(await rlGet(`${F}/fapi/v1/klines?symbol=${encodeURIComponent(x.sym)}&interval=5m&limit=52`), Date.now()); if (m) Object.assign(x, m); else bad++; }
      catch (e) { if (e && e.limit) lim = e; else bad++; }
      c.done++; if (c.done % 40 === 0) rlPaint();
    };
    const work = async () => { while (k < uni.length && !lim) await one(uni[k++]); };
    await Promise.all(Array.from({ length: R26.POOL }, work));
    if (lim) throw lim;
    c.r = rlBuild(uni, now, cnt, bad); c.err = null;
    try { localStorage.setItem('qo.rl26.v1', JSON.stringify(c.r)); } catch {}
  } catch (e) {
    const limit = !!(e && e.limit) || /HTTP (418|429)/.test(String(e && e.message));
    if (limit) try { localStorage.setItem('qo.upstop.v1', String(Date.now())); } catch {}
    c.err = limit ? 'Binance báo giới hạn số lượt gọi' : String((e && e.message) || e).slice(0, 60);
  }
  c.st = 'idle'; RLC.html = ''; rlPaint();
}
// Mã khớp quy tắc ở một phía: mã mạnh nhất vượt ngưỡng mà đạt bộ lọc funding theo chiều (khối lượng, đòn bẩy và MMR đã lọc từ đầu)
const rlHits = (W, sh) => W[sh ? 'up' : 'dn'].filter(x => sh ? x.ch >= R26.MOVE - 1e-12 : x.ch <= -R26.MOVE + 1e-12).slice(0, R26.TOP);
const rlPick = (W, sh) => rlHits(W, sh).find(x => rlFund(sh, x.f8, x.r, x.fh).ok === true) || null;
function rlSide(W, k, sh) {
  const L = !sh, win = R26.WIN[k].t, all = W[sh ? 'up' : 'dn'], hit = rlHits(W, sh), pk = rlPick(W, sh), cl = sh ? 'up' : 'dn';
  const ttl = `<p class="rlst">${sh ? `<b class="up">Tăng mạnh nhất</b> trong ${win} → quy tắc xét <b>SHORT</b>` : `<b class="dn">Giảm mạnh nhất</b> trong ${win} → quy tắc xét <b>LONG</b>`}</p>`;
  if (!hit.length) { const b = all[0]; return `<div class="rlside" data-sd="${sh ? 'S' : 'L'}">${ttl}<p class="rlnone">Chưa mã nào ${sh ? 'tăng' : 'giảm'} từ 2% trong ${win}${b ? `; mạnh nhất lúc này ${esc(b.id)} ${pctM(b.ch * 100)}` : ''}, nên theo quy tắc chưa có lệnh ${sh ? 'Short' : 'Long'} mới.</p></div>`; }
  const ck = x => [{ k: 'vol', ok: true, t: `Khối lượng 24 giờ ${fmtUsd(x.q24)} (cần từ ${fmtUsd(R26.VOL)})` }, rlLevCk(x.sym), rlFund(sh, x.f8, x.r, x.fh)];
  const li = z => `<li class="${z.ok === false ? 'no' : z.ok ? 'ok' : 'na'}" data-k="${z.k}">${z.ok === false ? '✗' : z.ok ? '✓' : '?'} ${z.t}</li>`;
  const skip = pk ? hit.slice(0, hit.indexOf(pk)) : hit;
  const note = !pk ? `<p class="rlv dn">${hit.length} mã vượt 2% nhưng chưa mã nào đạt bộ lọc funding, nên theo quy tắc chưa có lệnh ${sh ? 'Short' : 'Long'} mới.</p>`
    : skip.length ? `<p class="small rlskip">${skip.map(x => esc(x.id)).join(', ')} mạnh hơn nhưng không đạt bộ lọc funding, nên mã đầu tiên đạt lọc là ${esc(pk.id)}.</p>` : '';
  const rows = hit.map(x => {
    const c = ck(x), h = `<b>${esc(x.id)}</b> <b class="${cl}">${pctM(x.ch * 100)}</b> trong ${win} · giá lúc đo ${fmtP(x.p)}`;
    if (x === pk) return `<div class="rlrow rlpick" data-rl="${esc(x.id)}"><p class="rlh">${h} <span class="rltag">Khớp quy tắc</span></p>${peBadge(x.id, L, x.p)}<ul class="rlck">${c.map(li).join('')}</ul>${rlLadder(x.p, L, x.mmr, x.id)}</div>`;
    const key = `${k}:${sh ? 'S' : 'L'}:${x.sym}`, f = c[2];
    return `<details class="rlmore" data-rk="${esc(key)}"${RL.open.has(key) ? ' open' : ''}><summary><span class="rlsum">${h} · <span class="${f.ok === false ? 'dn' : 'mute'}">${f.ok === false ? '✗ funding không đạt' : f.ok ? (pk && hit.indexOf(x) > hit.indexOf(pk) ? 'mã kế tiếp' : 'đạt lọc') : '? chưa có funding'}</span></span></summary>${peBadge(x.id, L, x.p)}<ul class="rlck">${c.map(li).join('')}</ul>${rlLadder(x.p, L, x.mmr, x.id)}</details>`;
  }).join('');
  return `<div class="rlside" data-sd="${sh ? 'S' : 'L'}">${ttl}${note}${rows}</div>`;
}
const RL_HEAD0 = 'Top 30 phút, Top 4 giờ, 28 coin và số nghiên cứu · mở bảng để tải từ Binance';
function rlWinHead(k) {
  if (!D.live) return 'Cần dữ liệu thật từ Binance';
  const R = RL.r, win = R26.WIN[k].t, prog = RL.total ? `${RL.done}/${RL.total} mã` : 'danh sách mã';
  if (!R) return RL.st === 'busy' ? `Đang đo ${prog}…` : RL.err ? `Chưa tải được (${esc(RL.err)})` : RL_HEAD0;
  if (rlOld(R.at || R.t)) return `Top ${win}: <b class="warn">số cũ</b> lúc ${rlOldAt(R.at || R.t)} · ${rlOldTail(RL.st === 'busy', RL.err, prog)}`;
  const W = R.w[k], one = sh => { const x = rlPick(W, sh); return x ? `<b class="${sh ? 'up' : 'dn'}">${esc(x.id)} ${pctM(x.ch * 100)}</b> → ${sh ? 'Short' : 'Long'}` : ''; };
  const a = [one(true), one(false)].filter(Boolean);
  return `Top ${win}: ${a.length ? a.join(' · ') : 'chưa mã nào khớp quy tắc'} · số lúc ${r25Hm(R.at || R.t)}${RL.st === 'busy' ? ` · đang đo lại ${prog}…` : ''}`;
}
function rlWinInner(k) {
  if (!D.live) return '<p class="mute">Bảng này cần dữ liệu thật từ Binance (app đang dùng dữ liệu giả lập).</p>';
  const R = RL.r, left = pdStopLeft(), K = R26.WIN[k], win = K.t;
  const intro = `<p>Nguồn ${K.src} của quy tắc 26/12: so giá lúc này với giá đúng ${win} trước (${K.n} nến 5 phút đã đóng) trên mọi mã đạt lọc cơ bản. Mã <b class="up">tăng mạnh nhất, từ 2% trở lên</b> thì quy tắc xét <b>Short</b>; mã <b class="dn">giảm mạnh nhất, từ 2% trở lên</b> thì xét <b>Long</b>. Nguồn này chạy cả ngày, không chờ 20 phút đầu nến 4h. Bảng áp dụng đúng quy tắc và tính sẵn các mốc giá theo Cỡ A, không đặt lệnh giúp bạn.</p>`;
  const stopMsg = left > 0 ? `<p class="warn">Binance đang giới hạn số lượt gọi. App sẽ thử lại sau khoảng ${Math.max(1, Math.ceil(left / 60000))} phút.</p>` : '';
  const prog = RL.st === 'busy' ? `<p class="mute rlprog">Đang đo ${RL.total ? `${RL.done}/${RL.total} mã` : 'danh sách mã'} từ Binance…</p>` : '';
  if (!R) return intro + prog + (RL.err && RL.st !== 'busy' ? `<p class="dn">Chưa tải được số liệu (${esc(RL.err)}).</p>` : '') + stopMsg;
  const W = R.w[k], c = R.cnt || {};
  const base = `<p class="small mute rlbase">Lọc cơ bản: ${R.n} mã đạt (đòn bẩy tối đa từ ${R26.LEV}x và MMR bậc 1 tới ${pcV(R26.MMR)} theo file Binance ngày ${LEV26.at}, khối lượng 24 giờ từ ${fmtUsd(R26.VOL)}). Đã bỏ ${c.lev || 0} mã không đạt đòn bẩy hoặc MMR, ${c.vol || 0} mã khối lượng thấp, ${c.ex || 0} mã quy tắc loại riêng (BTW, 龙虾, FRAX)${c.nolev ? `, ${c.nolev} mã chưa có trong file đòn bẩy` : ''}${R.bad ? `; ${R.bad} mã chưa tải được nến` : ''}. Chỉ xét hợp đồng coin, không xét cổ phiếu, vàng hay ngoại tệ. Số mã đạt đổi theo khối lượng 24 giờ lúc đo. Con số 418 coin trong tài liệu bina bằng đúng số hợp đồng đạt đòn bẩy và MMR khi chưa lọc khối lượng (app đếm ngày 26/12/2026, xem tab 📚).</p>`;
  const busy = RL.st === 'busy' ? ' · đang đo lại…' : '', lastErr = RL.err ? ` · lần đo gần nhất chưa được (${esc(RL.err)})` : '';
  return `${intro}${prog}${rlOld(R.at || R.t) ? rlOldNote(R.at || R.t, RL.st === 'busy') : ''}<div class="rlsides">${rlSide(W, k, true)}${rlSide(W, k, false)}</div>${base}${stopMsg}
    <p class="small mute">Chưa kiểm trong app (cần tài khoản của bạn): số dư trống từ $250 trước khi mở mã mới, tối đa 20 mã cùng lúc, nghỉ 4 giờ sau khi đóng cùng mã, mã đang có lệnh.</p>
    <p class="small warnbox">⚠ Thắng ${k === 'r30' ? '91.47%' : '90.05%'} và lời ${k === 'r30' ? '+$3,134.61' : '+$1,710.68'} trong 54 ngày là số bina đo cho phía Short, app chưa đo lại; phía Long chưa được đo (xem tab 📚).</p>
    <p class="small mute rlsrc">Nguồn: Binance Futures, đo lúc ${pdT(R.at || R.t)} trên nến 5 phút đã đóng${busy}${lastErr}; tự đo lại lúc ${r25Hm(rlNext(Date.now()))} nếu bảng này đang mở. Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.</p>`;
}
// Tab 📚: quy tắc 26/12, Cỡ A, bộ lọc an toàn, số đo của bina (ghi rõ app chưa đo lại) và số app đã tự đo trước khi tạm dừng kiểm thử.
const RL_DOC_HEAD = 'Quy tắc 26/12, Cỡ A, bộ lọc an toàn và số nghiên cứu của bina';
const RL_LB = [   // bảng 11 mốc của bina: mốc, lệnh đóng (chốt lời / cắt lỗ), thắng, lời ròng, sụt tối đa, PF, nửa đầu, nửa sau
  ['15 phút', '586 (517 / 69)', '88.23%', '−$1,274.34', '$2,152.65', '0.90', '−$224 (88.3%)', '−$1,051 (88.1%)'],
  ['30 phút', '539 (493 / 46)', '91.47%', '+$3,134.61', '$551.46', '1.38', '+$1,233 (91.3%)', '+$1,901 (91.6%)', 1],
  ['1 giờ', '504 (439 / 65)', '87.10%', '−$1,292.29', '$2,255.96', '0.89', '−$100 (88.4%)', '−$1,192 (85.9%)'],
  ['2 giờ', '645 (564 / 81)', '87.44%', '−$2,559.57', '$3,395.05', '0.83', '−$322 (89.3%)', '−$2,237 (86.4%)'],
  ['3 giờ', '578 (525 / 53)', '90.83%', '+$1,594.70', '$1,031.07', '1.17', '−$313 (89.3%)', '+$1,908 (91.9%)'],
  ['4 giờ', '643 (579 / 64)', '90.05%', '+$1,710.68', '$1,144.36', '1.15', '+$165 (89.1%)', '+$1,546 (90.9%)', 1],
  ['6 giờ', '696 (619 / 77)', '88.94%', '−$452.41', '$2,658.14', '0.97', '+$210 (89.6%)', '−$662 (88.5%)'],
  ['8 giờ', '692 (615 / 77)', '88.87%', '−$308.98', '$1,966.57', '0.98', '+$134 (88.8%)', '−$443 (88.9%)'],
  ['12 giờ', '559 (505 / 54)', '90.34%', '+$439.80', '$2,284.33', '1.05', '−$319 (89.2%)', '+$759 (91.4%)'],
  ['24 giờ', '596 (529 / 67)', '88.76%', '−$1,471.50', '$3,087.59', '0.88', '−$520 (89.1%)', '−$951 (88.5%)'],
  ['Nến 4h cố định (để so)', '602 (530 / 72)', '88.04%', '−$1,786.39', '$2,982.78', '0.86', '−$1,774 (87.1%)', '−$12 (88.8%)']
];
function rlDoc() {
  const w = r25Win(Date.now()), sgn = v => /^[−-]/.test(v) ? 'dn' : /^\+/.test(v) ? 'up' : '';
  const td = v => `<td class="${sgn(v)}">${esc(v)}</td>`;
  const lb = RL_LB.map(r => `<tr${r[8] ? ' class="rlbest"' : ''}><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td>${td(r[3])}<td>${esc(r[4])}</td><td>${esc(r[5])}</td>${td(r[6])}${td(r[7])}</tr>`).join('');
  return `<div class="rldoc">
    <h4>Quy tắc 26/12 (theo tài liệu của bina, chủ app gửi lúc 15:48 ngày 26/12/2026)</h4>
    <p>Bốn nguồn tín hiệu chạy song song, quét mỗi 5 phút, cả ngày:</p>
    <ol>
      <li><b>Bảng Tín hiệu của app</b> (bên dưới): chỉ dùng nhãn “Tín hiệu SHORT mạnh” và “Tín hiệu LONG mạnh” có chấm xanh hoặc vàng; bỏ tín hiệu thường, “Nghiêng”, “Chờ”, chấm đỏ và mã có khối lượng dưới $2 triệu mỗi ngày. Không mở lệnh mới trong 20 phút đầu nến 4h (${w.inWin ? `<b class="warn">lúc này đang trong 20 phút đầu, tới ${r25Hm(w.open)}</b>` : `lúc này đã qua 20 phút đầu của nến 4h mở lúc ${r25Hm(w.t4)}`}).</li>
      <li><b>28 coin CLASSIC, 2 chiều</b> (tab 📐 28 coin): nến 4h đang chạy tăng quá 2% thì xét Short, giảm quá 2% thì xét Long, tối đa 1 Short và 1 Long mỗi lượt; khối lượng 24 giờ từ $10 triệu; bỏ khi đã có từ 5 nến 1 giờ cùng màu liền nhau; giá Futures chênh giá chỉ số trong ±1.5%; hợp đồng mở trong 1 giờ tăng tối đa 15%; hợp đồng mở tối đa 30% vốn hóa. Không mở lệnh mới trong 20 phút đầu nến 4h.</li>
      <li><b>Top 30 phút, 2 chiều</b> (tab ⚡): so giá lúc này với đúng 30 phút trước (6 nến 5 phút). Mã tăng mạnh nhất, từ 2% trở lên, thì xét Short; mã giảm mạnh nhất, từ 2% trở lên, thì xét Long. Không chờ 20 phút đầu nến 4h.</li>
      <li><b>Top 4 giờ, 2 chiều</b> (tab 🕓): như nguồn 3 nhưng so với đúng 4 giờ trước (48 nến 5 phút).</li>
    </ol>
    <p><b>Cỡ A</b> (giống quy tắc 25/12): One-way, Isolated 8x, mỗi phần ký quỹ $60 (giá trị khoảng $480), tối đa 4 phần ($240 mỗi mã). L0 là lệnh Limit ở giá × 1.003 với Short, giá × 0.997 với Long, hủy nếu 30 phút chưa khớp. 3 bậc nhồi Limit cách L0 5.625%, 7.5% và 9.375% (Short ở trên, Long ở dưới). Chốt lời Limit: 2.5% từ L0 khi chưa nhồi (lãi ròng khoảng +$11.81), 3.5% từ giá trung bình sau khi khớp ít nhất 1 bậc. Cắt lỗ Market theo giá Mark, đóng cả vị thế: −$180 khi đủ 4 phần; trước đó đặt cắt lỗ bảo vệ sát ngay trong giá thanh lý (phía ngoài bậc nhồi 3), tính lại sau mỗi bậc nhồi.</p>
    <p><b>Bộ lọc an toàn:</b> tối đa 20 mã cùng lúc; số dư trống từ $250 trước khi mở mã mới; đòn bẩy tối đa từ 8x và MMR bậc 1 tới 2.5% (đủ chỗ nhồi 3 bậc trước giá thanh lý); funding theo chiều: bỏ Short khi funding 8 giờ dưới −0.10%, bỏ Long khi trên +0.10%, hoặc mã thu funding mỗi 2 giờ hay nhanh hơn mà phí phải trả quá 0.02% mỗi kỳ; nghỉ 4 giờ sau khi đóng cùng mã; loại BTWUSDT, 龙虾USDT, FRAXUSDT.</p>
    <p><b>Bộ lọc an toàn trước khi vào lệnh (vòng 2, chỉ cảnh báo):</b> nhãn trên từng mã của 4 tab. <b>ĐẠT</b> khi ATR 1 giờ BTC tới 1.2732%, taker 1 giờ ngược chiều từ 0.8512 và lợi suất 4 giờ BTC ngược chiều từ −0.826%; không thì <b>CẢNH BÁO RỦI RO</b>. Nhãn ổn định ĐẠT khi vị trí giá trong biên 24 giờ từ 0.2925 và ATR 1 giờ BTC tới 1.2732%. ATR 4 giờ trên 5.0683% ghi biến động 4h cao. Không vào lại cùng mã lần thứ 3 trở lên trong 24 giờ (bot tự đếm từ nhật ký). Thiếu số thì ghi chưa có số liệu. Chưa dùng để bỏ lệnh; các bộ lọc đòn bẩy, MMR, funding, khối lượng và nghỉ 4 giờ giữ nguyên.</p>
    <p class="small mute">App kiểm được: nến, khối lượng, funding, hợp đồng mở, đòn bẩy tối đa và MMR bậc 1 (file Binance ngày ${LEV26.at}, ${LEV26.n} mã USDT-M; mã niêm yết sau ngày này chưa có số nên chưa xét). App không kiểm được vì cần tài khoản của bạn: số dư trống, số mã đang mở, giờ đóng lệnh gần nhất của từng mã.</p>
    <h4>Số do bina đo (app chưa đo lại)</h4>
    <p class="small">So sánh 11 mốc đo, 2/11 07:05 tới 26/12 13:30 (54 ngày), 418 coin đạt lọc, chỉ đo phía Short mã tăng mạnh nhất từ 2%, tối đa 2 lệnh cùng lúc, Cỡ A, đã trừ phí (Limit 0.02%, Market 0.05%) và funding. PF là tổng lãi chia tổng lỗ, trên 1 là có lãi.</p>
    <div class="rlscroll"><table><thead><tr><th>Mốc</th><th>Lệnh đóng (chốt lời / cắt lỗ)</th><th>Thắng</th><th>Lời ròng</th><th>Sụt tối đa</th><th>PF</th><th>Nửa đầu</th><th>Nửa sau</th></tr></thead><tbody>${lb}</tbody></table></div>
    <p class="small">Theo bina, chỉ hai mốc 30 phút và 4 giờ có lãi ở cả hai nửa kỳ, và chủ app đã duyệt dùng cả hai mốc theo 2 chiều.</p>
    <p class="small"><b>28 coin CLASSIC, 2 chiều, 60 ngày</b> (27/10 tới 26/12/2026): 272 lệnh khớp, 243 chốt lời và 23 cắt lỗ, thắng 91.4%, lời ròng +$1,029, sụt tối đa $870. Nửa đầu thắng 88.9%, −$135; nửa sau 93.6%, +$1,164. Short 174 lệnh thắng 94.3%, +$1,472; Long 92 lệnh thắng 85.9%, −$443. Ngưỡng thử thêm: Short 2.5% / Long 3%: 267 lệnh, thắng 93.2%, +$1,869, sụt tối đa $692; Short 3% / Long 2.5%: 238 lệnh, thắng 93.1%, +$1,652, sụt tối đa $549. Quy tắc hiện tại vẫn dùng 2% cho cả hai chiều.</p>
    <p class="small"><b>bina kiểm bảng Tín hiệu của app</b> (bản 21.26, 99 coin, 60% đầu để chọn, 40% sau để kiểm, phí 0.10% hai chiều): Short từ $5 triệu: phần kiểm 278 lệnh, thắng 77.70%, +0.186% mỗi lệnh; Short từ $10 triệu: 209 lệnh, 77.99%, +0.189%; Long: 157 lệnh, 70.70%, −0.211%; cách S4 (ATR 2.0× / 1.5×): 243 lệnh, 56.38%, +0.578%. Trên 89 lệnh thật: 28.1% đi ngược quá 0.5% trong 5 phút đầu; trong 30 phút đầu, 58.4% đi ngược quá 0.5% và 30.3% quá 1% (giữa là 0.59%).</p>
    <p class="small warnbox">⚠ Cách đọc số của bina: (1) app chưa đo lại vì chủ app tạm dừng kiểm thử từ 26/12 16:15; (2) bảng 11 mốc chỉ đo phía Short, phía Long của nguồn 3 và 4 chưa được đo; (3) mốc 30 phút là mốc tốt nhất trong 11 mốc thử trên cùng 54 ngày, mà chọn mốc tốt nhất sau khi xem kết quả thì kết quả sau này thường thấp hơn; (4) thắng khoảng 90% vì chốt lời gần và có chỗ nhồi, còn mỗi lần cắt lỗ đủ 4 phần mất khoảng $180 cộng phí, bằng khoảng 15 lần chốt lời L0; (5) 418 coin bằng đúng số hợp đồng đạt đòn bẩy và MMR khi chưa lọc khối lượng 24 giờ: lúc 20:02 ngày 26/12/2026, lọc thêm khối lượng từ 2 triệu $ thì chỉ còn 208 mã. Chưa rõ bina có lọc khối lượng ở từng lượt đo hay không; nếu không, các bảng trên gồm cả mã ít giao dịch và có thể khác khi áp dụng đủ bộ lọc.</p>
    <h4>Số app tự đo (xong trước khi tạm dừng kiểm thử)</h4>
    <ul class="small">
      <li>Bảng Tín hiệu (dòng 🧪 dưới tiêu đề bảng): 9 giai đoạn từ 7/2023 tới 12/2026, thắng 70–73.5%, cần trên 74.5% mới có lãi sau phí, nên cả 9 giai đoạn đều lỗ sau phí.</li>
      <li>Nến 4h ±2% trên 28 coin (quy tắc 25/12, 25/3–25/12/2026, tối đa 6 coin cùng lúc): chốt lời 89.0% số lệnh khớp, vào ngẫu nhiên cùng giờ 89.2%, trung bình −$0.10 mỗi lệnh.</li>
      <li>9 vòng thử cách vào lệnh khác (25 và 26/12, trên dữ liệu chưa dùng): chưa cách nào đạt đủ tiêu chí ghi trước (có lãi sau phí, hơn vào lệnh ngẫu nhiên và hơn cách đang dùng).</li>
      <li>⏱ Giá sau 30 phút, 1 giờ, 4 giờ: khoảng 8/10 chứa giá thật 81–83% số lần (28 coin và 486 coin).</li>
    </ul>
    <p class="small mute">Hai bên đo ở các kỳ khác nhau và theo cách khác nhau, nên số có thể khác nhau. Khi chủ app cho chạy kiểm thử lại, app có thể đo riêng nguồn 3 và 4 trên dữ liệu chưa dùng. Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.</p>
  </div>`;
}
const RL_TABS = ['r30', 'r4h', 'c28', 'doc'];
const rlTab = () => RL_TABS.includes(S.rlTab) ? S.rlTab : 'r30';
function rlPaint() {
  const b = $('rlBox'), o = $('rlBody'), h = $('rlHead'); if (!b) return;
  const t = rlTab();
  for (const x of document.querySelectorAll('#rlTabs [data-rt]')) { const on = x.dataset.rt === t; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); }
  const hh = t === 'c28' ? r25Head() : t === 'doc' ? RL_DOC_HEAD : rlWinHead(t);
  if (h && hh !== RLC.head) { RLC.head = hh; h.innerHTML = hh; }
  if (o && b.open) { const x = t === 'c28' ? r25Inner() : t === 'doc' ? rlDoc() : rlWinInner(t); if (x !== RLC.html) { RLC.html = x; o.innerHTML = x; } }
}
const rlDue = () => (!RL.r || rlSlot(RL.r.t) !== rlSlot(Date.now())) && (!RL.tryAt || Date.now() - RL.tryAt >= 60e3);
function rlTick() {   // mỗi 5 giây: vẽ lại; tab 28 coin làm mới mỗi phút, tab Top 30 phút / 4 giờ đo lại mỗi 5 phút, chỉ khi bảng mở và app ở phía trước
  const b = $('rlBox'); if (!b) return;
  if (!b.open || document.hidden) return rlPaint();
  const t = rlTab();
  if (D.live && pdStopLeft() <= 0) {
    if (t === 'c28' && RLC.st !== 'busy' && r25Due()) return r25Load();
    if ((t === 'r30' || t === 'r4h') && RL.st !== 'busy' && rlDue()) return rlScan();
  }
  rlPaint();
}
setInterval(rlTick, 5000);
if ($('rlBox')) { $('rlBox').open = !!S.rlOpen;
$('rlBox').addEventListener('toggle', () => {
  const o = $('rlBox').open; if (!!S.rlOpen !== o) { S.rlOpen = o; save(); }
  if (o) { RLC.html = ''; rlTick(); }
}); }
if ($('rlTabs')) $('rlTabs').addEventListener('click', e => {
  const x = e.target.closest('[data-rt]'); if (!x || !RL_TABS.includes(x.dataset.rt)) return;
  if (S.rlTab !== x.dataset.rt) { S.rlTab = x.dataset.rt; save(); }
  RLC.html = ''; RLC.head = ''; rlTick();
});
if ($('rlBody')) $('rlBody').addEventListener('toggle', e => {   // nhớ các dòng đang mở để lần vẽ lại sau không đóng mất
  const d = e.target; if (d && d.matches && d.matches('details[data-rk]')) { if (d.open) RL.open.add(d.dataset.rk); else RL.open.delete(d.dataset.rk); }
}, true);
rlPaint();
/* ---------- Bản 21.25: 💸 coin có phí funding cao: phe nào đang trả, chu kỳ thu từng mã, phí ước tính (chỉ để xem) ---------- */
// Chủ app 26/12 09:04: "cảnh báo những coin trả phí cao funding cao". Không đổi tín hiệu, điểm hay màu đèn (đèn vẫn dùng FUND ở trên).
// Mỗi lượt: premiumIndex toàn sàn (10 trọng số); fundingInfo 1 lần mỗi giờ (mã nào thu mỗi 1, 4 hay 8 giờ; mã không có trong fundingInfo thu mỗi 8 giờ).
// Tự làm mới mỗi 5 phút khi app ở phía trước, kể cả khi ô đóng (dòng phụ và nhãn 💸 trên tín hiệu cần số). Binance báo 418/429: ghi giờ vào qo.upstop.v1, dừng 5 phút.
function fwP(v) { return `${(Math.abs(v) * 100).toFixed(3)}%`; }
function fwS(v) { return (v > 0 ? '+' : v < 0 ? '-' : '') + fwP(v); }
function fwUsd(v) { return '$' + (v >= 100 ? v.toFixed(0) : v.toFixed(2)); }
function fwHm(t) { return new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); }
function fwOf(id) { const b = Q.perpOf(id), R = FWC.r; return b && D.live && R && Date.now() - R.at < FW.FRESH ? R.m[b + 'USDT'] || null : null; }
function fwH(id) { const b = Q.perpOf(id); return b && FWC.fi ? FWC.fi[b + 'USDT'] || 8 : 0; }   // 0: chưa biết chu kỳ thu
// Phe của tín hiệu đang trả từ 0.1% mỗi 8 giờ: số để ghi nhãn; phe được nhận hoặc trả ít: null
function fwSide(g) {
  if (!g || !g.level) return null;
  const x = fwOf(g.id); if (!x) return null;
  const pay = g.L ? x.r8 : -x.r8;
  if (pay < FW.HI - 1e-12) return null;
  return { ...x, side: g.L ? 'Long' : 'Short', vh: pay >= FW.VHI - 1e-12, day: Math.abs(x.r8) * 300, times: Math.round(Math.abs(x.r8) / 0.0001) };
}
function fwTag(g) {
  const w = fwSide(g); if (!w) return '';
  return `<em class="flg fwt${w.vh ? ' vh' : ''}" title="Phe ${w.side} đang trả funding ${fwP(w.r)} mỗi ${w.h} giờ (quy về 8 giờ: ${fwP(w.r8)}); lệnh $100 trả khoảng ${fwUsd(w.day)} mỗi ngày nếu mức này giữ nguyên">💸 ${w.side} trả ${fwP(w.r)}/${w.h} giờ</em>`;
}
function fwNote(g) {
  const w = fwSide(g); if (!w) return '';
  return `<div class="${w.vh ? 'badbox' : 'warnbox'} fwnote">💸 <b>Phe ${w.side}, phía của tín hiệu này, đang trả funding ${fwP(w.r)} mỗi ${w.h} giờ</b> (${w.h !== 8 ? `quy về 8 giờ: ${fwP(w.r8)}, ` : ''}gấp ${w.times} lần mức thường 0.010% mỗi 8 giờ${w.vh ? ', mức rất cao' : ''}). Nếu mức này giữ nguyên, lệnh có giá trị $100 trả khoảng ${fwUsd(w.day)} mỗi ngày${w.next ? `; lần thu tới lúc ${fwHm(w.next)}` : ''}. Phí tính trên giá trị lệnh (tiền ký quỹ nhân đòn bẩy) và chỉ bị trừ khi còn giữ lệnh đúng lúc thu. Dòng này không làm đổi điểm hay màu đèn của tín hiệu.</div>`;
}
function fwParts() {
  const R = FWC.r; if (!R) return { R, L: [], S: [] };
  const L = R.list.filter(x => x.r8 >= FW.HI - 1e-12).sort((a, b) => b.r8 - a.r8 || (a.b < b.b ? -1 : 1));
  const S = R.list.filter(x => x.r8 <= -FW.HI + 1e-12).sort((a, b) => a.r8 - b.r8 || (a.b < b.b ? -1 : 1));
  return { R, L, S };
}
function fwVh(x) { return Math.abs(x.r8) >= FW.VHI - 1e-12; }
function fwHead() {
  if (!D.live) return 'Cần dữ liệu thật từ Binance';
  const { R, L, S } = fwParts();
  if (!R) return FWC.st === 'busy' ? 'Đang tải từ Binance…' : FWC.err ? `Chưa tải được (${esc(FWC.err)})` : 'Phe nào đang trả, mỗi mấy giờ, tốn bao nhiêu · đang chờ dữ liệu';
  const n = L.length + S.length, vh = L.concat(S).filter(fwVh).length;
  return `${n ? `<b>${n} mã</b> phí cao (từ ±0.1% mỗi 8 giờ)` : 'Chưa mã nào phí cao (từ ±0.1% mỗi 8 giờ)'}${vh ? `, <b class="dn">${vh} mã rất cao</b>` : ''} · số lúc ${fwHm(R.at)}${FWC.err ? ' · lần làm mới gần nhất chưa được' : ''}`;
}
function fwTable(list, key) {
  const all = FWC.all[key], rows = all ? list : list.slice(0, FW.SHOW);
  return `<div class="t4wrap"><table class="fwtab"><thead><tr><th>Mã</th><th class="t4r">Mỗi lần thu</th><th class="t4r">Quy về 8 giờ</th><th class="t4r">Lệnh $100 trả mỗi ngày</th><th class="t4r">Lần thu tới</th></tr></thead><tbody>${rows.map(x => {
    const vh = fwVh(x);
    return `<tr class="${vh ? 'vh' : ''}" data-fw="${esc(x.b)}"><td><b>${esc(x.b)}</b>${vh ? '<span class="t4sub fwvh">rất cao</span>' : ''}</td><td class="t4r">${fwS(x.r)}<span class="t4sub">mỗi ${x.h} giờ</span></td><td class="t4r"><b>${fwS(x.r8)}</b></td><td class="t4r">${fwUsd(Math.abs(x.r8) * 300)}</td><td class="t4r">${x.next ? fwHm(x.next) : '—'}</td></tr>`;
  }).join('')}</tbody></table></div>` + (list.length > FW.SHOW ? `<button type="button" class="sm ghost upMore" data-fwall="${key}">${all ? 'Thu gọn' : `Xem đủ ${list.length} mã`}</button>` : '');
}
function fwInner() {
  if (!D.live) return '<p class="mute">Bảng này cần dữ liệu thật từ Binance (app đang dùng dữ liệu giả lập).</p>';
  const left = pdStopLeft(), { R, L, S } = fwParts();
  const stopMsg = left > 0 ? `<p class="warn">Binance đang giới hạn số lượt gọi. App sẽ thử lại sau khoảng ${Math.max(1, Math.ceil(left / 60000))} phút.</p>` : '';
  const intro = '<p>Funding là phí mà phe Long và phe Short trả cho nhau trên Binance Futures (sàn không thu khoản này). <b>Funding dương: phe Long trả</b> cho phe Short. <b>Funding âm: phe Short trả</b> cho phe Long. Mức thường gặp là 0.010% mỗi 8 giờ.</p>'
    + '<p>Bảng liệt kê các hợp đồng USDT có funding quy về 8 giờ từ ±0.100% (gấp 10 lần mức thường) trở lên. Từ ±0.500% mỗi 8 giờ ghi là <b class="dn">rất cao</b>. Quy tắc 26/12 (bảng 📐) chặt hơn với phe phải trả: bỏ Short khi funding 8 giờ dưới −0.100%, bỏ Long khi trên +0.100%.</p>';
  if (!R) return intro + (FWC.st === 'busy' ? '<p class="mute">Đang tải funding toàn sàn từ Binance…</p>' : FWC.err ? `<p class="dn">Chưa tải được số liệu (${esc(FWC.err)}).</p>` : '') + stopMsg;
  const cnt = {}; for (const x of R.list) cnt[x.h] = (cnt[x.h] || 0) + 1;
  const hs = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || a - b);
  const cyc = R.fiOk ? `<p>Không phải mã nào cũng thu mỗi 8 giờ: lúc này ${hs.map(h => `${cnt[h]} mã thu mỗi ${h} giờ`).join(', ')}. App lấy chu kỳ thu của từng mã từ Binance rồi quy về 8 giờ để so cho đúng.</p>`
    : '<p class="warn">Chưa tải được chu kỳ thu của từng mã, nên app tạm coi mọi mã thu mỗi 8 giờ. Với mã thu mỗi 4 giờ hoặc 1 giờ, số quy về 8 giờ lúc này thấp hơn thực tế.</p>';
  const grp = (list, key, h, none) => { const vh = list.filter(fwVh).length; return `<h4 class="fwh" data-fwg="${key}">${h} <span class="mute">· ${list.length} mã${vh ? `, ${vh} mã rất cao` : ''}</span></h4>` + (list.length ? fwTable(list, key) : `<p class="small mute">${none}</p>`); };
  const busy = FWC.st === 'busy' ? ' · đang làm mới…' : '', lastErr = FWC.err ? ` · lần làm mới gần nhất chưa được (${esc(FWC.err)})` : '';
  return `${intro}${cyc}
    ${grp(L, 'L', 'Phe Long đang trả (funding dương)', 'Lúc này không mã nào có funding dương từ 0.100% mỗi 8 giờ.')}
    ${grp(S, 'S', 'Phe Short đang trả (funding âm)', 'Lúc này không mã nào có funding âm từ -0.100% mỗi 8 giờ.')}
    ${stopMsg}
    <p class="small">Cột “Lệnh $100 trả mỗi ngày”: nếu mức funding giữ nguyên cả ngày, lệnh có giá trị $100 ở phe đang trả sẽ trả khoảng số này. Phí tính trên giá trị lệnh, không phải tiền ký quỹ: ký quỹ $60 với đòn bẩy 8x là lệnh $480, trả gấp 4.8 lần số trong cột. Phí chỉ bị trừ khi còn giữ lệnh đúng lúc thu (cột “Lần thu tới”), và mức funding đổi theo từng kỳ.</p>
    <p class="small mute">Funding cao nghĩa là một phe đang đông hơn hẳn và chấp nhận trả phí để giữ lệnh. Bảng chỉ để xem: app không chọn lệnh và không đổi tín hiệu, điểm hay màu đèn vì bảng này. Trên bảng tín hiệu, mã LONG hoặc SHORT mà phe đó đang trả từ 0.100% mỗi 8 giờ có nhãn 💸.</p>
    <p class="small mute rlsrc">Nguồn: Binance Futures (premiumIndex, fundingInfo), ${R.list.length} hợp đồng USDT, số lúc ${pdT(R.at)}${busy}${lastErr}; tự làm mới mỗi 5 phút khi app đang mở. Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.</p>`;
}
function fwPaint() {
  const b = $('fwBox'), o = $('fwOut'), h = $('fwHead'); if (!b) return;
  const hh = fwHead(); if (h && hh !== FWC.head) { FWC.head = hh; h.innerHTML = hh; }
  if (o && b.open) { const x = fwInner(); if (x !== FWC.html) { FWC.html = x; o.innerHTML = x; } }
}
// Nhãn 💸 trên bảng tín hiệu: chỉ vẽ lại bảng khi danh sách mã funding cao hoặc số ghi trên nhãn đổi
function fwSync() {
  const R = FWC.r, k = R ? R.list.filter(x => Math.abs(x.r8) >= FW.HI - 1e-12).map(x => `${x.sym}${x.r < 0 ? '-' : '+'}${fwP(x.r)}/${x.h}${fwVh(x) ? '!' : ''}`).sort().join(',') : '';
  if (k !== FWC.key) { FWC.key = k; if (view === 'ideas') renderIdeas(); }
}
async function fwLoad() {
  const c = FWC;
  if (!D.live || c.st === 'busy' || pdStopLeft() > 0) return fwPaint();
  c.st = 'busy'; c.tryAt = Date.now(); fwPaint();
  const F = FW.FAPI, get = async u => { try { return await Q.getJSON(u, 15000); } catch (e) { if (/HTTP (418|429)/.test(e && e.message)) e.limit = true; throw e; } };
  try {
    const now = Date.now();
    if (!c.fi || now - c.fiAt > 36e5) {
      try { const fi = await get(`${F}/fapi/v1/fundingInfo`), m = {}; for (const x of Array.isArray(fi) ? fi : []) if (x && x.symbol && +x.fundingIntervalHours > 0) m[x.symbol] = +x.fundingIntervalHours; c.fi = m; c.fiAt = now; }
      catch (e) { if (e && e.limit) throw e; }   // lỗi khác: giữ bản cũ; chưa có bản nào thì tạm coi 8 giờ và ghi rõ trong bảng
    }
    const pi = await get(`${F}/fapi/v1/premiumIndex`), list = [], m = {};
    for (const x of Array.isArray(pi) ? pi : []) {
      if (!x || typeof x.symbol !== 'string' || !/^[A-Z0-9]+USDT$/.test(x.symbol) || x.lastFundingRate === '' || x.lastFundingRate == null) continue;   // chỉ hợp đồng vĩnh cửu USDT
      const r = +x.lastFundingRate; if (!isFinite(r)) continue;
      const h = (c.fi && c.fi[x.symbol]) || 8, o = { sym: x.symbol, b: x.symbol.slice(0, -4), r, h, r8: r * 8 / h, next: +x.nextFundingTime || 0 };
      list.push(o); m[x.symbol] = o;
    }
    if (!list.length) throw new Error('Binance không trả số funding');
    c.r = { at: now, list, m, fiOk: !!c.fi }; c.err = null;
  } catch (e) {
    if (e && e.limit) try { localStorage.setItem('qo.upstop.v1', String(Date.now())); } catch {}
    c.err = e && e.limit ? 'Binance báo giới hạn số lượt gọi' : String((e && e.message) || e).slice(0, 60);
  }
  c.st = 'idle'; fwPaint(); fwSync();
}
function fwDue() { return !FWC.tryAt || Date.now() - FWC.tryAt >= (FWC.r ? FW.EVERY : FW.RETRY) - 2000; }
setInterval(() => {   // mỗi 5 giây: làm mới số mỗi 5 phút khi app ở phía trước (chưa có số nào thì thử lại sau 1 phút)
  if (!$('fwBox')) return;
  if (D.live && !document.hidden && FWC.st !== 'busy' && pdStopLeft() <= 0 && fwDue()) fwLoad(); else fwPaint();
}, 5000);
if ($('fwBox')) { $('fwBox').open = !!S.fwOpen;
$('fwBox').addEventListener('toggle', () => {
  const o = $('fwBox').open; if (!!S.fwOpen !== o) { S.fwOpen = o; save(); }
  if (o) { FWC.html = ''; fwPaint(); if (D.live && FWC.st !== 'busy' && pdStopLeft() <= 0 && fwDue()) fwLoad(); }
}); }
if ($('fwOut')) $('fwOut').addEventListener('click', e => { const b = e.target.closest('[data-fwall]'); if (!b) return; const k = b.dataset.fwall; FWC.all[k] = !FWC.all[k]; FWC.html = ''; fwPaint(); });
fwPaint();
/* ---------- Bản 21.39: R-1425 Short hạng 4–6 + cổng 72h ≤ +15% (chỉ để xem, không đặt lệnh) ---------- */
// Xếp hạng rolling 2h cần nến 5 phút của vũ trụ đạt lọc (khối lượng 24h từ $2M, đòn bẩy tối đa từ 5x, MMR bậc 1 tới 2,5%).
// Giá hiện tại lấy từ nến 5 phút mới nhất lúc quét (kể cả nến đang chạy), cùng timestamp cho 1h/2h/4h/72h. Ticker 24h chỉ dùng khối lượng.
// Lợi suất 72h chỉ gọi thêm cho 3 mã hạng 4–6.
const R1425C = { st: 'idle', r: null, err: null, tryAt: 0, done: 0, total: 0, html: '', head: '' };
const R1425_HEAD0 = 'Mở bảng để đo rolling 2h và lợi suất 72h từ Binance';
try { const c = JSON.parse(localStorage.getItem('qo.r1425.v1') || 'null'); if (c && c.v === 1 && c.sel && c.t > Date.now() - 864e5) R1425C.r = c; } catch {}
const r1425Get = async u => { try { return await Q.getJSON(u, 12000); } catch (e) { if (/HTTP (418|429)/.test(e && e.message)) e.limit = true; throw e; } };
function r1425Publish(snap) {
  try { window.QO_R1425 = snap; } catch {}
  const el = $('r1425Json'); if (el) el.textContent = JSON.stringify(snap);
}
function r1425Snap(R) {
  const sel = R && R.sel;
  return {
    v: 1, version: '21.39', strategy: 'rolling2h_rank4to6_short_r1425',
    at: R ? R.t : Date.now(), live: !!D.live, maxCoinRet72hPct: Q.R1425.MAX_RET72H, liveBotRet72hGatePct: Q.R1425.LIVE_RET72H,
    liveBotUses: '+10% 72h gate', noBackfill: true,
    ranks: sel ? sel.ranks.map(x => ({ rank: x.rank, sym: x.sym || null, id: x.id || null, price: x.p, priceAt: x.at, r2h: x.r2h, r1h: x.r1h, r4h: x.r4h, ret72hPct: x.ret72h, ok: !!x.ok, reasons: x.reasons || [], reasonVi: x.reasonVi || [] })) : [],
    qualified: sel ? sel.qualified.map(x => ({ rank: x.rank, sym: x.sym, id: x.id, price: x.p, priceAt: x.at, r2h: x.r2h, ret72hPct: x.ret72h })) : [],
    nGainers: sel ? sel.nGainers : 0, note: 'warning/display only; Quantum Oracle never places orders; live bot still uses +10% 72h gate'
  };
}
function r1425Head() {
  if (!D.live) return 'Cần dữ liệu thật từ Binance';
  const R = R1425C.r, prog = R1425C.total ? `${R1425C.done}/${R1425C.total} mã` : 'danh sách mã';
  if (!R) return R1425C.st === 'busy' ? `Đang đo ${prog}…` : R1425C.err ? `Chưa tải được (${esc(R1425C.err)})` : R1425_HEAD0;
  if (Date.now() - R.t > 10 * 60e3) return `<b class="warn">số cũ</b> lúc ${r25Hm(R.t)} · ${($('r1425Box') || {}).open ? (R1425C.st === 'busy' ? 'đang đo lại…' : 'sắp đo lại') : 'mở bảng để đo lại'}`;
  const q = (R.sel.qualified || []).map(x => `${esc(x.id)} 72h ${pctM(x.ret72h)}`);
  return `${q.length ? q.join(' · ') : 'chưa mã nào khớp cổng 72h ≤ +15%'} · số lúc ${r25Hm(R.t)}${R1425C.st === 'busy' ? ` · đang đo lại ${prog}…` : ''}`;
}
function r1425Research() {
  const m = (k, p) => {
    const x = { LIVE_R1425_72h: { '24h': [37, 14.78, 1.04, 0.0], '3d': [83, 333.7, 1.57, 1.2], '7d': [176, 1158.77, 2.08, 1.7], older: [1029, 8396.62, 2.58, 2.1] },
      R1425_no72h: { '24h': [39, -47.2, 0.88, 2.6], '3d': [94, 391.62, 1.62, 2.1], '7d': [197, 1111.53, 1.81, 2.5], older: [1249, 9070.6, 2.21, 2.5] },
      ret72h_le15: { '24h': [42, 95.72, 1.28, 0.0], '3d': [97, 537.64, 1.92, 1.0], '7d': [193, 1463.37, 2.37, 1.6], older: [1114, 7734.51, 2.1, 2.6] } }[k][p];
    const net = (x[1] >= 0 ? '+' : '−') + '$' + Math.abs(x[1]).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `<td>${x[0]}</td><td class="${x[1] >= 0 ? 'up' : 'dn'}">${net}</td><td>${x[2].toFixed(2)}</td><td>${x[3].toFixed(1)}%</td>`;
  };
  const row = (name, k) => `<tr><td>${name}</td>${m(k, '24h')}${m(k, '3d')}${m(k, '7d')}${m(k, 'older')}</tr>`;
  return `<div class="r1425note small">
    <p style="margin:0 0 6px"><b>Nghiên cứu điểm cao nhất trên dữ liệu gần đây</b> (điểm 508,54; dữ liệu tới 29/12/2026 10:55 UTC+7). Cách nới cổng 72h lên +15% hơn quy tắc live +10% khoảng +$203,94 trong 3 ngày và +$304,60 trong 7 ngày (6 ngày tốt hơn, 1 ngày kém hơn). <b>Trên lịch sử cũ hơn 7 ngày gần nhất, cách này kém cổng +10%</b> (lãi ròng +$7.734,51 so với +$8.396,62). <b>Lệnh bot live vẫn dùng cổng 72h ≤ +10%.</b> App chỉ hiện tín hiệu để đối chiếu, không đặt lệnh.</p>
    <div class="rlscroll"><table class="r1425tab"><thead><tr><th>Cách</th><th colspan="4">24 giờ (lệnh / ròng / PF / SL)</th><th colspan="4">3 ngày</th><th colspan="4">7 ngày</th><th colspan="4">Cũ hơn 7 ngày</th></tr>
    <tr><th></th><th>n</th><th>ròng</th><th>PF</th><th>SL</th><th>n</th><th>ròng</th><th>PF</th><th>SL</th><th>n</th><th>ròng</th><th>PF</th><th>SL</th><th>n</th><th>ròng</th><th>PF</th><th>SL</th></tr></thead>
    <tbody>
      ${row('R-1425 + 72h ≤ +15% (điểm cao nhất)', 'ret72h_le15')}
      ${row('Live hiện tại: 72h ≤ +10%', 'LIVE_R1425_72h')}
      ${row('R-1425 gốc, không cổng 72h', 'R1425_no72h')}
    </tbody></table></div>
  </div>`;
}
function r1425Inner() {
  const intro = `<p>SHORT hạng <b>#4, #5, #6</b> của mã tăng rolling 2h từ <b>+2,0%</b>, đo lùi từ lúc quét. Bỏ mã đang top 3 tăng rolling 4h hoặc 1h. Không lấy bù hạng #7. Sau khi chọn hạng 4–6, chỉ giữ mã có lợi suất 72h hữu hạn và <b>≤ +15%</b>. Thiếu dữ liệu 72h thì loại. Vũ trụ: USDT-M perpetual, khối lượng 24h từ $2 triệu, đòn bẩy tối đa từ 5x, MMR bậc 1 tới 2,5%; bỏ BTWUSDT, 龙虾USDT, FRAXUSDT.</p>
    <p class="small">SL: Stop Market theo giá Mark, đóng toàn bộ vị thế (cờ closePosition, không dùng khối lượng cố định). Giá SL = min(giá lỗ $240 khi tính đủ 4 bậc kể cả bậc chưa khớp, giá thanh lý × 0,998), tính lại sau mỗi lần nhồi khớp. Isolated 5x, khoảng $480 mỗi bậc. App không đặt lệnh.</p>`;
  if (!D.live) return intro + '<p class="mute">Bảng này cần dữ liệu thật từ Binance Futures (app đang dùng dữ liệu giả lập).</p>' + r1425Research();
  const R = R1425C.r, left = pdStopLeft();
  const stopMsg = left > 0 ? `<p class="warn">Binance đang giới hạn số lượt gọi. App sẽ thử lại sau khoảng ${Math.max(1, Math.ceil(left / 60000))} phút.</p>` : '';
  const prog = R1425C.st === 'busy' ? `<p class="mute">Đang đo ${R1425C.total ? `${R1425C.done}/${R1425C.total} mã` : 'danh sách mã'} từ Binance… lợi suất 72h chỉ tải cho hạng 4–6.</p>` : '';
  if (!R) return intro + prog + (R1425C.err && R1425C.st !== 'busy' ? `<p class="dn">Chưa tải được số liệu (${esc(R1425C.err)}).</p>` : '') + stopMsg + r1425Research();
  const sel = R.sel, stale = Date.now() - R.t > 10 * 60e3 ? `<p class="warn">⚠ Số đo lúc ${r25Hm(R.t)}, đã cũ hơn 10 phút. App tự đo lại khi bảng đang mở.</p>` : '';
  const row = x => {
    if (x.missingRank) return `<div class="r1425no" data-r1425-rank="${x.rank}" data-r1425-ok="0"><b>Hạng #${x.rank}</b> · chưa có mã (không lấy bù hạng #7)</div>`;
    const ret = isFinite(x.ret72h) ? pctM(x.ret72h) : 'thiếu số';
    const why = x.ok ? '<span class="rltag">Khớp R-1425 + 72h ≤ +15%</span>' : `<span class="dn">Loại: ${esc((x.reasonVi || []).join('; '))}</span>`;
    return `<div class="${x.ok ? 'r1425ok' : 'r1425no'}" data-r1425-rank="${x.rank}" data-r1425-sym="${esc(x.sym)}" data-r1425-ok="${x.ok ? '1' : '0'}" data-r1425-ret72h="${isFinite(x.ret72h) ? x.ret72h.toFixed(4) : ''}" data-r1425-why="${esc((x.reasons || []).join(','))}">
      <p class="rlh"><b>#${x.rank} ${esc(x.id)}</b> · rolling 2h <b class="up">${pctM(x.r2h)}</b> · 72h <b>${ret}</b> ${why}</p>
      ${x.id && typeof peBadge === 'function' ? peBadge(x.id, false, x.p) : ''}
    </div>`;
  };
  const qn = (sel.qualified || []).length;
  return `${intro}${prog}${stale}
    <p class="rlst">${qn ? `${qn} mã đang khớp cổng Quantum 72h ≤ +15%` : 'Hiện chưa mã hạng 4–6 nào qua cổng 72h ≤ +15%'}</p>
    ${sel.ranks.map(row).join('')}
    <p class="small mute">Đã xếp ${R.n} mã đạt lọc; ${sel.nGainers} mã tăng rolling 2h từ +2%. Giá hiện tại = giá đóng nến 5 phút mới nhất lúc quét, kể cả nến đang chạy. 1h/2h/4h/72h đo lùi từ timestamp của giá đó. 72h lấy nến 5 phút có giờ đóng gần nhất với timestamp − 72 giờ; lệch quá 7,5 phút thì thiếu số. Chỉ gọi nến 72h cho hạng 4–6. Số lúc ${pdT(R.t)}.${R1425C.err ? ` Lần đo gần nhất chưa đủ (${esc(R1425C.err)}).` : ''}</p>
    ${stopMsg}${r1425Research()}
    <p class="small mute">Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro. App không đặt lệnh.</p>`;
}
function r1425Paint() {
  const b = $('r1425Box'), o = $('r1425Out'), h = $('r1425Head'); if (!b) return;
  const hh = r1425Head(); if (h && hh !== R1425C.head) { R1425C.head = hh; h.innerHTML = hh; }
  if (o && b.open) { const x = r1425Inner(); if (x !== R1425C.html) { R1425C.html = x; o.innerHTML = x; } }
  r1425Publish(r1425Snap(R1425C.r));
}
async function r1425Scan() {
  const c = R1425C;
  if (!D.live || c.st === 'busy' || pdStopLeft() > 0) return r1425Paint();
  c.st = 'busy'; c.tryAt = Date.now(); c.done = 0; c.total = 0; r1425Paint();
  const F = 'https://fapi.binance.com';
  try {
    const now = Date.now();
    const [syms, tk, pi, fiRaw] = await Promise.all([
      Q.t4Syms(),
      r1425Get(`${F}/fapi/v1/ticker/24hr`),
      r1425Get(`${F}/fapi/v1/premiumIndex`),
      r1425Get(`${F}/fapi/v1/fundingInfo`).catch(e => { if (e && e.limit) throw e; return []; })
    ]);
    const tick = {};
    for (const t of Array.isArray(tk) ? tk : []) if (t && t.symbol) tick[t.symbol] = { qv: +t.quoteVolume };
    const P = new Map(), FI = {};
    for (const x of Array.isArray(pi) ? pi : []) if (x && x.symbol) P.set(x.symbol, x.lastFundingRate === '' || x.lastFundingRate == null ? NaN : +x.lastFundingRate);
    for (const x of Array.isArray(fiRaw) ? fiRaw : []) if (x && x.symbol && +x.fundingIntervalHours > 0) FI[x.symbol] = +x.fundingIntervalHours;
    const uni = [];
    for (const sym of syms) {
      const t = tick[sym], v = levOf(sym);
      if (!Q.r1425UniOk(sym, t && t.qv, v)) continue;
      const r = P.has(sym) ? P.get(sym) : NaN, fh = FI[sym] || 8;
      uni.push({ sym, id: sym.slice(0, -4), p: NaN, at: NaN, q24: t.qv, lev: v.lev, mmr: v.mmr, r, fh, f8: isFinite(r) ? r * 8 / fh : NaN });
    }
    c.total = uni.length; r1425Paint();
    let k = 0, lim = null, bad = 0;
    const one = async x => {
      try {
        const kl = await r1425Get(`${F}/fapi/v1/klines?symbol=${encodeURIComponent(x.sym)}&interval=5m&limit=${Q.R1425.KLINE_LIM}`);
        Object.assign(x, Q.r1425Moves(kl, Date.now()));
      } catch (e) { if (e && e.limit) lim = e; else { bad++; x.r1h = x.r2h = x.r4h = NaN; } }
      c.done++; if (c.done % 40 === 0) r1425Paint();
    };
    const work = async () => { while (k < uni.length && !lim) await one(uni[k++]); };
    await Promise.all(Array.from({ length: 6 }, work));
    if (lim) throw lim;
    const pre = Q.r1425Select(uni);
    for (const x of pre.ranks) {
      if (x.missingRank || !x.sym) continue;
      const row = uni.find(u => u.sym === x.sym); if (!row || !(row.at > 0)) { if (row) { row.close72 = NaN; row.ret72h = NaN; } continue; }
      try {
        const target = row.at - Q.R1425.H72, pad = 15 * 60e3;
        const kl = await r1425Get(`${F}/fapi/v1/klines?symbol=${encodeURIComponent(x.sym)}&interval=5m&startTime=${Math.floor(target - pad)}&endTime=${Math.ceil(target + pad)}&limit=8`);
        row.close72 = Q.r1425Close72(kl, row.at);
        row.ret72h = Q.r1425Ret72h(row.p, row.close72);
      } catch (e) { if (e && e.limit) throw e; row.close72 = NaN; row.ret72h = NaN; }
    }
    const sel = Q.r1425Select(uni);
    c.r = { v: 1, t: now, n: uni.length, bad, sel }; c.err = null;
    try { localStorage.setItem('qo.r1425.v1', JSON.stringify(c.r)); } catch {}
  } catch (e) {
    const limit = !!(e && e.limit) || /HTTP (418|429)/.test(String(e && e.message));
    if (limit) try { localStorage.setItem('qo.upstop.v1', String(Date.now())); } catch {}
    c.err = limit ? 'Binance báo giới hạn số lượt gọi' : String((e && e.message) || e).slice(0, 80);
  }
  c.st = 'idle'; c.html = ''; r1425Paint();
}
const r1425Due = () => (!R1425C.r || Date.now() - R1425C.r.t >= 5 * 60e3) && (!R1425C.tryAt || Date.now() - R1425C.tryAt >= 60e3);
function r1425Tick() {
  const b = $('r1425Box'); if (!b) return;
  if (b.open && D.live && !document.hidden && pdStopLeft() <= 0 && R1425C.st !== 'busy' && r1425Due()) return r1425Scan();
  r1425Paint();
}
/* ---------- Bản 21.35: nhãn Bộ lọc an toàn trước khi vào lệnh (chỉ cảnh báo, không chặn tín hiệu) ---------- */
// Vòng 4 (26/12/2026): chưa dùng làm điều kiện bỏ lệnh. BTC ATR 1h và lợi suất 4h lấy từ cùng 100 nến 1 giờ đã đóng, một lần mỗi chu kỳ, dùng chung mọi mã.
// volSurge4h dùng nến 4h đã tải cho ATR (giữ qv và giờ mở) và qv ticker 24h, không gọi Binance thêm.
// advDistVwap24 dùng weightedAvgPrice ticker 24h đã tải, không gọi Binance thêm.
// Taker 5m chỉ gọi cho tín hiệu LONG/SHORT đang hiện, mã trong ô 📐 và mã đang mở chi tiết. Lỗi API: "chưa có số liệu", không làm gãy bảng.
const PE = { EVERY: 5 * 60e3, POOL: 4, CAP: 80, st: 'idle', tryAt: 0, at: 0, btcAtr1h: NaN, btcRet4h: NaN, tick: {}, taker: {}, atr4h: {}, k4h: {}, err: null, key: '' };
const peFin = v => v != null && isFinite(v);
const peSym = id => { const b = Q.perpOf(id); return b ? b + 'USDT' : (D.tick[id]?.fut || Q.FUT_ONLY.has(id) ? id + 'USDT' : null); };
function peRep24(id) {
  const now = Date.now(), cut = now - 864e5; let n = 0;
  for (const e of S.journal || []) {
    if (!e || e.coin !== id) continue;
    const t = e.at || e.t || (e.date ? Date.parse(e.date + 'T12:00:00') : 0);
    if (t && now - t < 864e5 && t <= now) n++;
    else if (!t && e.date === today()) n++;
  }
  for (const p of (S.paper && S.paper.list) || []) if (p && p.id === id && p.filledAt && p.filledAt >= cut) n++;
  return n;
}
function peAtr4hLocal(id, sym) {
  if (peFin(PE.atr4h[sym])) return PE.atr4h[sym];
  const t = D.analysis[id]?.tfs?.['4h'];
  if (t && t.A && t.c && t.c.length) { const a = t.A[t.A.length - 1], c = t.c[t.c.length - 1]; if (a > 0 && c > 0) return a / c * 100; }
  const k = D.candles[id + '4h'];
  if (k && k.length >= 15) return Q.atrPct(k);
  return NaN;
}
function peRange(id, sym, px) {
  const f = PE.tick[sym], t = D.tick[id];
  const price = px > 0 ? px : (f && f.price > 0 ? f.price : (t && t.price > 0 ? t.price : priceOfSafe(id)));
  const hi = f && f.hi > 0 ? f.hi : t && t.hi > 0 ? t.hi : NaN, lo = f && f.lo > 0 ? f.lo : t && t.lo > 0 ? t.lo : NaN;
  return Q.rangePos24(price, lo, hi);
}
const priceOfSafe = id => { try { return price(id); } catch { return NaN; } };
function peK4hHasQv(k) {
  if (!k || k.length < 2) return false;
  const a = k[k.length - 1], b = k[k.length - 2];
  return !!(a && b && peFin(+a.t) && peFin(a.qv) && peFin(b.qv));
}
function peK4hOf(id, sym) {
  const stored = PE.k4h && PE.k4h[sym];
  if (peK4hHasQv(stored)) return stored;
  const local = D.candles[id + '4h'];
  if (peK4hHasQv(local)) return local;
  return stored || local || null;
}
function peQv24(id, sym) {
  const f = PE.tick[sym], t = D.tick[id];
  if (f && f.qv > 0 && isFinite(f.qv)) return f.qv;
  if (t && t.qv > 0 && isFinite(t.qv)) return t.qv;
  return NaN;
}
function pePrice24(id, sym, px) {
  const f = PE.tick[sym], t = D.tick[id];
  return px > 0 ? px : (f && f.price > 0 ? f.price : (t && t.price > 0 ? t.price : priceOfSafe(id)));
}
function peVwap24(id, sym) {
  const f = PE.tick[sym], t = D.tick[id];
  if (f && f.vwap > 0 && isFinite(f.vwap)) return f.vwap;
  if (t && t.vwap > 0 && isFinite(t.vwap)) return t.vwap;
  return NaN;
}
function peMetrics(id, L, px) {
  const sym = peSym(id), live = D.live;
  const btcAtr1h = live ? PE.btcAtr1h : NaN;
  const btcRet = live ? PE.btcRet4h : NaN;
  const btcAdv = Q.btcAdvRet4h(btcRet, L);
  const mean = live && sym && peFin(PE.taker[sym]) ? PE.taker[sym] : NaN;
  const adv = Q.advTaker(mean, L);
  const rangePos = live ? peRange(id, sym, px) : NaN;
  const atr4h = live ? peAtr4hLocal(id, sym) : NaN;
  const volSurge = live ? Q.volSurge4h(peK4hOf(id, sym), peQv24(id, sym)) : NaN;
  const advDist = live ? Q.advDistVwap24(pePrice24(id, sym, px), peVwap24(id, sym), L) : NaN;
  const rep24 = peRep24(id);
  return Q.peEval({ id, sym, side: L ? 'long' : 'short', L: !!L, btcAtr1h, btcRet4h: btcRet, btcAdvRet4h: btcAdv, takerMean: mean, advTaker: adv, rangePos, atr4h, volSurge4h: volSurge, advDistVwap24: advDist, rep24, live });
}
const peWord = s => s === 'ok' ? 'ĐẠT' : s === 'warn' ? 'CẢNH BÁO RỦI RO' : 'chưa có số liệu';
const peNum = (v, d = 4) => peFin(v) ? (+v).toFixed(d) : '';
function peAttrs(m) {
  return `data-pe="1" data-pe-id="${esc(m.id)}" data-pe-side="${m.side}" data-pe-primary="${m.primary}" data-pe-stable="${m.stable}" data-pe-taker="${peNum(m.advTaker)}" data-pe-btc-atr="${peNum(m.btcAtr1h)}" data-pe-btc-ret4h="${peNum(m.btcRet4h)}" data-pe-btc-adv-ret4h="${peNum(m.btcAdvRet4h)}" data-pe-vol-surge4h="${peNum(m.volSurge4h)}" data-pe-adv-dist-vwap24="${peNum(m.advDistVwap24)}" data-pe-range="${peNum(m.rangePos)}" data-pe-atr4h="${peNum(m.atr4h)}" data-pe-rep24="${m.rep24}" data-pe-atr-high="${m.atrHigh === true ? '1' : m.atrHigh === false ? '0' : ''}"`;
}
function peBadge(id, L, px) {
  if (!id) return '';
  const m = peMetrics(id, L, px), cls = m.primary === 'ok' ? 'pe-ok' : m.primary === 'warn' ? 'pe-warn' : 'pe-na';
  const st = m.stable === 'ok' ? 'ổn định ĐẠT' : m.stable === 'warn' ? 'ổn định cảnh báo' : 'ổn định chưa có số liệu';
  const extra = [];
  if (m.atrHigh) extra.push('Biến động 4h cao');
  if (m.repWarn) extra.push(`nhật ký máy này đã vào ${m.rep24} lần / 24h`);
  extra.push('không vào lại lần 3+/24h');
  const tip = !D.live ? 'Cần dữ liệu thật từ Binance Futures.'
    : `Chính: ${peWord(m.primary)} (ATR 1h BTC ${peFin(m.btcAtr1h) ? m.btcAtr1h.toFixed(4) + '%' : 'chưa có số liệu'}, cần tới ${Q.PE_RULE.BTC_ATR}%; taker ngược chiều ${peFin(m.advTaker) ? m.advTaker.toFixed(4) : 'chưa có số liệu'}, cần từ ${Q.PE_RULE.TAKER}; lợi suất 4h BTC ngược chiều ${peFin(m.btcAdvRet4h) ? m.btcAdvRet4h.toFixed(4) + '%' : 'chưa có số liệu'}, cần từ ${Q.PE_RULE.BTC_RET4H}%; khối lượng 4h nội suy ${peFin(m.volSurge4h) ? m.volSurge4h.toFixed(4) : 'chưa có số liệu'}, cần từ ${Q.PE_RULE.VOL_SURGE}; khoảng cách VWAP 24h ngược chiều ${peFin(m.advDistVwap24) ? m.advDistVwap24.toFixed(2) + '%' : 'chưa có số liệu'}, cần từ −1.58%). Ổn định: ${peWord(m.stable)} (vị trí 24h ${peFin(m.rangePos) ? m.rangePos.toFixed(4) : 'chưa có số liệu'}, cần từ ${Q.PE_RULE.RANGE}). ATR 4h ${peFin(m.atr4h) ? m.atr4h.toFixed(4) + '%' : 'chưa có số liệu'}. Chỉ cảnh báo, không chặn lệnh.`;
  return `<span class="peb ${cls}" ${peAttrs(m)} title="${esc(tip)}"><b>An toàn: ${peWord(m.primary)}</b> · ${st}${extra.length ? ' · ' + extra.join(' · ') : ''}</span>`;
}
function peRow(g) {
  if (!g) return '';
  return `<span class="c-pe">${peBadge(g.id, g.L, g.price)}${tipB('pe')}</span>`;
}
function peBox(g) {
  if (!g) return '';
  const m = peMetrics(g.id, g.L, g.price);
  const row = (k, v, need) => `<div><span class="k">${k}</span> <b>${v}</b>${need ? ` <span class="mute">${need}</span>` : ''}</div>`;
  return `<div class="pebox ${m.primary === 'ok' ? 'okbox' : m.primary === 'warn' ? 'warnbox' : 'capbox'}" ${peAttrs(m)}>
    <p style="margin:0"><b>Bộ lọc an toàn trước khi vào lệnh</b> · phía ${g.L ? 'LONG' : 'SHORT'} · <b>${peWord(m.primary)}</b> ${tipB('pe')}</p>
    <div class="pem">
      ${row('Nhãn chính', peWord(m.primary), 'ĐẠT khi ATR 1h BTC ≤ 1.2732%, taker ngược chiều ≥ 0.8512, lợi suất 4h BTC ngược chiều ≥ −0.826%, khối lượng 4h nội suy ≥ 0.5922 và khoảng cách VWAP 24h ngược chiều ≥ −1.58%')}
      ${row('Nhãn ổn định', peWord(m.stable), 'ĐẠT khi vị trí 24h ≥ 0.2925 và ATR 1h BTC ≤ 1.2732%')}
      ${row('Taker 1h ngược chiều', peFin(m.advTaker) ? m.advTaker.toFixed(4) : 'chưa có số liệu', g.L ? 'Long dùng 1 / tỷ lệ mua bán' : 'Short dùng tỷ lệ mua bán')}
      ${row('ATR 1h BTC', peFin(m.btcAtr1h) ? m.btcAtr1h.toFixed(4) + '%' : 'chưa có số liệu', 'dùng chung mọi mã')}
      ${row('Lợi suất 4h BTC ngược chiều', peFin(m.btcAdvRet4h) ? m.btcAdvRet4h.toFixed(4) + '%' : 'chưa có số liệu', g.L ? 'Long dùng − lợi suất 4h BTC' : 'Short dùng lợi suất 4h BTC')}
      ${row('Khối lượng 4h nội suy', peFin(m.volSurge4h) ? m.volSurge4h.toFixed(4) : 'chưa có số liệu', 'nến 4h đang chạy + phần còn lại của nến trước, chia khối lượng 24h / 6')}
      ${row('Khoảng cách VWAP 24h ngược chiều', peFin(m.advDistVwap24) ? m.advDistVwap24.toFixed(2) + '%' : 'chưa có số liệu', g.L ? 'Long dùng − khoảng cách giá so với VWAP 24h' : 'Short dùng khoảng cách giá so với VWAP 24h')}
      ${row('Vị trí giá 24h', peFin(m.rangePos) ? m.rangePos.toFixed(4) : 'chưa có số liệu', '(giá − thấp 24h) / (cao 24h − thấp 24h)')}
      ${row('ATR 4h', peFin(m.atr4h) ? m.atr4h.toFixed(4) + '%' : 'chưa có số liệu', m.atrHigh ? 'Biến động 4h cao (> 5.0683%)' : 'cảnh báo khi > 5.0683%')}
      ${row('Vào lại 24h (nhật ký máy này)', String(m.rep24), 'bot tự đếm từ nhật ký lệnh; không vào lại lần thứ 3 trở lên')}
    </div>
    <p class="small mute" style="margin:6px 0 0">Chỉ cảnh báo để đối chiếu trước khi đặt lệnh. App không ẩn tín hiệu và không đổi bộ lọc đòn bẩy tối đa từ 8x, MMR bậc 1 tới 2.5%, funding bất lợi, khối lượng 24h hay nghỉ 4h. ${D.live ? (PE.at ? `Số lúc ${new Date(PE.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.` : 'Đang lấy số từ Binance Futures…') : 'Cần dữ liệu thật từ Binance.'}${PE.err ? ` Lần lấy gần nhất chưa đủ (${esc(PE.err)}).` : ''}</p>
  </div>`;
}
function peNeed() {
  const ids = new Set();
  try {
    const all = Object.keys(D.analysis).map(signalOf).filter(Boolean);
    for (const g of all) if (g.level >= 1) ids.add(g.id);
    if (expId) ids.add(expId);
  } catch {}
  const R = RL.r;
  if (R && R.w) for (const k of Object.keys(R.w)) for (const side of ['up', 'dn']) for (const x of R.w[k][side] || []) if (x && x.id) ids.add(x.id);
  if (RLC.r && RLC.r.rows) for (const x of RLC.r.rows) if (x && x.id && x.side) ids.add(x.id);
  if (R1425C.r && R1425C.r.sel) for (const x of R1425C.r.sel.ranks || []) if (x && x.id) ids.add(x.id);
  return [...ids];
}
function pePublish() {
  const byId = {};
  for (const id of peNeed()) {
    const L = (signalOf(id) || {}).L;
    byId[id] = { long: peMetrics(id, true), short: peMetrics(id, false), signal: L == null ? null : peMetrics(id, L) };
  }
  const snap = { v: 1, at: PE.at || Date.now(), live: !!D.live, btcAtr1h: peFin(PE.btcAtr1h) ? PE.btcAtr1h : null, btcRet4h: peFin(PE.btcRet4h) ? PE.btcRet4h : null, rule: Q.PE_RULE, note: 'warning only, never a hard skip', byId };
  try { window.QO_PE = snap; } catch {}
  const el = $('peJson'); if (el) el.textContent = JSON.stringify(snap);
}
function peSync() {
  pePublish();
  const k = `${PE.at}|${peFin(PE.btcAtr1h) ? PE.btcAtr1h.toFixed(4) : ''}|${peFin(PE.btcRet4h) ? PE.btcRet4h.toFixed(4) : ''}|${Object.keys(PE.taker).length}|${Object.keys(PE.k4h).length}|${PE.err || ''}`;
  if (k !== PE.key) { PE.key = k; if (view === 'ideas') renderIdeas(); RLC.html = ''; rlPaint(); }
}
let peAgain = false;
async function peLoad() {
  if ($('qlBoard')) return;
  if (!D.live || pdStopLeft() > 0) return peSync();
  if (PE.st === 'busy') { peAgain = true; return; }
  PE.st = 'busy'; PE.tryAt = Date.now();
  const get = async u => { try { return await Q.getJSON(u, 12000); } catch (e) { if (/HTTP (418|429)/.test(e && e.message)) e.limit = true; throw e; } };
  const F = 'https://fapi.binance.com';
  try {
    try {
      const k = Q.peKlines(await get(`${F}/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=${Q.PE_RULE.BTC_LIM}`));
      PE.btcAtr1h = Q.atrPct(k);
      PE.btcRet4h = Q.btcRet4h(k);
    } catch (e) { if (e && e.limit) throw e; PE.btcAtr1h = NaN; PE.btcRet4h = NaN; }
    try {
      const d = await get(`${F}/fapi/v1/ticker/24hr`), m = {};
      for (const t of Array.isArray(d) ? d : []) if (t && t.symbol) m[t.symbol] = { price: +t.lastPrice, hi: +t.highPrice, lo: +t.lowPrice, qv: +t.quoteVolume, vwap: +t.weightedAvgPrice };
      if (Object.keys(m).length) PE.tick = m;
    } catch (e) { if (e && e.limit) throw e; }
    const need = peNeed(), todo = [];
    for (const id of need) {
      const sym = peSym(id); if (!sym) continue;
      const takerStale = !peFin(PE.taker[sym]) || Date.now() - (PE.takerAt && PE.takerAt[sym] || 0) > PE.EVERY;
      const needK4 = !peFin(peAtr4hLocal(id, sym)) || !peK4hHasQv(peK4hOf(id, sym));
      if (takerStale || needK4) todo.push({ id, sym, takerStale, needK4 });
    }
    PE.takerAt = PE.takerAt || {};
    let i = 0, lim = null, n = 0;
    const one = async () => {
      while (i < todo.length && n < PE.CAP && !lim) {
        const x = todo[i++]; n++;
        if (x.takerStale) {
          try {
            const rows = await get(`${F}/futures/data/takerlongshortRatio?symbol=${encodeURIComponent(x.sym)}&period=5m&limit=${Q.PE_RULE.TAKER_N}`);
            const m = Q.takerMean(rows); if (peFin(m)) { PE.taker[x.sym] = m; PE.takerAt[x.sym] = Date.now(); }
          } catch (e) { if (e && e.limit) lim = e; }
        }
        if (x.needK4) {
          try {
            const k4 = Q.peKlines(await get(`${F}/fapi/v1/klines?symbol=${encodeURIComponent(x.sym)}&interval=4h&limit=${Q.PE_RULE.K4_LIM}`));
            PE.k4h[x.sym] = k4;
            const a = Q.atrPct(k4); if (peFin(a)) PE.atr4h[x.sym] = a;
          } catch (e) { if (e && e.limit) lim = e; }
        }
      }
    };
    await Promise.all(Array.from({ length: PE.POOL }, one));
    if (lim) throw lim;
    PE.at = Date.now(); PE.err = null;
  } catch (e) {
    if (e && e.limit) try { localStorage.setItem('qo.upstop.v1', String(Date.now())); } catch {}
    PE.err = e && e.limit ? 'Binance báo giới hạn số lượt gọi' : String((e && e.message) || e).slice(0, 60);
  }
  PE.st = 'idle'; peSync();
  if (peAgain) { peAgain = false; return peLoad(); }
}
const peMissing = () => peNeed().some(id => { const s = peSym(id); return s && (!peFin(PE.taker[s]) || Date.now() - ((PE.takerAt && PE.takerAt[s]) || 0) > PE.EVERY || !peK4hHasQv(peK4hOf(id, s))); });
const peDue = () => peMissing() || !PE.tryAt || Date.now() - PE.tryAt >= (PE.at ? PE.EVERY : 20e3) - 1000;
setInterval(() => { if (D.live && !document.hidden && PE.st !== 'busy' && pdStopLeft() <= 0 && peDue()) peLoad(); else pePublish(); }, 5000);
setInterval(r1425Tick, 5000);
if ($('r1425Box')) {
  $('r1425Box').open = !!S.r1425Open;
  $('r1425Box').addEventListener('toggle', () => {
    const o = $('r1425Box').open; if (!!S.r1425Open !== o) { S.r1425Open = o; save(); }
    if (o) { R1425C.html = ''; r1425Tick(); }
  });
}
r1425Paint();
skinApply();   // bản 21.26: khớp giao diện với lựa chọn đã lưu
renderT4();
t4Tick();   // bản 21.10: bắt đầu ngay khi mở app; danh sách lần trước đã hiện ở dòng trên
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
go(); load(); schedule();
}
