/* Quantum Oracle — lõi: dữ liệu, chỉ báo, động cơ xác suất, backtest.
   Không phụ thuộc DOM, chạy được cả trong trình duyệt lẫn Node (để kiểm thử). */
(function (root) {
'use strict';

const COINS = [
  { id: 'BTC', cg: 'bitcoin', sym: 'BTCUSDT', name: 'Bitcoin', base: 96000 },
  { id: 'ETH', cg: 'ethereum', sym: 'ETHUSDT', name: 'Ethereum', base: 3400 },
  { id: 'SOL', cg: 'solana', sym: 'SOLUSDT', name: 'Solana', base: 190 },
  { id: 'BNB', cg: 'binancecoin', sym: 'BNBUSDT', name: 'BNB', base: 690 },
  { id: 'XRP', cg: 'ripple', sym: 'XRPUSDT', name: 'XRP', base: 2.3 },
  { id: 'DOGE', cg: 'dogecoin', sym: 'DOGEUSDT', name: 'Dogecoin', base: 0.32 },
  { id: 'ADA', cg: 'cardano', sym: 'ADAUSDT', name: 'Cardano', base: 0.9 },
  { id: 'AVAX', cg: 'avalanche-2', sym: 'AVAXUSDT', name: 'Avalanche', base: 38 },
  { id: 'LINK', cg: 'chainlink', sym: 'LINKUSDT', name: 'Chainlink', base: 23 }
];
// Giá tham chiếu cho dữ liệu giả lập của các mã ngoài danh sách mặc định
const SIM_EXTRA = { TRX: 0.25, TON: 5.5, SUI: 4.2, DOT: 7, LTC: 105, BCH: 450, NEAR: 5.5, APT: 9.5, UNI: 14, PEPE: 0.000019, SHIB: 0.000022, ARB: 0.75, OP: 1.9,
  FIL: 5, ATOM: 6.5, INJ: 22, ETC: 27, ICP: 10, HBAR: 0.28, AAVE: 330, WIF: 2.1, SEI: 0.45, TIA: 5.5, RENDER: 7, FET: 1.3, ENA: 1.0, ORDI: 30, JUP: 0.9,
  WLD: 2.3, STX: 1.6, ALGO: 0.4, VET: 0.045, SAND: 0.6, GALA: 0.035, IMX: 1.3, LDO: 1.8, CRV: 0.95, DYDX: 1.4, FLOKI: 0.0002, BONK: 0.00003 };
const STABLE = new Set(['USDC', 'FDUSD', 'TUSD', 'USDP', 'DAI', 'EUR', 'AEUR', 'USDE', 'BUSD', 'XUSD', 'USD1', 'EURI', 'WBTC', 'WBETH', 'BFUSD', 'RLUSD', 'U', 'USDS', 'RWUSD', 'KGST']);
// Cổ phiếu token hóa (bStocks: mã cổ phiếu + "B", ví dụ NVDAB = Nvidia) trên Binance Spot, rà soát ngày 22/12/2026.
// App không theo dõi cổ phiếu. Mã bStocks mới được nhận ra thêm khi chạy (xem isStockId).
const BSTOCKS = new Set(('MUB CRCLB NVDAB SNDKB TSLAB SPCXB AMDB EWYB INTCB MSTRB LITEB METAB MSFTB PLTRB QQQB CBRSB COINB DRAMB GLWB GOOGLB NBISB QCOMB SOXLB SPYB WDCB SKHYB AAOIB ARMB AVGOB BABAB ' +
  'HOODB IBMB MRVLB NOKB TSMB RKLBB AXTIB CRWVB INTWB KORUB MUUB MVLLB ORCLB SNXXB TQQQB AAPLB AMATB AMZNB BEB DELLB FLNCB GSB PYPLB SMHB SOXSB ASMLB ASTSB BMNRB COHRB CRDOB IRENB NFLXB SMCIB ' +
  'USARB ALABB GMEB DJTB CRWDB MRNAB SQQQB CRMB HIMSB BNCB GPROB RDDTB AGPUB AMCB CYPHB ADBEB FWDIB HPEB PDDB SHAZB WENB ZMB SECZB LLYB JPMB MDBB PENGB UVXYB BOTB KSTRB TMFB VSTB BRKBB APPB BSPB ' +
  'GEVB SKDDB SKUUB EWJB EWTB EWZB EWZSB IWMB MELIB NUB ANTB ARTYB FRHCB IBITB IGVB SOXXB TTWOB TENCENTB MINIMAXB ZHIPUB XIAOMIB ZHONGJIB COSTB BYDB GIGADEVB POPMARTB QNTB STXB USDEB BBB').split(' '));
// Cặp Spot USDT mà Binance đã ngừng giao dịch (rà soát 22/12/2026): chỉ dùng để giải thích khi người dùng tìm mã
const DEAD = new Set(('EOS ICX NULS WAVES OMG MITH MATIC FTM GTO COS COCOS TOMO PERL DENT MFT KEY DOCK WAN FUN BEAM REN NKN CTXC TROY VITE DREP TCT WRX BTS LTO AION STPT WTC DATA ARDR MDT STMX REP LRC PNT ' +
  'GBP SXP MKR STORJ AUD BAL BLZ IRIS KMD SRM ANT OCEAN WNXM YFII FIO WING NBS OXT HNT FLM ORN UTK ALPHA AKRO HARD DNT UNFI XEM REEF BTCST TRU FIRO BADGER FIS OM POND DEGO LINA PERP AUTO BTG MIR FORTH ' +
  'BAKE BURGER POLS MDX ATA TORN ERN KLAY BOND MLN CLV TVK FARM ALPACA QUICK MBOX FOR GHST TRIBE ELF POLY IDEX VIDT SYS DF FRONT CVP BETA CHESS DAR BNX KP3R VGX PLA PYR RNDR ALCX MC FXS VOXEL HIGH OOKI ' +
  'LOKA SCRT ACA ANC NBT KDA BSW BIFI MULTI MOB REI GAL EPX LEVER STG NEBL HFT PHB HOOK HIFI PROS AGIX VIB AMB BETH UFT LOOM OAX RDNT AERGO AST SNT COMBO CREAM GFT NTRN PIVX VIC VANRY NFP PDA OMNI TON ' +
  'SLF PNUT ACX VELODROME D EPIC A2Z').split(' '));
const LEV_DEAD = new Set('BTCUP BTCDOWN ETHUP ETHDOWN ADAUP ADADOWN LINKUP LINKDOWN BNBUP BNBDOWN TRXUP TRXDOWN XRPUP XRPDOWN DOTUP DOTDOWN'.split(' '));
const RENAMED = { MATIC: 'POL', FTM: 'S', EOS: 'A', RNDR: 'RENDER', MKR: 'SKY', KLAY: 'KAIA', AGIX: 'FET', OCEAN: 'FET', GAL: 'G', TON: 'GRAM', FXS: 'FRAX', OM: 'MANTRA', MC: 'BEAMX' };
// Hợp đồng chỉ số trên Futures (BTCDOM = tỷ lệ thống trị của Bitcoin…), không phải coin. Được điền bởi fetchTickers.
const IDX = new Set();
// Mã chỉ có trên Binance Futures USDⓈ-M (hợp đồng vĩnh cửu), không có cặp Spot USDT. Được điền bởi fetchTickers.
const FUT_ONLY = new Set();
function makeCoin(id) {
  id = String(id).toUpperCase().replace(/USDT$/, '');
  const c = COINS.find(c => c.id === id) || { id, sym: id + 'USDT', name: id, base: SIM_EXTRA[id] || 1 };
  return FUT_ONLY.has(id) ? { ...c, fut: true } : c;
}
const TF = { '1h': 3600e3, '4h': 4 * 3600e3, '1d': 86400e3 };

/* ---------- Mạng ---------- */
async function getJSON(url, ms = 8000) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), ms);
  try {
    const r = await fetch(url, ctl ? { signal: ctl.signal } : {});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

/* ---------- Giả lập (dự phòng khi API lỗi) ---------- */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function seedOf(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// Nến giả lập: chuyển chế độ (tăng / phân phối / giảm / tích lũy) để có đỉnh, kháng cự thật sự.
function simCandles(coin, tf, n = 500, now = Date.now()) {
  const step = TF[tf];
  const end = Math.floor(now / step) * step;
  const r = rng(seedOf(coin.id + tf + Math.floor(now / 864e5)));
  const vol = { '1h': 0.006, '4h': 0.012, '1d': 0.03 }[tf] * (coin.id === 'BTC' ? 0.8 : coin.id === 'ETH' ? 1 : 1.35);
  let p = coin.base * (0.8 + r() * 0.2), regime = 0, left = 0;
  const drifts = [0.0012, -0.0002, -0.0012, 0.0001];
  const mr = rng(seedOf('mkt' + tf + Math.floor(now / 864e5))); // nhân tố thị trường chung → có tương quan
  const mk = []; for (let i = 0; i < n; i++) mk.push(gauss(mr));
  const beta = coin.id === 'BTC' ? 1 : 0.75;
  const tr = rng(seedOf(coin.id + tf + 'tb' + Math.floor(now / 864e5)));
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    if (left-- <= 0) { regime = Math.floor(r() * 4); left = 20 + Math.floor(r() * 60); }
    const o = p;
    const ret = drifts[regime] * (vol / 0.01) + vol * (beta * 0.7 * mk[n - 1 - i] + 0.6 * gauss(r)) * (regime === 3 ? 0.5 : 1);
    const c = Math.max(o * (1 + ret), 1e-8);
    const h = Math.max(o, c) * (1 + Math.abs(gauss(r)) * vol * 0.5);
    const l = Math.min(o, c) * (1 - Math.abs(gauss(r)) * vol * 0.5);
    const v = (1 + Math.abs(ret) / vol * 0.8 + r() * 0.5) * 1000 * (regime === 1 ? 1.4 : 1);
    const tb = v * Math.min(0.95, Math.max(0.05, 0.5 + 0.22 * Math.tanh(ret / vol) + 0.06 * gauss(tr)));
    out.push({ t: end - i * step, o, h, l, c, v, tb });
    p = c;
  }
  // đưa giá cuối về gần giá tham chiếu
  const k = coin.base / out[out.length - 1].c;
  out.forEach(x => { x.o *= k; x.h *= k; x.l *= k; x.c *= k; });
  return out;
}

function simDerivs(coin, candles) {
  const r = rng(seedOf(coin.id + 'd' + Math.floor(Date.now() / 36e5)));
  const last = candles.slice(-48);
  const mom = last[last.length - 1].c / last[0].c - 1;
  const funding = [];
  for (let i = 0; i < 9; i++) funding.push(0.0001 + mom * 0.004 + gauss(r) * 0.00005);
  const oi = []; let o = 1e9 * (0.5 + r());
  for (let i = 0; i < 48; i++) { o *= 1 + mom / 48 * 1.5 + gauss(r) * 0.004; oi.push(o); }
  const ls = []; for (let i = 0; i < 48; i++) ls.push(1.2 + mom * 4 + gauss(r) * 0.08);
  return { funding, oi, ls, sim: true };
}

/* ---------- Nguồn dữ liệu thật ---------- */
// Toàn bộ mã USDT trên Binance: mọi cặp Spot, cộng các hợp đồng vĩnh cửu chỉ có trên Futures USDⓈ-M
const FAPI = 'https://fapi.binance.com';
const FUT_ALIAS = { LUNA2: 'LUNA', RAYSOL: 'RAY', DODOX: 'DODO' };   // tên trên Futures khác tên trên Spot
let futInfo = { t: 0, coins: null, idx: new Set(), tradfi: {}, pending: new Set(), delist: {}, onboard: {} };
// Hợp đồng vĩnh cửu USDT đang giao dịch: coin và chỉ số (BTCDOM, ALL). Cổ phiếu, hàng hóa, ngoại tệ (TradFi) bị loại
// nhưng được ghi lại để giải thích khi tìm kiếm. Lưu 6 giờ.
async function futCoins() {
  if (futInfo.coins && Date.now() - futInfo.t < 6 * 3600e3) return futInfo.coins;
  const ex = await getJSON(`${FAPI}/fapi/v1/exchangeInfo`, 20000);
  const coins = new Set(), idx = new Set(), tradfi = {}, pending = new Set(), delist = {}, onboard = {};
  for (const x of ex.symbols) {
    const ut = x.underlyingType || 'COIN';
    if (/EQUITY|PREMARKET/.test(ut)) tradfi[x.baseAsset] = 'stock';
    else if (ut === 'COMMODITY' || ut === 'FX') tradfi[x.baseAsset] = tradfi[x.baseAsset] || ut.toLowerCase();
    if (x.quoteAsset !== 'USDT' || x.contractType !== 'PERPETUAL') continue;
    const id = x.symbol.slice(0, -4);
    if (x.status === 'PENDING_TRADING') { pending.add(id); continue; }
    if (x.status !== 'TRADING') continue;
    if (+x.deliveryDate > 0 && +x.deliveryDate < 4e12) delist[id] = +x.deliveryDate;   // hợp đồng thường có ngày giao năm 2100
    if (+x.onboardDate > 0) onboard[x.symbol] = +x.onboardDate;   // giờ niêm yết, để đánh dấu mã mới trong danh sách tăng giá
    if (ut === 'COIN') coins.add(x.symbol);
    else if (ut === 'INDEX') { coins.add(x.symbol); idx.add(id); }
  }
  futInfo = { t: Date.now(), coins, idx, tradfi, pending, delist, onboard };
  return coins;
}
const tickRow = (t, fut) => ({ id: t.symbol.slice(0, -4), sym: t.symbol, price: +t.lastPrice, ch24: +t.priceChangePercent, qv: +t.quoteVolume, fut, hi: +t.highPrice, lo: +t.lowPrice, vwap: +t.weightedAvgPrice });
// Cặp đã ngừng giao dịch vẫn trả về số liệu 24 giờ cũ: bỏ những cặp không cập nhật quá 2 ngày
const FRESH = 2 * 864e5;
const traded = t => t.symbol.endsWith('USDT') && +t.count > 0 && +t.quoteVolume > 0 && !(t.closeTime && Date.now() - t.closeTime > FRESH);
// Cổ phiếu token hóa: có trong danh sách rà soát, hoặc tên = mã cổ phiếu đang có trên Futures TradFi + "B"
// (không áp dụng khi tên đó cũng là một hợp đồng coin, để không bỏ nhầm coin thật)
function isStockId(id) {
  if (BSTOCKS.has(id)) return true;
  return id.length > 2 && id.endsWith('B') && futInfo.tradfi[id.slice(0, -1)] === 'stock' && !(futInfo.coins && futInfo.coins.has(id + 'USDT'));
}
async function fetchTickers() {
  const futP = Promise.all([futCoins(), getJSON(`${FAPI}/fapi/v1/ticker/24hr`, 15000)]).catch(() => null);
  // chỉ lấy cặp đang giao dịch; máy chủ nào không hiểu tham số thì lấy tất cả rồi lọc theo thời gian cập nhật
  const urls = [...SPOT_HOSTS.map(h => `${h}/api/v3/ticker/24hr?symbolStatus=TRADING`), ...SPOT_HOSTS.map(h => `${h}/api/v3/ticker/24hr`)];
  let spot = null, err;
  for (const u of urls) { try { spot = await getJSON(u, 15000); break; } catch (e) { err = e; } }
  if (!spot) throw err || new Error('no tickers');
  const fut = await futP;
  const rows = spot.filter(traded).map(t => tickRow(t, false)).filter(t => t.id && !STABLE.has(t.id) && !isStockId(t.id));
  const have = new Set(rows.map(t => t.id));
  // token đòn bẩy cũ (BTCUP, ETHDOWN…): chỉ bỏ khi phần gốc là mã có thật, để không bỏ nhầm JUP, SYRUP
  const list = rows.filter(t => { const m = t.id.match(/^(.{2,})(UP|DOWN|BULL|BEAR)$/); return !(m && have.has(m[1])); });
  if (fut) {
    const [coins, ft] = fut;
    FUT_ONLY.clear(); IDX.clear();
    for (const t of ft) {
      if (!coins.has(t.symbol) || !traded(t)) continue;
      const x = tickRow(t, true), m = x.id.match(/^(?:1000000|100000|10000|1000|1M)(.+)$/), base = FUT_ALIAS[x.id] || (m && m[1]);
      if (STABLE.has(x.id) || have.has(x.id) || (base && have.has(base))) continue;
      if (futInfo.idx.has(x.id)) { x.idx = true; IDX.add(x.id); }
      FUT_ONLY.add(x.id); have.add(x.id); list.push(x);
    }
  }
  return list.sort((a, b) => b.qv - a.qv);
}
/* ---------- Top 5 nến 4h (bản 21.7): % tăng từ giá mở của nến 4h đang chạy ---------- */
// Hợp đồng vĩnh cửu USDT đang giao dịch trên Binance Futures, loại COIN (không chỉ số, không TradFi), bỏ stablecoin.
// Giá mở nến 4h của mỗi mã chỉ tải một lần cho mỗi nến (một lượt gọi mỗi mã); 5 phút một lần chỉ tải giá mọi mã (một lượt gọi).
const T4_MS = 4 * 3600e3, T4_EVERY = 5 * 60e3, T4_N = 5;
const t4Open = (now = Date.now()) => Math.floor(now / T4_MS) * T4_MS;
async function t4Syms() {
  const coins = await futCoins();
  return [...coins].filter(s => { const id = s.slice(0, -4); return !futInfo.idx.has(id) && !STABLE.has(id); }).sort();
}
// have: giá mở đã có của cùng nến (không tải lại). Dừng hẳn khi Binance trả 418/429 (giới hạn lượt gọi).
async function t4Opens(syms, open, have = {}, o = {}) {
  const opens = {}, bad = [];
  for (const s of syms) if (have[s] > 0) opens[s] = have[s];
  const todo = syms.filter(s => !(opens[s] > 0));
  let i = 0, stop = null, done = syms.length - todo.length;
  const worker = async () => {
    while (i < todo.length && !stop) {
      const s = todo[i++];
      try {
        const d = await getJSON(`${FAPI}/fapi/v1/klines?symbol=${encodeURIComponent(s)}&interval=4h&limit=1`, 10000);
        const k = Array.isArray(d) ? d[d.length - 1] : null;
        if (k && +k[0] === open && +k[1] > 0) opens[s] = +k[1]; else bad.push(s);   // nến cũ: mã ngừng khớp lệnh hoặc nến vừa đổi
      } catch (e) { if (/HTTP (418|429)/.test(e.message)) stop = e; else bad.push(s); }
      done++; if (o.onProgress) o.onProgress(done, syms.length);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(o.conc || 6, todo.length)) }, worker));
  return { opens, bad, stop };
}
async function t4Prices() {
  const d = await getJSON(`${FAPI}/fapi/v1/ticker/price`, 15000);
  const m = {};
  for (const x of Array.isArray(d) ? d : []) if (x && x.symbol && +x.price > 0) m[x.symbol] = +x.price;
  return m;
}
function t4Rank(prices, opens, syms = Object.keys(opens), n = T4_N) {
  const rows = [];
  for (const s of syms) { const o = opens[s], p = prices[s]; if (o > 0 && p > 0) rows.push({ sym: s, id: s.slice(0, -4), open: o, price: p, pct: (p / o - 1) * 100 }); }
  rows.sort((a, b) => b.pct - a.pct || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
  return { top: rows.slice(0, n), n: rows.length };
}
/* ---------- Coin tăng từ 5% trong nến đang chạy (bản 21.9, thay bảng Top 5 nến 4h) ---------- */
// 8 khung: 4h, 6h, 12h, 1 ngày, 3 ngày, 1 tháng, 2 tháng, 3 tháng. % = giá hiện tại / giá mở của nến đang chạy − 1, ngưỡng từ 5%.
// Cách tính giống bản tin mỗi giờ (quantum-oracle-research/top4h/up5-browser.js): giá mở 4h, 6h, 12h, 1 ngày lấy từ nến 1 giờ
// (một lượt gọi mỗi mã); nến 3 ngày của Binance mở vào ngày khác nhau tùy mã nên đọc nến 3 ngày gốc của từng mã; Binance không có
// nến 2 tháng, 3 tháng nên ghép từ nến tháng theo lịch (tháng 1–2, 3–4, …, 11–12; quý 1–3, 4–6, …), giờ UTC. Mã niêm yết sau lúc
// nến mở hơn 1 giờ được đánh dấu * (% tính từ giá đầu tiên). Giá mở chỉ tải lại khi nến đổi; lượt gọi cách nhau ít nhất 100 ms.
const UP_MIN = 5, UP_GAP = 150, UP_H = 3600e3;   // UP_GAP: các lượt gọi cách nhau ít nhất 150 ms (≤ 400 trọng số mỗi phút, chừa phần lớn giới hạn 2.400 cho bina và app khác cùng mạng)
const UP_TF = ['4h', '6h', '12h', '1d', '3d', '1M', '2M', '3M'];
const UP_NAME = { '4h': '4h', '6h': '6h', '12h': '12h', '1d': '1 ngày', '3d': '3 ngày', '1M': '1 tháng', '2M': '2 tháng', '3M': '3 tháng' };
const UP_GRP = { a: ['4h', '6h', '12h', '1d'], b: ['3d'], c: ['1M', '2M', '3M'] };   // a: nến 1 giờ, b: nến 3 ngày, c: nến tháng
function upOpenT(tf, now = Date.now()) {   // giờ mở của nến đang chạy (3 ngày: tùy mã nên trả null)
  const d = new Date(now), y = d.getUTCFullYear(), m = d.getUTCMonth(), fl = h => Math.floor(now / (h * UP_H)) * h * UP_H;
  return tf === '4h' ? fl(4) : tf === '6h' ? fl(6) : tf === '12h' ? fl(12) : tf === '1d' ? fl(24)
    : tf === '1M' ? Date.UTC(y, m, 1) : tf === '2M' ? Date.UTC(y, m - m % 2, 1) : tf === '3M' ? Date.UTC(y, m - m % 3, 1) : null;
}
function upCloseT(tf, open) {
  const d = new Date(open), y = d.getUTCFullYear(), m = d.getUTCMonth(), h = { '4h': 4, '6h': 6, '12h': 12, '1d': 24, '3d': 72 }[tf];
  return h ? open + h * UP_H : tf === '1M' ? Date.UTC(y, m + 1, 1) : tf === '2M' ? Date.UTC(y, m + 2, 1) : tf === '3M' ? Date.UTC(y, m + 3, 1) : null;
}
// Bộ nhớ giá mở: c[khung] = { t: giờ mở nến đang chạy, o: { mã: giá mở }, s: { mã: 1 nếu niêm yết sau lúc nến mở } };
// riêng 3 ngày: o[mã] = [giờ mở, giá mở]. c.x: mã vừa lỗi hoặc ngừng khớp lệnh, tạm bỏ qua 30 phút. Nến đã đổi thì bỏ giá mở cũ.
function upPrune(c, now = Date.now()) {
  c = c && typeof c === 'object' ? c : {};
  for (const tf of UP_TF) {
    if (tf === '3d') {
      const x = c[tf] && c[tf].o ? c[tf] : (c[tf] = { o: {}, s: {} }); x.s = x.s || {};
      for (const k of Object.keys(x.o)) { const v = x.o[k]; if (!Array.isArray(v) || !(now < upCloseT('3d', v[0]))) { delete x.o[k]; delete x.s[k]; } }
      continue;
    }
    const t = upOpenT(tf, now);
    if (!c[tf] || c[tf].t !== t || !c[tf].o) c[tf] = { t, o: {}, s: {} };
    c[tf].s = c[tf].s || {};
  }
  c.x = c.x || {};
  for (const k of Object.keys(c.x)) if (!(c.x[k] > now)) delete c.x[k];
  return c;
}
const upHas = (c, tf, s) => (tf === '3d' ? (c[tf].o[s] || [])[1] : c[tf].o[s]) > 0;
function upNeed(c, syms, now = Date.now()) {   // mã còn thiếu giá mở theo từng nhóm lượt gọi
  const skip = s => c.x && c.x[s] > now, miss = g => syms.filter(s => !skip(s) && UP_GRP[g].some(tf => !upHas(c, tf, s)));
  return { a: miss('a'), b: miss('b'), c: miss('c') };
}
function upMark(c, bad, now = Date.now()) { c.x = c.x || {}; for (const s of bad || []) c.x[s] = now + 30 * 60e3; return c; }
// Tải giá mở cho một nhóm. Dừng hẳn khi Binance trả 418/429 (giới hạn lượt gọi); lỗi khác chỉ bỏ mã đó.
async function upOpens(g, syms, c, o = {}) {
  const now = o.now || Date.now(), gap = o.gap ?? UP_GAP, ob = futInfo.onboard || {}, bad = [];
  let i = 0, stop = null, done = 0, next = 0;
  const pace = async () => { const t = Date.now(), w = Math.max(0, next - t); next = Math.max(t, next) + gap; if (w) await new Promise(r => setTimeout(r, w)); };
  const put = (tf, s, k, open) => {   // k: nến đầu tiên mở từ lúc nến cần tìm mở trở đi
    if (!k || !(+k[1] > 0)) return;
    if (tf === '3d') { open = +k[0]; c[tf].o[s] = [open, +k[1]]; } else c[tf].o[s] = +k[1];
    if (ob[s] > open + UP_H) c[tf].s[s] = 1; else delete c[tf].s[s];
  };
  const worker = async () => {
    while (i < syms.length && !stop) {
      const s = syms[i++], q = `${FAPI}/fapi/v1/klines?symbol=${encodeURIComponent(s)}&interval=`;
      try {
        await pace();
        if (g === 'a') {
          const d = await getJSON(q + '1h&limit=25', 10000);
          if (!Array.isArray(d) || !d.length || +d[d.length - 1][0] < now - 2 * UP_H) bad.push(s);   // nến cũ: mã ngừng khớp lệnh
          else for (const tf of UP_GRP.a) put(tf, s, d.find(k => +k[0] >= c[tf].t), c[tf].t);
        } else if (g === 'b') {
          const d = await getJSON(q + '3d&limit=1', 10000), k = Array.isArray(d) ? d[d.length - 1] : null;
          if (k && now < upCloseT('3d', +k[0]) && +k[1] > 0) put('3d', s, k); else bad.push(s);
        } else {
          const d = await getJSON(q + '1M&limit=3', 10000);
          if (!Array.isArray(d) || !d.length) bad.push(s);
          else for (const tf of UP_GRP.c) put(tf, s, d.find(k => +k[0] >= c[tf].t), c[tf].t);
        }
      } catch (e) { if (/HTTP (418|429)/.test(e.message)) stop = e; else bad.push(s); }
      done++; if (o.onProgress) o.onProgress(done, syms.length);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(o.conc || 4, syms.length)) }, worker));
  return { bad, stop };
}
// Danh sách từng khung: mã tăng từ min% trở lên, % giảm dần; kèm mã tăng nhiều nhất (cả khi dưới ngưỡng) và số mã có đủ số liệu.
// Mã đang tạm bỏ qua (ngừng khớp lệnh hoặc vừa lỗi) không vào khung nào, giống bản tin mỗi giờ.
function upList(prices, c, syms, min = UP_MIN, now = Date.now()) {
  const out = {}, skip = s => c && c.x && c.x[s] > now;
  for (const tf of UP_TF) {
    const x = c && c[tf], rows = [], down = []; let n = 0, best = null, worst = null;   // bản 21.11: thêm danh sách giảm từ 5%
    if (x && x.o) for (const s of syms) {
      if (skip(s)) continue;
      const v = x.o[s], op = tf === '3d' ? (Array.isArray(v) ? v[1] : 0) : v, p = prices[s];
      if (!(op > 0) || !(p > 0)) continue;
      n++;
      const r = { sym: s, id: s.slice(0, -4), open: op, price: p, pct: (p / op - 1) * 100, star: !!(x.s && x.s[s]) };
      if (tf === '3d') r.t = v[0];
      if (!best || r.pct > best.pct) best = r;
      if (!worst || r.pct < worst.pct) worst = r;
      if (r.pct >= min) rows.push(r);
      else if (r.pct <= -min) down.push(r);
    }
    rows.sort((a, b) => b.pct - a.pct || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
    down.sort((a, b) => a.pct - b.pct || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));   // giảm nhiều nhất trước
    out[tf] = { rows, n, best, t: tf === '3d' ? null : x ? x.t : null, down, worst };
  }
  return out;
}
/* ---------- Bản 21.10 (sửa ở bản 21.14): giá mở nến qua luồng kline trực tiếp của Binance Futures ---------- */
// Luồng <mã>@kline_<khung> (đường /market của fstream) chỉ gửi nến đang chạy (giờ mở k.t, giá mở k.o) khi mã có lệnh khớp, tối đa 4 lần mỗi giây.
// Đo trên giá thật 24/12/2026 10:23 (máy Mac, 514 mã × 6 khung, 16 kết nối 200 luồng): 13% giá mở đến trong 1,2 giây, 48% trong 10 giây,
// 79% trong 25 giây; 103 mã không có tin nào trong 25 giây. Bản 21.10 đóng kết nối 1,2 giây sau tin đầu tiên nên chỉ nhận khoảng 1/5.
// Bản 21.14: mỗi kết nối tối đa UP_WS_N luồng và địa chỉ dài tối đa UP_WS_URL ký tự (đã thử thật 3.672 ký tự), tối đa UP_WS_PAR kết nối
// cùng lúc. Luồng nào đã có giá mở thì hủy đăng ký (một tin mỗi 250 ms, Binance cho 10 tin mỗi giây). Đủ hết thì đóng; không thì đóng khi
// UP_WS_LINGER ms không có giá mở mới, và chậm nhất UP_WS_WAIT ms; cả hai tính từ lúc nối xong, vì trình duyệt bắt tay lần lượt từng kết nối tới
// cùng máy chủ (đo 16 kết nối: trung vị 1,7 giây mới nối xong). Chưa nối xong sau UP_WS_WAIT + UP_WS_HS ms thì bỏ. App nghe hai đợt UP_WS_STEPS (t4Run, ui.js).
// Không tốn trọng số REST (không đụng giới hạn lượt gọi của bina). Mã nào không có tin (ít giao dịch, ngừng khớp lệnh, mạng chặn WebSocket,
// tên mã có ký tự ngoài A–Z 0–9) thì upOpens (lượt gọi thường) tải tiếp như bản 21.9. Nến 2 tháng, 3 tháng: nếu kỳ bắt đầu từ tháng này
// thì bằng giá mở nến tháng; ngược lại vẫn cần nến tháng trước (lượt gọi, mỗi tháng một lần).
const UP_WS = 'wss://fstream.binance.com/market/stream', UP_WS_N = 200, UP_WS_URL = 3700, UP_WS_PAR = 20, UP_WS_WAIT = 10000, UP_WS_LINGER = 3000, UP_WS_HS = 8000;
const UP_WS_STEPS = Object.freeze([10000, 17000]);   // bản 21.14: đợt 1 khoảng 10 giây (đối chiếu rồi đăng), đợt 2 thêm khoảng 17 giây cho mã ít giao dịch
const UP_WS_TF = ['4h', '6h', '12h', '1d', '3d', '1M'];
const upWsOk = s => /^[A-Z0-9]+$/.test(s);
// Ghi giá mở vào bộ nhớ c (cùng dạng với upOpens). Trả { want, got, conns, fail, msgs, bytes, ms }: số luồng cần, số giá mở nhận được,
// số kết nối, số kết nối không nhận được tin nào, số tin và số ký tự đã nhận, thời gian chạy. o.onProgress(got, want): tối đa 2 lần mỗi giây.
async function upOpensWs(syms, c, o = {}) {
  const WS = o.WS !== undefined ? o.WS : typeof WebSocket === 'function' ? WebSocket : null;
  const now = o.now || Date.now(), ob = o.onboard || futInfo.onboard || {}, tfs = (o.tfs || UP_WS_TF).filter(tf => UP_WS_TF.includes(tf));
  const N = o.n || UP_WS_N, PAR = o.par || UP_WS_PAR, WAIT = o.wait ?? UP_WS_WAIT, LINGER = o.linger ?? UP_WS_LINGER, HS = o.hs ?? UP_WS_HS, MAXU = o.url || UP_WS_URL, t0 = Date.now();
  let lastP = 0;
  const prog = () => { if (o.onProgress && Date.now() - lastP >= 500) { lastP = Date.now(); o.onProgress(res.got, res.want); } };
  const res = { want: 0, got: 0, conns: 0, fail: 0, msgs: 0, bytes: 0, ms: 0 }, want = [];
  for (const tf of tfs) for (const s of syms) if (upWsOk(s) && !(c.x && c.x[s] > now) && !upHas(c, tf, s)) want.push(s.toLowerCase() + '@kline_' + tf);
  res.want = want.length;
  if (!WS || !want.length) return res;
  const star = (tf, s, t) => { if (ob[s] > t + UP_H) c[tf].s[s] = 1; else delete c[tf].s[s]; };
  const put = (tf, s, k) => {   // chỉ nhận nến đang chạy: đúng giờ mở của khung (3 ngày: nến chưa đóng)
    const t = +k.t, op = +k.o;
    if (!(op > 0) || !(t > 0)) return false;
    if (tf === '3d') { if (t > now || !(now < upCloseT('3d', t))) return false; c['3d'].o[s] = [t, op]; }
    else { if (t !== c[tf].t) return false; c[tf].o[s] = op; }
    star(tf, s, t);
    if (tf === '1M') for (const g of ['2M', '3M']) if (c[g] && c[g].t === t) { c[g].o[s] = op; star(g, s, t); }   // kỳ bắt đầu từ tháng này
    return true;
  };
  const batch = list => new Promise(done => {
    const left = new Set(list), drop = [];
    let ws = null, end = false, any = false, tW = null, tL = null, tU = null, id = 1;
    const fin = good => {
      if (end) return; end = true; clearTimeout(tW); clearTimeout(tL); clearInterval(tU);
      if (!good) res.fail++;
      if (ws) { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; try { ws.close(); } catch {} }
      done();
    };
    const idle = () => { clearTimeout(tL); tL = setTimeout(() => fin(any), LINGER); };   // bản 21.14: LINGER ms không có giá mở mới thì đóng
    try { ws = new WS(UP_WS + '?streams=' + list.join('/')); res.conns++; } catch { ws = null; fin(false); return; }
    tW = setTimeout(() => fin(any), WAIT + HS);   // chưa nối xong (trình duyệt còn bắt tay kết nối khác, hoặc mạng treo)
    ws.onopen = () => { clearTimeout(tW); tW = setTimeout(() => fin(any), WAIT); idle(); };   // giờ nghe tính từ lúc nối xong
    tU = setInterval(() => {   // hủy đăng ký các luồng đã có giá mở, mỗi tin tối đa 200 luồng
      if (!drop.length || ws.readyState !== 1) return;
      try { ws.send(JSON.stringify({ method: 'UNSUBSCRIBE', params: drop.splice(0, 200), id: id++ })); } catch {}
    }, 250);
    ws.onmessage = ev => {
      const raw = typeof ev.data === 'string' ? ev.data : '';
      res.msgs++; res.bytes += raw.length;
      let m; try { m = JSON.parse(raw); } catch { return; }
      const d = m && m.data, k = d && d.k;
      if (!k || !k.s || !k.i) return;   // trả lời đăng ký, hủy đăng ký
      const s = String(k.s).toUpperCase(), tf = String(k.i), st = s.toLowerCase() + '@kline_' + tf;
      if (!left.has(st)) return;
      any = true;
      if (!put(tf, s, k)) return;   // nến vừa đóng (đúng lúc đổi nến): chờ tin của nến mới
      left.delete(st); drop.push(st); res.got++; prog();
      if (!left.size) { fin(true); return; }
      idle();
    };
    ws.onerror = () => {};
    ws.onclose = () => fin(any);
  });
  const chunks = [], head = (UP_WS + '?streams=').length;   // bản 21.14: chia theo số luồng và độ dài địa chỉ
  let cur = [], len = head;
  for (const st of want) {
    if (cur.length && (cur.length >= N || len + 1 + st.length > MAXU)) { chunks.push(cur); cur = []; len = head; }
    len += (cur.length ? 1 : 0) + st.length; cur.push(st);
  }
  if (cur.length) chunks.push(cur);
  let j = 0;
  const lane = async () => { while (j < chunks.length) { await batch(chunks[j++]); if (o.onProgress) o.onProgress(res.got, res.want); } };
  await Promise.all(Array.from({ length: Math.min(PAR, chunks.length) }, lane));
  res.ms = Date.now() - t0;
  return res;
}
// Bản 21.10: trước khi đăng số lấy qua luồng, đối chiếu vài mã với cách tải từng mã của bản 21.9 (upOpens).
// before: bộ nhớ giá mở ngay trước lượt luồng; chỉ chọn mã vừa có số trong lượt này (ưu tiên BTCUSDT, còn lại chọn ngẫu nhiên):
// nhóm nến 1 giờ 2 mã, nến 3 ngày 2 mã, nến tháng 1 mã. Giá mở phải trùng khít. Trả { ok, n: số cặp đã so, bad, stop, sample }.
async function upWsCheck(c, before, syms, tfs, o = {}) {
  const now = o.now || Date.now(), rnd = o.rnd || Math.random, K = { a: 2, b: 2, c: 1, ...(o.k || {}) };
  const tmp = upPrune({}, now), bad = [], sample = {};
  let n = 0, stop = null;
  const fresh = list => syms.filter(s => list.some(tf => !upHas(before, tf, s) && upHas(c, tf, s)));
  const pick = (list, m) => {
    const a = list.slice(), out = [], b = a.indexOf('BTCUSDT');
    if (b >= 0) out.push(a.splice(b, 1)[0]);
    while (out.length < m && a.length) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
    return out.slice(0, m);
  };
  for (const g of ['a', 'b', 'c']) {
    const list = UP_GRP[g].filter(tf => tfs.includes(tf)), ss = list.length ? pick(fresh(list), K[g]) : [];
    if (!ss.length) continue;
    sample[g] = ss;
    const r = await upOpens(g, ss, tmp, { now, gap: o.gap, conc: 1 });
    if (r.stop) { stop = r.stop; break; }
    for (const s of ss) for (const tf of UP_GRP[g]) {
      if (tf === '3d') {
        const x = c[tf].o[s], y = tmp[tf].o[s];
        if (!Array.isArray(x) || !Array.isArray(y)) continue;
        n++; if (x[0] !== y[0] || x[1] !== y[1]) bad.push({ s, tf, ws: x[1], rest: y[1], t: [x[0], y[0]] });
        continue;
      }
      if (tmp[tf].t !== c[tf].t) continue;   // nến vừa đổi giữa chừng: không so
      const x = c[tf].o[s], y = tmp[tf].o[s];
      if (!(x > 0) || !(y > 0)) continue;
      n++; if (x !== y) bad.push({ s, tf, ws: x, rest: y });
    }
  }
  return { ok: !stop && n > 0 && !bad.length, n, bad, stop, sample };
}
// Vì sao một mã không có trong app, để trả lời khi người dùng tìm nó
function whyNot(id) {
  id = String(id || '').toUpperCase().replace(/USDT$/, '');
  if (STABLE.has(id)) return { k: 'stable' };
  if (isStockId(id)) return { k: 'bstock' };
  if (LEV_DEAD.has(id)) return { k: 'lev' };
  if (DEAD.has(id)) return { k: 'dead', to: RENAMED[id] };
  const tf = futInfo.tradfi[id];
  if (tf) return { k: tf };   // stock | commodity | fx
  if (futInfo.pending.has(id)) return { k: 'pending' };
  return null;
}
const excludedIds = () => [...new Set([...STABLE, ...BSTOCKS, ...LEV_DEAD, ...DEAD, ...Object.keys(futInfo.tradfi), ...futInfo.pending])];
function simTickers() {
  const ids = [...COINS.map(c => c.id), ...Object.keys(SIM_EXTRA)];
  return ids.map((id, i) => { const c = makeCoin(id); const r = rng(seedOf(id + Math.floor(Date.now() / 864e5)));
    const ch24 = (r() - 0.5) * 10, price = c.base;
    return { id, sym: c.sym, price, ch24, qv: 1e9 / (i + 1), hi: price * 1.02, lo: price * 0.98 }; });
}
const SPOT_HOSTS = ['https://data-api.binance.vision', 'https://api.binance.com'];
async function fetchCandles(coin, tf, limit = 500, minBars = 51, end = 0) {
  let err;
  const fut = coin.fut || FUT_ONLY.has(coin.id);
  const urls = (fut ? [`${FAPI}/fapi/v1`] : SPOT_HOSTS.map(h => h + '/api/v3')).map(b => `${b}/klines?symbol=${encodeURIComponent(coin.sym)}&interval=${tf}&limit=${limit}${end ? '&endTime=' + end : ''}`);
  for (const u of urls) {
    try {
      const d = await getJSON(u);
      if (Array.isArray(d) && d.length >= minBars)
        return d.map(k => { const x = { t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5], qv: +k[7], closed: k[6] < Date.now() }; if (k.length > 9 && k[9] != null) x.tb = +k[9]; return x; });
      if (Array.isArray(d)) { err = Object.assign(new Error('few bars'), { bars: d.length }); break; }
    } catch (e) { err = e; }
  }
  throw err || new Error('no data');
}
// Lịch sử dài hơn 1000 nến: tải lùi từng trang (Binance trả tối đa 1000 nến mỗi lần)
async function fetchHistory(coin, tf, total) {
  let out = [], end = 0;
  while (out.length < total) {
    const n = Math.min(1000, total - out.length);
    let k;
    try { k = await fetchCandles(coin, tf, n, out.length ? 1 : 60, end); } catch (e) { if (out.length) break; throw e; }
    out = k.concat(out);
    if (k.length < n) break;
    end = k[0].t - 1;
  }
  return out;
}
async function fetchMarkets() {
  const ids = COINS.map(c => c.cg).join(',');
  const d = await getJSON(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&price_change_percentage=24h,7d,30d`);
  const map = {};
  for (const m of d) {
    const c = COINS.find(x => x.cg === m.id); if (!c) continue;
    map[c.id] = { price: m.current_price, ch24: m.price_change_percentage_24h_in_currency ?? m.price_change_percentage_24h,
      ch7: m.price_change_percentage_7d_in_currency, ch30: m.price_change_percentage_30d_in_currency, vol: m.total_volume, mcap: m.market_cap };
  }
  return map;
}
/* ---------- Vốn hóa, lượng lưu hành, tổng cung (CoinGecko, gọi không cần khóa API) ---------- */
const CG = 'https://api.coingecko.com/api/v3';
const CAP_PAGES = 6, CAP_TTL = 12 * 3600e3, CAP_KEY = 'qo.caps.v1', BIG_CAP = 1e9;
const CAP_ALIAS = { LUNA2: 'LUNA', RAYSOL: 'RAY', DODOX: 'DODO', BTTC: 'BTT', RONIN: 'RON' };   // ký hiệu CoinGecko khác tên Binance
const CAP_ID = { AIGENSYN: 'gensyn', AI: 'sleepless-ai' };   // ký hiệu trùng với đồng khác: ghép thẳng theo mã CoinGecko
const sleep = ms => new Promise(r => setTimeout(r, ms));
function capKey(id) {
  const m = String(id).match(/^(1000000|100000|10000|1000|1M)(.+)$/);
  return { sym: CAP_ALIAS[id] || (m ? m[2] : String(id)), mult: m ? (m[1] === '1M' ? 1e6 : +m[1]) : 1 };
}
// Ghép mã Binance với một dòng CoinGecko: cùng ký hiệu và giá lệch dưới 6%, để không nhầm hai đồng trùng ký hiệu.
// rows: [id, ký hiệu, tên, giá, vốn hóa, hạng, FDV, lưu hành, tổng cung, cung tối đa], xếp theo vốn hóa giảm dần
function matchCaps(ticks, rows) {
  const by = {}, byId = {}, used = new Set(), out = {};
  for (const r of rows) { if (!r[1]) continue; (by[r[1]] = by[r[1]] || []).push(r); byId[r[0]] = r; }
  const put = (t, r) => { used.add(r[0]); out[t.id] = { cg: r[0], n: r[2], px: r[3], mc: r[4], rank: r[5], fdv: r[6], circ: r[7], tot: r[8], max: r[9], mult: capKey(t.id).mult }; };
  for (const t of ticks) { const r = byId[CAP_ID[t.id]]; if (r) put(t, r); }
  for (const t of ticks) {
    if (out[t.id] || CAP_ID[t.id] || !(t.price > 0)) continue;
    const { sym, mult } = capKey(t.id), px = t.price / mult;
    const r = (by[sym] || []).find(r => !used.has(r[0]) && r[3] > 0 && Math.abs(r[3] / px - 1) < 0.06);
    if (r) put(t, r);
  }
  return out;
}
// Vốn hóa lúc này = lượng đang lưu hành × giá Binance hiện tại
const capNow = (c, price) => !c ? 0 : c.circ > 0 && price > 0 ? c.circ * price / (c.mult || 1) : (c.mc || 0);
let capMem = null, capBusy = null;
// Lấy 6 trang × 250 đồng vốn hóa lớn nhất, cách nhau 6,5 giây để không vượt giới hạn gọi miễn phí; lưu 12 giờ
async function fetchCaps(ticks, onPart) {
  if (!capMem) { try { const c = JSON.parse(localStorage.getItem(CAP_KEY) || 'null'); if (c && c.map) capMem = c; } catch {} }
  if (capMem && Date.now() - capMem.t < CAP_TTL) return capMem;
  if (capBusy) return capBusy;
  capBusy = (async () => {
    const rows = [];
    for (let p = 1; p <= CAP_PAGES; p++) {
      let d = null;
      for (let i = 0; i < 3 && !Array.isArray(d); i++) {
        try { d = await getJSON(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${p}&sparkline=false`, 15000); }
        catch (e) { if (i < 2) await sleep(/429/.test(e.message) ? 65e3 : 8e3); }
      }
      if (!Array.isArray(d)) break;
      for (const m of d) rows.push([m.id, String(m.symbol || '').toUpperCase(), m.name, m.current_price, m.market_cap, m.market_cap_rank, m.fully_diluted_valuation, m.circulating_supply, m.total_supply, m.max_supply]);
      if (onPart) { try { onPart(matchCaps(ticks, rows)); } catch {} }
      if (d.length < 250) break;
      if (p < CAP_PAGES) await sleep(6500);
    }
    if (!rows.length) { if (capMem) return capMem; throw new Error('no caps'); }
    capMem = { t: Date.now(), map: matchCaps(ticks, rows), n: rows.length };
    try { localStorage.setItem(CAP_KEY, JSON.stringify(capMem)); } catch {}
    return capMem;
  })();
  try { return await capBusy; } finally { capBusy = null; }
}

