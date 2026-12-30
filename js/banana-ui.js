/* Long phá nền giống BANANA — bảng tín hiệu trên Quantum Oracle.
   Đọc data/banana_breakout.json (danh sách nền đi ngang + lệnh bot đang giữ), rồi mỗi 5 phút lấy giá,
   volume 24h và funding trực tiếp từ Binance Futures để tính lại mã nào đang trong vùng vào lệnh
   (6% dưới đỉnh nền đến 8% trên đỉnh nền). Chỉ hiển thị, không đặt lệnh. */
(function () {
  'use strict';
  const FAPI = 'https://fapi.binance.com';
  const $ = id => document.getElementById(id);
  let D = null;
  let lastOk = 0;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function px(v) {
    if (v == null || !isFinite(v)) return '—';
    const a = Math.abs(v);
    let d = a >= 1000 ? 2 : a >= 100 ? 3 : a >= 1 ? 4 : a >= 0.1 ? 5 : a >= 0.01 ? 6 : a >= 0.001 ? 7 : 8;
    return Number(v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  }
  function pct(v, signed = true) {
    if (v == null || !isFinite(v)) return '—';
    const s = (Math.round(v * 10) / 10).toFixed(1).replace('-', '−').replace('.', ',');
    return (signed && v > 0 ? '+' : '') + s + '%';
  }
  function pct2(v) {
    if (v == null || !isFinite(v)) return '—';
    const s = (Math.round(v * 100) / 100).toFixed(2).replace('-', '−').replace('.', ',');
    return (v > 0 ? '+' : '') + s + '%';
  }
  function mUsd(v) {
    if (v == null || !isFinite(v)) return '—';
    return '$' + (v >= 100 ? Math.round(v) : v.toFixed(1)).replace('.', ',') + 'M';
  }
  function coin(sym) { return String(sym || '').replace(/USDT$/, ''); }
  function utc7(ms) {
    const d = new Date(ms + 7 * 3600000);
    const p = n => String(n).padStart(2, '0');
    return p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ' ' + p(d.getUTCDate()) + '/' + p(d.getUTCMonth() + 1);
  }
  async function getJSON(url, ms = 15000) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), ms);
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  function rndTickDown(p, tick) {
    if (!tick || tick <= 0) return p;
    const n = Math.floor(p / tick + 1e-9);
    const dec = Math.max(0, -Math.floor(Math.log10(tick)));
    return +(n * tick).toFixed(dec + 2);
  }

  function b_tick(r) { const h = (D.held || []).find(x => x.symbol === r.symbol); if (h && h.tick) return h.tick; const b = (D.bases || []).find(x => x.symbol === r.symbol); return b && b.tick; }
  function vsTopText(v) {
    if (v == null || !isFinite(v)) return '—';
    if (Math.abs(v) < 0.05) return 'ngay tại đỉnh nền';
    return v > 0 ? 'cao hơn đỉnh nền ' + pct(v, false) : 'thấp hơn đỉnh nền ' + pct(-v, false);
  }

  function card(r, i) {
    const held = r.status === 'held';
    const stopPct = r.price && r.stop ? (r.stop / r.price - 1) * 100 : null;
    const cls = held ? 'held' : (r.vsTopPct >= 0 ? 'go' : 'near');
    const label = held ? 'Đang giữ' : (r.vsTopPct >= 0 ? 'Vào ngay · đã trên đỉnh nền' : 'Sát đỉnh nền · vào ngay');
    const g = [];
    g.push(['Giá hiện tại', px(r.price)]);
    g.push(['Giá so với đỉnh nền', vsTopText(r.vsTopPct)]);
    g.push(['Đỉnh nền', px(r.baseTop)]);
    g.push(['Đáy nền', px(r.baseBottom)]);
    g.push(['Số ngày nền', r.baseDays != null ? r.baseDays + ' ngày' : '—']);
    g.push(['Biên nền', r.rangePct != null ? pct(r.rangePct, false) : '—']);
    g.push(['Vốn hóa', mUsd(r.mcM) + (r.extendedCap ? ' (trên $50M)' : '')]);
    g.push(['Volume 24 giờ', mUsd(r.qv24M)]);
    g.push(['Cắt lỗ', px(r.stop) + (stopPct != null ? ' (' + pct(stopPct) + ')' : '')]);
    g.push(['Thoát khi thủng giữa nền', px(r.failExit)]);
    if (held) {
      g.push(['Giá vào', px(r.entry) + (r.entryTimeLocal ? ' · ' + esc(r.entryTimeLocal.slice(11)) : '')]);
      g.push(['Lãi/lỗ hiện tại', '<span class="' + (r.pnlPct > 0 ? 'up' : r.pnlPct < 0 ? 'dn' : '') + '">' + pct2(r.pnlPct) + '</span>']);
    }
    const cells = g.map(([k, v]) => '<div><span>' + k + '</span><b>' + v + '</b></div>').join('');
    let note;
    if (held) {
      const arm = r.entry ? r.entry * 1.3 : null;
      note = 'Bot đang giữ lệnh này ($' + (r.usd || 150) + ', Isolated 1x). Cắt lỗ hiện tại ' + px(r.stop) +
        '. Đóng toàn bộ nếu nến 4 giờ đóng dưới ' + px(r.failExit) + ' (giữa nền). Khi giá từng lên tới ' + px(arm && b_tick(r) ? rndTickDown(arm, b_tick(r)) : arm) +
        ' (+30% so với giá vào), kéo stop lên, luôn thấp hơn đỉnh 10%.';
    } else {
      note = 'Vào Long ngay: Isolated 1x, mua Market $150. Đặt cắt lỗ toàn bộ vị thế ở ' + px(r.stop) +
        ' (5% dưới đáy nền). Đóng toàn bộ nếu nến 4 giờ đóng dưới ' + px(r.failExit) +
        ' (giữa nền). Khi giá từng cao hơn giá vào 30%, kéo stop theo, luôn thấp hơn đỉnh 10%.';
    }
    return '<article class="bbrow ' + cls + '">' +
      '<div class="bbhead"><span class="bbrk">#' + i + '</span><span class="qlsym"><b>' + esc(coin(r.symbol)) + '</b><small>' + esc(r.symbol) + '</small></span>' +
      '<span class="bbtag ' + cls + '">' + label + '</span></div>' +
      '<div class="qlgrid">' + cells + '</div>' +
      '<p class="small bbnote">' + note + '</p></article>';
  }

  function compute(live) {
    const t24 = live && live.t24, prem = live && live.prem, fi = live && live.fi;
    const heldMap = {};
    for (const h of D.held || []) heldMap[h.symbol] = h;
    const rows = [];
    const bases = {};
    for (const b of D.bases || []) bases[b.symbol] = b;

    for (const h of D.held || []) {
      const b = bases[h.symbol] || {};
      const price = t24 && t24[h.symbol] ? +t24[h.symbol].lastPrice : h.price;
      const top = h.baseTop, bot = h.baseBottom;
      const supply = h.supply || b.supply;
      rows.push({
        status: 'held', symbol: h.symbol, price, baseTop: top, baseBottom: bot, baseDays: h.baseDays,
        rangePct: h.rangePct != null ? h.rangePct : (top && bot ? (top / bot - 1) * 100 : null),
        vsTopPct: price && top ? (price / top - 1) * 100 : null,
        mcM: price && supply ? supply * price / 1e6 : h.mcM,
        qv24M: t24 && t24[h.symbol] ? +t24[h.symbol].quoteVolume / 1e6 : h.qv24M,
        stop: h.stop, failExit: h.failExitClose != null ? h.failExitClose : (top + bot) / 2,
        entry: h.entry, entryTimeLocal: h.entryTimeLocal, usd: h.usd,
        pnlPct: price && h.entry ? (price / h.entry - 1) * 100 : h.pnlPct
      });
    }

    const cands = [];
    if (t24) {
      for (const b of D.bases || []) {
        if (heldMap[b.symbol] || !t24[b.symbol]) continue;
        const price = +t24[b.symbol].lastPrice, qv = +t24[b.symbol].quoteVolume;
        const rel = price / b.baseTop - 1;
        if (!(rel >= -0.06 && rel <= 0.08)) continue;
        const mc = (b.supply || 0) * price;
        if (qv < 1e6) continue;
        if (!(mc >= 5e6 && mc <= 100e6)) continue;
        if (prem) {
          const p = prem[b.symbol];
          if (!p) continue;
          const fr = +p.lastFundingRate || 0, ih = (fi && fi[b.symbol]) || 8, f8 = fr * 8 / ih;
          if (f8 > 0.0010) continue;
          if (ih <= 2 && fr > 0.0002) continue;
        }
        const stop = rndTickDown(b.baseBottom * 0.95, b.tick);
        cands.push({
          status: rel >= 0 ? 'go' : 'near', symbol: b.symbol, price, baseTop: b.baseTop, baseBottom: b.baseBottom,
          baseDays: b.baseDays, rangePct: (b.baseTop / b.baseBottom - 1) * 100, vsTopPct: rel * 100,
          mcM: mc / 1e6, extendedCap: mc > 50e6, qv24M: qv / 1e6,
          stop: Math.max(stop, price * 0.40), failExit: (b.baseTop + b.baseBottom) / 2
        });
      }
      cands.sort((a, b) => (a.extendedCap - b.extendedCap) ||
        ((a.vsTopPct >= 0 ? Math.abs(a.vsTopPct) : -a.vsTopPct + 0.5) - (b.vsTopPct >= 0 ? Math.abs(b.vsTopPct) : -b.vsTopPct + 0.5)));
    } else {
      for (const s of D.signals || []) {
        if (heldMap[s.symbol]) continue;
        cands.push({
          status: s.vsTopPct >= 0 ? 'go' : 'near', symbol: s.symbol, price: s.price, baseTop: s.baseTop, baseBottom: s.baseBottom,
          baseDays: s.baseDays, rangePct: s.rangePct, vsTopPct: s.vsTopPct, mcM: s.mcM, extendedCap: s.extendedCap,
          qv24M: s.qv24M, stop: s.stopPrice, failExit: s.failExitClose
        });
      }
    }
    return rows.concat(cands);
  }

  function paint(live, err) {
    const box = $('bbBoard');
    if (!box || !D) return;
    const rows = compute(live);
    box.innerHTML = rows.length ? rows.map((r, i) => card(r, i + 1)).join('')
      : '<p class="mute">Hiện chưa có mã nào nằm trong vùng vào lệnh (6% dưới đến 8% trên đỉnh nền).</p>';
    const meta = $('bbMeta');
    if (meta) {
      const held = (D.held || []).length;
      const bits = [];
      bits.push(live ? 'Giá trực tiếp từ Binance lúc ' + utc7(Date.now()) + ' (UTC+7).' : 'Đang hiện số liệu lúc xuất bản ' + (D.generated_at || '') + '.');
      bits.push('Nền đi ngang tính từ nến 4 giờ, danh sách nền lúc ' + (D.base_cache_built || '—') + ' (UTC+7), ' + (D.bases_in_base || 0) + ' mã đang trong nền.');
      if (held) bits.push('Danh sách lệnh đang giữ theo sổ lệnh bot lúc ' + (D.generated_at || '') + '.');
      if (err) bits.push('Chưa lấy được giá mới (' + err + '), đang giữ số trước đó.');
      bits.push('Tự làm mới mỗi 5 phút.');
      meta.textContent = bits.join(' ');
    }
  }

  async function refresh() {
    if (!D) return;
    try {
      const [t, p, f] = await Promise.all([
        getJSON(FAPI + '/fapi/v1/ticker/24hr'),
        getJSON(FAPI + '/fapi/v1/premiumIndex').catch(() => null),
        getJSON(FAPI + '/fapi/v1/fundingInfo').catch(() => [])
      ]);
      const t24 = {}; for (const x of t) t24[x.symbol] = x;
      const prem = p ? {} : null; if (p) for (const x of p) prem[x.symbol] = x;
      const fi = {}; for (const x of Array.isArray(f) ? f : []) if (x && +x.fundingIntervalHours > 0) fi[x.symbol] = +x.fundingIntervalHours;
      lastOk = Date.now();
      paint({ t24, prem, fi }, null);
    } catch (e) {
      if (!lastOk) paint(null, e && e.message);
    }
  }

  async function load() {
    try {
      const r = await fetch('data/banana_breakout.json', { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      D = await r.json();
    } catch (e) {
      const box = $('bbBoard');
      if (box) box.innerHTML = '<p class="dn">Chưa đọc được dữ liệu Long phá nền.</p>';
      return;
    }
    paint(null, null);
    await refresh();
    setInterval(refresh, 300000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastOk > 300000) refresh(); });
    const rf = $('refresh');
    if (rf) rf.addEventListener('click', () => refresh());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
})();