/* ---------- Lịch mở khóa token (file data/unlocks.js, nguồn DefiLlama, cập nhật hằng ngày) ---------- */
let UNL = null;
function unlockData(src) {
  if (UNL && !src) return UNL;
  src = src || root.QO_UNLOCKS || null;
  UNL = { t: src ? src.t * 1000 : 0, byCg: {}, bySym: {} };
  for (const r of (src && src.rows) || []) {
    const o = { cg: r[0], sym: String(r[1] || '').toUpperCase(), ev: r[2] || [], perDay: r[3], circ: r[4], max: r[5], locked: r[6] };
    UNL.byCg[o.cg] = o; if (o.sym) (UNL.bySym[o.sym] = UNL.bySym[o.sym] || []).push(o);
  }
  return UNL;
}
// Tìm theo mã CoinGecko đã ghép; mã không ghép được CoinGecko thì tìm theo ký hiệu (chỉ khi ký hiệu không bị trùng)
function unlockOf(id, cg, now = Date.now()) {
  const U = unlockData();
  let o = cg ? U.byCg[cg] : null;
  if (!o && !cg) { const c = U.bySym[capKey(id).sym]; if (c && c.length === 1) o = c[0]; }
  if (!o) return null;
  const e = o.ev.find(e => e[0] * 1000 > now);
  return { ...o, t: U.t, next: e ? { at: e[0] * 1000, amount: e[1], cats: e[2] ? e[2].split('|') : [] } : null };
}

/* ---------- Bộ lọc cho người mới ---------- */
// Xu hướng BTC khung ngày: giá so với EMA 50 ngày và độ dốc của EMA đó trong 10 ngày
function btcTrend(d1) {
  if (!d1 || d1.length < 60) return null;
  const c = d1.map(k => k.c), e = ema(c, 50), n = c.length - 1;
  const gap = (c[n] / e[n] - 1) * 100, slope = (e[n] / e[n - 10] - 1) * 100;
  return { dir: gap > 2 && slope > 0 ? 'up' : gap < -2 && slope < 0 ? 'down' : 'flat', price: c[n], e50: e[n], gap, slope };
}
// Đèn: g = có thể cân nhắc, y = chờ thêm, r = nên tránh; why = lý do dễ hiểu (rủi ro trước, điểm tốt sau)
function light(o) {
  const dir = o.L ? 'LONG' : 'SHORT', bad = [], miss = [], good = [];
  // o.flag = { del: ngày hủy niêm yết Spot, delF: ngày ngừng hợp đồng Futures, mon: bị Binance gắn nhãn theo dõi }
  // o.news = tin vĩ mô sắp ra, chỉ truyền vào khi bảng điểm cho thấy lệnh mở sát giờ tin kém hơn ngày thường
  const fl = o.flag || {}, now = o.now || Date.now(), dd = t => { const d = new Date(t); return d.getDate() + '/' + (d.getMonth() + 1); };
  const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' ngày ' + dd(t); };
  if (fl.del) bad.push(`Binance ${fl.del > now ? 'sắp hủy niêm yết' : 'đã hủy niêm yết'} mã này (ngày ${dd(fl.del)}), giá thường giảm mạnh và khó bán`);
  if (fl.delF && (o.fut || !o.L)) bad.push(`hợp đồng Futures của mã này ngừng giao dịch ngày ${dd(fl.delF)}`);
  if (o.wide) bad.push(`điểm cắt lỗ xa ${Math.round(o.slPct)}% vì giá biến động quá mạnh`);
  if (o.live && o.qv != null && o.qv < 2e6) bad.push('thanh khoản thấp (dưới 2 triệu $ mỗi ngày), dễ bị giật giá');
  if (o.unlock && o.L && o.unlock.days <= 7 && o.unlock.pct >= 1)
    bad.push(`sắp mở khóa ${o.unlock.pct.toFixed(1)}% lượng đang lưu hành trong ${o.unlock.days < 1 ? 'chưa tới 1 ngày' : Math.ceil(o.unlock.days) + ' ngày'}, dễ bị bán ra`);
  const against = o.btc && o.id !== 'BTC' && ((o.L && o.btc.dir === 'down') || (!o.L && o.btc.dir === 'up'));
  if (bad.length) return { c: 'r', label: 'Nên tránh', why: bad };
  if (fl.mon) miss.push('Binance đang gắn nhãn theo dõi (Monitoring), mã có thể bị hủy niêm yết');
  if (fl.delF) miss.push(`hợp đồng Futures của mã này ngừng giao dịch ngày ${dd(fl.delF)}`);
  if (o.fund && o.level >= 1) miss.push(`funding đang quá cao cho phe ${o.L ? 'Long' : 'Short'} (${(o.fund.r8 * 100).toFixed(3)}% mỗi 8 giờ), bảng điểm cho thấy lệnh vào lúc funding quá cao kém hơn`);
  if (o.news && o.level >= 1) miss.push(`sắp có tin ${o.news.short} của Mỹ (${hm(o.news.t)}), bảng điểm cho thấy lệnh mở sát giờ tin kém hơn ngày thường`);
  if (o.level < 2) miss.push(o.gate === 'stretch' ? 'tín hiệu Short đến khi giá đã rơi quá xa dưới đường EMA20 khung 4 giờ, lệnh như vậy thường thua sau phí' : o.gate ? `tín hiệu ${o.L ? 'Long' : 'Short'} ${o.gate === 'against' ? 'ngược' : 'chưa cùng'} xu hướng 4 giờ của coin, lệnh như vậy thường thua sau phí` : o.level ? `tín hiệu mới chỉ nghiêng ${o.L ? 'Long' : 'Short'} (${o.sc}/100)` : 'chưa có hướng rõ ràng');
  else good.push(`tín hiệu ${dir} ${o.sc}/100${o.conf ? ', đã có nến xác nhận' : ''}`);
  // o.win = tỷ lệ thắng của bảng (p, be); thấp hơn mức cần để có lãi thì không bật đèn xanh.
  // Bản 21: con số mới là tỷ lệ chung (chưa tính riêng R:R của mã) thì cũng không bật đèn xanh
  if (o.level >= 2 && o.win && o.win.src === 'all') miss.push('tỷ lệ thắng mới là tỷ lệ chung của mọi lệnh cùng hướng, chưa tính riêng mã này');
  else if (o.level >= 2 && o.win && o.win.ev < 0) miss.push(`tỷ lệ thắng ~${Math.round(o.win.p * 100)}% thấp hơn mức ${Math.round(o.win.be * 100)}% cần để có lãi`);
  if (o.level >= 1) {
    if (o.rr < 1.5) miss.push(`lãi/lỗ (R:R) chỉ ${o.rr.toFixed(1)}, cần từ 1.5`); else good.push(`R:R ${o.rr.toFixed(1)}`);
    if (o.st === 'in') good.push('giá đang trong vùng vào');
    else if (o.st === 'wait' && Math.abs(o.dist) <= 1.5) good.push(`giá cách vùng vào ${Math.abs(o.dist).toFixed(1)}%`);
    else if (o.st === 'wait') miss.push(`giá còn cách vùng vào ${Math.abs(o.dist).toFixed(1)}%, đặt lệnh chờ hoặc đợi`);
    else miss.push(o.st === 'x' ? 'giá đã chạm điểm cắt lỗ' : 'giá đã chạy qua vùng vào, không đuổi theo');
    if (against) miss.push(`ngược xu hướng BTC đang ${o.btc.dir === 'down' ? 'giảm' : 'tăng'}`);
    else if (o.btc && o.id !== 'BTC' && o.btc.dir !== 'flat') good.push('cùng chiều xu hướng BTC');
    if (o.live) {
      if (!(o.cap > 0)) miss.push('chưa có dữ liệu vốn hóa');
      else if (o.cap < 1e8) miss.push('vốn hóa nhỏ (dưới 100 triệu $), dễ bị thao túng');
      else if (o.cap >= BIG_CAP) good.push('vốn hóa trên 1 tỷ $');
    }
    if (!o.L) good.push('Short cần tài khoản Futures, nên dùng đòn bẩy thấp');
  }
  return miss.length ? { c: 'y', label: 'Chờ thêm', why: miss, good } : { c: 'g', label: 'Có thể cân nhắc ' + dir, why: good };
}

async function fetchDerivs(coin) {
  const F = 'https://fapi.binance.com';
  const [fr, oi, ls] = await Promise.all([
    getJSON(`${F}/fapi/v1/fundingRate?symbol=${encodeURIComponent(coin.sym)}&limit=9`),
    getJSON(`${F}/futures/data/openInterestHist?symbol=${encodeURIComponent(coin.sym)}&period=1h&limit=48`),
    getJSON(`${F}/futures/data/globalLongShortAccountRatio?symbol=${encodeURIComponent(coin.sym)}&period=1h&limit=48`)
  ]);
  return { funding: fr.map(x => +x.fundingRate), oi: oi.map(x => +x.sumOpenInterestValue), ls: ls.map(x => +x.longShortRatio), sim: false };
}
// Thay đổi % từ nến ngày khi CoinGecko lỗi
function marketFromCandles(d1, h1) {
  const c = d1.map(x => x.c), last = h1 ? h1[h1.length - 1].c : c[c.length - 1];
  const at = k => c[Math.max(0, c.length - 1 - k)];
  const p24 = h1 && h1.length > 24 ? h1[h1.length - 25].c : at(1);
  return { price: last, ch24: (last / p24 - 1) * 100, ch7: (last / at(7) - 1) * 100, ch30: (last / at(30) - 1) * 100 };
}

/* ---------- Chỉ báo ---------- */
function ema(a, n) { const k = 2 / (n + 1), o = []; let e = a[0]; for (let i = 0; i < a.length; i++) { e = i ? a[i] * k + e * (1 - k) : a[0]; o.push(e); } return o; }
function sma(a, n) { const o = []; let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; o.push(i >= n - 1 ? s / n : NaN); } return o; }
function rsi(c, n = 14) {
  const o = new Array(c.length).fill(NaN); let g = 0, l = 0;
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up / n; l += dn / n; if (i === n) o[i] = 100 - 100 / (1 + g / (l || 1e-12)); }
    else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = 100 - 100 / (1 + g / (l || 1e-12)); }
  }
  return o;
}
function atr(k, n = 14) {
  const tr = k.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - k[i - 1].c), Math.abs(x.l - k[i - 1].c)) : x.h - x.l);
  const o = []; let a = tr[0];
  for (let i = 0; i < tr.length; i++) { a = i < n ? (a * i + tr[i]) / (i + 1) : (a * (n - 1) + tr[i]) / n; o.push(a); }
  return o;
}
function bbWidth(c, n = 20, m = 2) {
  const mid = sma(c, n);
  return c.map((_, i) => {
    if (i < n - 1) return NaN;
    let s = 0; for (let j = i - n + 1; j <= i; j++) s += (c[j] - mid[i]) ** 2;
    return (2 * m * Math.sqrt(s / n)) / mid[i];
  });
}
function pivots(k, L = 3) {
  const hi = [], lo = [];
  for (let i = L; i < k.length - L; i++) {
    let isH = true, isL = true;
    for (let j = i - L; j <= i + L; j++) { if (j === i) continue; if (k[j].h >= k[i].h) isH = false; if (k[j].l <= k[i].l) isL = false; }
    if (isH) hi.push(i); if (isL) lo.push(i);
  }
  return { hi, lo };
}
function pctRank(arr, v) { const a = arr.filter(x => isFinite(x)); if (!a.length) return 0.5; return a.filter(x => x <= v).length / a.length; }

// Vùng kháng cự/hỗ trợ: gom đỉnh/đáy swing gần nhau (biên 0.6 ATR), chấm điểm theo số lần chạm + volume
function levels(k, at, piv) {
  const A = at[at.length - 1], vAvg = k.reduce((s, x) => s + x.v, 0) / k.length;
  const pts = [...piv.hi.map(i => ({ p: k[i].h, i, v: k[i].v, kind: 'R' })), ...piv.lo.map(i => ({ p: k[i].l, i, v: k[i].v, kind: 'S' }))].sort((a, b) => a.p - b.p);
  const cl = [];
  for (const x of pts) {
    const c = cl[cl.length - 1];
    if (c && x.p - c.lo <= A * 0.8) { c.pts.push(x); c.hi = x.p; } else cl.push({ lo: x.p, hi: x.p, pts: [x] });
  }
  const last = k[k.length - 1].c;
  return cl.map(c => {
    const p = c.pts.reduce((s, x) => s + x.p, 0) / c.pts.length;
    // đếm thêm các lần bị từ chối: nến có râu chạm vùng nhưng đóng cửa phía bên kia
    let rej = 0;
    for (let i = 0; i < k.length; i++) {
      const x = k[i];
      if (x.h >= p - A * 0.25 && x.c < p - A * 0.25 && x.h <= p + A) rej++;
      else if (x.l <= p + A * 0.25 && x.c > p + A * 0.25 && x.l >= p - A) rej++;
    }
    const touches = c.pts.length + rej * 0.3;
    const vol = c.pts.reduce((s, x) => s + x.v, 0) / c.pts.length / vAvg;
    const recency = Math.max(...c.pts.map(x => x.i)) / k.length;
    const strength = Math.min(100, Math.round(touches * 14 + vol * 12 + recency * 20));
    return { price: p, lo: Math.min(c.lo, p - A * 0.2), hi: Math.max(c.hi, p + A * 0.2), touches: c.pts.length, rej, strength, type: p >= last ? 'R' : 'S' };
  }).filter(z => z.strength >= 25).sort((a, b) => b.strength - a.strength).slice(0, 10).sort((a, b) => b.price - a.price);
}

/* ---------- Phân tích 1 khung ---------- */
const SIGNALS = {
  absorb: { name: 'Hấp thụ lực mua', hint: 'Volume tăng mạnh nhưng giá không vượt kháng cự', w: 18 },
  rsiHot: { name: 'RSI quá mua', hint: 'RSI trên 70–75', w: 10 },
  bearDiv: { name: 'Phân kỳ âm RSI', hint: 'Giá đỉnh cao hơn, RSI đỉnh thấp hơn', w: 16 },
  failBO: { name: 'Phá vỡ thất bại', hint: 'Vượt kháng cự rồi đóng cửa trở lại dưới', w: 20 },
  funding: { name: 'Funding dương cao kéo dài', hint: 'Phe Long trả phí liên tục', w: 10 },
  oiHot: { name: 'Open Interest tăng nóng', hint: 'Đòn bẩy dồn vào khi giá tăng', w: 9 },
  lsLong: { name: 'Long/Short lệch về Long', hint: 'Đám đông nghiêng hẳn một phía', w: 8 },
  extended: { name: 'Giãn xa EMA20', hint: 'Giá cách EMA20 quá 2.5 ATR', w: 8 }
};
// Hạt bằng chứng cho ĐÁY (gợi ý Long)
const SIGNALS_L = {
  absorbS: { name: 'Hấp thụ lực bán', hint: 'Volume lớn, râu dưới dài, đóng cửa trên hỗ trợ', w: 18 },
  rsiCold: { name: 'RSI quá bán', hint: 'RSI dưới 30–25', w: 10 },
  bullDiv: { name: 'Phân kỳ dương RSI', hint: 'Giá đáy thấp hơn, RSI đáy cao hơn', w: 16 },
  failBD: { name: 'Phá vỡ giả xuống (bẫy gấu)', hint: 'Thủng hỗ trợ rồi đóng cửa trở lại trên', w: 20 },
  fundNeg: { name: 'Funding âm kéo dài', hint: 'Phe Short trả phí, dễ bị ép ngược', w: 10 },
  oiFlush: { name: 'OI giảm mạnh (xả đòn bẩy)', hint: 'Đòn bẩy bị quét sạch khi giá giảm', w: 8 },
  lsShort: { name: 'Long/Short lệch về Short', hint: 'Đám đông nghiêng về giảm', w: 8 },
  extendedDn: { name: 'Giãn xa dưới EMA20', hint: 'Giá thấp hơn EMA20 quá 2.5 ATR', w: 8 },
  trendPull: { name: 'Hồi về EMA50 trong xu hướng tăng', hint: 'EMA50 trên EMA200, giá chạm EMA50 rồi bật lên', w: 12 }
};
const ALL_SIGNALS = { ...SIGNALS, ...SIGNALS_L };

function analyzeTF(k, opt = {}) {
  const c = k.map(x => x.c), n = k.length, i = n - 1;
  const e20 = ema(c, 20), e50 = ema(c, 50), e200 = ema(c, 200), R = rsi(c), A = atr(k), BW = bbWidth(c);
  const piv = pivots(k, 3);
  const lv = levels(k.slice(-300), A.slice(-300), pivots(k.slice(-300), 3));
  const ev = {};
  const res = lv.filter(z => z.hi >= c[i] - A[i] * 0.5).sort((a, b) => a.price - b.price)[0];
  const sup = lv.filter(z => z.price < c[i]).sort((a, b) => b.price - a.price);
  const vAvg = sma(k.map(x => x.v), 20);
  const recent = k.slice(-4);

  // 1. Hấp thụ: volume ≥1.8x trung bình, râu trên dài, đóng cửa dưới kháng cự
  if (res) {
    let s = 0;
    for (let j = n - 4; j < n; j++) {
      const x = k[j], vr = x.v / (vAvg[j - 1] || x.v), wick = (x.h - Math.max(x.o, x.c)) / (x.h - x.l || 1);
      if (vr >= 1.8 && x.h >= res.lo && x.c < res.price) s = Math.max(s, Math.min(1, (vr - 1.5) / 1.5 * 0.6 + wick * 0.6));
    }
    if (s > 0.15) ev.absorb = s;
  }
  // 2. RSI quá mua
  const rMax = Math.max(...R.slice(-5));
  if (rMax > 70) ev.rsiHot = Math.min(1, (rMax - 68) / 12);
  // 3. Phân kỳ âm: 2 đỉnh swing gần nhất (trong 60 nến)
  const hs = piv.hi.filter(j => j > n - 60);
  const lastHiIdx = (() => { let m = n - 1; for (let j = n - 6; j < n; j++) if (k[j].h > k[m].h) m = j; return m; })();
  const cand = [...hs, lastHiIdx].filter((v, x, a) => a.indexOf(v) === x).sort((a, b) => a - b);
  if (cand.length >= 2) {
    const a = cand[cand.length - 2], b = cand[cand.length - 1];
    if (b - a >= 4 && k[b].h > k[a].h && R[b] < R[a] - 2 && R[a] > 62) ev.bearDiv = Math.min(1, (R[a] - R[b]) / 12 + 0.3);
  }
  // 4. Phá vỡ thất bại + xác nhận sụp đổ
  let collapsed = false, failLevel = null;
  for (const z of lv.filter(z => z.strength >= 35)) {
    for (let j = n - 5; j < n; j++) {
      if (k[j].h > z.hi && k[j].c < z.price && k.slice(j).every(x => x.c < z.hi)) {
        ev.failBO = Math.max(ev.failBO || 0, Math.min(1, 0.55 + z.strength / 200 + (k[j].h - z.hi) / A[i] * 0.1));
        failLevel = z;
      }
    }
  }
  // Điểm sụp đổ: nến ĐÃ ĐÓNG cửa dưới đáy của nến tạo đỉnh gần nhất hoặc dưới EMA20 sau đỉnh
  const closedIdx = k[i].closed === false ? i - 1 : i;
  const pk = (() => { let m = closedIdx - 12; for (let j = closedIdx - 12; j <= closedIdx; j++) if (k[j].h > k[m].h) m = j; return m; })();
  if (pk < closedIdx && (ev.failBO || ev.bearDiv || ev.absorb)) {
    const trig = Math.max(k[pk].l, e20[closedIdx] < k[pk].h ? Math.min(e20[closedIdx], k[pk].l) : k[pk].l);
    if (k[closedIdx].c < trig && k[closedIdx].c < k[closedIdx].o) collapsed = true;
  }
  // 5. Giãn xa EMA20
  const ext = (c[i] - e20[i]) / A[i];
  if (ext > 2.5) ev.extended = Math.min(1, (ext - 2) / 2);
  // Bổ sung dữ liệu phái sinh
  if (opt.derivs) {
    const d = opt.derivs, fr = d.funding.slice(-3);
    if (fr.length && fr.every(x => x > 0.00025)) ev.funding = Math.min(1, (Math.min(...fr) - 0.0002) / 0.0006 + 0.3);
    if (d.oi.length > 24) {
      const g = d.oi[d.oi.length - 1] / d.oi[d.oi.length - 25] - 1, pc = c[i] / c[Math.max(0, i - (opt.tfH === 4 ? 6 : 24))] - 1;
      if (g > 0.06 && pc > 0) ev.oiHot = Math.min(1, (g - 0.04) / 0.12);
    }
    const l = d.ls[d.ls.length - 1];
    if (l > 1.8) ev.lsLong = Math.min(1, (l - 1.6) / 1.4);
  }

  /* ----- Bằng chứng ĐÁY (Long) ----- */
  const evL = {};
  const supN = lv.filter(z => z.lo <= c[i] + A[i] * 0.5).sort((a, b) => b.price - a.price)[0];
  if (supN) {
    let s2 = 0;
    for (let j = n - 4; j < n; j++) {
      const x = k[j], vr = x.v / (vAvg[j - 1] || x.v), wick = (Math.min(x.o, x.c) - x.l) / (x.h - x.l || 1);
      if (vr >= 1.8 && x.l <= supN.hi && x.c > supN.price) s2 = Math.max(s2, Math.min(1, (vr - 1.5) / 1.5 * 0.6 + wick * 0.6));
    }
    if (s2 > 0.15) evL.absorbS = s2;
  }
  const rMin = Math.min(...R.slice(-5));
  if (rMin < 30) evL.rsiCold = Math.min(1, (32 - rMin) / 12);
  const ls_ = piv.lo.filter(j => j > n - 60);
  const lastLoIdx = (() => { let m = n - 1; for (let j = n - 6; j < n; j++) if (k[j].l < k[m].l) m = j; return m; })();
  const candL = [...ls_, lastLoIdx].filter((v, x, a) => a.indexOf(v) === x).sort((a, b) => a - b);
  if (candL.length >= 2) {
    const a = candL[candL.length - 2], b = candL[candL.length - 1];
    if (b - a >= 4 && k[b].l < k[a].l && R[b] > R[a] + 2 && R[a] < 38) evL.bullDiv = Math.min(1, (R[b] - R[a]) / 12 + 0.3);
  }
  let confirmedL = false, failLevelL = null;
  for (const z of lv.filter(z => z.strength >= 35)) {
    for (let j = n - 5; j < n; j++) {
      if (k[j].l < z.lo && k[j].c > z.price && k.slice(j).every(x => x.c > z.lo)) {
        evL.failBD = Math.max(evL.failBD || 0, Math.min(1, 0.55 + z.strength / 200 + (z.lo - k[j].l) / A[i] * 0.1));
        failLevelL = z;
      }
    }
  }
  const tr = (() => { let m = closedIdx - 12; for (let j = closedIdx - 12; j <= closedIdx; j++) if (k[j].l < k[m].l) m = j; return m; })();
  if (tr < closedIdx && (evL.failBD || evL.bullDiv || evL.absorbS)) {
    if (k[closedIdx].c > k[tr].h && k[closedIdx].c > k[closedIdx].o) confirmedL = true;
  }
  if (ext < -2.5) evL.extendedDn = Math.min(1, (-ext - 2) / 2);
  if (e50[i] > e200[i] && e20[i] > e50[i] * 0.995) {
    for (let j = n - 3; j < n; j++) if (k[j].l <= e50[j] + A[i] * 0.3 && k[j].c > e50[j]) evL.trendPull = Math.max(evL.trendPull || 0, 0.7);
  }
  if (opt.derivs) {
    const d = opt.derivs, fr = d.funding.slice(-3);
    if (fr.length && fr.every(x => x < -0.00005)) evL.fundNeg = Math.min(1, (-Math.max(...fr)) / 0.0003 + 0.3);
    if (d.oi.length > 24) {
      const g = d.oi[d.oi.length - 1] / d.oi[d.oi.length - 25] - 1, pc = c[i] / c[Math.max(0, i - (opt.tfH === 4 ? 6 : 24))] - 1;
      if (g < -0.06 && pc < 0) evL.oiFlush = Math.min(1, (-g - 0.04) / 0.12);
    }
    const l = d.ls[d.ls.length - 1];
    if (l < 0.9) evL.lsShort = Math.min(1, (1 - l) / 0.4);
  }
  const resAll = lv.filter(z => z.price > c[i]).sort((a, b) => a.price - b.price);

  const energyPct = pctRank(BW.slice(-150), BW[i]) * 0.6 + pctRank(A.slice(-150).map((a, j) => a / c[n - 150 + j]), A[i] / c[i]) * 0.4;
  return { k, c, e20, e50, e200, R, A, BW, lv, res, sup, ev, collapsed, failLevel, energyPct, ext, peakIdx: pk, evL, confirmedL, failLevelL, supN, resAll, troughIdx: tr };
}

/* ---------- Điểm Xác Suất Đỉnh ---------- */
function peakScore(ev, w = {}) {
  let raw = 0; const parts = [];
  for (const key in ev) {
    const base = ALL_SIGNALS[key].w * (w[key] ?? 1);
    const pts = base * ev[key]; raw += pts; parts.push({ key, s: ev[key], pts });
  }
  parts.sort((a, b) => b.pts - a.pts);
  return { score: Math.round(100 * (1 - Math.exp(-raw / 38))), parts };
}

function analyzeCoin(byTF, derivs, weights, sim) {
  const tfs = {}; const scores = {}; const scoresL = {};
  for (const tf of ['1h', '4h', '1d']) {
    if (!byTF[tf]) continue;
    tfs[tf] = analyzeTF(byTF[tf], { derivs: tf === '1d' ? null : derivs, tfH: tf === '1h' ? 1 : 4 });
    scores[tf] = peakScore(tfs[tf].ev, weights).score;
    scoresL[tf] = peakScore(tfs[tf].evL, weights).score;
  }
  const W = { '1h': 0.3, '4h': 0.45, '1d': 0.25 };
  let s = 0, ws = 0; for (const tf in scores) { s += scores[tf] * W[tf]; ws += W[tf]; }
  s = ws ? s / ws : 0;
  const hot = Object.values(scores).filter(x => x >= 45).length;
  const resonance = hot >= 2 ? (hot === 3 ? 12 : 6) : 0;
  const main = tfs['4h'] || tfs['1h'];
  const score = Math.min(100, Math.round(s + resonance));
  const collapsed = (tfs['1h'] && tfs['1h'].collapsed && scores['1h'] >= 35) || (tfs['4h'] && tfs['4h'].collapsed && scores['4h'] >= 30);
  const state = collapsed && score >= 35 ? 'collapsed' : score >= 50 ? 'super' : 'calm';
  // phía Long
  let sl_ = 0; for (const tf in scoresL) sl_ += scoresL[tf] * W[tf]; sl_ = ws ? sl_ / ws : 0;
  const hotL = Object.values(scoresL).filter(x => x >= 45).length;
  const resonanceL = hotL >= 2 ? (hotL === 3 ? 12 : 6) : 0;
  const scoreL = Math.min(100, Math.round(sl_ + resonanceL));
  const conf = (tfs['1h'] && tfs['1h'].confirmedL && scoresL['1h'] >= 35) || (tfs['4h'] && tfs['4h'].confirmedL && scoresL['4h'] >= 30);
  const stateL = conf && scoreL >= 35 ? 'confirmed' : scoreL >= 50 ? 'forming' : 'calm';
  const spec = spectrum(main, score, scoreL);
  const verdict = score >= 45 && score - scoreL >= 15 ? 'short' : scoreL >= 45 && scoreL - score >= 15 ? 'long' : 'wait';
  return { tfs, scores, score, resonance, state, spec, main, sim, scoresL, scoreL, resonanceL, stateL, verdict };
}

// Phổ xác suất 3 kịch bản (softmax trên các logit từ xu hướng, điểm đỉnh, năng lượng)
function spectrum(a, score, scoreL = 0) {
  const i = a.c.length - 1, c = a.c[i];
  const trend = (c > a.e20[i]) + (a.e20[i] > a.e50[i]) + (a.e50[i] > a.e200[i]) - 1.5; // -1.5..1.5
  const slope = (a.e20[i] - a.e20[i - 5]) / a.A[i];
  const squeeze = 1 - a.energyPct;
  const lUp = trend * 0.9 + slope * 0.5 - score / 45 + scoreL / 50;
  const lTop = score / 28 + Math.max(0, a.ext - 1.5) * 0.3 - 0.8;
  const lFlat = squeeze * 1.6 - Math.abs(slope) * 0.4 + 0.1;
  const ex = [lUp, lTop, lFlat].map(Math.exp), z = ex.reduce((s, x) => s + x, 0);
  const p = ex.map(x => x / z);
  const top2 = [...p].sort((x, y) => y - x);
  const margin = top2[0] - top2[1];
  return { up: p[0], top: p[1], flat: p[2], conf: margin > 0.3 ? 'cao' : margin > 0.12 ? 'trung bình' : 'thấp' };
}

function energyLabel(p) { return p < 0.3 ? 'Tích lũy năng lượng' : p > 0.75 ? 'Đang xả năng lượng' : 'Trung tính'; }

/* ---------- Kế hoạch giao dịch ---------- */
// Cắt lỗ không bao giờ xa quá 20% giá vào (để Short không ra mục tiêu âm); xa hơn 15% là biến động rất mạnh
const MAX_RISK = 0.2, WIDE_RISK = 0.15;
// Hoàn thiện kế hoạch: giới hạn cắt lỗ, mục tiêu theo vùng giá (dự phòng theo bội số rủi ro R), luôn dương
function finishPlan(L, eLo, eHi, sl, A, zones, account, riskPct) {
  const entry = (eLo + eHi) / 2;
  let risk = L ? entry - sl : sl - entry, capped = false;
  if (!(risk > 0)) risk = Math.max(A * 0.5, entry * 0.01);
  if (risk > entry * MAX_RISK) {
    capped = true; risk = entry * MAX_RISK;
    const half = Math.min((eHi - eLo) / 2, risk * 0.5); // vùng vào phải nằm gọn trong mức cắt lỗ
    eLo = entry - half; eHi = entry + half;
  }
  sl = L ? entry - risk : entry + risk;
  const lv = zones.filter(z => L ? z.price > entry + risk * 0.8 : z.price < entry - risk * 0.8).slice(0, 3).map(z => z.price);
  const fb = [1.5, 2.5, 4].map(m => L ? entry + risk * m : entry - risk * m).filter(t => t > entry * 0.05);
  const last = lv[lv.length - 1];
  const targets = (lv.length >= 2 ? lv : [...lv, ...fb.filter(t => !lv.length || (L ? t > last : t < last))]).slice(0, 3);
  if (!targets.length) targets.push(L ? entry + risk : entry - risk);
  const rr = targets.map(t => (L ? t - entry : entry - t) / risk);
  const riskUsd = account * riskPct / 100, qty = riskUsd / risk;
  return { side: L ? 'long' : 'short', eLo, eHi, entry, sl, risk, slPct: risk / entry * 100, wide: risk > entry * WIDE_RISK, capped, targets, rr, riskUsd, qty, notional: qty * entry, atr: A };
}

function tradePlan(a, account, riskPct, atrMult = 0.5) {
  const i = a.c.length - 1, A = a.A[i], price = a.c[i];
  const hs = a.k.slice(-15).map(x => x.h), peakHigh = Math.max(...hs);
  const res = a.res || a.failLevel;
  let eLo, eHi;
  if (a.collapsed) { eLo = price; eHi = Math.min(peakHigh - A * 0.3, price + A * 0.6); }
  else if (res) { eLo = Math.max(res.lo, price); eHi = Math.max(eLo, peakHigh >= res.lo ? Math.min(res.hi, peakHigh) : res.hi); }
  else { eLo = price; eHi = price + A * 0.5; }
  if (eHi < eLo) [eLo, eHi] = [eHi, eLo];
  if (eHi - eLo < A * 0.25) eHi = eLo + A * 0.25; // vùng vào tối thiểu 0.25 ATR, tránh vùng chỉ một điểm giá
  // Cắt lỗ trên đỉnh gần vùng vào; bỏ qua đỉnh nhọn cao hơn vùng vào quá 3 ATR (râu của cú bơm rồi xả)
  const top = Math.max(eHi, ...hs.filter(h => h <= eHi + A * 3));
  return finishPlan(false, eLo, eHi, top + A * atrMult, A, a.sup, account, riskPct);
}

function longPlan(a, account, riskPct, atrMult = 0.5) {
  const i = a.c.length - 1, A = a.A[i], price = a.c[i];
  const ls = a.k.slice(-15).map(x => x.l), troughLow = Math.min(...ls);
  const sup = a.supN || a.failLevelL;
  let eLo, eHi;
  if (a.confirmedL) { eHi = price; eLo = Math.max(troughLow + A * 0.3, price - A * 0.6); }
  else if (sup) { eHi = Math.min(sup.hi, price); eLo = troughLow <= sup.hi ? Math.max(Math.min(sup.lo, eHi), troughLow) : Math.min(sup.lo, eHi); }
  else { eHi = price; eLo = price - A * 0.5; }
  if (eHi < eLo) [eLo, eHi] = [eHi, eLo];
  if (eHi - eLo < A * 0.25) eLo = eHi - A * 0.25;
  // Cắt lỗ dưới đáy gần vùng vào; bỏ qua đáy nhọn thấp hơn vùng vào quá 3 ATR
  const bot = Math.min(eLo, ...ls.filter(l => l >= eLo - A * 3));
  return finishPlan(true, eLo, eHi, bot - A * atrMult, A, a.resAll, account, riskPct);
}

/* ---------- Tiên đoán giá: biến động GARCH(1,1) + phân phối Student-t (đuôi dày) ---------- */
function Phi(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
// Phân vị của phân phối chuẩn (thuật toán Acklam, sai số khoảng 1e-9)
function invPhi(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (!(p > 0)) return -Infinity; if (!(p < 1)) return Infinity;
  const tail = q => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  if (p < 0.02425) return tail(Math.sqrt(-2 * Math.log(p)));
  if (p > 0.97575) return -tail(Math.sqrt(-2 * Math.log(1 - p)));
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
// ln Γ(x) (Lanczos) và hàm beta không đầy đủ đã chuẩn hóa (liên phân số), dùng cho phân phối Student-t
function lnGamma(x) {
  const C = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  x -= 1; let s = C[0]; const t = x + 7.5;
  for (let i = 1; i < 9; i++) s += C[i] / (x + i);
  return 0.9189385332046727 + (x + 0.5) * Math.log(t) - t + Math.log(s);
}
function betacf(a, b, x) {
  const T = 1e-300, qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < T) d = T; d = 1 / d; let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < T) d = T; c = 1 + aa / c; if (Math.abs(c) < T) c = T; d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < T) d = T; c = 1 + aa / c; if (Math.abs(c) < T) c = T; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-13) break;
  }
  return h;
}
function ibeta(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
// Hàm phân phối của Student-t với nu bậc tự do (nu rất lớn: phân phối chuẩn)
function tCDF(t, nu) {
  if (!(nu < 1e3)) return Phi(t);
  const p = 0.5 * ibeta(nu / (nu + t * t), nu / 2, 0.5);
  return t > 0 ? 1 - p : p;
}
const TQ = new Map();
function tQ(p, nu) {
  if (!(nu < 1e3)) return invPhi(p);
  nu = Math.round(nu * 10) / 10;
  const key = p.toFixed(6) + '|' + nu; let v = TQ.get(key);
  if (v != null) return v;
  let lo = -80, hi = 80;
  for (let i = 0; i < 80 && hi - lo > 1e-10; i++) { const m = (lo + hi) / 2; if (tCDF(m, nu) < p) lo = m; else hi = m; }
  v = (lo + hi) / 2; if (TQ.size > 20000) TQ.clear(); TQ.set(key, v); return v;
}
// Student-t đã chuẩn hóa phương sai bằng 1 (để dùng chung với độ lệch chuẩn): phân vị và hàm phân phối
function zq(p, nu) { return nu < 1e3 ? tQ(p, nu) * Math.sqrt((nu - 2) / nu) : invPhi(p); }
function tCDFu(y, nu) { return nu < 1e3 ? tCDF(y / Math.sqrt((nu - 2) / nu), nu) : Phi(y); }
// GARCH(1,1) nhắm phương sai dài hạn VL: phương sai nến tới s2 = VL·(1 − a − b) + a·e² + b·s2.
// Chọn (a, b) trên lưới theo hợp lý cực đại (phạt 2 tham số so với biến động cố định).
// Độ dày đuôi nu lấy từ độ nhọn của phần dư đã chuẩn hóa, co về 6 khi ít dữ liệu. vr = biến động hiện tại / dài hạn.
const GA = [0.03, 0.05, 0.08, 0.12, 0.17], GB = [0.7, 0.78, 0.85, 0.9, 0.94], VFIT = new WeakMap();
function volFit(c, n = 500) {
  if (!c || c.length < 12) return null;
  const key = n + ':' + c.length + ':' + c[c.length - 1], memo = VFIT.get(c);
  if (memo && memo.key === key) return memo.g;
  const e = [];
  for (let i = Math.max(1, c.length - n); i < c.length; i++) if (c[i] > 0 && c[i - 1] > 0) e.push(Math.log(c[i] / c[i - 1]));
  const N = e.length; if (N < 10) return null;
  const m = e.reduce((s, x) => s + x, 0) / N, e2 = e.map(x => (x - m) ** 2), S2 = e2.reduce((s, x) => s + x, 0), VL = S2 / (N - 1);
  if (!(VL > 0)) return null;
  let best = { a: 0, b: 0, ll: -0.5 * (N * Math.log(VL) + S2 / VL), s2: VL };
  if (N >= 60) for (const a of GA) for (const b of GB) {
    if (a + b >= 0.995) continue;
    const w = VL * (1 - a - b); let s2 = VL, ll = -2;
    for (let i = 0; i < N; i++) { ll -= 0.5 * (Math.log(s2) + e2[i] / s2); s2 = w + a * e2[i] + b * s2; }
    if (ll > best.ll) best = { a, b, ll, s2 };
  }
  const { a, b } = best, w = VL * (1 - a - b); let s2 = VL, m2 = 0, m4 = 0;
  for (let i = 0; i < N; i++) { const z2 = e2[i] / s2; m2 += z2; m4 += z2 * z2; s2 = w + a * e2[i] + b * s2; }
  m2 /= N; m4 /= N;
  const exk = m4 / (m2 * m2) - 3, nuHat = exk > 0.2 ? Math.min(34, 4 + 6 / exk) : 34;
  const nu1 = Math.max(4.5, Math.min(30, (N * Math.max(4.2, nuHat) + 300 * 6) / (N + 300)));
  const g = { a, b, VL, s2: best.s2, nu1, N, vr: Math.sqrt(best.s2 / VL) };
  VFIT.set(c, { key, g });
  return g;
}
// Tổng phương sai của h nến tới: biến động hiện tại dần quay về mức dài hạn với tốc độ a + b
function volH(g, h) { const p = g.a + g.b; return h * g.VL + (g.s2 - g.VL) * (p < 1 ? (1 - p ** h) / (1 - p) : h); }
// Đuôi dày mỏng dần khi cộng nhiều nến: độ nhọn dư giảm theo 1/√h (chậm hơn 1/h vì biến động đi theo cụm)
function nuH(nu1, h) { const k = 6 / Math.max(0.2, nu1 - 4) / Math.sqrt(Math.max(1, h)); return k > 0.1 ? Math.min(64, 4 + 6 / k) : 64; }
// Hiệu chỉnh từ bảng điểm: cal = {50, 80, 95} là mức vùng của mô hình cần dùng để có đúng 50/80/95% thật.
// calG(v): xác suất thật của vùng mức v của mô hình (nội suy tuyến tính giữa các điểm đã chấm).
function calG(cal, v) {
  if (!cal) return v;
  const xs = [0, cal[50], cal[80], cal[95], 1], ys = [0, 0.5, 0.8, 0.95, 1];
  for (let i = 1; i < 5; i++) if (v <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (v - xs[i - 1]) / Math.max(1e-9, xs[i] - xs[i - 1]);
  return 1;
}
// a: khung đo biến động (c: giá đóng cửa, k: nến); h: số nến của tầm dự báo; tilt: P(tăng tiếp) − P(tạo đỉnh) từ phổ xác suất.
// o.cal: hiệu chỉnh độ rộng từ bảng điểm; o.tiltK = 0 khi bảng điểm cho thấy độ nghiêng không giúp đoán hướng; o.per: số nến mỗi ngày.
function forecast(a, h, tilt, levels = {}, o = {}) {
  const c = a.c, n = c.length, p = c[n - 1], k = a.k;
  const per = o.per || (k && k.length > 1 ? Math.max(1, Math.round(864e5 / Math.max(1, k[k.length - 1].t - k[k.length - 2].t))) : 6);
  const g = volFit(c, o.n || 500) || { a: 0, b: 0, VL: 1e-4, s2: 1e-4, nu1: 6, N: 0, vr: 1 };
  const sd = Math.sqrt(volH(g, h)), nu = nuH(g.nu1, h), cal = o.cal || null;
  const hT = Math.min(h, 7 * per);   // tín hiệu kỹ thuật chỉ ảnh hưởng khoảng 1 tuần đầu
  const mh = (o.tiltK ?? 1) * tilt * 0.12 * sd / Math.sqrt(h) * hT;   // độ lệch nhỏ theo phổ xác suất, không phóng đại
  const q = {}, band = {};
  for (const L of [50, 80, 95]) { q[L] = zq((1 + (cal ? cal[L] : L / 100)) / 2, nu); band[L] = [p * Math.exp(mh - q[L] * sd), p * Math.exp(mh + q[L] * sd)]; }
  const touch = Lv => Lv ? Math.min(1, 1 - calG(cal, 2 * tCDFu(Math.abs(Math.log(Lv / p)) / sd, nu) - 1)) : null;
  return { price: p, median: p * Math.exp(mh), r50: band[50], r80: band[80], r95: band[95], q, nu, sd, mh, vr: g.vr, garch: g.a + g.b > 0, cal: !!cal,
    pUp: tCDFu(mh / sd, nu), touchR: touch(levels.R), touchS: touch(levels.S), R: levels.R, S: levels.S, h, per, sdAt: x => Math.sqrt(volH(g, x)) };
}
// Chấm một lần dự báo: v = độ rộng nhỏ nhất của vùng trung tâm (theo mô hình) chứa giá thật P. Vùng 80% trúng khi v ≤ 0.8.
function fcPit(f, P) { return Math.abs(2 * tCDFu((Math.log(P / f.price) - f.mh) / f.sd, f.nu) - 1); }
// Tầm 30 ngày chấm bằng nến ngày như app (cửa sổ 400 nến), không dùng độ nghiêng
function fcDaily(d1, step = 3) {
  const k = d1.filter(x => x.closed !== false), c = k.map(x => x.c), out = [];
  for (let i = 120; i + 30 < k.length; i += step) {
    const f = forecast({ c: c.slice(Math.max(0, i - 399), i + 1) }, 30, 0, {}, { per: 1 });
    out.push(['d30', k[i].t, fcPit(f, c[i + 30]), f.pUp, c[i + 30] > c[i] ? 1 : 0]);
  }
  return out;
}
// Gộp các lần chấm: tỷ lệ trúng của vùng 50/80/95%, hiệu chỉnh độ rộng (học trên 60% thời gian đầu, kiểm tra trên 40% sau),
// và khả năng đoán hướng (Brier của P(tăng) so với đoán 50/50). ov: số lần chấm chồng lấn nhau của mỗi tầm (tầm / bước).
const FC_H = [['h24', 6], ['d7', 42], ['d30x', 180]], FC_OV = { h24: 3, d7: 21, d30x: 90, d30: 10 };
function fcCalib(samples, ov = FC_OV) {
  const by = {}, out = {};
  for (const s of samples) if (isFinite(s[2])) (by[s[0]] = by[s[0]] || []).push(s);
  for (const key in by) {
    const L = by[key].sort((x, y) => x[1] - y[1]), n = L.length; if (n < 30) continue;
    const t0 = L[0][1], t1 = L[n - 1][1], cut = t0 + (t1 - t0) * 0.6, o = ov[key] || 1;
    const v = L.map(s => s[2]), neu = L.filter(s => s[1] >= cut).map(s => s[2]), old = L.filter(s => s[1] < cut).map(s => s[2]);
    const cov = (a, x) => a.length ? a.filter(y => y <= x).length / a.length : null;
    const fit = a => {
      const s = a.slice().sort((x, y) => x - y), ne = a.length / o / 2, w = ne / (ne + 30), r = {};
      for (const lv of [50, 80, 95]) r[lv] = w * s[Math.min(s.length - 1, Math.floor(lv / 100 * s.length))] + (1 - w) * lv / 100;
      r[50] = Math.min(0.97, Math.max(0.2, r[50])); r[80] = Math.min(0.985, Math.max(r[50] + 0.05, r[80])); r[95] = Math.min(0.998, Math.max(r[80] + 0.03, r[95]));
      for (const lv of [50, 80, 95]) r[lv] = +r[lv].toFixed(4);
      return r;
    };
    const qOld = old.length >= 20 && neu.length >= 20 ? fit(old) : null, raw = {}, rawNew = {}, oos = {};
    for (const lv of [50, 80, 95]) { raw[lv] = cov(v, lv / 100); rawNew[lv] = cov(neu, lv / 100); oos[lv] = qOld ? cov(neu, qOld[lv]) : null; }
    const br = L.reduce((s, x) => s + (x[3] - x[4]) ** 2, 0) / n, sure = L.filter(x => Math.abs(x[3] - 0.5) >= 0.03);
    const hit = sure.filter(x => (x[3] > 0.5) === (x[4] === 1)).length, skill = 1 - br / 0.25;
    out[key] = { n, neff: Math.round(n / o), from: t0, to: t1, cut, raw, rawNew, oos, q: fit(v),
      dir: { skill: +skill.toFixed(5), nSure: sure.length, hit: sure.length ? hit / sure.length : null, up: L.filter(x => x[4]).length / n, ok: n / o >= 30 && sure.length >= 30 && skill > 0 } };
  }
  return out;
}

/* ---------- Đi theo BTC: độ nhạy beta và kịch bản ---------- */
// Hồi quy lợi suất log của coin theo BTC trên các nến đã đóng cùng thời điểm (mặc định 180 nến 4H, khoảng 30 ngày).
// Nến đột biến được cắt ở ±4 độ lệch chuẩn để một cây nến không quyết định kết quả.
function betaOf(kc, kb, n = 180) {
  if (!kc || !kb || kc.length < 30) return null;
  const mb = new Map(); for (const x of kb) if (x.closed !== false) mb.set(x.t, x.c);
  const kk = kc.filter(x => x.closed !== false), xs = [], ys = [];
  for (let i = Math.max(1, kk.length - n); i < kk.length; i++) {
    const b0 = mb.get(kk[i - 1].t), b1 = mb.get(kk[i].t);
    if (b0 > 0 && b1 > 0 && kk[i].c > 0 && kk[i - 1].c > 0) { xs.push(Math.log(b1 / b0)); ys.push(Math.log(kk[i].c / kk[i - 1].c)); }
  }
  const N = xs.length; if (N < 60) return null;
  const clip = a => { const m = a.reduce((s, x) => s + x, 0) / N, s = Math.sqrt(a.reduce((t, x) => t + (x - m) ** 2, 0) / N) || 1e-12; return a.map(x => Math.max(m - 4 * s, Math.min(m + 4 * s, x))); };
  const X = clip(xs), Y = clip(ys), mx = X.reduce((s, x) => s + x, 0) / N, my = Y.reduce((s, x) => s + x, 0) / N;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < N; i++) { const dx = X[i] - mx, dy = Y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  if (!(sxx > 0 && syy > 0)) return null;
  return { beta: sxy / sxx, rho: sxy / Math.sqrt(sxx * syy), n: N };
}
// Nếu BTC đi x (log) trong tầm của dự báo f (mhB: mức BTC dự kiến) thì coin dự kiến ra sao: trung vị và vùng 80%.
// Phần biến động không giải thích bằng BTC: độ lệch chuẩn × √(1 − tương quan²).
function condOnBtc(f, b, x, mhB = 0) {
  const m = f.mh + b.beta * (x - mhB), s = f.sd * Math.sqrt(Math.max(0.05, 1 - b.rho * b.rho)), z = f.q[80];
  return { med: f.price * Math.exp(m), lo: f.price * Math.exp(m - z * s), hi: f.price * Math.exp(m + z * s), chg: (Math.exp(m) - 1) * 100 };
}

/* ---------- Xác suất thắng thật: hồi quy logistic, kiểm tra trên giai đoạn mới (walk-forward) ---------- */
// Đặc trưng của một lệnh: điểm, chênh Long/Short, mức mạnh, phía Long, R:R, khoảng cắt lỗ, nến xác nhận, trong vùng vào,
// cùng/ngược chiều xu hướng BTC, biến động hiện tại so với bình thường. Kết quả học: chạm chốt lời 1 trước cắt lỗ.
const LR_F = ['điểm tín hiệu cao', 'chênh lệch Long/Short lớn', 'mức mạnh', 'phía Long', 'R:R cao (mục tiêu xa)', 'cắt lỗ xa', 'có nến xác nhận', 'giá đang trong vùng vào', 'cùng chiều xu hướng BTC', 'biến động đang cao hơn bình thường', 'cùng chiều xu hướng của chính coin', 'dòng tiền mua/bán chủ động ủng hộ lệnh', 'phân kỳ CVD ủng hộ lệnh', 'có vùng giao dịch dày đỡ phía sau điểm vào', 'có vùng giao dịch dày chắn trước chốt lời 1'];
function lrRow(o) {
  return [o.sc / 100, o.ad / 100, o.lv === 3 ? 1 : 0, o.L ? 1 : 0, Math.min(4, Math.max(0, o.rr || 0)), Math.log(Math.max(0.3, o.slPct || 1)), o.conf ? 1 : 0, o.st === 'in' ? 1 : 0, o.al || 0, Math.log(Math.min(3, Math.max(1 / 3, o.vr || 1))), o.ra || 0, o.cf || 0, o.cd || 0, o.vs || 0, o.vo || 0];
}
function solveLin(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c]; if (Math.abs(d) < 1e-12) return null;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / d; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
// Hồi quy logistic có phạt ridge (lam) trên đặc trưng đã chuẩn hóa, giải bằng Newton
function lrFit(X, y, lam = 2) {
  const n = X.length, k = X[0].length, mu = [], sd = [];
  for (let j = 0; j < k; j++) { let s = 0, s2 = 0; for (const x of X) { s += x[j]; s2 += x[j] * x[j]; } const m = s / n; mu.push(m); sd.push(Math.sqrt(Math.max(0, s2 / n - m * m)) || 1); }
  const Z = X.map(x => [1, ...x.map((v, j) => (v - mu[j]) / sd[j])]), K = k + 1, w = Array(K).fill(0);
  const yb = y.reduce((s, v) => s + v, 0) / n; w[0] = Math.log(Math.max(1e-3, yb) / Math.max(1e-3, 1 - yb));
  for (let it = 0; it < 30; it++) {
    const g = Array(K).fill(0), H = Array.from({ length: K }, () => Array(K).fill(0));
    for (let i = 0; i < n; i++) {
      const z = Z[i]; let s = 0; for (let j = 0; j < K; j++) s += w[j] * z[j];
      const p = 1 / (1 + Math.exp(-s)), d = y[i] - p, q = p * (1 - p);
      for (let j = 0; j < K; j++) { g[j] += d * z[j]; const qz = q * z[j]; for (let l = j; l < K; l++) H[j][l] += qz * z[l]; }
    }
    for (let j = 0; j < K; j++) { for (let l = 0; l < j; l++) H[j][l] = H[l][j]; if (j) { g[j] -= lam * w[j]; H[j][j] += lam; } else H[0][0] += 1e-6; }
    const dw = solveLin(H, g); if (!dw) break;
    let mx = 0; for (let j = 0; j < K; j++) { w[j] += dw[j]; mx = Math.max(mx, Math.abs(dw[j])); }
    if (mx < 1e-7) break;
  }
  const r5 = v => +v.toFixed(5);
  return { w: w.map(r5), mu: mu.map(r5), sd: sd.map(r5) };
}
function lrPred(m, x) { let s = m.w[0]; for (let j = 0; j < x.length; j++) s += m.w[j + 1] * (x[j] - m.mu[j]) / m.sd[j]; return 1 / (1 + Math.exp(-s)); }
// Kiểm tra walk-forward: học trên các lệnh trước mốc, dự đoán các lệnh sau mốc (3 đợt: 55–70%, 70–85%, 85–100% thời gian).
// Chỉ dùng mô hình khi nó dự đoán tốt hơn tỷ lệ chung trên dữ liệu mới và nhóm điểm cao thực sự thắng nhiều hơn nhóm thấp.
// o.lag (bản 21.1): bỏ các lệnh vào trong khoảng này ngay trước mỗi mốc. Kết quả giữ lệnh tới 30 ngày của chúng có thể rơi vào
// giai đoạn kiểm tra; nếu vẫn học từ chúng thì mô hình đã thấy trước một phần kết quả và trông giỏi hơn thực tế.
function lrWalk(list, o = {}) {
  const T = list.filter(x => x.f && x.f.every(Number.isFinite)).sort((a, b) => a.t - b.t), n = T.length, li = o.li ?? 3, lag = o.lag || 0;
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
  const side = L => { const a = T.filter(x => (x.f[li] === 1) === L); return { n: a.length, rate: mean(a.map(x => x.y)) }; };
  const res = { n, base: mean(T.map(x => x.y)), long: side(true), short: side(false), from: n ? T[0].t : 0, to: n ? T[n - 1].t : 0, ok: false };
  if (n < 120) return { ...res, why: 'few' };
  const t0 = T[0].t, t1 = T[n - 1].t, cuts = [0.55, 0.7, 0.85].map(q => t0 + (t1 - t0) * q).concat(Infinity), test = [];
  for (let j = 0; j < 3; j++) {
    const tr = T.filter(x => x.t < cuts[j] - lag), te = T.filter(x => x.t >= cuts[j] && x.t < cuts[j + 1]);
    if (tr.length < 80 || !te.length) continue;
    const m = lrFit(tr.map(x => x.f), tr.map(x => x.y)), b = mean(tr.map(x => x.y));
    for (const x of te) test.push({ p: lrPred(m, x.f), b, y: x.y, r: x.r });
  }
  const N = test.length;
  if (N < 40) return { ...res, why: 'fewTest', nTest: N };
  const brier = mean(test.map(x => (x.p - x.y) ** 2)), brier0 = mean(test.map(x => (x.b - x.y) ** 2)), skill = 1 - brier / brier0;
  const s = test.slice().sort((a, b) => a.p - b.p);
  const groups = [0, 1, 2].map(j => s.slice(Math.floor(j * N / 3), Math.floor((j + 1) * N / 3)))
    .map(a => ({ n: a.length, pred: mean(a.map(x => x.p)), rate: mean(a.map(x => x.y)), avgR: mean(a.map(x => x.r)), pLo: a[0].p, pHi: a[a.length - 1].p }));
  const m = lrFit(T.map(x => x.f), T.map(x => x.y)), cal = platt(test.map(x => x.p), test.map(x => x.y));
  return { ...res, nTest: N, testFrom: cuts[0], brier, brier0, skill, groups, m, cal, ok: N >= 60 && skill > 0.005 && groups[2].avgR > groups[0].avgR && groups[2].rate > groups[0].rate };
}
// Kỳ vọng mỗi lệnh theo R khi xác suất chạm chốt lời trước cắt lỗ là p (đã trừ phí hai chiều); be: xác suất hòa vốn
function evR(p, e, sl, tp, fee) {
  const R = Math.abs(e - sl), win = (Math.abs(tp - e) - fee * (e + tp)) / R, loss = -(R + fee * (e + sl)) / R;
  return { ev: p * win + (1 - p) * loss, be: -loss / (win - loss), win, loss };
}
/* ---------- Bản 21: tỷ lệ thắng theo R:R tại giá vào, cách tính thận trọng ---------- */
// Nếu giá đi ngẫu nhiên, khả năng chạm chốt lời 1 trước cắt lỗ là 1/(1 + R:R): mục tiêu càng xa càng khó chạm trước.
// Lợi thế của một hướng đo từ các lệnh quá khứ cùng hướng: logit(p) = a + logit(1/(1 + R:R)), R:R tính tại giá khớp thật.
// Thận trọng: app chỉ dùng phần lợi thế chắc chắn = mức thấp của khoảng tin cậy 95% một phía (a − 1,64 × sai số chuẩn), lấy số thấp hơn
// giữa toàn bộ lệnh và các lệnh 60 ngày gần nhất (khi có ít nhất 30 lệnh), vì lợi thế đổi theo giai đoạn thị trường.
// Đo 22/12/2026 trên 60 coin Binance (lệnh 21/8–22/11, kiểm tra từ 11/10): cách tính theo R:R giữa vùng vào và lợi thế trung bình
// bật 18 đèn xanh (tổng −11,3R), cách này 2 (−2,0R), bản 20 có 8 (−1,7R).
const ED_MIN = 60, ED_Z = 1.64, ED_REC = 60 * 864e5, ED_RMIN = 30, ED_LAG = 30 * 864e5;   // ED_LAG = HOLD_L nến 4 giờ: lệnh cần 30 ngày mới biết kết quả
const ED_RR = [[0, 1, 'dưới 1'], [1, 1.5, '1 đến 1,5'], [1.5, 2, '1,5 đến 2'], [2, Infinity, 'từ 2']];
const lgt = p => Math.log(p / (1 - p));
function rrBase(rr) { return 1 / (1 + Math.min(20, Math.max(0.05, +rr || 0))); }
// Lợi thế a của các lệnh rows (kéo nhẹ về 0 khi ít lệnh) và sai số chuẩn của nó
function edgeEst(rows, lam = 2) {
  const pr = a => x => 1 / (1 + Math.exp(-(a + lgt(rrBase(x.rr)))));
  let a = 0;
  for (let it = 0; it < 50; it++) {
    let g = -lam * a, h = lam; const f = pr(a);
    for (const x of rows) { const p = f(x); g += x.y - p; h += p * (1 - p); }
    const d = g / h; a += d;
    if (!Number.isFinite(a)) { a = 0; break; }
    if (Math.abs(d) < 1e-10) break;
  }
  let h = lam; const f = pr(a);
  for (const x of rows) { const p = f(x); h += p * (1 - p); }
  return { a, se: 1 / Math.sqrt(h), n: rows.length };
}
function edgeFit(rows, lam = 2) { return +edgeEst(rows, lam).a.toFixed(5); }
function edgePred(a, rr) { return 1 / (1 + Math.exp(-((+a || 0) + lgt(rrBase(rr))))); }
// Lợi thế thận trọng của một hướng khi kết quả mới nhất đã biết là ở thời điểm tRef:
// a = số thấp hơn giữa mức thấp của toàn bộ lệnh (lo) và của 60 ngày trước tRef (loR, cần ít nhất 30 lệnh); a0, aR là số đo được
function edgeLow(rows, tRef) {
  const f = edgeEst(rows), lo = f.a - ED_Z * f.se, rc = rows.filter(x => x.t >= tRef - ED_REC), g = rc.length >= ED_RMIN ? edgeEst(rc) : null, loR = g ? g.a - ED_Z * g.se : null;
  return { a: loR == null ? lo : Math.min(lo, loR), a0: f.a, lo, aR: g ? g.a : null, loR, nR: rc.length };
}
// list: { t, L, rr (R:R tại giá khớp), y (1/0, null = chưa biết), r }; opt.now = lúc chấm (mặc định: lệnh mới nhất đã có kết quả + 30 ngày).
// Kiểm tra walk-forward 3 đợt, như app ở từng lúc: chỉ học từ lệnh đã đủ 30 ngày để biết kết quả, hướng chưa đủ ED_MIN lệnh thì dùng
// tỷ lệ chung; so với tỷ lệ chung của từng hướng. rrTab, sideTab: chỉ các lệnh app đã tính theo R:R (ok).
function edgeWalk(list, opt = {}) {
  const T = list.filter(x => (x.y === 0 || x.y === 1) && x.rr > 0).sort((a, b) => a.t - b.t), n = T.length;
  const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0, r4 = v => v == null ? null : +v.toFixed(4);
  const fit = (A, tRef) => {
    const o = {};
    for (const L of [true, false]) {
      const k = L ? 'L' : 'S', B = A.filter(x => x.L === L), e = edgeLow(B, tRef);
      Object.assign(o, { ['n' + k]: B.length, ['r' + k]: mean(B.map(x => x.y)), ['a' + k]: e.a, ['a' + k + '0']: e.a0, ['lo' + k]: e.lo, ['a' + k + 'R']: e.aR, ['lo' + k + 'R']: e.loR, ['n' + k + 'R']: e.nR });
    }
    return o;
  };
  const tRef = Number.isFinite(opt.now) ? opt.now - ED_LAG : n ? T[n - 1].t : 0, m = fit(T, tRef);
  const res = { n, nL: m.nL, nS: m.nS, rL: r4(m.rL), rS: r4(m.rS), aL: r4(m.aL), aS: r4(m.aS), aL0: r4(m.aL0), aS0: r4(m.aS0), loL: r4(m.loL), loS: r4(m.loS),
    aLR: r4(m.aLR), aSR: r4(m.aSR), loLR: r4(m.loLR), loSR: r4(m.loSR), nLR: m.nLR, nSR: m.nSR, tRef, from: n ? T[0].t : 0, to: n ? T[n - 1].t : 0 };
  if (n < 120) return { ...res, why: 'few' };
  const t0 = T[0].t, t1 = T[n - 1].t, cuts = [0.55, 0.7, 0.85].map(q => t0 + (t1 - t0) * q).concat(Infinity), test = [];
  let testFrom = null;
  for (let j = 0; j < 3; j++) {
    const kn = cuts[j] - ED_LAG, tr = T.filter(x => x.t < kn), te = T.filter(x => x.t >= cuts[j] && x.t < cuts[j + 1]);
    if (tr.length < 80 || !te.length) continue;
    if (testFrom == null) testFrom = cuts[j];
    const f = fit(tr, kn);
    for (const x of te) { const ok = (x.L ? f.nL : f.nS) >= ED_MIN, b = x.L ? f.rL : f.rS; test.push({ p: ok ? edgePred(x.L ? f.aL : f.aS, x.rr) : b, b, y: x.y, rr: x.rr, L: x.L, ok }); }
  }
  const N = test.length;
  if (N < 40) return { ...res, why: 'fewTest', nTest: N };
  const K = test.filter(x => x.ok), brier = mean(test.map(x => (x.p - x.y) ** 2)), brier0 = mean(test.map(x => (x.b - x.y) ** 2));
  const tab = A => ({ n: A.length, rate: r4(mean(A.map(x => x.y))), pred: r4(mean(A.map(x => x.p))), base: r4(mean(A.map(x => x.b))) });
  return { ...res, nTest: N, nOk: K.length, testFrom, brier: r4(brier), brier0: r4(brier0), skill: brier0 > 0 ? r4(1 - brier / brier0) : 0,
    rrTab: ED_RR.map(([lo, hi]) => tab(K.filter(x => x.rr >= lo && x.rr < hi))), sideTab: [true, false].map(L => tab(K.filter(x => x.L === L))) };
}
// Dùng cách tính theo R:R cho một hướng khi hướng đó có đủ lệnh đã có kết quả và kiểm tra trên giai đoạn mới không kém rõ tỷ lệ chung
function edgeOk(ed, L) { return !!ed && (L ? ed.nL : ed.nS) >= ED_MIN && !(ed.skill < -0.01); }

/* ---------- Giá cao nhất / thấp nhất dự kiến (1–6 tháng) ---------- */
// Xác suất giá (log) chạm mức m > 0 trong h nến: chuyển động Brown có độ trôi mu và độ lệch sig mỗi nến
function pHit(m, mu, sig, h) {
  const s = sig * Math.sqrt(h), e = 2 * mu * m / (sig * sig);
  const b = e > 700 ? 0 : Math.exp(e) * Phi((-m - mu * h) / s);
  return Math.min(1, 1 - Phi((m - mu * h) / s) + b);
}
// Mức m mà giá cao nhất trong h nến vượt qua với xác suất p (p = 0.5: trung vị)
function maxLevel(mu, sig, h, p = 0.5) {
  let lo = 0, hi = Math.abs(mu) * h + 9 * sig * Math.sqrt(h);
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (pHit(m, mu, sig, h) > p) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// a: kết quả analyzeCoin; months: số tháng (30 ngày); tilt: P(tăng) − P(đỉnh). Trả về tỷ lệ so với giá hiện tại.
// Độ biến động lấy từ nến ngày (180 ngày) nếu có, không thì từ nến 4H. Tín hiệu kỹ thuật chỉ ảnh hưởng khoảng 1 tuần đầu.
function extremes(a, months, tilt = 0) {
  const d1 = a.tfs['1d'] && a.tfs['1d'].c && a.tfs['1d'].c.length > 60 ? a.tfs['1d'] : null, t = d1 || a.tfs['4h'];
  if (!t || !t.c) return null;
  const per = d1 ? 1 : 6, c = t.c, n = c.length, r = [];
  for (let i = Math.max(1, n - (d1 ? 180 : 259)); i < n; i++) r.push(Math.log(c[i] / c[i - 1]));
  if (r.length < 20) return null;
  const mean = r.reduce((s, x) => s + x, 0) / r.length;
  const sig = Math.sqrt(r.reduce((s, x) => s + (x - mean) ** 2, 0) / (r.length - 1));
  if (!(sig > 0)) return null;
  const h = months * 30 * per, mu = tilt * 0.12 * sig * Math.min(h, 7 * per) / h;
  const up = maxLevel(mu, sig, h), dn = maxLevel(-mu, sig, h);
  return { months, hi: Math.exp(up), lo: Math.exp(-dn), sig, per };
}

/* ---------- Bảng Cao nhất / Thấp nhất bản 21.5: 1 giờ, 4 giờ, 24 giờ và 1–6 tháng ---------- */
// Hiệu chỉnh và kiểm chứng ngày 23/12/2026 trên nến Binance thật: nến ngày của 530 coin (2024–2026) và nến giờ của 165 coin.
// Mỗi mức là giá mà giá có khả năng p chạm tới trong thời gian đó (p = 8/10, 5/10, 2/10; bảng hiện mức 5/10,
// từ bản 21.6 bảng chi tiết mỗi mã hiện thêm mức gần 8/10 và mức xa 2/10).
const HL_P = [0.8, 0.5, 0.2];
// Khung giờ: σ mỗi giờ = √(w·P24² + (1 − w)·(S4/2)²). P24 = biến động theo biên độ cao/thấp (Parkinson) của 24 nến 1 giờ đã đóng,
// S4 = độ lệch chuẩn 258 lợi suất nến 4 giờ đã đóng (43 ngày). Cao nhất = e^(k·σ·√H) − 1, Thấp nhất = 1 − e^(−k·σ·√H).
// k học trên khoảng 0.9 triệu mốc giờ; 24 giờ lấy tỷ lệ phía giảm/phía tăng từ 2.7 năm nến ngày để không nghiêng theo giai đoạn giảm gần đây.
const HL_K = {
  h1: { H: 1, w: 0.8, up: [0.152, 0.484, 1.068], dn: [0.181, 0.526, 1.095] },
  h4: { H: 4, w: 0.8, up: [0.172, 0.499, 1.078], dn: [0.210, 0.570, 1.186] },
  h24: { H: 24, w: 0.5, up: [0.192, 0.532, 1.157], dn: [0.226, 0.587, 1.210] }
};
// Khung tháng: giá đi ngẫu nhiên không tăng kỳ vọng (độ trôi log −σ²/2), không hệ số học thêm. σ ngày = độ lệch 180 nến ngày;
// thiếu nến ngày thì HL_F43 × S4 × √6. Biến động rất cao thường giảm dần: σ trên HL_S0 (5.4%/ngày) được kéo về HL_S0·√(σ/HL_S0).
const HL_S0 = 0.054, HL_F43 = 1.1;
// Kết quả kiểm chứng (tỷ lệ chạm thực tế, %), để hiển thị cơ sở trong app. Mức 5/10: h1, h4, h24 theo từng nửa thời gian,
// m = trung bình từng khung 1–6 tháng, mHalf = từng nửa năm. Bản 21.6 (đo 23/12 bằng chính hlVol/hlLevels trên 54.185 mốc giờ
// của 165 coin và nến ngày của 530 coin): mức gần 8/10 (near) và mức xa 2/10 (far) ở 1 giờ, 4 giờ, 24 giờ theo từng nửa thời gian,
// nearM/farM = trung bình từng khung 1–6 tháng, nearMHalf/farMHalf = từng nửa năm.
const HL_CHECK = { h1: [44, 53], h4: [44, 53], h24: [42, 57], m: [45, 65], mHalf: [29, 87], oldUp: [31, 40], oldDn: [53, 74],
  near: [73, 84], far: [15, 27], nearM: [77, 91], farM: [18, 31], nearMHalf: [67, 97], farMHalf: [11, 56], between: [54, 60] };
// Độ biến động cho bảng: by = nến theo khung ('1h', '4h', '1d'); nến cuối chưa đóng (closed === false) không tính
function hlVol(by) {
  const nC = k => !k || !k.length ? 0 : k[k.length - 1].closed === false ? k.length - 1 : k.length;
  const sdr = (k, n, N) => {
    const r = [];
    for (let i = Math.max(1, n - N); i < n; i++) { const x = Math.log(k[i].c / k[i - 1].c); if (isFinite(x)) r.push(x); }
    if (r.length < 20) return NaN;
    const m = r.reduce((s, x) => s + x, 0) / r.length;
    return Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / (r.length - 1));
  };
  const k1 = by['1h'], k4 = by['4h'], kd = by['1d'], n1 = nC(k1), n4 = nC(k4), nd = nC(kd);
  const s4 = n4 >= 21 ? sdr(k4, n4, 258) : NaN;
  let pk = NaN;
  if (n1 >= 24) {
    let q = 0, n = 0;
    for (let i = n1 - 24; i < n1; i++) { const x = k1[i]; if (x.h > 0 && x.l > 0 && x.h >= x.l) { const v = Math.log(x.h / x.l); q += v * v; n++; } }
    if (n >= 20) pk = Math.sqrt(q / n / (4 * Math.LN2));
  }
  const bl = w => pk > 0 && s4 > 0 ? Math.sqrt(w * pk * pk + (1 - w) * (s4 / 2) ** 2) : NaN;
  let sdRaw = NaN, src = '';
  if (nd >= 181) { sdRaw = sdr(kd, nd, 180); src = 'd'; }
  if (!(sdRaw > 0) && s4 > 0) { sdRaw = HL_F43 * s4 * Math.sqrt(6); src = n4 >= 259 ? 'h4' : 'h4n'; }
  const sd = sdRaw > HL_S0 ? HL_S0 * Math.sqrt(sdRaw / HL_S0) : sdRaw;
  return { pk, s4, s1: bl(HL_K.h1.w), s24: bl(HL_K.h24.w), sd: sd > 0 ? sd : NaN, sdRaw, src, n1, n4, nd };
}
// Hệ số x để mức chạm (log) = x·a với a = σ√ngày; dn: phía giảm. Giá đi ngẫu nhiên có độ trôi log −σ²/2.
function hlX(a, p, dn) {
  let lo = 0, hi = 15;
  for (let i = 0; i < 50; i++) {
    const x = (lo + hi) / 2;
    const P = dn ? 1 - Phi(x - a / 2) + Math.exp(x * a) * Phi(-x - a / 2) : 1 - Phi(x + a / 2) + Math.exp(-x * a) * Phi(-x + a / 2);
    if (P > p) lo = x; else hi = x;
  }
  return (lo + hi) / 2;
}
// Mức cao nhất (up, tỷ lệ tăng) và thấp nhất (dn, tỷ lệ giảm) theo HL_P cho key 'h1' | 'h4' | 'h24' | số tháng (30 ngày)
function hlLevels(v, key) {
  if (!v) return null;
  const K = HL_K[key];
  if (K) {
    const s = key === 'h24' ? v.s24 : v.s1; if (!(s > 0)) return null;
    const a = s * Math.sqrt(K.H);
    return { key, H: K.H, a, up: K.up.map(k => Math.exp(k * a) - 1), dn: K.dn.map(k => 1 - Math.exp(-k * a)), src: 'h' };
  }
  const m = +key; if (!(m >= 1 && m <= 12) || !(v.sd > 0)) return null;
  const a = v.sd * Math.sqrt(30 * m);
  return { key: m, H: 720 * m, a, up: HL_P.map(p => Math.exp(hlX(a, p, 0) * a) - 1), dn: HL_P.map(p => 1 - Math.exp(-hlX(a, p, 1) * a)), src: v.src };
}

/* ---------- Backtest ---------- */
// Quét từng nến lịch sử, chỉ dùng dữ liệu quá khứ. Thắng = giá giảm ≥ 1.5 ATR trước khi tăng 1 ATR, trong H nến.
function backtest(k, H = 12, step = 1) {
  const stats = {}, buckets = [0, 0, 0, 0, 0].map(() => ({ n: 0, w: 0 }));
  for (const s in ALL_SIGNALS) stats[s] = { n: 0, w: 0 };
  let base = { n: 0, w: 0 }, baseL = { n: 0, w: 0 };
  const start = 220;
  for (let i = start; i < k.length - H; i += step) {
    const slice = k.slice(Math.max(0, i - 299), i + 1).map(x => ({ ...x, closed: true }));
    const a = analyzeTF(slice);
    const A = a.A[a.A.length - 1], e = k[i].c;
    let out = 0;
    for (let j = i + 1; j <= i + H; j++) {
      const up = k[j].h >= e + A, dn = k[j].l <= e - 1.5 * A;
      if (up && dn) { out = -1; break; } if (up) { out = -1; break; } if (dn) { out = 1; break; }
    }
    const win = out === 1 ? 1 : 0;
    base.n++; base.w += win;
    const keys = Object.keys(a.ev);
    for (const s of keys) { stats[s].n++; stats[s].w += win; }
    // Long thắng = tăng 1.5 ATR trước khi giảm 1 ATR
    let outL = 0;
    for (let j = i + 1; j <= i + H; j++) {
      const dn = k[j].l <= e - A, up = k[j].h >= e + 1.5 * A;
      if (dn) { outL = -1; break; } if (up) { outL = 1; break; }
    }
    const winL = outL === 1 ? 1 : 0; baseL.n++; baseL.w += winL;
    for (const s of Object.keys(a.evL)) { stats[s].n++; stats[s].w += winL; }
    const sc = peakScore(a.ev).score;
    const b = Math.min(4, Math.floor(sc / 20)); buckets[b].n++; buckets[b].w += win;
  }
  return { stats, base, baseL, buckets, H };
}
// Hệ số hiệu chỉnh: tỷ lệ thắng của tín hiệu / tỷ lệ nền, co về 1 khi mẫu nhỏ
function calibrate(bt, prior = 8) {
  const w = {}, brS = bt.base.n ? bt.base.w / bt.base.n : 0.3, brL = bt.baseL && bt.baseL.n ? bt.baseL.w / bt.baseL.n : 0.3;
  for (const s in bt.stats) {
    const { n, w: win } = bt.stats[s], br = s in SIGNALS_L ? brL : brS;
    const rate = (win + prior * br) / (n + prior);
    w[s] = Math.max(0.5, Math.min(1.6, rate / (br || 0.3)));
  }
  return w;
}

/* ---------- Giao dịch thử bằng tiền ảo ---------- */
// Phí taker mỗi chiều trên Binance (chưa giảm giá BNB): Spot 0,1%, Futures 0,05%
const FEE = { spot: 0.001, fut: 0.0005 };
const HOUR = 3600e3;
// Coin có hợp đồng vĩnh cửu USDT để Short không (null = chưa biết, ví dụ khi chạy giả lập)
function hasPerp(id) {
  if (!futInfo.coins) return null;
  return !!perpOf(id);
}
// Tên hợp đồng vĩnh cửu USDT của coin trên Binance Futures (ví dụ PEPE → 1000PEPE: mỗi đơn vị là 1000 PEPE), null nếu không có
function perpOf(id) {
  if (!futInfo.coins) return null;
  const alias = { LUNA: 'LUNA2', RAY: 'RAYSOL', DODO: 'DODOX' }[id];
  return [id, '1000' + id, '10000' + id, '1000000' + id, '1M' + id, alias].find(x => x && futInfo.coins.has(x + 'USDT')) || null;
}
// o = { id, side: 'long'|'short', market, entry, sl, tp: [tp1, tp2?], qty, fee, at, exp }
function paperNew(o) {
  const p = { ...o, st: 'wait', fill: null, filledAt: null, left: 1, slNow: o.sl, pnl: 0, fees: 0, risk0: 0, tp1Hit: false, exits: [], next: o.at };
  if (o.market) fillAt(p, o.entry, o.at);
  return p;
}
function fillAt(p, px, t) {
  const f = p.qty * px * p.fee;
  p.st = 'open'; p.fill = px; p.filledAt = t; p.fees += f; p.pnl -= f; p.risk0 = p.qty * Math.abs(px - p.sl);
}
function closePart(p, frac, px, t, why) {
  frac = Math.min(frac, p.left);
  const q = p.qty * frac, f = q * px * p.fee;
  p.pnl += q * (px - p.fill) * (p.side === 'long' ? 1 : -1) - f; p.fees += f;
  p.left = Math.round((p.left - frac) * 1e6) / 1e6;
  p.exits.push({ frac, px, t, why });
  if (p.left <= 0) { p.left = 0; p.st = 'closed'; p.closedAt = t; p.why = why; }
}
// Một nến (hoặc giá hiện tại). Thận trọng: nến chạm cả cắt lỗ và chốt lời thì tính cắt lỗ trước;
// nến vừa khớp lệnh chờ chỉ xét cắt lỗ. Chạm chốt lời 1: đóng một nửa, dời cắt lỗ về giá vào (hòa vốn).
function stepBar(p, b, t, live) {
  const L = p.side === 'long';
  // Nến đã đóng mở cửa vượt mức (nhảy giá): khớp ở giá mở cửa. Giá hiện tại: coi giá đi liên tục, khớp đúng ở mức đặt.
  const at = lvl => live ? lvl : L ? Math.min(lvl, b.o) : Math.max(lvl, b.o);
  if (p.st === 'wait') {
    if (b.t != null && b.t >= p.exp) { p.st = 'cancel'; p.closedAt = p.exp; p.why = 'exp'; return; }
    if (!(L ? b.l <= p.entry : b.h >= p.entry)) return;
    fillAt(p, at(p.entry), t);
    if (L ? b.l <= p.slNow : b.h >= p.slNow) closePart(p, p.left, p.slNow, t, 'sl');
    return;
  }
  if (p.st !== 'open') return;
  if (L ? b.l <= p.slNow : b.h >= p.slNow) {
    closePart(p, p.left, at(p.slNow), t, p.tp1Hit ? (p.trail && p.slNow !== p.fill ? 'trail' : 'be') : 'sl');
    return;
  }
  if (!p.tp1Hit && (L ? b.h >= p.tp[0] : b.l <= p.tp[0])) {
    p.tp1Hit = true;
    if (p.tp[1] || p.trail > 0) { closePart(p, 0.5, p.tp[0], t, 'tp1'); p.slNow = p.fill; }
    else { closePart(p, p.left, p.tp[0], t, 'tp1'); return; }
  }
  // Cắt lỗ trượt (nếu chọn): phần còn lại theo giá tốt nhất − m·ATR, không lùi lại, không thấp hơn giá vào; không chốt ở chốt lời 2
  if (p.tp1Hit && p.trail > 0 && p.atr > 0 && p.st === 'open') {
    p.best = L ? Math.max(p.best || p.fill, b.h) : Math.min(p.best || p.fill, b.l);
    const ts = L ? p.best - p.trail * p.atr : p.best + p.trail * p.atr;
    p.slNow = L ? Math.max(p.slNow, ts) : Math.min(p.slNow, ts);
    return;
  }
  if (p.tp1Hit && p.tp[1] && p.st === 'open' && (L ? b.h >= p.tp[1] : b.l <= p.tp[1])) closePart(p, p.left, p.tp[1], t, 'tp2');
}
// Cập nhật lệnh thử: các nến ĐÃ ĐÓNG mở sau lần xét trước, rồi giá hiện tại. Trả về true nếu trạng thái đổi.
function paperStep(p, bars, px, now = Date.now(), barMs = HOUR) {
  if (p.st !== 'open' && p.st !== 'wait') return false;
  const before = p.st + p.left + p.exits.length;
  for (const b of bars || []) {
    if (b.t < p.next || b.closed === false || b.t + barMs > now) continue;
    stepBar(p, b, b.t + barMs);
    p.next = b.t + barMs;
    if (p.st !== 'open' && p.st !== 'wait') break;
  }
  if (p.st === 'wait' && now >= p.exp) { p.st = 'cancel'; p.closedAt = p.exp; p.why = 'exp'; }
  if ((p.st === 'open' || p.st === 'wait') && px > 0) stepBar(p, { o: px, h: px, l: px, c: px }, now, true);
  return before !== p.st + p.left + p.exits.length;
}
function paperClose(p, px, now = Date.now(), why = 'manual') {
  if (p.st === 'wait') { p.st = 'cancel'; p.closedAt = now; p.why = 'user'; return p; }
  if (p.st === 'open' && px > 0) closePart(p, p.left, px, now, why);
  return p;
}
// Lãi/lỗ tạm tính của phần còn mở (đã trừ phí đóng lệnh dự kiến)
function paperOpenPnl(p, px) {
  if (p.st !== 'open' || !(px > 0)) return p.st === 'open' ? p.pnl : 0;
  const q = p.qty * p.left;
  return p.pnl + q * (px - p.fill) * (p.side === 'long' ? 1 : -1) - q * px * p.fee;
}
function paperStats(list, start) {
  const done = list.filter(p => p.st === 'closed').sort((a, b) => a.closedAt - b.closedAt);
  let eq = start, peak = start, mdd = 0, gw = 0, gl = 0;
  const curve = [{ t: done.length ? done[0].filledAt : Date.now(), v: start }];
  for (const p of done) {
    eq += p.pnl; peak = Math.max(peak, eq); mdd = Math.max(mdd, (peak - eq) / peak);
    if (p.pnl > 0) gw += p.pnl; else gl -= p.pnl;
    curve.push({ t: p.closedAt, v: eq });
  }
  const rs = done.map(p => p.pnl / (p.risk0 || 1)), wins = done.filter(p => p.pnl > 0).length;
  return { n: done.length, wins, rate: done.length ? wins / done.length : 0, pnl: eq - start, bal: eq,
    avgR: rs.length ? rs.reduce((s, x) => s + x, 0) / rs.length : 0, pf: gl ? gw / gl : gw ? Infinity : 0, mdd,
    best: done.length ? Math.max(...done.map(p => p.pnl)) : 0, worst: done.length ? Math.min(...done.map(p => p.pnl)) : 0, curve };
}

/* ---------- Máy tính khối lượng, đòn bẩy và giới hạn lỗ mỗi ngày ---------- */
const LEVS = [1, 2, 3, 5, 10, 20, 50];
// Tỷ lệ ký quỹ duy trì ở bậc nhỏ nhất của Binance Futures, lấy thận trọng: BTC, ETH 0,5%; coin khác 1%
const mmrOf = id => id === 'BTC' || id === 'ETH' ? 0.005 : 0.01;
// Giá thanh lý ước tính của một vị thế ký quỹ Isolated (ký quỹ = giá trị lệnh / đòn bẩy), theo công thức của Binance, bỏ qua phí.
// Long 1 lần: không bị thanh lý (trả về 0).
function liqPrice(e, lev, L, mmr = 0.01) { return L ? Math.max(0, e * (1 - 1 / lev) / (1 - mmr)) : e * (1 + 1 / lev) / (1 + mmr); }
// Khối lượng sao cho nếu chạm cắt lỗ thì số tiền lỗ, gồm phí vào và ra lệnh, đúng bằng % rủi ro của vốn.
// o = { acc, riskPct, entry, sl, tp?, side: 'long'|'short', acct: 'fut'|'spot', mmr? }
function sizeCalc(o) {
  const L = o.side !== 'short', e = +o.entry, sl = +o.sl, tp = +o.tp || 0, acc = +o.acc, risk = +o.riskPct;
  const fee = FEE[o.acct] ?? FEE.fut, mmr = o.mmr ?? 0.01, errs = [];
  if (!(acc > 0)) errs.push('acc');
  if (!(risk > 0)) errs.push('risk');
  if (!(e > 0)) errs.push('entry');
  if (!(sl > 0)) errs.push('sl');
  else if (e > 0 && (L ? sl >= e : sl <= e)) errs.push('slSide');
  if (tp && e > 0 && (L ? tp <= e : tp >= e)) errs.push('tpSide');
  if (!L && o.acct === 'spot') errs.push('spotShort');
  if (errs.length) return { errs };
  const riskUsd = acc * risk / 100, per = Math.abs(e - sl) + fee * (e + sl);
  let qty = riskUsd / per, capped = false;
  if (o.acct === 'spot' && qty * e * (1 + fee) > acc) { qty = acc / (e * (1 + fee)); capped = true; }
  const notional = qty * e, loss = qty * per, slPct = Math.abs(e - sl) / e;
  const gain = tp ? qty * (Math.abs(tp - e) - fee * (e + tp)) : 0;
  // Mỗi mức đòn bẩy: ký quỹ cần, giá thanh lý. 'liq' = bị thanh lý trước khi chạm cắt lỗ, 'cash' = không đủ vốn ký quỹ,
  // 'tight' = giá thanh lý cách giá vào chưa tới 2 lần khoảng cắt lỗ (nhảy giá mạnh có thể bị thanh lý), 'ok' = an toàn.
  const rows = o.acct === 'spot' ? [] : LEVS.map(lev => {
    const liq = liqPrice(e, lev, L, mmr), margin = notional / lev, dist = liq > 0 ? Math.abs(liq - e) / e : 1;
    return { lev, margin, liq, dist, st: (L ? liq >= sl : liq <= sl) ? 'liq' : margin > acc ? 'cash' : dist < 2 * slPct ? 'tight' : 'ok' };
  });
  // Đòn bẩy cao nhất mà giá thanh lý vẫn cách giá vào ít nhất 2 lần khoảng cắt lỗ
  const safe = Math.max(1, Math.min(125, Math.floor(1 / (mmr + 2 * slPct * (L ? 1 - mmr : 1 + mmr)))));
  // Gợi ý: mức thấp nhất vừa an toàn vừa chỉ cần ký quỹ tối đa nửa vốn
  const rec = rows.find(r => r.st === 'ok' && r.margin <= acc / 2) || rows.find(r => r.st === 'ok') || null;
  return { errs, L, e, sl, tp, acc, risk, fee, mmr, riskUsd, qty, notional, loss, gain, rr: tp ? gain / loss : 0, slPct, need: notional / acc, capped, rows, rec, safe };
}
// Đầu ngày theo giờ trên máy người dùng
function dayStart(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; }
// Giao dịch thử trong ngày: số dư lúc đầu ngày, lãi/lỗ đã chốt hôm nay, số lệnh đã đóng, chuỗi thua liên tiếp gần nhất hôm nay
function paperDay(list, start, now = Date.now()) {
  const t0 = dayStart(now), done = list.filter(p => p.st === 'closed' && p.closedAt <= now).sort((a, b) => a.closedAt - b.closedAt);
  let bal0 = start, pnl = 0, n = 0, streak = 0;
  for (const p of done) {
    if (p.closedAt < t0) { bal0 += p.pnl; continue; }
    pnl += p.pnl; n++; streak = p.pnl < 0 ? streak + 1 : 0;
  }
  return { bal0, pnl, n, streak };
}
// Lệnh thật ghi trong nhật ký ở một ngày (YYYY-MM-DD). Nhật ký không có khối lượng nên quy đổi: R × % rủi ro mỗi lệnh ≈ % vốn.
function journalDay(entries, date, riskPct) {
  const res = journalStats(entries.filter(e => e.date === date)).res.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  let r = 0, streak = 0;
  for (const e of res) { if (e.r != null) r += e.r; streak = (e.r != null ? e.r < 0 : e.pnlPct < 0) ? streak + 1 : 0; }
  return { r, n: res.length, streak, pct: r * riskPct };
}
// lim = { loss: % vốn đầu ngày, streak: số lệnh thua liên tiếp }; 0 = tắt
function dayCheck(lostPct, streak, lim) {
  const byLoss = lim.loss > 0 && lostPct >= lim.loss - 1e-9, byStreak = lim.streak > 0 && streak >= lim.streak;
  return { byLoss, byStreak, hit: byLoss || byStreak, leftPct: lim.loss > 0 ? Math.max(0, lim.loss - lostPct) : Infinity };
}

/* ---------- Bảng điểm tín hiệu ---------- */
// Một lệnh theo kế hoạch. p0 = giá lúc có tín hiệu; bars = các nến SAU thời điểm đó.
// Giá trong vùng vào: vào ngay ở p0. Giá chưa tới vùng: lệnh chờ ở mép vùng, chờ tối đa W nến. Giá đã qua vùng: bỏ qua.
// Thoát toàn bộ ở chốt lời 1 hoặc cắt lỗ, quá H nến thì đóng theo giá. Nến chạm cả hai mức: tính cắt lỗ.
// Kết quả r tính theo R (1R = khoảng cách vào lệnh tới cắt lỗ), đã trừ phí hai chiều.
function evalTrade(bars, p0, pl, L, opt = {}) {
  const W = opt.W ?? 6, H = opt.H ?? 30, fee = opt.fee ?? FEE.spot, tol = opt.tol ?? 0;
  const { eLo, eHi, sl, tp } = pl;
  let entry = null, j0 = 0, fb = -1;
  const res = (out, x, j) => ({ out, entry, exit: x, j, fb, j0, r: ((L ? x - entry : entry - x) - fee * (entry + x)) / Math.abs(entry - sl) });
  if (p0 >= eLo - tol && p0 <= eHi + tol) entry = p0;
  else if (L ? p0 < eLo : p0 > eHi) return { out: 'past' };
  else {
    const lim = L ? eHi : eLo;
    for (let j = 0; j < Math.min(W, bars.length); j++) {
      const b = bars[j];
      if (L ? b.l <= lim : b.h >= lim) { entry = L ? Math.min(lim, b.o) : Math.max(lim, b.o); j0 = j; fb = j; break; }
    }
    if (entry == null) return { out: bars.length >= W ? 'nofill' : 'open' };
    const b = bars[j0];
    if (L ? b.l <= sl : b.h >= sl) return res('sl', sl, j0);
    j0++;
  }
  if (!(Math.abs(entry - sl) > 0) || (L ? entry <= sl : entry >= sl)) return { out: 'past' };
  const end = Math.min(bars.length, j0 + H);
  for (let j = j0; j < end; j++) {
    const b = bars[j];
    if (L ? b.l <= sl : b.h >= sl) return res('sl', L ? Math.min(sl, b.o) : Math.max(sl, b.o), j);
    if (L ? b.h >= tp : b.l <= tp) return res('tp', tp, j);
  }
  if (bars.length >= j0 + H) return res('time', bars[j0 + H - 1].c, j0 + H - 1);
  return { out: 'open', entry };
}
// Bản 21: "thắng" = chạm chốt lời 1 trước cắt lỗ khi giữ lệnh tới lúc chạm một trong hai mức (theo dõi tối đa 30 ngày = 180 nến 4 giờ).
// Chỉ chấm khi đã có đủ 30 ngày dữ liệu sau lúc vào lệnh, để các lệnh gần đây không bị lệch về những lệnh chạm nhanh.
// Trả về { y: 1 (chạm chốt lời 1 trước) hoặc 0 (chạm cắt lỗ trước), r: lãi/lỗ theo R đã trừ phí, e: giá khớp }, hoặc null khi chưa biết.
const HOLD_L = 180;
function holdOut(bars, p0, pl, L, opt = {}) {
  const z = evalTrade(bars, p0, pl, L, { ...opt, H: HOLD_L });
  if ((z.out !== 'tp' && z.out !== 'sl') || bars.length < z.j0 + HOLD_L) return null;
  return { y: z.out === 'tp' ? 1 : 0, r: z.r, e: z.entry };
}
// Giá vào dự kiến của một kế hoạch: giá hiện tại khi đang trong vùng vào, mép gần của vùng khi đang chờ giá (đúng chỗ lệnh khớp khi
// chạy lại quá khứ). R:R ghi trên kế hoạch tính từ giữa vùng vào nên thường cao hơn R:R tại giá vào thật (22/12/2026: trung vị 0,85 lần).
function entryAt(pl, L, st, p) { return st === 'in' && p > 0 ? p : L ? pl.eHi : pl.eLo; }
// R:R tại giá vào e: lãi tới chốt lời 1 chia lỗ tới cắt lỗ; 0 khi e không nằm giữa cắt lỗ và chốt lời
function rrAt(L, e, sl, tp) { const w = L ? tp - e : e - tp, r = L ? e - sl : sl - e; return w > 0 && r > 0 ? w / r : 0; }
// Mức tín hiệu giống bảng Tín hiệu: 3 = mạnh, 2 = LONG/SHORT, 1 = nghiêng, 0 = chờ
// Xu hướng khung 4 giờ: 1 = tăng (giá và EMA50 cùng trên EMA200), -1 = giảm (cùng dưới), 0 = chưa rõ
function trend4h(t4) {
  const n = t4 && t4.c ? t4.c.length - 1 : -1; if (n < 0 || !t4.e50 || !t4.e200) return 0;
  const c = t4.c[n], e50 = t4.e50[n], e200 = t4.e200[n];
  if (!isFinite(c) || !isFinite(e50) || !isFinite(e200)) return 0;
  return c > e200 && e50 > e200 ? 1 : c < e200 && e50 < e200 ? -1 : 0;
}
// Bản 20: chỉ gắn nhãn Nghiêng/LONG/SHORT khi cùng chiều xu hướng 4 giờ. Đo 9,5 tháng trên 60 coin Binance (3–12/2026):
// tín hiệu ngược xu hướng thua sau phí ở cả hai nửa giai đoạn, tín hiệu khi xu hướng chưa rõ cũng thua. null = giữ, 'against' | 'mixed' = chặn
// Bản 21.4: Short khi giá đã thấp hơn EMA20 khung 4 giờ từ EXT_SHORT lần ATR trở lên (tính cả nến 4 giờ đang chạy) cũng chặn, lý do 'stretch'.
// Đo 20/8–16/12/2026 trên 513 coin (chạy lại bảng từng giờ, chốt lời 1,5%, cắt lỗ 4%, phí 0,10%): nhóm này thắng 61,6%, ròng −0,70%/lệnh,
// kém hơn các lệnh Short còn lại ở cả 4 giai đoạn và cả 2 nửa danh sách coin.
const EXT_SHORT = 3;
function trendGate(a, L) {
  const t4 = a && a.tfs && a.tfs['4h'], em = trend4h(t4);
  if (em !== (L ? 1 : -1)) return em === 0 ? 'mixed' : 'against';
  return !L && t4 && isFinite(t4.ext) && t4.ext <= -EXT_SHORT ? 'stretch' : null;
}
function sigLevel(a) {
  const diff = a.scoreL - a.score, L = diff > 0, sc = L ? a.scoreL : a.score, ad = Math.abs(diff);
  const raw = ad >= 15 && sc >= 60 ? 3 : ad >= 15 && sc >= 45 ? 2 : ad >= 8 && sc >= 25 ? 1 : 0, gate = raw ? trendGate(a, L) : null;
  return { L, sc, raw, gate, level: gate ? 0 : raw };
}
// Chạy lại tín hiệu trên dữ liệu quá khứ của một coin (khung 4H + 1D; không có 1H và dữ liệu phái sinh lịch sử).
// Mỗi coin chỉ giữ một lệnh mỗi lúc. Mốc so sánh: ở mỗi mốc thời gian chọn hướng ngẫu nhiên, cùng cách vào và thoát lệnh.
function replayCoin(id, data, opt = {}) {
  const k4 = data.k4.filter(x => x.closed !== false), k1 = data.k1 ? data.k1.filter(x => x.closed !== false) : null, d1 = data.d1 || null;
  const step = opt.step || 2, W = opt.W ?? 6, H = opt.H ?? 30, w = opt.weights || {}, n4 = opt.n4 || 260, n1 = opt.n1 || 160;
  const acct = opt.account || 10000, riskPct = opt.risk || 1, atrM = opt.atrMult || 0.5, btc = opt.btc || null;
  const feeOf = L => L && !opt.futOnly ? FEE.spot : FEE.fut;
  const rnd = rng(seedOf(id + ':rnd'));
  const trades = [], base = [], fcs = [], gated = []; let nofill = 0, busy = -1, busyG = -1, hi = 0, di = 0, bi = 0, fi = 0, ended = false;
  const frs = data.fr || [], ois = data.oi || [];   // lịch sử funding (đã quy về 8 giờ) và hợp đồng mở 4 giờ, nếu có
  const start = Math.max(60, Math.min(n4 - 1, k4.length - 40));
  for (let i = start; i < k4.length - 1; i += step) {
    const tEnd = k4[i].t + 4 * HOUR;
    const by = { '4h': k4.slice(Math.max(0, i - n4 + 1), i + 1) };
    if (k1) { while (hi < k1.length && k1[hi].t + HOUR <= tEnd) hi++; if (hi >= 60) by['1h'] = k1.slice(Math.max(0, hi - n1), hi); }
    if (d1) { while (di < d1.length && d1[di].t + 86400e3 <= tEnd) di++; if (di >= 60) by['1d'] = d1.slice(Math.max(0, di - 300), di); }
    let a;
    try { a = analyzeCoin(by, null, w, false); } catch { continue; }
    const t4 = a.tfs['4h'], p0 = k4[i].c, bars = k4.slice(i + 1);
    // chấm tiên đoán giá đúng công thức của bảng (khung 4H, có độ nghiêng), kết quả là giá đóng cửa sau h nến
    if (opt.fc !== false) {
      const tilt = a.spec.up - a.spec.top;
      for (const [key, h] of FC_H) if (i + h < k4.length) { const f = forecast(t4, h, tilt, {}, { per: 6 }); fcs.push([key, k4[i].t, fcPit(f, k4[i + h].c), f.pUp, k4[i + h].c > p0 ? 1 : 0]); }
    }
    if (ended) continue;
    const planOf = L => { const pl = (L ? longPlan : tradePlan)(t4, acct, riskPct, atrM); return { ...pl, tp: pl.targets[0] }; };
    // Dữ liệu dùng chung cho các lệnh của mốc này, chỉ tính khi cần: xu hướng BTC, biến động, chế độ thị trường, dòng tiền, hồ sơ khối lượng
    let cx = null;
    const ctx = () => {
      if (cx) return cx;
      let trend = null;
      if (btc && id !== 'BTC') { while (bi < btc.length && btc[bi].t + 86400e3 <= tEnd) bi++; trend = btcTrend(btc.slice(Math.max(0, bi - 200), bi)); }
      const vg = volFit(t4.c, 500);
      return (cx = { trend, vg, rg: regimeOf(t4, vg ? vg.vr : 1), cv: cvdOf(by['4h']), vp: volProfile(by['4h'], 120, 40) });
    };
    const feat = (L, pl) => {
      const { trend, vg, rg, cv, vp } = ctx(), vq = vpRel(vp, pl, L);
      return { al: trend && trend.dir !== 'flat' ? (L === (trend.dir === 'up') ? 1 : -1) : 0, vr: vg ? vg.vr : 1, ra: regAlign(rg, L), cf: cvdFlow(cv, L), cd: cvdDiv(cv, L),
        vs: vq ? (vq.sup ? 1 : 0) : null, vo: vq ? (vq.obs != null ? 1 : 0) : null, vq };
    };
    // mốc so sánh: hướng ngẫu nhiên, cùng cách vào và thoát lệnh; kèm đặc trưng để học mô hình chẩn đoán (cả lúc chưa có tín hiệu)
    const Lr = rnd() < 0.5, pr = planOf(Lr), rr = evalTrade(bars, p0, pr, Lr, { W, H, fee: feeOf(Lr), tol: pr.atr * 0.15 });
    if (rr.out === 'tp' || rr.out === 'sl' || rr.out === 'time') {
      const b = { r: rr.r, L: Lr };
      if (opt.dx !== false) {
        const tb = pr.atr * 0.15, stb = p0 >= pr.eLo - tb && p0 <= pr.eHi + tb ? 'in' : 'wait';
        b.t = k4[i].t; b.y = rr.out === 'tp' ? 1 : 0; b.rr = pr.rr[0]; b.rf = rrAt(Lr, rr.entry, pr.sl, pr.tp);
        const hb = holdOut(bars, p0, pr, Lr, { W, fee: feeOf(Lr), tol: pr.atr * 0.15 }); b.yl = hb ? hb.y : null; b.rl = hb ? hb.r : null;
        b.f = dxRow({ sc: Lr ? a.scoreL : a.score, so: Lr ? a.score : a.scoreL, L: Lr, rr: pr.rr[0], slPct: pr.slPct, wide: pr.wide, conf: Lr ? a.stateL === 'confirmed' : a.state === 'collapsed', st: stb, ...feat(Lr, pr) });
      }
      base.push(b);
    }
    const s = sigLevel(a);
    // Tín hiệu bị chặn vì ngược hoặc chưa rõ xu hướng 4 giờ: vẫn chấm riêng (một lệnh mỗi lúc) để bảng điểm cho thấy bộ lọc có ích hay không
    if (s.gate && s.raw >= 2 && i > busyG) {
      const pg = planOf(s.L), tg = pg.atr * 0.15;
      const sg = (s.L ? p0 <= pg.sl : p0 >= pg.sl) ? 'x' : p0 >= pg.eLo - tg && p0 <= pg.eHi + tg ? 'in' : (s.L ? p0 > pg.eHi : p0 < pg.eLo) ? 'wait' : 'past';
      if (sg === 'in' || sg === 'wait') {
        const rg = evalTrade(bars, p0, pg, s.L, { W, H, fee: feeOf(s.L), tol: tg });
        if (rg.out === 'tp' || rg.out === 'sl' || rg.out === 'time') { gated.push({ t: k4[i].t, L: s.L, lv: s.raw, g: s.gate, out: rg.out, r: rg.r }); busyG = i + 1 + rg.j; }
        else if (rg.out === 'nofill') busyG = i + W;
      }
    }
    if (i <= busy) continue;
    if (s.level < 2) continue;
    const pl = planOf(s.L); let lv = s.level; if (pl.wide && lv === 3) lv = 2;
    const tol = pl.atr * 0.15, dist = (pl.entry / p0 - 1) * 100;
    const st = (s.L ? p0 <= pl.sl : p0 >= pl.sl) ? 'x' : p0 >= pl.eLo - tol && p0 <= pl.eHi + tol ? 'in' : (s.L ? p0 > pl.eHi : p0 < pl.eLo) ? 'wait' : 'past';
    if (st === 'x' || st === 'past') continue;
    const r = evalTrade(bars, p0, pl, s.L, { W, H, fee: feeOf(s.L), tol });
    if (r.out === 'past') continue;
    if (r.out === 'open') { ended = true; continue; }
    if (r.out === 'nofill') { nofill++; busy = i + W; continue; }
    const { trend, vg, rg, cv } = ctx();
    const conf = s.L ? a.stateL === 'confirmed' : a.state === 'collapsed';
    const lt = light({ id, level: lv, L: s.L, sc: s.sc, conf, st, dist, rr: pl.rr[0], wide: pl.wide, slPct: pl.slPct, btc: trend, live: false }).c;
    const { al, ra, cf, cd, vs, vo, vq } = feat(s.L, pl);
    const f = lrRow({ sc: s.sc, ad: Math.abs(a.scoreL - a.score), lv, L: s.L, rr: pl.rr[0], slPct: pl.slPct, conf, st, al, vr: vg ? vg.vr : 1, ra, cf, cd, vs, vo });
    const fx = { entry: r.entry, fb: r.fb, j: r.j0 }, fee = feeOf(s.L);
    let ex = {};
    for (const key of Object.keys(EXITS)) { const z = exitSim(bars, fx, pl, s.L, key, { fee }); if (!z) { ex = null; break; } ex[key] = z.r; }
    if (ex) for (const kk of STOP_K) { const z = exitSim(bars, fx, pl, s.L, 'tp1', { fee, k: kk }); if (!z) { ex = null; break; } ex['k' + kk] = z.r; }
    const mx = excursion(bars, fx, pl, s.L, r.j);
    const mac = macroCover(tEnd) ? (macroNear(tEnd, 24, 4).length ? 1 : 0) : null;   // có tin vĩ mô Mỹ trong 24 giờ tới (hoặc vừa ra trong 4 giờ)
    const ck = ckCode3(rg ? rg.key : null, trend ? trend.dir : null, s.L, id === 'BTC', mac, pl.rr[0], pl.wide);   // 3 câu của bảng hỏi chấm được trên quá khứ
    while (fi < frs.length && frs[fi].t <= tEnd) fi++;
    const fr0 = fi ? frs[fi - 1] : null, frv = fr0 && tEnd - fr0.t <= 24 * HOUR ? fr0.r8 : null, fc = fundGroup(frv, s.L);
    const oc = oiChange(ois, tEnd), oq = oiGroup(oc);
    const hl = holdOut(bars, p0, pl, s.L, { W, fee, tol });
    trades.push({ t: k4[i].t, L: s.L, lv, sc: s.sc, out: r.out, r: r.r, rr: pl.rr[0], wide: pl.wide, btc: trend ? trend.dir : null, lt, rg: rg ? rg.key : null, ra, cf, cd, cv: !!cv, vs, vo, thin: vq ? vq.thin : null, ex, mae: mx ? mx.mae : null, mfe: mx ? mx.mfe : null, mac, ck, fc, fr: frv, oq, oc, f, yl: hl ? hl.y : null, rl: hl ? hl.r : null, rf: rrAt(s.L, r.entry, pl.sl, pl.tp) });
    busy = i + 1 + r.j;
  }
  return { id, trades, base, nofill, fcs, gated, from: k4[Math.min(start, k4.length - 1)].t, to: k4[k4.length - 1].t };
}
function rStats(list) {
  const n = list.length, wins = list.filter(x => x.r > 0).length, sum = list.reduce((s, x) => s + x.r, 0);
  return { n, wins, rate: n ? wins / n : 0, avgR: n ? sum / n : 0, sumR: sum };
}
// Gộp kết quả nhiều coin thành bảng điểm
function scorecard(runs) {
  const all = runs.flatMap(x => x.trades), base = runs.flatMap(x => x.base), G = runs.flatMap(x => x.gated || []);
  const al = x => x.btc === 'up' || x.btc === 'down' ? (x.L ? x.btc === 'up' : x.btc === 'down') : null;
  const byReg = {};
  for (const k in REGIMES) { const g = all.filter(x => x.rg === k); byReg[k] = { all: rStats(g), long: rStats(g.filter(x => x.L)), short: rStats(g.filter(x => !x.L)) }; }
  return {
    byReg, regWith: rStats(all.filter(x => x.ra === 1)), regAgainst: rStats(all.filter(x => x.ra === -1)), regNone: rStats(all.filter(x => x.rg && x.ra === 0)),
    cvdWith: rStats(all.filter(x => x.cv && x.cf > 0.01)), cvdAgainst: rStats(all.filter(x => x.cv && x.cf < -0.01)), cvdN: all.filter(x => x.cv).length,
    divWith: rStats(all.filter(x => x.cd === 1)), divAgainst: rStats(all.filter(x => x.cd === -1)),
    vpSup: rStats(all.filter(x => x.vs === 1)), vpNoSup: rStats(all.filter(x => x.vs === 0)), vpObs: rStats(all.filter(x => x.vo === 1)), vpClear: rStats(all.filter(x => x.vo === 0)),
    vpThin: rStats(all.filter(x => x.thin === true)), vpN: all.filter(x => x.vs != null).length, ...exitStats(all),
    macIn: rStats(all.filter(x => x.mac === 1)), macOut: rStats(all.filter(x => x.mac === 0)), macN: all.filter(x => x.mac != null).length,
    ckOk: rStats(all.filter(x => x.ck === 'ooo')), ckRest: rStats(all.filter(x => x.ck && x.ck !== 'ooo')), ckWarn: rStats(all.filter(x => x.ck && x.ck !== 'ooo' && !x.ck.includes('b'))),
    ckBad: rStats(all.filter(x => x.ck && x.ck.includes('b'))), ckN: all.filter(x => x.ck).length,
    ckQ: { trend: rStats(all.filter(x => x.ck && x.ck[0] !== 'o')), event: rStats(all.filter(x => x.ck && x.ck[1] !== 'o')), stop: rStats(all.filter(x => x.ck && x.ck[2] !== 'o')) },
    frHot: rStats(all.filter(x => x.fc === 'hot')), frNorm: rStats(all.filter(x => x.fc === 'norm')), frCold: rStats(all.filter(x => x.fc === 'cold')), frN: all.filter(x => x.fc).length,
    oiUp: rStats(all.filter(x => x.oq === 'up')), oiFlat: rStats(all.filter(x => x.oq === 'flat')), oiDown: rStats(all.filter(x => x.oq === 'down')), oiN: all.filter(x => x.oq).length,
    all: rStats(all), green: rStats(all.filter(x => x.lt === 'g')), notGreen: rStats(all.filter(x => x.lt !== 'g')),
    gated: rStats(G), gatedAgainst: rStats(G.filter(x => x.g === 'against')), gatedMixed: rStats(G.filter(x => x.g === 'mixed')), gatedStretch: rStats(G.filter(x => x.g === 'stretch')),
    long: rStats(all.filter(x => x.L)), short: rStats(all.filter(x => !x.L)),
    strong: rStats(all.filter(x => x.lv === 3)), normal: rStats(all.filter(x => x.lv === 2)),
    aligned: rStats(all.filter(x => al(x) === true)), against: rStats(all.filter(x => al(x) === false)), rr15: rStats(all.filter(x => x.rr >= 1.5)),
    base: rStats(base), baseLong: rStats(base.filter(x => x.L)), baseShort: rStats(base.filter(x => !x.L)),
    nofill: runs.reduce((s, x) => s + x.nofill, 0), coins: runs.length,
    from: Math.min(...runs.map(x => x.from)), to: Math.max(...runs.map(x => x.to))
  };
}

/* ---------- Danh mục ---------- */
function portfolio(trades, prices) {
  const pos = {}; let realized = 0, fees = 0;
  const sorted = [...trades].sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.ts - b.ts);
  for (const t of sorted) {
    const p = pos[t.coin] || (pos[t.coin] = { qty: 0, cost: 0, realized: 0, invested: 0 });
    const fee = +t.fee || 0; fees += fee;
    if (t.side === 'buy') { p.cost += t.qty * t.price + fee; p.qty += +t.qty; p.invested += t.qty * t.price + fee; }
    else {
      const q = Math.min(+t.qty, p.qty), avg = p.qty ? p.cost / p.qty : 0;
      const r = q * (t.price - avg) - fee; p.realized += r; realized += r;
      p.cost -= avg * q; p.qty -= q;
    }
  }
  let value = 0, cost = 0;
  const rows = Object.entries(pos).map(([coin, p]) => {
    const price = prices[coin] ?? 0, val = p.qty * price, avg = p.qty > 1e-12 ? p.cost / p.qty : 0;
    value += val; cost += p.cost;
    return { coin, qty: p.qty, avg, price, value: val, unreal: val - p.cost, unrealPct: p.cost ? (val / p.cost - 1) * 100 : 0, realized: p.realized };
  }).filter(r => r.qty > 1e-12 || Math.abs(r.realized) > 0);
  rows.forEach(r => r.weight = value ? r.value / value : 0);
  const hhi = rows.reduce((s, r) => s + r.weight ** 2, 0);
  return { rows, value, cost, unreal: value - cost, unrealPct: cost ? (value / cost - 1) * 100 : 0, realized, fees, hhi };
}
// Lịch sử giá trị danh mục từ nến ngày → max drawdown
function equityCurve(trades, daily) {
  const days = (daily.BTC || Object.values(daily)[0] || []).map(x => x.t);
  const curve = [];
  for (const t of days) {
    const ds = new Date(t + 864e5).toISOString().slice(0, 10);
    const hold = {};
    for (const tr of trades) if ((tr.date || '') < ds) hold[tr.coin] = (hold[tr.coin] || 0) + (tr.side === 'buy' ? 1 : -1) * tr.qty;
    let v = 0;
    for (const c in hold) { const k = daily[c]; if (!k) continue; const x = k.find(y => y.t === t); if (x) v += Math.max(0, hold[c]) * x.c; }
    curve.push({ t, v });
  }
  let peak = 0, mdd = 0;
  for (const p of curve) { if (p.v > peak) peak = p.v; if (peak > 0) mdd = Math.min(mdd, p.v / peak - 1); }
  return { curve, mdd };
}
function correlation(daily, coins, n = 60) {
  const rets = {};
  for (const c of coins) { const k = (daily[c] || []).slice(-n - 1); rets[c] = k.slice(1).map((x, i) => Math.log(x.c / k[i].c)); }
  const m = {};
  for (const a of coins) { m[a] = {}; for (const b of coins) m[a][b] = corr(rets[a], rets[b]); }
  return m;
}
function corr(x, y) {
  const n = Math.min(x.length, y.length); if (n < 5) return NaN;
  x = x.slice(-n); y = y.slice(-n);
  const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; }
  return sxy / Math.sqrt(sx * sy || 1e-18);
}

/* ---------- Nhật ký → trọng số cá nhân ---------- */
const MISTAKES = { early: 'Vào sớm trước xác nhận', moveSL: 'Dời stop-loss', fomo: 'FOMO / đuổi giá', size: 'Khối lượng quá lớn', cutWin: 'Chốt lời quá sớm', noPlan: 'Không có kế hoạch' };
function journalStats(entries) {
  const done = entries.filter(e => e.exit && e.entry);
  const res = done.map(e => {
    const dir = e.dir === 'long' ? 1 : -1;
    const pnlPct = dir * (e.exit / e.entry - 1) * 100;
    const r = e.sl && Math.abs(e.sl - e.entry) > 0 ? dir * (e.exit - e.entry) / Math.abs(e.entry - e.sl) : null;
    return { ...e, pnlPct, r, win: pnlPct > 0 };
  });
  const bySig = {}, byMis = {}, byEmo = {};
  for (const e of res) {
    for (const s of e.signals || []) { const b = bySig[s] || (bySig[s] = { n: 0, w: 0, r: 0 }); b.n++; b.w += e.win; b.r += e.r || 0; }
    for (const m of e.mistakes || []) { const b = byMis[m] || (byMis[m] = { n: 0, w: 0 }); b.n++; b.w += e.win; }
    if (e.emotion) { const b = byEmo[e.emotion] || (byEmo[e.emotion] = { n: 0, w: 0 }); b.n++; b.w += e.win; }
  }
  const n = res.length, w = res.filter(e => e.win).length;
  const rs = res.filter(e => e.r != null);
  return { res, n, w, rate: n ? w / n : 0, avgR: rs.length ? rs.reduce((s, e) => s + e.r, 0) / rs.length : 0, bySig, byMis, byEmo };
}
// Trọng số cá nhân: tỷ lệ thắng của tín hiệu trong nhật ký, co về 50% với 4 lệnh giả định
function personalWeights(js) {
  const w = {};
  for (const s in ALL_SIGNALS) { const b = js.bySig[s]; if (!b) continue; w[s] = Math.max(0.6, Math.min(1.4, ((b.w + 2) / (b.n + 4)) / 0.5)); }
  return w;
}

/* ---------- Chế độ thị trường: xu hướng tăng / giảm, đi ngang, nén chặt, biến động mạnh ---------- */
// Từ một khung đã phân tích (analyzeTF): hiệu suất xu hướng Kaufman (ER) 30 nến = quãng đi thẳng ÷ tổng quãng đi,
// độ dốc EMA50 trong 10 nến tính bằng ATR, độ rộng Bollinger so với 120 nến gần nhất và biến động hiện tại so với dài hạn (GARCH).
const REGIMES = {
  up: { name: 'Xu hướng tăng', icon: '↗', hint: 'giá đi lên khá đều, các nhịp giảm ngắn. Lệnh Long thuận chiều thường dễ hơn, Short là đi ngược.' },
  down: { name: 'Xu hướng giảm', icon: '↘', hint: 'giá đi xuống khá đều, các nhịp hồi lên ngắn. Lệnh Short thuận chiều thường dễ hơn, Long là bắt dao rơi.' },
  range: { name: 'Đi ngang', icon: '↔', hint: 'giá dao động qua lại trong một vùng. Mua gần hỗ trợ, bán gần kháng cự; các cú phá vỡ hay thất bại.' },
  squeeze: { name: 'Nén chặt', icon: '◆', hint: 'biến động co lại rất hẹp, thường sắp có một cú bung mạnh nhưng chưa biết hướng. Nên chờ nến xác nhận.' },
  wild: { name: 'Biến động mạnh', icon: '⚡', hint: 'giá giật mạnh hơn bình thường nhiều. Cắt lỗ dễ bị quét: giảm khối lượng hoặc đứng ngoài.' }
};
function regimeOf(t, vr) {
  if (!t || !t.c || t.c.length < 60) return null;
  const c = t.c, n = c.length, i = n - 1, N = 30;
  let path = 0; for (let j = n - N; j < n; j++) path += Math.abs(c[j] - c[j - 1]);
  const er = path > 0 ? Math.abs(c[i] - c[i - N]) / path : 0;
  const A = t.A[i], e50 = t.e50, slope = A > 0 ? (e50[i] - e50[i - 10]) / A : 0;
  const win = t.BW.slice(-120).filter(Number.isFinite), b = t.BW[i];
  const bbPct = win.length >= 40 && Number.isFinite(b) ? win.filter(x => x < b).length / win.length : 0.5;
  if (vr == null) { const g = volFit(c, 500); vr = g ? g.vr : 1; }
  let key = 'range';
  if (vr >= 1.6) key = 'wild';
  else if (er >= 0.3 && slope >= 0.25 && c[i] > e50[i]) key = 'up';
  else if (er >= 0.3 && slope <= -0.25 && c[i] < e50[i]) key = 'down';
  else if (bbPct <= 0.08 && vr < 0.9) key = 'squeeze';
  return { key, ...REGIMES[key], er, slope, bbPct, vr };
}
// +1: lệnh cùng chiều xu hướng của chính coin đó, −1: ngược chiều, 0: không có xu hướng
const regAlign = (r, L) => !r ? 0 : r.key === 'up' ? (L ? 1 : -1) : r.key === 'down' ? (L ? -1 : 1) : 0;

/* ---------- Dòng tiền chủ động: delta khối lượng và CVD từ nến Binance ---------- */
// Cột 9 của nến Binance là khối lượng do người MUA chủ động khớp (taker buy). Bán chủ động = tổng − mua chủ động.
// delta = mua chủ động − bán chủ động; CVD = delta cộng dồn. Phân kỳ: giá lập đỉnh (đáy) mới trong 6 nến gần nhất
// nhưng CVD không lập đỉnh (đáy) mới so với 24 nến trước đó.
function cvdOf(k, M = 60) {
  if (!k || k.length < 40) return null;
  const kk = k.slice(-M), m = kk.length;
  let have = 0; for (const x of kk) if (Number.isFinite(x.tb) && x.v > 0) have++;
  if (have < m * 0.8) return null;
  const d = kk.map(x => Number.isFinite(x.tb) && x.v > 0 ? 2 * Math.min(x.tb, x.v) - x.v : 0);
  const cvd = []; let s = 0; for (const v of d) cvd.push(s += v);
  const share = n => { let b = 0, v = 0; for (let j = m - n; j < m; j++) if (Number.isFinite(kk[j].tb) && kk[j].v > 0) { b += Math.min(kk[j].tb, kk[j].v); v += kk[j].v; } return v > 0 ? b / v : 0.5; };
  const r20 = share(20), r6 = share(6), R = 6, P0 = Math.max(0, m - 30);
  const mx = (a, i0, i1) => { let z = -Infinity; for (let j = i0; j < i1; j++) z = Math.max(z, a[j]); return z; };
  const mn = (a, i0, i1) => { let z = Infinity; for (let j = i0; j < i1; j++) z = Math.min(z, a[j]); return z; };
  const H = kk.map(x => x.h), Lw = kk.map(x => x.l);
  let div = null;
  if (mx(H, m - R, m) > mx(H, P0, m - R) && mx(cvd, m - R, m) < mx(cvd, P0, m - R)) div = 'bear';
  else if (mn(Lw, m - R, m) < mn(Lw, P0, m - R) && mn(cvd, m - R, m) > mn(cvd, P0, m - R)) div = 'bull';
  const pc = kk[m - 1].c / kk[Math.max(0, m - 21)].c - 1, dc = cvd[m - 1] - cvd[Math.max(0, m - 21)];
  const vol = kk.slice(-20).reduce((t, x) => t + x.v, 0) || 1;
  return { r20, r6, div, pc, flow: dc / vol, agree: Math.sign(pc) === Math.sign(dc) ? 1 : -1, cvd: cvd.map(v => v / vol), n: m };
}
// Đặc trưng cho mô hình xác suất: dòng tiền chủ động 20 nến (theo hướng lệnh) và phân kỳ CVD (theo hướng lệnh)
const cvdFlow = (cv, L) => cv ? +((2 * cv.r20 - 1) * (L ? 1 : -1)).toFixed(4) : 0;
const cvdDiv = (cv, L) => !cv || !cv.div ? 0 : (cv.div === 'bull') === L ? 1 : -1;

/* ---------- Các lệnh đang mở có chạy cùng nhau không ---------- */
// pos: [{ id, L, risk }]; rho(a, b): tương quan lợi suất 4H khoảng 30 ngày (null nếu chưa đủ dữ liệu).
// Tương quan theo hướng = s_a·s_b·ρ (Long +1, Short −1). Hai lệnh cùng hướng trên hai coin tương quan cao gần như là một lệnh lớn;
// hai lệnh ngược hướng trên hai coin tương quan cao thì triệt tiêu nhau. Số lệnh độc lập tương đương = (Σr)² / (rᵀ|ρ|r):
// tính trên độ lớn tương quan (bỏ qua hướng) để cặp triệt tiêu không bị đếm thành hai cược riêng.
// Cặp chưa có dữ liệu tính tương quan 0.5 (mức thường gặp giữa các coin) để không đánh giá quá lạc quan.
function exposure(pos, rho, thr = 0.6) {
  const n = pos.length; if (!n) return null;
  const s = pos.map(p => p.L ? 1 : -1), r = pos.map(p => p.risk > 0 ? p.risk : 1);
  const C = pos.map((p, i) => pos.map((q, j) => {
    if (i === j || p.id === q.id) return 1;
    const v = rho(p.id, q.id); return v == null || !isFinite(v) ? null : v;
  }));
  const pairs = []; let unk = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const v = C[i][j]; if (v == null) { unk++; continue; }
    const sv = s[i] * s[j] * v;
    if (Math.abs(sv) >= thr) pairs.push({ a: i, b: j, rho: v, sv });
  }
  const par = pos.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i]));
  for (const p of pairs) if (p.sv >= thr) par[f(p.a)] = f(p.b);
  const G = {}; pos.forEach((_, i) => (G[f(i)] = G[f(i)] || []).push(i));
  const clusters = Object.values(G).filter(g => g.length > 1).map(g => {
    const ps = pairs.filter(p => p.sv >= thr && g.includes(p.a) && g.includes(p.b));
    const Ls = g.map(i => pos[i].L);
    return { idx: g, ids: g.map(i => pos[i].id), dir: Ls.every(x => x) ? 'long' : Ls.every(x => !x) ? 'short' : 'mixed', rho: ps.reduce((t, p) => t + p.rho, 0) / (ps.length || 1), risk: g.reduce((t, i) => t + r[i], 0) };
  }).sort((x, y) => y.idx.length - x.idx.length || y.risk - x.risk);
  const hedges = pairs.filter(p => p.sv <= -thr).map(p => ({ a: p.a, b: p.b, ids: [pos[p.a].id, pos[p.b].id], rho: p.rho }));
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += r[i]; for (let j = 0; j < n; j++) den += r[i] * r[j] * Math.abs(C[i][j] ?? 0.5); }
  const neff = den > 1e-12 ? Math.min(n, Math.max(1, num * num / den)) : n;
  return { n, neff, clusters, hedges, unk, C, sumRisk: num, corrRisk: Math.sqrt(Math.max(0, den)) };
}

/* ---------- Lệnh thật trong nhật ký đang mở: giá đang ở đâu giữa cắt lỗ và chốt lời ---------- */
// near: còn cách cắt lỗ dưới 25% quãng từ giá vào tới cắt lỗ (tương tự với chốt lời) thì báo “gần”.
function jWatch(e, p, near = 0.25) {
  if (!e || e.exit || !(e.entry > 0) || !(p > 0)) return null;
  const L = e.dir === 'long', s = L ? 1 : -1, en = +e.entry;
  const sl = e.sl > 0 && s * (en - e.sl) > 0 ? +e.sl : null, tp = e.tp > 0 && s * (e.tp - en) > 0 ? +e.tp : null;
  const risk = sl ? Math.abs(en - sl) : null, toSL = sl ? s * (p - sl) : null, toTP = tp ? s * (tp - p) : null;
  let st = null;
  if (sl && toSL <= 0) st = 'slHit';
  else if (tp && toTP <= 0) st = 'tpHit';
  else if (sl && toSL <= near * risk) st = 'slNear';
  else if (tp && toTP <= near * Math.abs(tp - en)) st = 'tpNear';
  return { L, st, sl, tp, pnlPct: s * (p / en - 1) * 100, r: risk ? s * (p - en) / risk : null,
    toSLPct: sl ? toSL / p * 100 : null, toTPPct: tp ? toTP / p * 100 : null,
    pos: sl && tp ? (p - sl) / (tp - sl) : null, ent: sl && tp ? (en - sl) / (tp - sl) : null };
}

/* ---------- Giá trực tiếp từng giây (luồng miniTicker của Binance) ---------- */
// Spot: máy chủ chỉ có dữ liệu thị trường của Binance, dự phòng stream.binance.com. Futures USDⓈ-M: đường /market
// (từ 2026 luồng giá Futures phải đi qua đường này, đường /ws cũ không còn đẩy giá).
const WS_SPOT = ['wss://data-stream.binance.vision/stream', 'wss://stream.binance.com:9443/stream', 'wss://stream.binance.com:443/stream'];
const WS_FUT = ['wss://fstream.binance.com/market/stream'];
// Mỗi kết nối chỉ theo dõi các mã cần (dòng đang hiện trên bảng, danh sách theo dõi, lệnh đang mở), tối đa 300 mã Spot và 200 mã Futures.
// Tin đăng ký gửi cách nhau ít nhất 400 ms (Binance giới hạn 5 tin mỗi giây cho mỗi kết nối Spot). Mất kết nối thì tự nối lại, chờ lâu dần.
// o = { WS (lớp WebSocket), onTick(sym, d), onLiq(o, name) (lệnh thanh lý), onState(name, st), spot, fut (danh sách máy chủ), gap, backoff }
// set(spot, fut, futExtra): futExtra là các luồng Futures thêm, dùng nguyên tên (ví dụ '!forceOrder@arr')
function liveFeed(o = {}) {
  const WS = o.WS, onTick = o.onTick || (() => {}), onLiq = o.onLiq || (() => {}), onState = o.onState || (() => {}), now = o.now || Date.now;
  const BACK = o.backoff || [1000, 2000, 5000, 10000, 30000, 60000], GAP = o.gap ?? 400;
  const mk = (name, hosts, max) => ({ name, hosts, max, hi: 0, ws: null, want: new Set(), have: new Set(), extra: [], q: [], qT: null, tries: 0, rt: null, st: 'off', opened: false, id: 1, n: 0, last: 0 });
  const C = { spot: mk('spot', o.spot || WS_SPOT, o.maxSpot || 300), fut: mk('fut', o.fut || WS_FUT, o.maxFut || 200) };
  let on = false;
  const setSt = (c, st) => { if (c.st !== st) { c.st = st; onState(c.name, st); } };
  const pump = c => {
    if (c.qT || !c.q.length || !c.ws || c.ws.readyState !== 1) return;
    try { c.ws.send(JSON.stringify(c.q.shift())); } catch { return; }
    c.qT = setTimeout(() => { c.qT = null; pump(c); }, GAP);
  };
  const queue = (c, method, list) => { for (let i = 0; i < list.length; i += 50) c.q.push({ method, params: list.slice(i, i + 50), id: c.id++ }); pump(c); };
  const sync = c => {
    if (!c.ws || c.ws.readyState !== 1) return;
    const add = [...c.want].filter(s => !c.have.has(s)), del = [...c.have].filter(s => !c.want.has(s));
    if (del.length) queue(c, 'UNSUBSCRIBE', del);
    if (add.length) queue(c, 'SUBSCRIBE', add);
    c.have = new Set(c.want);
  };
  const drop = c => { clearTimeout(c.qT); c.qT = null; c.q = []; c.have = new Set(); const ws = c.ws; c.ws = null; return ws; };
  const close = c => {
    clearTimeout(c.rt); c.rt = null;
    const ws = drop(c);
    if (ws) { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; try { ws.close(); } catch {} }
    setSt(c, 'off');
  };
  const retry = (c, was) => {
    if (!on || !c.want.size) { setSt(c, 'off'); return; }
    if (!was) c.hi++;   // chưa từng mở được: lần sau thử máy chủ dự phòng
    setSt(c, 'retry');
    const wait = BACK[Math.min(c.tries++, BACK.length - 1)];
    clearTimeout(c.rt); c.rt = setTimeout(() => { c.rt = null; connect(c); }, wait);
  };
  const connect = c => {
    if (!on || !WS || c.ws || !c.want.size) return;
    const first = [...c.want].slice(0, 60);
    let ws;
    try { ws = new WS(c.hosts[c.hi % c.hosts.length] + '?streams=' + first.join('/')); } catch { retry(c, false); return; }
    c.ws = ws; c.opened = false; c.have = new Set(first); setSt(c, 'connecting');
    ws.onopen = () => { c.opened = true; c.tries = 0; setSt(c, 'open'); sync(c); };
    ws.onmessage = ev => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      const d = m && m.data; if (!d || !d.e) return;   // trả lời đăng ký, báo lỗi: bỏ qua
      if (d.e === 'forceOrder') { c.n++; c.last = now(); if (d.o) onLiq(d.o, c.name); return; }
      if (d.e !== '24hrMiniTicker' || !d.s) return;
      c.n++; c.last = now();
      onTick(d.s, { c: +d.c, o: +d.o, h: +d.h, l: +d.l, q: +d.q, E: +d.E || 0, fut: c.name === 'fut' });
    };
    ws.onerror = () => {};
    ws.onclose = () => { const was = c.opened; drop(c); retry(c, was); };
  };
  const want = (c, syms, extra = []) => {
    c.extra = [...new Set(extra)].filter(Boolean);
    c.want = new Set([...c.extra, ...[...new Set(syms)].filter(Boolean).slice(0, c.max).map(s => String(s).toLowerCase() + '@miniTicker')]);
    if (!on) return;
    if (!c.want.size) { close(c); return; }
    if (!c.ws && !c.rt) connect(c); else sync(c);
  };
  return {
    set(spot, fut, futExtra) { want(C.spot, spot || []); want(C.fut, fut || [], futExtra || []); },
    start() { if (on) return; on = true; for (const c of Object.values(C)) connect(c); },
    stop() { on = false; for (const c of Object.values(C)) close(c); },
    state() { const s = c => ({ st: c.st, n: c.n, last: c.last, subs: c.want.size - c.extra.length, xs: c.extra.length, host: c.hosts[c.hi % c.hosts.length] }); return { on, spot: s(C.spot), fut: s(C.fut) }; },
    get on() { return on; }
  };
}

/* ---------- Hồ sơ khối lượng (volume profile) ---------- */
// Chia khối lượng của n nến gần nhất vào các ô giá (rải đều từ giá thấp tới giá cao của mỗi nến).
// POC = ô giá có khối lượng lớn nhất; vùng giá trị = 70% khối lượng quanh POC; HVN/LVN = vùng giao dịch dày/mỏng (so với trung bình).
function volProfile(k, n = 120, bins = 40) {
  const a = (k || []).slice(-n).filter(x => x.v > 0 && x.h >= x.l && x.l > 0);
  if (a.length < 30) return null;
  let lo = Infinity, hi = -Infinity;
  for (const x of a) { if (x.l < lo) lo = x.l; if (x.h > hi) hi = x.h; }
  if (!(hi > lo)) return null;
  const st = (hi - lo) / bins, vol = new Array(bins).fill(0);
  for (const x of a) {
    const i0 = Math.min(bins - 1, Math.floor((x.l - lo) / st)), i1 = Math.min(bins - 1, Math.floor((x.h - lo) / st));
    if (i1 === i0) { vol[i0] += x.v; continue; }
    const span = x.h - x.l;
    for (let i = i0; i <= i1; i++) { const bl = lo + i * st; vol[i] += x.v * Math.max(0, Math.min(bl + st, x.h) - Math.max(bl, x.l)) / span; }
  }
  const tot = vol.reduce((s, v) => s + v, 0); if (!(tot > 0)) return null;
  let pi = 0; for (let i = 1; i < bins; i++) if (vol[i] > vol[pi]) pi = i;
  let a0 = pi, a1 = pi, acc = vol[pi];
  while (acc < tot * 0.7 && (a0 > 0 || a1 < bins - 1)) {
    const dn = a0 > 0 ? vol[a0 - 1] : -1, up = a1 < bins - 1 ? vol[a1 + 1] : -1;
    if (up >= dn) acc += vol[++a1]; else acc += vol[--a0];
  }
  const avg = tot / bins, sm = vol.map((v, i) => (vol[i - 1] ?? v) * 0.25 + v * 0.5 + (vol[i + 1] ?? v) * 0.25);
  const node = i => ({ price: lo + (i + 0.5) * st, lo: lo + i * st, hi: lo + (i + 1) * st, v: vol[i] / avg });
  const hvn = [], lvn = [];
  for (let i = 1; i < bins - 1; i++) {
    if (sm[i] >= sm[i - 1] && sm[i] >= sm[i + 1] && sm[i] >= avg * 1.3) hvn.push(node(i));
    if (sm[i] <= sm[i - 1] && sm[i] <= sm[i + 1] && sm[i] <= avg * 0.6) lvn.push(node(i));
  }
  if (!hvn.some(h => Math.abs(h.price - node(pi).price) <= st)) hvn.push(node(pi));
  hvn.sort((x, y) => y.v - x.v);
  return { lo, hi, st, vol, avg, poc: node(pi).price, pocI: pi, vaLo: lo + a0 * st, vaHi: lo + (a1 + 1) * st, hvn, lvn, n: a.length, bins };
}
// Kế hoạch so với hồ sơ khối lượng. sup: có vùng giao dịch dày nằm giữa cắt lỗ và vùng vào, hoặc ngay trong vùng vào
// (lực đỡ cho Long, lực cản cho Short, che chắn điểm cắt lỗ). obs: vùng giao dịch dày gần nhất giữa giá vào và chốt lời 1 (giá dễ chững lại).
// thin: cắt lỗ nằm trong vùng giao dịch mỏng (giá dễ trượt qua nhanh).
function vpRel(vp, pl, L) {
  if (!vp || !pl || !(pl.entry > 0)) return null;
  const e = pl.entry, tp = pl.targets ? pl.targets[0] : pl.tp, A = pl.atr || 0, lo = Math.min, hi = Math.max;
  const inside = (p, a, b) => p >= lo(a, b) && p <= hi(a, b);
  const sup = vp.hvn.some(h => inside(h.price, pl.sl, L ? pl.eLo : pl.eHi) || inside(h.price, pl.eLo, pl.eHi));
  const ahead = vp.hvn.filter(h => inside(h.price, L ? pl.eHi : pl.eLo, tp) && Math.abs(h.price - e) > A * 0.5 && Math.abs(h.price - tp) > vp.st * 0.5)
    .sort((x, y) => Math.abs(x.price - e) - Math.abs(y.price - e));
  const thin = vp.lvn.some(z => pl.sl >= z.lo - vp.st * 0.5 && pl.sl <= z.hi + vp.st * 0.5);
  return { sup, obs: ahead.length ? ahead[0].price : null, thin, inVA: e >= vp.vaLo && e <= vp.vaHi, poc: vp.poc, above: e > vp.poc };
}

/* ---------- Cách thoát lệnh: chốt lời từng phần, cắt lỗ trượt theo ATR, khoảng cắt lỗ (MAE/MFE) ---------- */
const EXITS = {
  tp1: 'Thoát hết ở chốt lời 1 (cách bảng điểm đang chấm)',
  half: 'Chốt 1/2 ở chốt lời 1, dời cắt lỗ về giá vào, phần còn lại ở chốt lời 2 (như giao dịch thử)',
  tr2: 'Chốt 1/2 ở chốt lời 1, phần còn lại cắt lỗ trượt 2 ATR',
  tr3: 'Chốt 1/2 ở chốt lời 1, phần còn lại cắt lỗ trượt 3 ATR',
  all3: 'Không đặt chốt lời, cả lệnh dùng cắt lỗ trượt 3 ATR'
};
const STOP_K = [0.6, 0.8, 1.25];
// Mô phỏng một cách thoát lệnh trên một lệnh đã khớp. f = { entry, fb: nến khớp lệnh chờ (−1 nếu vào ngay), j: nến đầu tiên quản lý lệnh }.
// k = hệ số khoảng cắt lỗ (1 = như kế hoạch). Cắt lỗ trượt: giá tốt nhất từ lúc vào trừ (Long) hoặc cộng (Short) m lần ATR, không lùi lại,
// sau chốt lời 1 không thấp hơn giá vào. Kết quả r theo R của chính khoảng cắt lỗ đó (cùng số tiền rủi ro mỗi lệnh), đã trừ phí hai chiều;
// null nếu dữ liệu chưa đủ để lệnh kết thúc. Nến chạm cả cắt lỗ và chốt lời: tính cắt lỗ trước.
function exitSim(bars, f, pl, L, pol = 'tp1', opt = {}) {
  const fee = opt.fee ?? FEE.spot, k = opt.k ?? 1, A = pl.atr || 0, e = f.entry;
  const m = pol === 'tr2' ? 2 : pol === 'tr3' || pol === 'all3' ? 3 : 0, H = opt.H ?? (m ? 60 : 30);
  const risk = k * Math.abs(e - pl.sl);
  if (!(risk > 0) || !(e > 0)) return null;
  const tp1 = pl.targets ? pl.targets[0] : pl.tp, tp2 = pl.targets ? pl.targets[1] : null;
  let sl = L ? e - risk : e + risk, left = 1, pnl = 0, hit1 = false, best = e;
  const part = (fr, x) => { pnl += fr * ((L ? x - e : e - x) - fee * (e + x)); left -= fr; };
  const out = o => ({ r: pnl / risk, out: o });
  if (f.fb >= 0 && bars[f.fb]) { const b = bars[f.fb]; if (L ? b.l <= sl : b.h >= sl) { part(1, sl); return out('sl'); } }
  const end = Math.min(bars.length, f.j + H);
  for (let j = f.j; j < end; j++) {
    const b = bars[j];
    if (L ? b.l <= sl : b.h >= sl) { part(left, L ? Math.min(sl, b.o) : Math.max(sl, b.o)); return out(hit1 || (m && sl !== (L ? e - risk : e + risk)) ? 'trail' : 'sl'); }
    if (pol !== 'all3' && !hit1 && (L ? b.h >= tp1 : b.l <= tp1)) {
      hit1 = true;
      if (pol === 'tp1' || (pol === 'half' && !tp2)) { part(left, tp1); return out('tp'); }
      part(0.5, tp1); sl = e;
    }
    if (pol === 'half' && hit1 && (L ? b.h >= tp2 : b.l <= tp2)) { part(left, tp2); return out('tp2'); }
    if (m) {
      best = L ? Math.max(best, b.h) : Math.min(best, b.l);
      if (hit1 || pol === 'all3') { const t = L ? best - m * A : best + m * A; sl = L ? Math.max(sl, t) : Math.min(sl, t); }
    }
  }
  if (bars.length >= f.j + H) { part(left, bars[f.j + H - 1].c); return out('time'); }
  return null;
}
// Giá đi ngược tối đa (MAE) và đi đúng hướng tối đa (MFE) trong lúc giữ lệnh, theo R của kế hoạch (nến khớp lệnh chờ chỉ tính MAE)
function excursion(bars, f, pl, L, jEnd) {
  const e = f.entry, d0 = Math.abs(e - pl.sl); if (!(d0 > 0)) return null;
  let mae = 0, mfe = 0;
  for (let j = f.fb >= 0 ? f.fb : f.j; j <= Math.min(jEnd, bars.length - 1); j++) {
    const b = bars[j]; if (!b) continue;
    mae = Math.max(mae, (L ? e - b.l : b.h - e) / d0);
    if (j !== f.fb) mfe = Math.max(mfe, (L ? b.h - e : e - b.l) / d0);
  }
  return { mae, mfe };
}
const qtile = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
// Gộp kết quả các cách thoát trên cùng một bộ lệnh; a1/a2 = trung bình nửa đầu/nửa sau giai đoạn (kiểm tra độ bền)
function exitStats(all) {
  const exT = all.filter(x => x.ex), exits = {};
  if (exT.length) {
    const ts = exT.map(x => x.t).sort((a, b) => a - b), tm = ts[Math.floor(ts.length / 2)];
    for (const key of [...Object.keys(EXITS), ...STOP_K.map(v => 'k' + v)]) {
      const rs = exT.map(x => ({ r: x.ex[key], t: x.t })).filter(x => isFinite(x.r));
      exits[key] = { ...rStats(rs), a1: rStats(rs.filter(x => x.t < tm)).avgR, a2: rStats(rs.filter(x => x.t >= tm)).avgR };
    }
  }
  const W = all.filter(x => x.out === 'tp' && x.mae != null).map(x => x.mae), Ls = all.filter(x => x.out === 'sl' && x.mfe != null).map(x => x.mfe);
  const mx = { nW: W.length, mae50: qtile(W, 0.5), mae80: qtile(W, 0.8), mae90: qtile(W, 0.9), nL: Ls.length, mfe50: qtile(Ls, 0.5),
    l05: Ls.length ? Ls.filter(v => v >= 0.5).length / Ls.length : 0, l1: Ls.length ? Ls.filter(v => v >= 1).length / Ls.length : 0 };
  return { exits, mx, exN: exT.length };
}
// Cách thoát tốt hơn rõ rệt so với thoát hết ở chốt lời 1: hơn ít nhất 0,05R mỗi lệnh và hơn ở cả nửa đầu lẫn nửa sau giai đoạn
function exitBest(ex, keys = Object.keys(EXITS), minN = 100) {
  const b = ex && ex.tp1; if (!b || b.n < minN) return null;
  let best = null;
  for (const key of keys) { if (key === 'tp1') continue; const x = ex[key]; if (x && x.n >= minN && x.avgR >= b.avgR + 0.05 && x.a1 > b.a1 && x.a2 > b.a2 && (!best || x.avgR > ex[best].avgR)) best = key; }
  return best;
}
// Hệ số ATR cho cắt lỗ trượt: 2 hoặc 3, theo cách nào cho kết quả tốt hơn trong bảng điểm (mặc định 3)
const trailM = ex => ex && ex.tr2 && ex.tr3 && ex.tr2.n >= 50 && ex.tr2.avgR > ex.tr3.avgR ? 2 : 3;
// Cắt lỗ trượt kiểu chandelier cho lệnh đang mở: giá tốt nhất từ lúc vào trừ (Long) hoặc cộng (Short) m lần ATR
function chandelier(bars, since, L, A, m = 3) {
  const b = (bars || []).filter(x => x.t + HOUR > since); if (!b.length || !(A > 0)) return null;
  const best = L ? Math.max(...b.map(x => x.h)) : Math.min(...b.map(x => x.l));
  return { best, stop: L ? best - m * A : best + m * A };
}
// Giờ đóng nến tiếp theo (Binance chia nến theo giờ UTC)
const nextClose = (ms, now = Date.now()) => Math.floor(now / ms) * ms + ms;

/* ---------- Lịch tin vĩ mô Mỹ (FOMC, CPI, NFP) ---------- */
// Giờ công bố chính thức theo giờ New York: FOMC 14:00, CPI và báo cáo việc làm 8:30 (đã đổi sang UTC, có tính giờ mùa hè của Mỹ).
// Nguồn: federalreserve.gov (lịch họp FOMC) và bls.gov (lịch công bố CPI, Employment Situation). Lịch FOMC năm 2027 là dự kiến.
const MACRO = {
  fomc: { name: 'Fed công bố lãi suất (FOMC)', short: 'FOMC' },
  cpi: { name: 'Lạm phát Mỹ (CPI)', short: 'CPI' },
  nfp: { name: 'Báo cáo việc làm Mỹ (NFP)', short: 'NFP' }
};
const MACRO_EV = ('nfp 2026-07-02T12:30,cpi 2026-07-14T12:30,fomc 2026-07-29T18:00,nfp 2026-08-07T12:30,cpi 2026-08-12T12:30,' +
  'nfp 2026-09-04T12:30,cpi 2026-09-11T12:30,fomc 2026-09-16T18:00,nfp 2026-10-02T12:30,cpi 2026-10-14T12:30,fomc 2026-10-28T18:00,' +
  'nfp 2026-11-06T13:30,cpi 2026-11-10T13:30,nfp 2026-12-04T13:30,fomc 2026-12-09T19:00,cpi 2026-12-10T13:30,' +
  'nfp 2027-01-08T13:30,cpi 2027-01-13T13:30,fomc 2027-01-27T19:00,nfp 2027-02-05T13:30,cpi 2027-02-11T13:30,' +
  'nfp 2027-03-05T13:30,cpi 2027-03-10T13:30,fomc 2027-03-17T18:00,nfp 2027-04-02T12:30,cpi 2027-04-13T12:30,fomc 2027-04-28T18:00,' +
  'nfp 2027-05-07T12:30,cpi 2027-05-12T12:30,nfp 2027-06-04T12:30,fomc 2027-06-09T18:00,cpi 2027-06-10T12:30,' +
  'nfp 2027-07-02T12:30,cpi 2027-07-14T12:30,fomc 2027-07-28T18:00,nfp 2027-08-06T12:30,cpi 2027-08-11T12:30,' +
  'nfp 2027-09-03T12:30,cpi 2027-09-14T12:30,fomc 2027-09-15T18:00,nfp 2027-10-08T12:30,cpi 2027-10-14T12:30,fomc 2027-10-27T18:00,' +
  'nfp 2027-11-05T12:30,cpi 2027-11-10T13:30,fomc 2027-11-17T19:00,nfp 2027-12-03T13:30,cpi 2027-12-10T13:30')
  .split(',').map(s => { const [k, d] = s.split(' '); return { k, t: Date.parse(d + ':00Z'), tent: k === 'fomc' && d >= '2027' }; }).sort((a, b) => a.t - b.t);
const MACRO_FROM = Date.parse('2026-07-01T00:00:00Z'), MACRO_TO = MACRO_EV[MACRO_EV.length - 1].t;
const macroOf = e => ({ ...e, ...MACRO[e.k] });
// Tin từ 2 giờ trước tới `hours` giờ tới
function macroNext(now = Date.now(), hours = 72) { return MACRO_EV.filter(e => e.t >= now - 2 * HOUR && e.t <= now + hours * HOUR).map(macroOf); }
// Tin mà thời điểm t nằm trong khoảng từ `before` giờ trước tin tới `after` giờ sau tin
function macroNear(t, before = 24, after = 4) { return MACRO_EV.filter(e => t >= e.t - before * HOUR && t <= e.t + after * HOUR).map(macroOf); }
function macroCover(t) { return t >= MACRO_FROM && t <= MACRO_TO; }

/* ---------- Mã bị Binance gắn nhãn theo dõi hoặc sắp hủy niêm yết ---------- */
// Nhãn "Monitoring" (Binance đang theo dõi, có thể hủy niêm yết) và "Seed" (dự án mới, rủi ro cao) lấy từ danh sách sản phẩm của
// binance.com; lịch hủy niêm yết Spot lấy từ mục thông báo Delisting (tiêu đề "Binance Will Delist A, B on 2026-12-22").
// Hợp đồng Futures sắp ngừng: exchangeInfo đặt ngày giao (deliveryDate) thật thay cho năm 2100.
const BAPI = 'https://www.binance.com/bapi';
function parseDelist(arts) {
  const out = {};
  for (const a of arts || []) {
    const m = /^Binance Will Delist (.+?) on (\d{4}-\d{2}-\d{2})/i.exec(String(a && a.title || '').trim());
    if (!m) continue;
    const at = Date.parse(m[2] + 'T03:00:00Z'); if (!Number.isFinite(at)) continue;
    for (const s of m[1].split(/\s*,\s*|\s+and\s+|\s*&\s*/i)) {
      const id = s.trim().toUpperCase();
      if (!/^[A-Z0-9]{1,15}$/.test(id)) continue;
      if (!out[id] || out[id].at < at) out[id] = { at, title: String(a.title).slice(0, 160), code: a.code || '' };
    }
  }
  return out;
}
function tagsOf(products) {
  const mon = new Set(), seed = new Set();
  for (const p of products || []) {
    if (!p || !p.b || p.st !== 'TRADING' || !Array.isArray(p.tags)) continue;
    if (p.tags.includes('Monitoring')) mon.add(p.b);
    if (p.tags.includes('Seed')) seed.add(p.b);
  }
  return { mon, seed };
}
async function fetchFlags() {
  const [pr, cm] = await Promise.allSettled([
    getJSON(`${BAPI}/asset/v2/public/asset-service/product/get-products?includeEtf=true`, 25000),
    getJSON(`${BAPI}/apex/v1/public/apex/cms/article/list/query?type=1&pageNo=1&pageSize=20&catalogId=161`, 15000)
  ]);
  const out = { t: Date.now(), mon: [], seed: [], delist: {}, ok: { tags: false, delist: false } };
  const list = pr.status === 'fulfilled' && pr.value && pr.value.data;
  if (Array.isArray(list) && list.length > 100) { const g = tagsOf(list); out.mon = [...g.mon].sort(); out.seed = [...g.seed].sort(); out.ok.tags = true; }
  const arts = cm.status === 'fulfilled' && cm.value && cm.value.data && cm.value.data.catalogs && cm.value.data.catalogs[0] && cm.value.data.catalogs[0].articles;
  if (Array.isArray(arts)) { out.delist = parseDelist(arts); out.ok.delist = true; }
  return out;
}
// Hợp đồng vĩnh cửu USDT đang giao dịch nhưng đã có ngày ngừng (tên trên Futures → thời điểm)
function futDelist() { return futInfo.delist || {}; }

/* ---------- Thanh lý trên Binance Futures ---------- */
// Luồng !forceOrder@arr đẩy lệnh thanh lý toàn sàn (mỗi mã tối đa 1 lệnh mỗi giây). Lệnh thanh lý SELL = vị thế Long bị thanh lý.
// Lưu theo ô 5 phút trong 24 giờ: toàn sàn (g), từng mã (c), ô nào app đang kết nối (cov), các lệnh từ 100.000 $ (big).
const LIQ_MS = 300e3, LIQ_BIG = 1e5;
function liqNew() { return { v: 1, g: {}, c: {}, cov: {}, big: [] }; }
function liqAdd(st, o, now = Date.now()) {
  if (!st || !o || !o.s) return null;
  const p = +o.ap || +o.p, q = +o.z || +o.q, usd = p * q;
  if (!(usd > 0)) return null;
  const L = o.S === 'SELL', t = +o.T || now, k = Math.floor(t / LIQ_MS), i = L ? 0 : 1;
  const g = st.g[k] || (st.g[k] = [0, 0]); g[i] += usd;
  const cs = st.c[o.s] || (st.c[o.s] = {}), c = cs[k] || (cs[k] = [0, 0]); c[i] += usd;
  if (usd >= LIQ_BIG) { st.big.push([t, o.s, L ? 1 : 0, Math.round(usd), p]); if (st.big.length > 60) st.big.splice(0, st.big.length - 60); }
  return { s: o.s, L, usd, p, t };
}
function liqMark(st, now = Date.now()) { if (st) st.cov[Math.floor(now / LIQ_MS)] = 1; }
// Bỏ dữ liệu cũ hơn 24 giờ; maxCoins > 0: chỉ giữ những mã có nhiều thanh lý nhất (cộng các mã trong keep)
function liqPrune(st, now = Date.now(), maxCoins = 0, keep = []) {
  const k0 = Math.floor((now - 24 * HOUR) / LIQ_MS);
  for (const k in st.g) if (+k < k0) delete st.g[k];
  for (const k in st.cov) if (+k < k0) delete st.cov[k];
  for (const s in st.c) { const cs = st.c[s]; for (const k in cs) if (+k < k0) delete cs[k]; if (!Object.keys(cs).length) delete st.c[s]; }
  st.big = st.big.filter(x => x[0] >= now - 24 * HOUR);
  if (maxCoins > 0) {
    const ks = new Set(keep), tot = s => Object.values(st.c[s]).reduce((a, x) => a + x[0] + x[1], 0);
    const rank = Object.keys(st.c).filter(s => !ks.has(s)).map(s => [s, tot(s)]).sort((a, b) => b[1] - a[1]);
    for (const [s] of rank.slice(maxCoins)) delete st.c[s];
  }
  return st;
}
// Tổng thanh lý trong `hours` giờ qua (toàn sàn, hoặc một mã Futures như "BTCUSDT"); cov: phần thời gian app đã ghi được
function liqSum(st, now = Date.now(), hours = 1, sym = null) {
  const k1 = Math.floor(now / LIQ_MS), nb = Math.max(1, Math.round(hours * 3600e3 / LIQ_MS)), k0 = k1 - nb + 1;
  const src = sym ? (st && st.c[sym]) || {} : (st && st.g) || {};
  let L = 0, S = 0, cov = 0;
  for (let k = k0; k <= k1; k++) { const x = src[k]; if (x) { L += x[0]; S += x[1]; } if (st && st.cov[k]) cov++; }
  return { L, S, cov: cov / nb };
}
// Vùng thanh lý ước tính từ hợp đồng mở theo 4 giờ (Binance chỉ giữ 30 ngày) và nến 4H.
// Mỗi lần hợp đồng mở tăng: phần tăng là vị thế mới quanh giá trung bình của nến đó, chia cho phía Long theo tỷ lệ mua chủ động
// (giới hạn 20–80%), rải theo các mức đòn bẩy phổ biến. Mức thanh lý = giá vào × (1 − 1/đòn bẩy + 0,5%) với Long,
// × (1 + 1/đòn bẩy − 0,5%) với Short. Mức nào giá đã chạm coi như đã bị thanh lý; hợp đồng mở giảm thì giảm đều mọi mức.
// Đây là ước tính theo mô hình, không phải sổ lệnh thật của Binance.
const LIQ_LEV = [[10, 0.3], [25, 0.3], [50, 0.25], [100, 0.15]], LIQ_MMR = 0.005;
function liqMap(k4, oi, price, o = {}) {
  const bins = o.bins || 50, span = o.span || 0.25, H4 = 4 * HOUR;
  const k = (k4 || []).filter(x => x.closed !== false), pts = (oi || []).filter(x => x.oi > 0 && x.usd > 0).sort((a, b) => a.t - b.t);
  if (k.length < 20 || pts.length < 10 || !(price > 0)) return null;
  const close = k.map(x => x.t + H4);
  const barAt = ts => {
    let lo = 0, hi = k.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (close[m] < ts) lo = m + 1; else hi = m; }
    if (lo > 0 && Math.abs(close[lo - 1] - ts) < Math.abs(close[lo] - ts)) lo--;
    return Math.abs(close[lo] - ts) <= 2 * HOUR ? lo : -1;
  };
  let lv = [], cur = -1, used = 0, from = 0;
  const cross = to => { for (let j = cur + 1; j <= to; j++) { const b = k[j]; lv = lv.filter(x => x.L ? b.l > x.p : b.h < x.p); } if (to > cur) cur = to; };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], j = barAt(b.t);
    if (j < 0) continue;
    cross(j);
    if (!from) from = a.t;
    used++;
    const d = b.oi - a.oi;
    if (d > 0) {
      const x = k[j], E = (x.h + x.l + x.c) / 3, usd = d * b.usd / b.oi;
      const wL = Math.min(0.8, Math.max(0.2, x.tb > 0 && x.v > 0 ? x.tb / x.v : 0.5));
      for (const [lev, w] of LIQ_LEV) {
        lv.push({ L: true, p: E * (1 - 1 / lev + LIQ_MMR), usd: usd * wL * w });
        lv.push({ L: false, p: E * (1 + 1 / lev - LIQ_MMR), usd: usd * (1 - wL) * w });
      }
    } else if (d < 0) { const f = b.oi / a.oi; for (const z of lv) z.usd *= f; }
  }
  if (!used) return null;
  cross(k.length - 1);
  lv = lv.filter(x => x.L ? x.p < price : x.p > price);
  const lo = price * (1 - span), hi = price * (1 + span), w = (hi - lo) / bins;
  const B = Array.from({ length: bins }, (_, i) => ({ lo: lo + i * w, hi: lo + (i + 1) * w, L: 0, S: 0 }));
  let totL = 0, totS = 0;
  for (const z of lv) {
    if (z.p < lo || z.p >= hi || !(z.usd > 0)) continue;
    const b = B[Math.min(bins - 1, Math.floor((z.p - lo) / w))];
    if (z.L) { b.L += z.usd; totL += z.usd; } else { b.S += z.usd; totS += z.usd; }
  }
  const max = Math.max(0, ...B.map(b => Math.max(b.L, b.S)));
  // 3 ô lớn nhất mỗi phía (Short bị thanh lý ở phía trên giá, Long ở phía dưới), chỉ tính ô từ 15% ô lớn nhất trở lên
  const top = up => B.map(b => ({ p: (b.lo + b.hi) / 2, lo: b.lo, hi: b.hi, usd: up ? b.S : b.L }))
    .filter(b => b.usd > 0 && b.usd >= max * 0.15 && (up ? b.p > price : b.p < price)).sort((x, y) => y.usd - x.usd).slice(0, 3)
    .map(b => ({ ...b, pct: (b.p / price - 1) * 100 }));
  return { bins: B, up: top(true), dn: top(false), totL, totS, max, price, from, to: pts[pts.length - 1].t, n: used };
}
// Hợp đồng mở theo 4 giờ, 30 ngày (180 điểm) của hợp đồng vĩnh cửu ứng với mã id
async function fetchOI4h(id) {
  const b = perpOf(id); if (!b) return null;
  const a = await getJSON(`${FAPI}/futures/data/openInterestHist?symbol=${encodeURIComponent(b + 'USDT')}&period=4h&limit=180`, 15000);
  return (Array.isArray(a) ? a : []).map(x => ({ t: +x.timestamp, oi: +x.sumOpenInterest, usd: +x.sumOpenInterestValue })).filter(x => x.oi > 0 && x.usd > 0).sort((p, q) => p.t - q.t);
}

/* ---------- Học máy nhẹ: cây quyết định tăng cường (gradient boosting) ---------- */
// Mỗi cây sâu 2 tầng học phần sai số còn lại của các cây trước (hàm mất mát logistic, bước Newton, phạt lam).
// Ngưỡng chia lấy theo phân vị của từng đặc trưng (tối đa nq ngưỡng), mỗi lá cần ít nhất minLeaf lệnh.
function gbmFit(X, y, o = {}) {
  const T = o.trees || 60, lr = o.lr || 0.1, lam = o.lam ?? 1, minLeaf = o.minLeaf || 15, depth = o.depth || 2, nq = o.nq || 8;
  const n = X.length, k = n ? X[0].length : 0;
  if (n < 2 * minLeaf || !k) return null;
  const th = [], B = [];
  for (let j = 0; j < k; j++) {
    const v = [...new Set(X.map(x => x[j]))].sort((a, b) => a - b);
    let c = [];
    if (v.length <= nq + 1) for (let i = 0; i + 1 < v.length; i++) c.push((v[i] + v[i + 1]) / 2);
    else for (let q = 1; q <= nq; q++) { const i = Math.floor(q * v.length / (nq + 1)); c.push((v[i - 1] + v[i]) / 2); }
    c = [...new Set(c.map(x => +x.toPrecision(6)))].sort((a, b) => a - b);
    th.push(c);
    const b = new Uint8Array(n);
    for (let i = 0; i < n; i++) { let m = 0; while (m < c.length && X[i][j] > c[m]) m++; b[i] = m; }
    B.push(b);
  }
  const yb = y.reduce((s, v) => s + v, 0) / n, f0 = Math.log(Math.max(1e-3, yb) / Math.max(1e-3, 1 - yb));
  const F = new Float64Array(n).fill(f0), g = new Float64Array(n), h = new Float64Array(n), trees = [];
  const grow = (idx, d) => {
    let G = 0, Hs = 0; for (const i of idx) { G += g[i]; Hs += h[i]; }
    const leaf = { v: +(G / (Hs + lam)).toFixed(5) };
    if (d >= depth || idx.length < 2 * minLeaf) return leaf;
    const base = G * G / (Hs + lam); let best = null, bg = 1e-9;
    for (let j = 0; j < k; j++) {
      const c = th[j]; if (!c.length) continue;
      const nb = c.length + 1, sg = new Float64Array(nb), sh = new Float64Array(nb), sn = new Int32Array(nb), b = B[j];
      for (const i of idx) { const m = b[i]; sg[m] += g[i]; sh[m] += h[i]; sn[m]++; }
      let gl = 0, hl = 0, nl = 0;
      for (let m = 0; m < c.length; m++) {
        gl += sg[m]; hl += sh[m]; nl += sn[m];
        if (nl < minLeaf) continue;
        if (idx.length - nl < minLeaf) break;
        const gr = G - gl, hr = Hs - hl, gain = gl * gl / (hl + lam) + gr * gr / (hr + lam) - base;
        if (gain > bg) { bg = gain; best = { j, m, c: c[m] }; }
      }
    }
    if (!best) return leaf;
    const L = [], R = [];
    for (const i of idx) (B[best.j][i] <= best.m ? L : R).push(i);
    return { j: best.j, c: best.c, l: grow(L, d + 1), r: grow(R, d + 1) };
  };
  const all = Array.from({ length: n }, (_, i) => i);
  for (let t = 0; t < T; t++) {
    for (let i = 0; i < n; i++) { const p = 1 / (1 + Math.exp(-F[i])); g[i] = y[i] - p; h[i] = Math.max(1e-6, p * (1 - p)); }
    const tr = grow(all, 0); trees.push(tr);
    for (let i = 0; i < n; i++) F[i] += lr * gbmTree(tr, X[i]);
  }
  return { f0: +f0.toFixed(5), lr, k, trees };
}
function gbmTree(t, x) { while (t.l) t = x[t.j] <= t.c ? t.l : t.r; return t.v; }
function gbmPred(m, x) { let s = m.f0; for (const t of m.trees) s += m.lr * gbmTree(t, x); return 1 / (1 + Math.exp(-s)); }
// Kiểm tra walk-forward giống hồi quy logistic (cùng 3 đợt), so trực tiếp với hồi quy logistic trên từng lệnh của giai đoạn mới.
// Chỉ bật khi: dự đoán tốt hơn tỷ lệ chung, tốt hơn hồi quy logistic ít nhất 0,5% (Brier), tốt hơn cả hai ở cả nửa đầu và nửa sau
// của giai đoạn kiểm tra, và nhóm xác suất cao thực sự thắng nhiều hơn, lãi theo R nhiều hơn nhóm thấp.
function mlWalk(list, o = {}) {
  const T = list.filter(x => x.f && x.f.every(Number.isFinite)).sort((a, b) => a.t - b.t), n = T.length;
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
  const res = { n, k: n ? T[0].f.length : 0, ok: false }, lag = o.lag || 0;   // lag: như lrWalk
  if (n < 120) return { ...res, why: 'few' };
  const t0 = T[0].t, t1 = T[n - 1].t, cuts = [0.55, 0.7, 0.85].map(q => t0 + (t1 - t0) * q).concat(Infinity), test = [];
  for (let j = 0; j < 3; j++) {
    const tr = T.filter(x => x.t < cuts[j] - lag), te = T.filter(x => x.t >= cuts[j] && x.t < cuts[j + 1]);
    if (tr.length < 80 || !te.length) continue;
    const X = tr.map(x => x.f), Y = tr.map(x => x.y), g = gbmFit(X, Y, o); if (!g) continue;
    const m = lrFit(X, Y), b = mean(Y);
    for (const x of te) test.push({ p: gbmPred(g, x.f), q: lrPred(m, x.f), b, y: x.y, r: x.r });
  }
  const N = test.length;
  if (N < 40) return { ...res, why: 'fewTest', nTest: N };
  const bri = (a, key) => mean(a.map(x => (x[key] - x.y) ** 2));
  const brier = bri(test, 'p'), brierLr = bri(test, 'q'), brier0 = bri(test, 'b');
  const halves = [test.slice(0, N >> 1), test.slice(N >> 1)].map(a => ({ n: a.length, ml: bri(a, 'p'), lr: bri(a, 'q'), b: bri(a, 'b') }));
  const s = test.slice().sort((a, b) => a.p - b.p);
  const groups = [0, 1, 2].map(j => s.slice(Math.floor(j * N / 3), Math.floor((j + 1) * N / 3)))
    .map(a => ({ n: a.length, pred: mean(a.map(x => x.p)), rate: mean(a.map(x => x.y)), avgR: mean(a.map(x => x.r)) }));
  const skill = 1 - brier / brier0, skillLr = 1 - brierLr / brier0;
  const ok = N >= 60 && skill > 0.005 && brier < brierLr * 0.995 && halves.every(x => x.ml < x.lr && x.ml < x.b) &&
    groups[2].rate > groups[0].rate && groups[2].avgR > groups[0].avgR;
  const out = { ...res, nTest: N, testFrom: cuts[0], brier, brierLr, brier0, skill, skillLr, halves, groups, ok };
  if (ok) { out.m = gbmFit(T.map(x => x.f), T.map(x => x.y), o); out.cal = platt(test.map(x => x.p), test.map(x => x.y)); }
  return out;
}

/* ---------- Bảng hỏi 5 câu trước khi vào lệnh ---------- */
// Mỗi câu trả về st = 'ok' (đạt), 'warn' (cần lưu ý) hoặc 'bad' (không đạt) và một câu giải thích dễ hiểu.
// Chỉ "đạt cả 5 câu" mới tính là qua bảng hỏi; câu nào không đạt thì app khuyên không vào lệnh.
const CK_Q = [
  ['trend', 'Xu hướng', 'Lệnh có thuận xu hướng không?'],
  ['event', 'Tin tức và sự kiện', '24 giờ tới có tin lớn hay sự kiện xấu không?'],
  ['stop', 'Cắt lỗ và chốt lời', 'Cắt lỗ có hợp lý, lãi có đáng không?'],
  ['size', 'Khối lượng', 'Khối lượng có đúng mức rủi ro an toàn không?'],
  ['day', 'Giới hạn lỗ hôm nay', 'Hôm nay còn được phép giao dịch không?']
];
const RG_WORD = { up: 'đang trong xu hướng tăng', down: 'đang trong xu hướng giảm', range: 'đang đi ngang', squeeze: 'đang nén chặt (sắp bung mạnh, chưa rõ hướng)', wild: 'đang biến động mạnh' };
const ckNum = v => String(+(+v).toFixed(2));
const ckDay = t => { const d = new Date(t); return d.getDate() + '/' + (d.getMonth() + 1); };
const ckHM = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' ngày ' + ckDay(t); };
const ckCap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
// Câu 1: rg = chế độ khung 4 giờ của coin (REGIMES), btc = xu hướng BTC khung ngày ('up'|'down'|'flat'|null), self = chính là BTC
function ckTrend(rg, btc, L, self) {
  const side = L ? 'Long' : 'Short';
  const ra = regAlign(rg ? { key: rg } : null, L), al = !self && btc && btc !== 'flat' ? (L === (btc === 'up') ? 1 : -1) : 0;
  const w = (ra === 1) + (al === 1), a = (ra === -1) + (al === -1);
  const info = (rg && RG_WORD[rg] ? `coin ${RG_WORD[rg]} (khung 4 giờ)` : 'chưa đủ dữ liệu xu hướng của coin')
    + (self || !btc ? '' : btc === 'flat' ? ', BTC đi ngang' : `, BTC đang ${btc === 'up' ? 'tăng' : 'giảm'} (khung ngày)`);
  if (a && !w) return { st: 'bad', why: `Ngược xu hướng: ${info}. ${side} ngược xu hướng dễ thua, người mới nên bỏ qua.` };
  if (rg === 'wild') return { st: 'warn', why: `${ckCap(info)}: giá giật mạnh, cắt lỗ dễ bị quét. Nên giảm khối lượng hoặc chờ.` };
  if (w && !a) return { st: 'ok', why: `Thuận xu hướng: ${info}.` };
  if (w && a) return { st: 'warn', why: `Xu hướng lẫn lộn: ${info}. Chỉ vào khi các câu khác đều đạt.` };
  return { st: 'warn', why: `Chưa có xu hướng rõ: ${info}. Giá dễ giật qua lại, nên chờ.` };
}
// Câu 2: o.news = tin vĩ mô Mỹ trong 24 giờ tới (hoặc vừa ra), o.unlock = { days, pct }, o.flag = cảnh báo Binance, o.fut = lệnh Futures
function ckEvent(o) {
  const fl = o.flag || {}, now = o.now || Date.now(), bad = [], warn = [];
  if (fl.del) bad.push(`Binance ${fl.del > now ? 'sắp hủy niêm yết' : 'đã hủy niêm yết'} mã này (ngày ${ckDay(fl.del)})`);
  if (fl.delF && (o.fut || !o.L)) bad.push(`hợp đồng Futures của mã này ngừng giao dịch ngày ${ckDay(fl.delF)}`);
  if (o.unlock && o.L && o.unlock.days <= 7 && o.unlock.pct >= 1) bad.push(`sắp mở khóa ${o.unlock.pct.toFixed(1)}% lượng đang lưu hành trong ${o.unlock.days < 1 ? 'chưa tới 1 ngày' : Math.ceil(o.unlock.days) + ' ngày'}, dễ bị bán ra`);
  if (bad.length) return { st: 'bad', why: `${ckCap(bad.join('; '))}. Không nên mở lệnh ${o.L ? 'Long' : 'Short'} mới.` };
  for (const e of o.news || []) warn.push(`tin ${e.short} của Mỹ lúc ${ckHM(e.t)}`);
  if (fl.mon) warn.push('Binance đang gắn nhãn theo dõi mã này (có thể bị hủy niêm yết)');
  if (fl.delF && !o.fut && o.L) warn.push(`hợp đồng Futures của mã này ngừng giao dịch ngày ${ckDay(fl.delF)}`);
  if (warn.length) return { st: 'warn', why: `Có ${warn.join('; ')}. Giá dễ giật mạnh: nên giảm khối lượng hoặc chờ qua sự kiện.` };
  return { st: 'ok', why: 'Không có tin lớn của Mỹ trong 24 giờ tới, không có sự kiện xấu đã biết cho mã này.' };
}
// Câu 3: o = { L, entry, sl, tp, atr } (atr khung 4 giờ, có thể 0)
function ckStop(o) {
  const L = o.L, e = +o.entry, sl = +o.sl, tp = +o.tp || 0;
  if (!(sl > 0)) return { st: 'bad', why: 'Chưa có cắt lỗ. Luôn đặt cắt lỗ trước khi vào lệnh.' };
  if (!(e > 0)) return { st: 'bad', why: 'Chưa có giá vào.' };
  if (L ? sl >= e : sl <= e) return { st: 'bad', why: L ? 'Long: cắt lỗ phải thấp hơn giá vào.' : 'Short: cắt lỗ phải cao hơn giá vào.' };
  const d = Math.abs(e - sl), slPct = d / e * 100, rr = tp > 0 && (L ? tp > e : tp < e) ? Math.abs(tp - e) / d : null;
  if (slPct > 15) return { st: 'bad', why: `Cắt lỗ cách giá vào ${Math.round(slPct)}%: quá xa, giá đang biến động quá mạnh.` };
  const w = [];
  if (rr == null) w.push('chưa đặt chốt lời nên chưa biết lãi có đáng không');
  else if (rr < 1.5) w.push(`lãi ở chốt lời chỉ bằng ${rr.toFixed(1)} lần mức lỗ, cần từ 1.5 lần`);
  if (o.atr > 0 && d < 0.5 * o.atr) w.push('cắt lỗ gần hơn nửa biên độ một nến 4 giờ, dao động bình thường cũng dễ chạm');
  const base = `Cắt lỗ cách giá vào ${slPct.toFixed(slPct < 10 ? 1 : 0)}%${rr != null && rr >= 1.5 ? `, lãi gấp ${rr.toFixed(1)} lần lỗ` : ''}`;
  return w.length ? { st: 'warn', why: `${base}: ${w.join('; ')}.` } : { st: 'ok', why: base + '.' };
}
// Câu 4: o = { risk (% vốn), fut, lev (đòn bẩy lệnh cần, 0 nếu không biết), safe (đòn bẩy an toàn đề nghị; false = không có mức nào an toàn), corr (câu cảnh báo tương quan) }
function ckSize(o) {
  const r = +o.risk;
  if (!(r > 0)) return { st: 'warn', why: 'Chưa biết % rủi ro của lệnh: dùng Máy tính khối lượng để tính.' };
  const bad = [], warn = [];
  if (r > 2) bad.push(`rủi ro ${ckNum(r)}% vốn mỗi lệnh là quá cao (thua 5 lệnh liền mất khoảng ${ckNum(r * 5)}% vốn)`);
  if (o.fut && o.safe === false) bad.push('không có mức đòn bẩy nào an toàn: cắt lỗ quá gần hoặc khối lượng quá lớn so với vốn');
  if (bad.length) return { st: 'bad', why: `${ckCap(bad.join('; '))}. Giảm % rủi ro hoặc chọn lệnh khác.` };
  if (r > 1) warn.push(`người mới nên chỉ rủi ro 0,5–1% mỗi lệnh`);
  if (o.fut && o.lev > 3) warn.push(`cần đòn bẩy khoảng ${Math.ceil(o.lev)} lần, người mới nên dưới 3 lần`);
  if (o.corr) warn.push('đang có lệnh mở chạy cùng chiều, nếu thua thường thua cùng lúc');
  const base = `Rủi ro ${ckNum(r)}% vốn mỗi lệnh${o.fut && o.safe > 0 ? `, đòn bẩy đề nghị ${o.safe}x` : ''}`;
  return warn.length ? { st: 'warn', why: `${base}: ${warn.join('; ')}.` } : { st: 'ok', why: `${base}: thua 5 lệnh liền chỉ mất khoảng ${ckNum(r * 5)}% vốn.` };
}
// Câu 5: o = { lim: { loss (% mỗi ngày), streak (số lệnh thua liên tiếp) }, hit, why, over (lệnh này chạm cắt lỗ sẽ vượt giới hạn), lostPct }
function ckDayLim(o) {
  const lim = o.lim || {};
  if (o.hit) return { st: 'bad', why: `Hôm nay đã chạm giới hạn${o.why ? ` (${o.why})` : ''}. Dừng giao dịch tới ngày mai.` };
  if (!lim.loss && !lim.streak) return { st: 'warn', why: 'Chưa đặt giới hạn lỗ mỗi ngày (vào Cài đặt). Có giới hạn giúp tránh gỡ gạc khi đang thua.' };
  if (o.over) return { st: 'warn', why: `Nếu lệnh này chạm cắt lỗ, tổng lỗ hôm nay sẽ vượt giới hạn ${lim.loss}% vốn. Nên giảm % rủi ro.` };
  const p = [];
  if (lim.loss) p.push(`lỗ tối đa ${lim.loss}% vốn mỗi ngày${o.lostPct > 0 ? `, hôm nay đã lỗ ${o.lostPct.toFixed(1)}%` : ''}`);
  if (lim.streak) p.push(`dừng sau ${lim.streak} lệnh thua liên tiếp`);
  return { st: 'ok', why: `Còn trong giới hạn: ${p.join(', ')}.` };
}
// o = { L, entry, sl, tp, atr, rg, btc, self, news, unlock, flag, fut, risk, lev, safe, corr, day: {...}, now }
function preTrade(o) {
  const r = { trend: ckTrend(o.rg, o.btc, o.L, o.self), event: ckEvent(o), stop: ckStop(o), size: ckSize(o), day: ckDayLim(o.day || {}) };
  const items = CK_Q.map(([k, name, q]) => ({ k, name, q, ...r[k] }));
  const n = s => items.filter(x => x.st === s).length, ok = n('ok'), warn = n('warn'), bad = n('bad');
  return {
    items, ok, warn, bad, pass: ok === CK_Q.length, code: items.map(x => x.st[0]).join(''),
    verdict: bad ? { c: 'dn', t: `Có ${bad} câu không đạt: không nên vào lệnh này.` }
      : warn ? { c: 'warn', t: `Đạt ${ok}/5 câu: xem lại ${warn} câu có dấu ⚠ trước khi vào lệnh.` }
      : { c: 'up', t: 'Đạt cả 5 câu: lệnh đúng kỷ luật. Đạt không có nghĩa là chắc thắng, chỉ là tránh được các lỗi người mới hay mắc.' }
  };
}
// Trên lệnh quá khứ chỉ chấm được 3 câu: xu hướng, tin vĩ mô (mac), cắt lỗ và chốt lời (theo kế hoạch của app)
const ckStopBT = (rr, wide) => wide ? 'b' : rr < 1.5 ? 'w' : 'o';
function ckCode3(rg, btc, L, self, mac, rr, wide) { return mac == null ? null : ckTrend(rg, btc, L, self).st[0] + (mac ? 'w' : 'o') + ckStopBT(rr, wide); }
// So sánh kết quả các lệnh đạt cả 5 câu với lệnh còn lại. list = [{ ck: 'ooowo', r, win }]
function ckStats(list) {
  const g = list.filter(e => typeof e.ck === 'string' && e.ck.length === CK_Q.length);
  const st = l => { const n = l.length, w = l.filter(e => e.win).length, rs = l.filter(e => e.r != null && isFinite(e.r)); return { n, w, rate: n ? w / n : 0, avgR: rs.length ? rs.reduce((s, e) => s + e.r, 0) / rs.length : 0 }; };
  const byQ = {};
  CK_Q.forEach(([k], i) => { byQ[k] = st(g.filter(e => e.ck[i] !== 'o')); });
  const full = 'o'.repeat(CK_Q.length);
  return { n: g.length, pass: st(g.filter(e => e.ck === full)), rest: st(g.filter(e => e.ck !== full)), bad: st(g.filter(e => e.ck.includes('b'))), byQ };
}

/* ---------- Lịch sử funding và hợp đồng mở (OI) cho bảng điểm ---------- */
// Funding: phí phe Long và Short trả nhau trên Futures, mặc định 0,01% mỗi 8 giờ (phe Long trả khi dương).
// Một số hợp đồng thu mỗi 4, 2 hoặc 1 giờ: quy về mức tương đương 8 giờ để so sánh.
const FR_BASE = 0.0001;
function fundNorm(a) {
  const x = (Array.isArray(a) ? a : []).map(z => ({ t: +z.fundingTime, r: +z.fundingRate })).filter(z => z.t > 0 && isFinite(z.r)).sort((p, q) => p.t - q.t);
  for (let i = 0; i < x.length; i++) {
    const d = i ? x[i].t - x[i - 1].t : x.length > 1 ? x[1].t - x[0].t : 8 * HOUR;
    let h = Math.round(d / HOUR); if (![1, 2, 4, 8].includes(h)) h = h > 0 && h < 8 ? [1, 2, 4, 8].find(v => v >= h) : 8;
    x[i].h = h; x[i].r8 = x[i].r * 8 / h;
  }
  return x;
}
async function fetchFunding(id, limit = 1000) {
  const b = perpOf(id); if (!b) return null;
  return fundNorm(await getJSON(`${FAPI}/fapi/v1/fundingRate?symbol=${encodeURIComponent(b + 'USDT')}&limit=${limit}`, 15000));
}
// Funding hiện tại của mọi hợp đồng (1 lần gọi) và khoảng thu riêng của các mã không thu mỗi 8 giờ
async function fetchFundNow() {
  const [pi, fi] = await Promise.all([getJSON(`${FAPI}/fapi/v1/premiumIndex`, 15000), getJSON(`${FAPI}/fapi/v1/fundingInfo`, 15000).catch(() => [])]);
  const H = {}, m = {};
  for (const x of Array.isArray(fi) ? fi : []) if (x && x.symbol && +x.fundingIntervalHours > 0) H[x.symbol] = +x.fundingIntervalHours;
  for (const x of Array.isArray(pi) ? pi : []) {
    const r = +x.lastFundingRate; if (!x || !x.symbol || !isFinite(r) || x.lastFundingRate === '') continue;
    const h = H[x.symbol] || 8; m[x.symbol] = { r, h, r8: r * 8 / h, next: +x.nextFundingTime || 0 };
  }
  return m;
}
// Nhóm funding theo phía lệnh: 'hot' = phe mình vào đang phải trả nhiều (đông người), 'cold' = phe mình được nhận funding
// Long: hot khi funding từ 0,03%/8 giờ, cold khi từ 0 trở xuống. Short: hot khi từ −0,01% trở xuống, cold khi từ 0,02% trở lên.
function fundGroup(r8, L) {
  if (r8 == null || !isFinite(r8)) return null;
  const c = (L ? 1 : -1) * (r8 - FR_BASE);
  return c >= 0.0002 - 1e-12 ? 'hot' : c <= -0.0001 + 1e-12 ? 'cold' : 'norm';
}
// Thay đổi hợp đồng mở trong `hours` giờ tính tới thời điểm t (chỉ dùng điểm có trước t); null nếu thiếu dữ liệu
function oiChange(list, t, hours = 24) {
  if (!list || !list.length) return null;
  let j = -1; for (let i = list.length - 1; i >= 0; i--) if (list[i].t <= t) { j = i; break; }
  if (j < 0 || t - list[j].t > 8 * HOUR) return null;
  const want = list[j].t - hours * HOUR;
  let k = -1; for (let i = j - 1; i >= 0; i--) if (list[i].t <= want + HOUR) { k = i; break; }
  if (k < 0 || Math.abs(list[k].t - want) > 2 * HOUR || !(list[k].oi > 0)) return null;
  return list[j].oi / list[k].oi - 1;
}
const OI_BIG = 0.10;
const oiGroup = ch => ch == null || !isFinite(ch) ? null : ch >= OI_BIG ? 'up' : ch <= -OI_BIG ? 'down' : 'flat';

/* ---------- Chẩn đoán khả năng thắng cho cả hai phía, mọi lúc (bản 17) ---------- */
// Mức tín hiệu của một phía, giống bảng Tín hiệu; phía yếu hơn luôn là 0. Cắt lỗ quá xa (wide) thì không gắn mức "mạnh".
function sideLevel(sc, so, wide) {
  const d = sc - so, ad = Math.abs(d);
  const lv = d > 0 ? (ad >= 15 && sc >= 60 ? 3 : ad >= 15 && sc >= 45 ? 2 : ad >= 8 && sc >= 25 ? 1 : 0) : 0;
  return wide && lv === 3 ? 2 : lv;
}
// Mô hình chẩn đoán học từ các lệnh "vào ngẫu nhiên" của bảng điểm: mỗi mốc 8 giờ chọn ngẫu nhiên Long hoặc Short, cùng cách vào
// và thoát lệnh như tín hiệu thật, nên có đủ lệnh thuận tín hiệu, ngược tín hiệu và lúc chưa có tín hiệu.
// Kết quả học: chạm chốt lời 1 trước cắt lỗ. Tên đặc trưng (khóa) dùng để viết lý do.
const DX_K = ['sc', 'd', 'lv2', 'lv3', 'L', 'rr', 'sl', 'conf', 'in', 'al', 'vr', 'ra', 'cf', 'cd', 'vs', 'vo'];
const LR_K = ['sc', 'ad', 'lv3', 'L', 'rr', 'sl', 'conf', 'in', 'al', 'vr', 'ra', 'cf', 'cd', 'vs', 'vo'];   // khóa của lrRow (LR_F)
function dxRow(o) {
  const lv = sideLevel(o.sc, o.so, o.wide);
  return [o.sc / 100, (o.sc - o.so) / 100, lv >= 2 ? 1 : 0, lv === 3 ? 1 : 0, o.L ? 1 : 0, Math.min(4, Math.max(0, o.rr || 0)), Math.log(Math.max(0.3, o.slPct || 1)), o.conf ? 1 : 0, o.st === 'in' ? 1 : 0, o.al || 0, Math.log(Math.min(3, Math.max(1 / 3, o.vr || 1))), o.ra || 0, o.cf || 0, o.cd || 0, o.vs || 0, o.vo || 0];
}
// Câu giải thích từng đặc trưng theo giá trị hiện tại x (m: mức trung bình của dữ liệu học)
const PW_TXT = {
  sc: (x, m) => `điểm tín hiệu phía này ${x >= m ? 'cao' : 'thấp'} (${Math.round(x * 100)}/100)`,
  d: x => x >= 0.08 ? 'phía này đang mạnh hơn phía kia' : x <= -0.08 ? 'phía kia đang mạnh hơn (lệnh đi ngược tín hiệu)' : 'điểm hai phía gần ngang nhau',
  ad: (x, m) => `chênh lệch điểm Long và Short ${x >= m ? 'lớn' : 'nhỏ'}`,
  lv2: x => x ? 'đang có tín hiệu LONG/SHORT' : 'chưa có tín hiệu LONG/SHORT',
  lv3: x => x ? 'tín hiệu ở mức mạnh' : 'chưa phải tín hiệu mạnh',
  L: x => x ? 'là lệnh Long' : 'là lệnh Short',
  rr: (x, m) => `chốt lời 1 ${x >= m ? 'xa' : 'gần'} (lãi gấp ${x.toFixed(1)} lần lỗ)`,
  sl: (x, m) => `cắt lỗ ${x >= m ? 'xa' : 'gần'} (cách giá vào ${Math.exp(x).toFixed(1)}%)`,
  conf: x => x ? 'đã có nến xác nhận' : 'chưa có nến xác nhận',
  in: x => x ? 'giá đang trong vùng vào' : 'giá chưa về vùng vào',
  al: x => x > 0 ? 'cùng chiều xu hướng BTC' : x < 0 ? 'ngược chiều xu hướng BTC' : 'BTC chưa có xu hướng rõ',
  vr: x => `biến động đang ${x >= 0 ? 'cao' : 'thấp'} hơn bình thường`,
  ra: x => x > 0 ? 'cùng chiều xu hướng của chính coin' : x < 0 ? 'ngược xu hướng của chính coin' : 'coin chưa có xu hướng rõ',
  cf: x => x > 0.01 ? 'dòng tiền mua/bán chủ động ủng hộ lệnh' : x < -0.01 ? 'dòng tiền mua/bán chủ động đi ngược lệnh' : 'dòng tiền mua/bán chủ động cân bằng',
  cd: x => x > 0 ? 'có phân kỳ CVD ủng hộ lệnh' : x < 0 ? 'có phân kỳ CVD ngược lệnh' : 'không có phân kỳ CVD',
  vs: x => x ? 'có vùng giao dịch dày đỡ phía sau điểm vào' : 'không có vùng giao dịch dày đỡ phía sau điểm vào',
  vo: x => x ? 'có vùng giao dịch dày chắn trước chốt lời 1' : 'không có vùng giao dịch dày chắn trước chốt lời 1'
};
// Lý do: mỗi đặc trưng làm xác suất cao hay thấp hơn bao nhiêu so với khi riêng nó ở mức trung bình của dữ liệu học.
// pred: hàm dự đoán của mô hình; trả về các lý do từ min (1 điểm %) trở lên, lớn nhất trước.
function pwWhy(pred, x, mu, keys, min = 0.01) {
  const p = pred(x), out = [];
  for (let j = 0; j < x.length && j < keys.length; j++) {
    if (!Number.isFinite(mu[j]) || !Number.isFinite(x[j]) || x[j] === mu[j]) continue;
    const z = x.slice(); z[j] = mu[j];
    const d = p - pred(z);
    if (Math.abs(d) >= min) { const f = PW_TXT[keys[j]]; out.push({ k: keys[j], d, t: f ? f(x[j], mu[j]) : keys[j] }); }
  }
  return out.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
}
// Kết luận theo kỳ vọng mỗi lệnh (R, đã trừ phí): trên +0,05R là có lợi thế, dưới −0,05R là bất lợi
const dxVerdict = ev => ev > 0.05 ? { c: 'up', t: 'Có lợi thế' } : ev < -0.05 ? { c: 'dn', t: 'Bất lợi' } : { c: 'warn', t: 'Sát hòa vốn' };

// Hiệu chỉnh xác suất (Platt) trên các dự đoán của giai đoạn mới mà mô hình chưa thấy: logit(p') = a + b·logit(p).
// Mô hình tự tin quá mức thì b < 1 (kéo về tỷ lệ chung); dự đoán ngược thực tế thì b = 0 (chỉ còn tỷ lệ chung).
function platt(ps, ys) {
  const n = ps.length; if (n < 40) return null;
  const lg = p => { const q = Math.max(1e-4, Math.min(1 - 1e-4, p)); return Math.log(q / (1 - q)); };
  const X = ps.map(lg), yb = ys.reduce((s, v) => s + v, 0) / n;
  let a = 0, b = 1;
  for (let it = 0; it < 60; it++) {
    let ga = 0, gb = 0, haa = 1e-6, hab = 0, hbb = 1e-6;
    for (let i = 0; i < n; i++) { const p = 1 / (1 + Math.exp(-(a + b * X[i]))), d = ys[i] - p, q = p * (1 - p); ga += d; gb += d * X[i]; haa += q; hab += q * X[i]; hbb += q * X[i] * X[i]; }
    const det = haa * hbb - hab * hab; if (!(det > 0)) break;
    const da = (hbb * ga - hab * gb) / det, db = (haa * gb - hab * ga) / det;
    a += da; b += db; if (!Number.isFinite(a + b)) return null;
    if (Math.abs(da) + Math.abs(db) < 1e-9) break;
  }
  if (!(b > 0)) return { a: +lg(yb).toFixed(5), b: 0 };
  return { a: +a.toFixed(5), b: +Math.min(1.5, b).toFixed(5) };
}
function calP(cal, p) {
  if (!cal || !Number.isFinite(p)) return p;
  const q = Math.max(1e-4, Math.min(1 - 1e-4, p));
  return 1 / (1 + Math.exp(-(cal.a + cal.b * Math.log(q / (1 - q)))));
}

/* ---------- Bản 21.18: kế hoạch nhồi lệnh 3 bậc theo quy tắc 25/12/2026 (tham khảo, không đổi công thức tín hiệu) ---------- */
// 4 phần cùng ký quỹ (Isolated 8x, mỗi phần $60 ≈ $480). Phần 1 (lệnh gốc L0) ở giá vào; 3 bậc nhồi Limit ở 5,625%, 7,5% và 9,375% ngược hướng so với L0.
// Chốt lời Limit: chỉ có L0 thì 2,5% từ giá vào; đã nhồi thì 3,5% quanh giá trung bình. Cắt lỗ Market: mất $180 khi khớp đủ 4 phần (trước phí).
// Phí: vào lệnh và chốt lời là lệnh Limit (maker 0,02%), cắt lỗ là lệnh Market (taker 0,05%).
// Xác suất theo giá đi ngẫu nhiên (không trôi), khoảng cách tuyến tính: ở mỗi bước, P(chạm mức ngược trước) = quãng tới chốt lời / (quãng tới chốt lời + quãng tới mức ngược).
// Giá thanh lý Isolated (bậc ký quỹ 1, không có số trừ): Long = giá TB × (1 − 1/đòn bẩy) / (1 − MMR), Short = giá TB × (1 + 1/đòn bẩy) / (1 + MMR).
const DCA_RULE = { lv: [0.05625, 0.075, 0.09375], tp0: 0.025, tpf: 0.035, margin: 60, lev: 8, slUsd: 180, mk: 0.0002, tk: 0.0005, mmr: 0.025, liqMin: 0.10 };
function dcaLadder(L, e, sl1, tp1, o = {}) {
  const r = Object.assign({}, DCA_RULE, o), s = L ? 1 : -1, leg = r.margin * r.lev;
  if (!(e > 0) || !(leg > 0) || !(r.slUsd > 0) || !(r.lev > 1) || !(r.mmr >= 0 && r.mmr < 0.5)) return null;
  const P = [e, ...r.lv.map(k => e * (1 - s * k))], n = P.length, q = P.map(x => leg / x);
  if (P.some(x => !(x > 0))) return null;
  // lãi/lỗ ròng khi đóng ở giá X sau khi đã khớp tới phần j (vào bằng Limit, đóng với phí fx)
  const pnl = (X, j, fx) => { let a = 0; for (let i = 0; i <= j; i++) a += q[i] * s * (X - P[i]) - leg * r.mk - q[i] * X * fx; return a; };
  const qAll = q.reduce((a, b) => a + b, 0), avgAll = leg * n / qAll, sl = avgAll - s * r.slUsd / qAll;
  if (!(sl > 0) || s * (P[n - 1] - sl) <= 0) return null;
  const liqOf = avg => avg * (1 - s / r.lev) / (1 - s * r.mmr), loss = -pnl(sl, n - 1, r.tk), st = [];
  let reach = 1, sq = 0;
  for (let j = 0; j < n; j++) { sq += q[j];
    const avg = leg * (j + 1) / sq, tp = j === 0 ? e * (1 + s * r.tp0) : avg * (1 + s * r.tpf), up = j < n - 1 ? P[j + 1] : sl;
    const a = s * (tp - P[j]), b = s * (P[j] - up), pAdv = a > 0 && b > 0 ? a / (a + b) : a > 0 ? 1 : 0;
    st.push({ k: j + 1, px: P[j], avg, tp, win: pnl(tp, j, r.mk), reach, pTp: reach * (1 - pAdv), liq: liqOf(avg) }); reach *= pAdv; }
  const pSl = reach, pWin = 1 - pSl, wSum = st.reduce((x, y) => x + y.pTp * y.win, 0), wAvg = pWin > 0 ? wSum / pWin : 0;
  const liq0 = st[0].liq, liqAll = st[n - 1].liq;
  // MMR lớn nhất để giá thanh lý của lệnh gốc còn cách giá vào ít nhất liqMin (quy tắc: ≥ 10%)
  const mmrMax0 = L ? 1 - (1 - 1 / r.lev) / (1 - r.liqMin) : (1 + 1 / r.lev) / (1 + r.liqMin) - 1;
  let one = null;   // vào 1 lần với cắt lỗ và chốt lời 1 của tín hiệu, cỡ lệnh để chạm cắt lỗ thì mất đúng như khi nhồi đủ rồi chạm cắt lỗ
  if (sl1 > 0 && tp1 > 0 && s * (tp1 - e) > 0 && s * (e - sl1) > 0) {
    const v = evR(0, e, sl1, tp1, FEE.fut), w1 = loss * v.win / -v.loss, d1 = s * (e - sl1), p1 = d1 / (d1 + s * (tp1 - e));
    one = { pWin: p1, need: v.be, win: w1, ev: p1 * w1 - (1 - p1) * loss, sl: sl1, tp: tp1 };
  }
  return { L, e, P, q, leg, margin: r.margin, lev: r.lev, n, total: leg * n, avg: avgAll, sl, loss, st, pWin, pSl, wAvg,
    need: wAvg > 0 ? loss / (loss + wAvg) : 1, ev: wSum - pSl * loss, ratio: st[0].win > 0 ? loss / st[0].win : Infinity,
    liq0, liqAll, liq0Pct: Math.abs(liq0 / e - 1), slGap: s * (sl - liqAll) / sl, mmr: r.mmr, mmrMax0, liqMin: r.liqMin, one, r };
}

/* ---------- Bản 21.20: dấu hiệu bơm, xả và lệnh lớn trên sàn (chỉ để xem, chưa kiểm chứng) ---------- */
// Tải khi người dùng bấm xem, từ dữ liệu công khai của Binance: nến 5 phút (khối lượng, mua chủ động, số lần khớp), 1.000 lần khớp gần nhất
// (lệnh lớn), sổ lệnh (lệnh chờ trong ±1% quanh giá) và hợp đồng mở 5 phút (chỉ Futures). Chưa đo trên giá quá khứ xem có giúp thắng nhiều
// hơn không, nên không đổi tín hiệu, điểm hay màu đèn. Lệnh lớn ở đây là lệnh khớp trên sàn, không phải ví lớn trên chuỗi.
const PD = { BIG_MIN: 20000, BIG_DIV: 10000, SPIKE: 3, BUY: 0.55, SELL: 0.45, MOVE: 0.02, BOOK: 0.01, EVERY: 60e3, STOP: 5 * 60e3 };
const pdNice = v => { if (!(v > 0)) return 0; const e = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / e) * e; };   // 2 chữ số có nghĩa
const pdMed = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y), m = s.length >> 1; return !s.length ? NaN : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// raw: nến Binance nguyên dạng [mở lúc, o, h, l, c, khối lượng, đóng lúc, khối lượng USDT, số lần khớp, mua chủ động (coin), mua chủ động (USDT), _].
// Chỉ dùng nến đã đóng. "Bình thường" = trung vị khối lượng USDT của 288 nến 5 phút (24 giờ) trước nến cuối.
function pdKlines(raw, now = Date.now()) {
  const k = (Array.isArray(raw) ? raw : []).map(x => ({ t: +x[0], c: +x[4], T: +x[6], q: +x[7], n: +x[8], bq: +x[10] }))
    .filter(x => x.t > 0 && x.T < now && x.q >= 0 && x.c > 0 && Number.isFinite(x.bq) && Number.isFinite(x.n)).sort((a, b) => a.t - b.t);
  if (k.length < 60) return null;
  const last = k[k.length - 1], med = pdMed(k.slice(-289, -1).map(x => x.q));
  const tail = m => k.slice(-m), sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const share = a => { const q = sum(a, x => x.q); return q > 0 ? sum(a, x => x.bq) / q : NaN; };
  const size = a => { const n = sum(a, x => x.n); return n > 0 ? sum(a, x => x.q) / n : NaN; };
  const move = m => k.length > m ? last.c / k[k.length - 1 - m].c - 1 : NaN;
  const h1 = tail(12), d1 = tail(288), q1h = sum(h1, x => x.q);
  return { at: last.T, bars: k.length, price: last.c, q5: last.q, qMed: med, spike5: med > 0 ? last.q / med : NaN, q1h, spike1h: med > 0 ? q1h / (12 * med) : NaN,
    buy15: share(tail(3)), buy1h: share(h1), buy24: share(d1), size1h: size(h1), size24: size(d1), q24: sum(d1, x => x.q),
    pc15: move(3), pc1h: move(12), pc24: move(288) };
}
// agg: /aggTrades nguyên dạng [{ p, q, T, m }]; m = true nghĩa là người mua đặt lệnh chờ, tức lệnh BÁN chủ động. Các lần khớp cùng mili giây,
// cùng phía gộp thành một lệnh (một lệnh lớn quét nhiều mức giá). Lệnh lớn: từ max(20.000 $, khối lượng 24 giờ / 10.000), làm tròn 2 chữ số.
function pdTrades(agg, q24, now = Date.now()) {
  const a = (Array.isArray(agg) ? agg : []).map(x => ({ T: +x.T, v: +x.p * +x.q, s: x.m ? -1 : 1 })).filter(x => x.T > 0 && x.v > 0).sort((x, y) => x.T - y.T);
  if (!a.length) return null;
  const ord = [];
  for (const x of a) { const o = ord[ord.length - 1]; if (o && o.T === x.T && o.s === x.s) o.v += x.v; else ord.push({ T: x.T, v: x.v, s: x.s }); }
  const min = pdNice(Math.max(PD.BIG_MIN, (q24 > 0 ? q24 : 0) / PD.BIG_DIV)), big = ord.filter(o => o.v >= min);
  const side = s => { const b = big.filter(o => o.s === s); return { n: b.length, v: b.reduce((t, o) => t + o.v, 0) }; };
  return { from: a[0].T, to: a[a.length - 1].T, span: Math.max(0, now - a[0].T), trades: a.length, orders: ord.length, min, buy: side(1), sell: side(-1),
    top: big.reduce((t, o) => !t || o.v > t.v ? o : t, null) };
}
// depth: { bids: [[giá, số lượng]], asks }. Cộng giá trị lệnh chờ trong ±1% quanh giá giữa; sổ lệnh tải về phủ chưa tới 1% thì dùng phần phủ được (full = false).
function pdBook(depth) {
  const lv = a => (Array.isArray(a) ? a : []).map(x => [+x[0], +x[1]]).filter(x => x[0] > 0 && x[1] > 0);
  const b = lv(depth && depth.bids).sort((x, y) => y[0] - x[0]), s = lv(depth && depth.asks).sort((x, y) => x[0] - y[0]);
  if (!b.length || !s.length || !(s[0][0] > b[0][0])) return null;
  const mid = (b[0][0] + s[0][0]) / 2, cover = Math.min(1 - b[b.length - 1][0] / mid, s[s.length - 1][0] / mid - 1), r = Math.min(PD.BOOK, Math.max(cover, 0));
  const bid = b.filter(x => x[0] >= mid * (1 - r)).reduce((t, x) => t + x[0] * x[1], 0), ask = s.filter(x => x[0] <= mid * (1 + r)).reduce((t, x) => t + x[0] * x[1], 0);
  return { mid, range: r, full: cover >= PD.BOOK, bid, ask, ratio: ask > 0 ? bid / ask : NaN, spread: s[0][0] / b[0][0] - 1 };
}
// hist: /futures/data/openInterestHist period=5m. Thay đổi số hợp đồng đang mở (tính bằng coin nên không lẫn với giá) trong 1 giờ và 4 giờ.
function pdOI(hist) {
  const a = (Array.isArray(hist) ? hist : []).map(x => ({ t: +x.timestamp, oi: +x.sumOpenInterest })).filter(x => x.t > 0 && x.oi > 0).sort((x, y) => x.t - y.t);
  if (a.length < 13) return null;
  const L = a[a.length - 1], ch = m => a.length > m ? L.oi / a[a.length - 1 - m].oi - 1 : NaN;
  return { at: L.t, oi1h: ch(12), oi4h: ch(48) };
}
// Gọi tên theo ngưỡng ghi sẵn (chưa kiểm chứng): bơm = khối lượng 1 giờ gấp từ 3 lần bình thường, mua chủ động từ 55%, giá tăng từ 2%; xả ngược lại.
function pdVerdict(k) {
  if (!k) return 'na';
  if (!(k.spike1h >= PD.SPIKE)) return 'calm';
  if (k.buy1h >= PD.BUY && k.pc1h >= PD.MOVE) return 'pump';
  if (k.buy1h <= PD.SELL && k.pc1h <= -PD.MOVE) return 'dump';
  return 'spike';
}
// Tải cho một coin: hợp đồng vĩnh cửu nếu có (nơi đặt lệnh Futures), không thì Spot. Khoảng 32 trọng số Futures mỗi lần (nến 2, khớp 20, sổ lệnh 10;
// hợp đồng mở tính riêng). HTTP 418/429 ở bất kỳ lượt nào: ném lỗi có limit = true để app dừng gọi 5 phút. Lỗi khác chỉ bỏ trống phần đó.
async function fetchPd(id, now = Date.now()) {
  const c = makeCoin(id), pb = perpOf(c.id) || (c.fut ? c.sym.replace(/USDT$/, '') : null), fut = !!pb, sym = fut ? pb + 'USDT' : c.sym, S = encodeURIComponent(sym);
  const one = async urls => {
    let err;
    for (const u of urls) { try { return await getJSON(u, 10000); } catch (e) { if (/HTTP (418|429)/.test(e && e.message)) throw Object.assign(e, { limit: true }); err = e; } }
    throw err || new Error('no data');
  };
  const soft = p => p.catch(e => { if (e && e.limit) throw e; return null; });
  const B = fut ? [`${FAPI}/fapi/v1`] : SPOT_HOSTS.map(h => h + '/api/v3'), at = p => B.map(b => `${b}/${p}`);
  const [kl, ag, dp, oi] = await Promise.all([
    soft(one(at(`klines?symbol=${S}&interval=5m&limit=300`))),
    soft(one(at(`aggTrades?symbol=${S}&limit=1000`))),
    soft(one(at(`depth?symbol=${S}&limit=${fut ? 500 : 100}`))),
    fut ? soft(one([`${FAPI}/futures/data/openInterestHist?symbol=${S}&period=5m&limit=49`])) : Promise.resolve(null)
  ]);
  if (!kl && !ag && !dp) throw new Error('Binance không trả số liệu');
  const k = pdKlines(kl, now);
  return { id: c.id, fut, sym, at: now, k, tr: pdTrades(ag, k ? k.q24 : 0, now), bk: pdBook(dp), oi: oi ? pdOI(oi) : null, v: pdVerdict(k) };
}

/* ---------- Bản 21.35: Bộ lọc an toàn trước khi vào lệnh (chỉ cảnh báo, không chặn) ---------- */
// Vòng 4 nghiên cứu Cỡ A (26/12/2026): chưa dùng làm điều kiện bỏ lệnh. Ngưỡng volSurge lấy từ phân vị 12% trên IS; ngưỡng VWAP24 lấy từ phân vị 20% trên IS.
const PE_RULE = { TAKER: 0.8512, BTC_ATR: 1.2732, BTC_RET4H: -0.826, VOL_SURGE: 0.5922, VWAP24: -1.5777, RANGE: 0.2925, ATR4H: 5.0683, TAKER_N: 12, BTC_LIM: 100, K4_LIM: 60 };
function peKlines(raw) {
  return (Array.isArray(raw) ? raw : []).map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], ct: k[6] != null ? +k[6] : NaN, qv: k[7] != null ? +k[7] : NaN })).filter(x => x.c > 0 && x.h > 0 && x.l > 0);
}
// ATR(14) / giá đóng × 100. Thiếu nến thì trả NaN, không ném lỗi.
function atrPct(k, n = 14) {
  if (!Array.isArray(k) || k.length < n + 1) return NaN;
  const A = atr(k, n), c = k[k.length - 1].c, a = A[A.length - 1];
  return c > 0 && a > 0 && isFinite(a) ? a / c * 100 : NaN;
}
function rangePos24(price, lo, hi) {
  if (!(price > 0) || !(hi > lo) || !(lo >= 0) || !isFinite(price) || !isFinite(lo) || !isFinite(hi)) return NaN;
  return (price - lo) / (hi - lo);
}
// Trung bình 12 mẫu 5m gần nhất của buySellRatio. Thiếu mẫu hoặc tỷ lệ không dương: NaN.
function takerMean(rows, n = PE_RULE.TAKER_N) {
  const xs = (Array.isArray(rows) ? rows : []).map(x => +((x && x.buySellRatio) != null ? x.buySellRatio : x)).filter(v => v > 0 && isFinite(v));
  if (xs.length < n) return NaN;
  const last = xs.slice(-n);
  return last.reduce((s, v) => s + v, 0) / last.length;
}
// Short dùng tỷ lệ mua/bán; Long dùng 1 / tỷ lệ (taker ngược chiều lệnh).
function advTaker(meanRatio, isLong) {
  if (!(meanRatio > 0) || !isFinite(meanRatio)) return NaN;
  return isLong ? 1 / meanRatio : meanRatio;
}
// % thay đổi giá đóng 4 nến 1 giờ đã đóng: (đóng mới nhất / đóng 4 giờ trước − 1) × 100. Thiếu nến hoặc mẫu số 0: NaN.
function btcRet4h(k, now = Date.now()) {
  const xs = [];
  for (const x of Array.isArray(k) ? k : []) {
    if (!x || !(x.c > 0) || !isFinite(x.c)) continue;
    if (x.closed === false) continue;
    if (x.ct > 0 && !(x.ct < now)) continue;
    xs.push(x);
  }
  if (xs.length < 5) return NaN;
  const last = xs.length - 1, a = xs[last].c, b = xs[last - 4].c;
  if (!(b > 0) || !isFinite(a) || !isFinite(b)) return NaN;
  const r = (a / b - 1) * 100;
  return isFinite(r) ? r : NaN;
}
// Long: −btcRet4h; Short: btcRet4h. Thiếu số: NaN.
function btcAdvRet4h(ret, isLong) {
  if (ret == null || !isFinite(ret)) return NaN;
  return isLong ? -ret : +ret;
}
// Nội suy khối lượng 4h: (qv nến đang chạy + (1 − frac) × qv nến 4h vừa đóng) / (qv 24h / 6).
// Dùng nến 4h đã tải cho ATR và qv ticker 24h, không gọi Binance thêm. Thiếu nến, qv24 ≤ 0 hoặc kết quả không hữu hạn: NaN.
function volSurge4h(k, qv24, now = Date.now()) {
  if (!Array.isArray(k) || k.length < 2) return NaN;
  const kCur = k[k.length - 1], kPrev = k[k.length - 2];
  if (!kCur || !kPrev) return NaN;
  if (!(qv24 > 0) || !isFinite(qv24)) return NaN;
  if (!isFinite(kCur.t) || !isFinite(kCur.qv) || !isFinite(kPrev.qv)) return NaN;
  const frac = Math.min(1, Math.max(0, (now - kCur.t) / 14400000));
  const v = (kCur.qv + (1 - frac) * kPrev.qv) / (qv24 / 6);
  return isFinite(v) ? v : NaN;
}
// Khoảng cách giá so với VWAP 24h, theo chiều lệnh: Long dùng −d, Short dùng d, với d = (price / vwap − 1) × 100.
// Dùng weightedAvgPrice ticker 24h đã tải, không gọi Binance thêm. Thiếu giá/VWAP, ≤ 0 hoặc không hữu hạn: NaN.
function advDistVwap24(price, vwap, isLong) {
  if (!(price > 0) || !(vwap > 0) || !isFinite(price) || !isFinite(vwap)) return NaN;
  const d = (price / vwap - 1) * 100;
  return isLong ? -d : d;
}
function peEval(m) {
  const fin = v => v != null && isFinite(v);
  const primary = !fin(m.advTaker) || !fin(m.btcAtr1h) || !fin(m.btcAdvRet4h) || !fin(m.volSurge4h) || !fin(m.advDistVwap24) ? 'na'
    : (m.advTaker >= PE_RULE.TAKER && m.btcAtr1h <= PE_RULE.BTC_ATR && m.btcAdvRet4h >= PE_RULE.BTC_RET4H && m.volSurge4h >= PE_RULE.VOL_SURGE && m.advDistVwap24 >= PE_RULE.VWAP24) ? 'ok' : 'warn';
  const stable = !fin(m.rangePos) || !fin(m.btcAtr1h) ? 'na'
    : (m.rangePos >= PE_RULE.RANGE && m.btcAtr1h <= PE_RULE.BTC_ATR) ? 'ok' : 'warn';
  return { ...m, primary, stable, atrHigh: fin(m.atr4h) ? m.atr4h > PE_RULE.ATR4H : null, repWarn: m.rep24 != null && isFinite(m.rep24) && m.rep24 >= 2 };
}
async function fetchBtcAtr1h() {
  return atrPct(peKlines(await getJSON(`${FAPI}/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=${PE_RULE.BTC_LIM}`, 12000)));
}
async function fetchTakerRatio(sym) {
  return takerMean(await getJSON(`${FAPI}/futures/data/takerlongshortRatio?symbol=${encodeURIComponent(sym)}&period=5m&limit=${PE_RULE.TAKER_N}`, 10000));
}
async function fetchPeKlines4h(sym) {
  return peKlines(await getJSON(`${FAPI}/fapi/v1/klines?symbol=${encodeURIComponent(sym)}&interval=4h&limit=${PE_RULE.K4_LIM}`, 10000));
}
async function fetchAtr4h(sym) {
  return atrPct(await fetchPeKlines4h(sym));
}
async function fetchFutTicker24() {
  const d = await getJSON(`${FAPI}/fapi/v1/ticker/24hr`, 15000), m = {};
  for (const t of Array.isArray(d) ? d : []) if (t && t.symbol) m[t.symbol] = { price: +t.lastPrice, hi: +t.highPrice, lo: +t.lowPrice, qv: +t.quoteVolume, vwap: +t.weightedAvgPrice };
  return m;
}

/* ---------- Bản 21.38: Top 3 SHORT + Top 3 LONG (chỉ đánh giá / hiển thị, không đặt lệnh) ---------- */
// Rolling đo lùi từ lúc quét trên nến 5 phút đã đóng. SHORT #3 dùng nến 4h cố định theo giờ sàn.
// Không đổi ngưỡng PE_RULE hay nhãn v21.35. LONG chỉ nghiên cứu, lệnh live vẫn R-1425 SHORT.
const TOP_UNI = { VOL: 2e6, LEV: 5, MMR: 0.025, EXCL: ['BTWUSDT', '龙虾USDT', 'FRAXUSDT'], K5: 300e3, H4: 14400e3, F8: 0.001, FPER: 0.0002, FH: 2, K5_LIM: 52 };
function k5Parse(raw) {
  return (Array.isArray(raw) ? raw : []).map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], ct: k[6] != null ? +k[6] : NaN })).filter(x => x.t > 0 && x.o > 0 && x.c > 0);
}
function k5Closed(kl, now = Date.now()) {
  return k5Parse(kl).filter(x => !(x.ct > 0) || x.ct < now).sort((a, b) => a.t - b.t);
}
// Lợi suất rolling: giá đóng nến 5 phút vừa đóng / giá đóng đúng `bars` nến trước − 1. Thiếu nến: NaN.
function rollRet5m(kl, bars, now = Date.now()) {
  const k = k5Closed(kl, now);
  if (!k.length || !(bars > 0)) return NaN;
  const last = k[k.length - 1], prevT = last.t - bars * TOP_UNI.K5;
  const prev = k.find(x => x.t === prevT);
  if (!prev || !(prev.c > 0) || !(last.c > 0)) return NaN;
  const r = last.c / prev.c - 1;
  return isFinite(r) ? r : NaN;
}
// Nến 4h cố định: giá đóng nến 5 phút vừa đóng / giá mở nến 4h đang chạy − 1.
function fixed4hRet5m(kl, now = Date.now()) {
  const k = k5Closed(kl, now);
  if (!k.length) return NaN;
  const last = k[k.length - 1], openT = Math.floor(now / TOP_UNI.H4) * TOP_UNI.H4;
  if (last.t < openT) return NaN;
  const openBar = k.find(x => x.t === openT) || k.find(x => x.t >= openT);
  if (!openBar || !(openBar.o > 0) || !(last.c > 0)) return NaN;
  const r = last.c / openBar.o - 1;
  return isFinite(r) ? r : NaN;
}
function topMovesFromKlines(kl, now = Date.now()) {
  const k = k5Closed(kl, now);
  if (!k.length) return null;
  const last = k[k.length - 1];
  return { at: (last.ct > 0 ? last.ct : last.t + TOP_UNI.K5 - 1) + 1, p: last.c, r30: rollRet5m(k, 6, now), r60: rollRet5m(k, 12, now), r120: rollRet5m(k, 24, now), r240: rollRet5m(k, 48, now), f240: fixed4hRet5m(k, now) };
}
function topMoveKey(win) {
  if (!win) return '';
  if (win.type === 'fixed') return 'f' + win.minutes;
  return 'r' + win.minutes;
}
function topIsLong(side) { return side === 'LONG' || side === 'long' || side === true; }
function topMeetsMove(ret, minMovePct) {
  if (!isFinite(ret) || minMovePct == null || !isFinite(minMovePct)) return false;
  const pct = ret * 100;
  return minMovePct >= 0 ? pct >= minMovePct - 1e-10 : pct <= minMovePct + 1e-10;
}
function topRankCoins(coins, key, basis) {
  const rows = (Array.isArray(coins) ? coins : []).filter(x => x && isFinite(x[key]));
  const dir = basis === 'losers_asc' ? 1 : -1;
  rows.sort((a, b) => dir * (a[key] - b[key]) || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
  return rows.map((x, i) => ({ ...x, rank: i + 1, move: x[key] }));
}
function topKSet(coins, key, basis, k) {
  return new Set(topRankCoins(coins, key, basis).slice(0, k).map(x => x.sym));
}
// Funding theo chiều: bỏ SHORT khi funding 8h < −0.10% hoặc chu kỳ ≤ 2h và kỳ này < −0.02%; LONG ngược lại.
function topFundOk(side, f8, r, fh) {
  const L = topIsLong(side), h = fh > 0 ? fh : 8;
  if (f8 == null || !isFinite(f8)) return null;
  const pay = L ? f8 : -f8, payR = L ? r : -r, fast = h <= TOP_UNI.FH;
  const bad = pay > TOP_UNI.F8 + 1e-12 || (fast && isFinite(r) && payR > TOP_UNI.FPER + 1e-12);
  return !bad;
}
function topPeFeatures(side, feat = {}) {
  const L = topIsLong(side);
  const price = feat.price != null ? feat.price : feat.p;
  return {
    advTaker: feat.advTaker != null && isFinite(feat.advTaker) ? feat.advTaker : advTaker(feat.takerMean, L),
    btcAtr1h: feat.btcAtr1h,
    btcAdvRet4h: feat.btcAdvRet4h != null && isFinite(feat.btcAdvRet4h) ? feat.btcAdvRet4h : btcAdvRet4h(feat.btcRet4h, L),
    volSurge4h: feat.volSurge4h,
    advDistVwap24: feat.advDistVwap24 != null && isFinite(feat.advDistVwap24) ? feat.advDistVwap24 : advDistVwap24(price, feat.vwap, L),
    rangePos: feat.rangePos,
    atr4h: feat.atr4h,
    rep24: feat.rep24
  };
}
function topRulePlan(rule, price) {
  const L = topIsLong(rule && rule.side), off = ((rule && rule.entry && rule.entry.offsetPct) || 0.3) / 100;
  if (!(price > 0) || !isFinite(price)) return null;
  const entry = price * (L ? 1 - off : 1 + off);
  const dca = ((rule && rule.dcaRungsPct) || [5.625, 7.5, 9.375]).map(p => entry * (L ? 1 - p / 100 : 1 + p / 100));
  return { side: L ? 'LONG' : 'SHORT', price, entry, dca, tpByDcaPct: (rule && rule.tpByDcaPct) || [], slUsd: rule && rule.slUsd, slBlacklistHours: rule && rule.slBlacklistHours, unfilledCancelMinutes: (rule && rule.unfilledCancelMinutes) || 30 };
}
function evalTopRule(rule, coins, ctx = {}) {
  const key = topMoveKey(rule.window), basis = rule.rankBasis, minMove = rule.minMovePct;
  const uni = (Array.isArray(coins) ? coins : []).filter(x => x && x.sym);
  const qualified = uni.filter(x => topMeetsMove(x[key], minMove));
  const ranked = topRankCoins(qualified, key, basis);
  const skipSets = (rule.skipRules || []).map(sk => {
    const skKey = topMoveKey(sk.window);
    return { ...sk, set: topKSet(uni, skKey, sk.basis, sk.topK) };
  });
  const picked = [];
  for (const rk of rule.ranks || []) {
    const row = ranked.find(x => x.rank === rk);
    if (!row) { picked.push({ rank: rk, missing: true, skipped: false, reason: 'không đủ mã đạt ngưỡng ±2%' }); continue; }
    const hitSkip = skipSets.find(sk => sk.set.has(row.sym));
    if (hitSkip) {
      picked.push({ ...row, skipped: true, reason: `bỏ vì nằm trong top ${hitSkip.topK} ${hitSkip.basis === 'losers_asc' ? 'giảm' : 'tăng'} ${hitSkip.window.minutes} phút`, plan: topRulePlan(rule, row.p || row.price) });
      continue;
    }
    const feat = (ctx.pe && (ctx.pe[row.sym] || ctx.pe[row.id])) || row.pe || {};
    const peIn = topPeFeatures(rule.side, { ...feat, price: row.p || row.price, vwap: feat.vwap != null ? feat.vwap : row.vwap, btcAtr1h: feat.btcAtr1h != null ? feat.btcAtr1h : ctx.btcAtr1h, btcRet4h: feat.btcRet4h != null ? feat.btcRet4h : ctx.btcRet4h });
    const pe = peEval(peIn);
    const fund = topFundOk(rule.side, row.f8, row.r, row.fh);
    const filters = [
      { k: 'btc_atr1h', ok: pe.btcAtr1h == null || !isFinite(pe.btcAtr1h) ? null : pe.btcAtr1h <= PE_RULE.BTC_ATR, v: pe.btcAtr1h },
      { k: 'adv_taker_1h', ok: pe.advTaker == null || !isFinite(pe.advTaker) ? null : pe.advTaker >= PE_RULE.TAKER, v: pe.advTaker },
      { k: 'btc_adv_ret4h', ok: pe.btcAdvRet4h == null || !isFinite(pe.btcAdvRet4h) ? null : pe.btcAdvRet4h >= PE_RULE.BTC_RET4H, v: pe.btcAdvRet4h },
      { k: 'vol_surge_4h_interp', ok: pe.volSurge4h == null || !isFinite(pe.volSurge4h) ? null : pe.volSurge4h >= PE_RULE.VOL_SURGE, v: pe.volSurge4h },
      { k: 'adv_dist_vwap24', ok: pe.advDistVwap24 == null || !isFinite(pe.advDistVwap24) ? null : pe.advDistVwap24 >= PE_RULE.VWAP24, v: pe.advDistVwap24 },
      { k: 'funding', ok: fund, v: row.f8 }
    ];
    const fail = filters.some(f => f.ok === false), miss = filters.some(f => f.ok == null);
    picked.push({
      ...row, skipped: false, missing: false,
      pass: !fail && !miss, warn: fail, incomplete: miss && !fail,
      pe, filters, fundOk: fund, plan: topRulePlan(rule, row.p || row.price),
      reason: fail ? 'không đạt cổng v21.35 hoặc funding' : miss ? 'chưa đủ số liệu cổng v21.35' : 'đạt chọn hạng và cổng'
    });
  }
  return {
    id: rule.id, side: rule.side, key, rankedN: ranked.length,
    candidates: picked.filter(x => !x.missing),
    selected: picked.filter(x => !x.missing && !x.skipped),
    slots: picked
  };
}
function evalTopRules(rules, coins, ctx = {}) {
  return (Array.isArray(rules) ? rules : []).map(rule => evalTopRule(rule, coins, ctx));
}

const API = { PD, pdNice, pdMed, pdKlines, pdTrades, pdBook, pdOI, pdVerdict, fetchPd, dcaLadder, DCA_RULE, trend4h, trendGate, EXT_SHORT, sideLevel, DX_K, LR_K, dxRow, PW_TXT, pwWhy, dxVerdict, platt, calP, CK_Q, RG_WORD, ckTrend, ckEvent, ckStop, ckSize, ckDayLim, preTrade, ckStopBT, ckCode3, ckStats, FR_BASE, fundNorm, fetchFunding, fetchFundNow, fundGroup, oiChange, OI_BIG, oiGroup, futCoins, MACRO, MACRO_EV, macroNext, macroNear, macroCover, BAPI, parseDelist, tagsOf, fetchFlags, futDelist, LIQ_MS, LIQ_BIG, liqNew, liqAdd, liqMark, liqPrune, liqSum, LIQ_LEV, LIQ_MMR, liqMap, fetchOI4h, gbmFit, gbmTree, gbmPred, mlWalk, liveFeed, WS_SPOT, WS_FUT, volProfile, vpRel, EXITS, STOP_K, exitSim, excursion, exitStats, exitBest, trailM, chandelier, nextClose, REGIMES, regimeOf, regAlign, cvdOf, cvdFlow, cvdDiv, exposure, jWatch, invPhi, tCDF, tQ, zq, tCDFu, volFit, volH, nuH, calG, fcPit, fcDaily, fcCalib, FC_H, FC_OV, betaOf, condOnBtc, LR_F, lrRow, lrFit, lrPred, lrWalk, evR, HOLD_L, holdOut, entryAt, rrAt, ED_MIN, ED_Z, ED_REC, ED_RMIN, ED_LAG, ED_RR, rrBase, edgeEst, edgeFit, edgePred, edgeLow, edgeWalk, edgeOk, solveLin, perpOf, LEVS, mmrOf, liqPrice, sizeCalc, dayStart, paperDay, journalDay, dayCheck, fetchHistory, FEE, hasPerp, paperNew, paperStep, paperClose, paperOpenPnl, paperStats, evalTrade, sigLevel, replayCoin, rStats, scorecard, makeCoin, FUT_ONLY, IDX, STABLE, BSTOCKS, DEAD, RENAMED, BIG_CAP, isStockId, whyNot, excludedIds, capKey, matchCaps, capNow, fetchCaps, unlockData, unlockOf, btcTrend, light, MAX_RISK, WIDE_RISK, extremes, pHit, maxLevel, HL_P, HL_K, HL_S0, HL_F43, HL_CHECK, hlVol, hlX, hlLevels, fetchTickers, T4_MS, T4_EVERY, T4_N, t4Open, t4Syms, t4Opens, t4Prices, t4Rank, UP_MIN, UP_GAP, UP_TF, UP_NAME, UP_GRP, upOpenT, upCloseT, upPrune, upNeed, upMark, upOpens, upList, UP_WS, UP_WS_N, UP_WS_URL, UP_WS_PAR, UP_WS_WAIT, UP_WS_LINGER, UP_WS_HS, UP_WS_STEPS, UP_WS_TF, upWsOk, upOpensWs, upWsCheck, simTickers, SIM_EXTRA, forecast, Phi, COINS, TF, SIGNALS, SIGNALS_L, ALL_SIGNALS, MISTAKES, longPlan, getJSON, simCandles, simDerivs, fetchCandles, fetchMarkets, fetchDerivs, marketFromCandles,
  ema, sma, rsi, atr, bbWidth, pivots, levels, analyzeTF, peakScore, analyzeCoin, spectrum, energyLabel, tradePlan, backtest, calibrate,
  portfolio, equityCurve, correlation, journalStats, personalWeights,
  PE_RULE, peKlines, atrPct, rangePos24, takerMean, advTaker, btcRet4h, btcAdvRet4h, volSurge4h, advDistVwap24, peEval, fetchBtcAtr1h, fetchTakerRatio, fetchPeKlines4h, fetchAtr4h, fetchFutTicker24,
  TOP_UNI, k5Parse, k5Closed, rollRet5m, fixed4hRet5m, topMovesFromKlines, topMoveKey, topIsLong, topMeetsMove, topRankCoins, topKSet, topFundOk, topPeFeatures, topRulePlan, evalTopRule, evalTopRules };
if (typeof module !== 'undefined') module.exports = API; else root.QO = API;
})(typeof window !== 'undefined' ? window : globalThis);
