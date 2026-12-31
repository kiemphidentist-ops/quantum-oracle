/* Mã đạt chuẩn 5 phút. Chỉ hiển thị dữ liệu, không đặt lệnh. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function px(v) {
    if (v == null || v === '' || !isFinite(v)) return '—';
    const a = Math.abs(Number(v));
    const d = a >= 1000 ? 2 : a >= 100 ? 3 : a >= 1 ? 4 : a >= 0.1 ? 5 : a >= 0.01 ? 6 : a >= 0.001 ? 7 : 8;
    return Number(v).toLocaleString('en-US', {maximumFractionDigits:d});
  }
  function pct(v, digits = 1) {
    if (v == null || v === '' || !isFinite(v)) return '—';
    const n = Number(v);
    return (n > 0 ? '+' : '') + n.toFixed(digits).replace('-', '−').replace('.', ',') + '%';
  }
  function tm(s) {
    const ms = Date.parse(s);
    if (!isFinite(ms)) return '—';
    const d = new Date(ms + 7 * 3600000);
    const p = n => String(n).padStart(2, '0');
    return p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ' ' + p(d.getUTCDate()) + '/' + p(d.getUTCMonth() + 1);
  }
  function coin(r) {
    const s = String(r.symbol || '');
    const rank = r.rank != null ? '<span class="mute">#' + esc(r.rank) + '</span> ' : '';
    return rank + '<b title="' + esc(s) + '">' + esc(s.replace(/USDT$/, '')) + '</b>';
  }
  function change(v) {
    const cls = v == null ? '' : Number(v) >= 0 ? 'up' : 'dn';
    return '<span class="' + cls + '">' + pct(v) + '</span>';
  }
  function table(rows, top, empty) {
    if (!rows.length) return '<p class="mute">' + esc(empty) + '</p>';
    const head = top
      ? ['Mã', '4 giờ', 'Giá', 'Funding / 8 giờ', 'Thời gian']
      : ['Mã', 'Chiều', 'Chiến lược', 'Trạng thái', 'Giá', '4 giờ', 'Thời gian'];
    const body = rows.map(r => {
      if (top) return '<tr><td>' + coin(r) + '</td><td>' + change(r.gain4hPct) + '</td><td>' + px(r.price) + '</td><td>' + pct(r.funding, 4) + '</td><td>' + tm(r.timestamp) + '</td></tr>';
      const side = r.category === 'top3' ? 'Theo dõi' : r.side === 'LONG' ? 'Long' : r.side === 'SHORT' ? 'Short' : '—';
      const cls = r.side === 'LONG' ? 'up' : r.side === 'SHORT' ? 'dn' : 'mute';
      const plan = [];
      if (r.entry != null) plan.push('Vào: ' + px(r.entry));
      if (r.tp != null) plan.push('Chốt lời: ' + px(r.tp));
      if (r.sl != null) plan.push('Cắt lỗ: ' + px(r.sl));
      return '<tr><td>' + coin(r) + '</td><td class="' + cls + '">' + esc(side) + '</td>' +
        '<td class="qfleft">' + esc(r.strategyName || r.strategy) + '</td>' +
        '<td class="qfleft qfstatus">' + esc(r.status) + '</td>' +
        '<td title="' + esc(plan.join(' · ')) + '">' + px(r.price) + '</td>' +
        '<td>' + change(r.gain4hPct) + '</td><td>' + tm(r.timestamp) + '</td></tr>';
    }).join('');
    return '<table><thead><tr>' + head.map((h, i) => '<th' + (!top && (i === 2 || i === 3) ? ' class="qfleft"' : '') + '>' + h + '</th>').join('') +
      '</tr></thead><tbody>' + body + '</tbody></table>';
  }
  let busy = false;
  async function load() {
    if (busy) return;
    busy = true;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch('data/qualified_signals.json', {cache:'no-store', signal:ctl.signal});
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const d = await res.json();
      const arr = v => Array.isArray(v) ? v : [];
      $('qfCurrent').innerHTML = table(arr(d.current), false, 'Hiện chưa có mã nào đạt chuẩn.');
      $('qfTop3').innerHTML = table(arr(d.top3), true, 'Hiện không có mã trong Top 1–3.');
      const history = arr(d.history).filter(r => Date.parse(r.timestamp) >= Date.now() - 86400000)
        .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
      $('qfHistory').innerHTML = table(history, false, 'Chưa có lịch sử trong 24 giờ.');
      $('qfMeta').textContent = 'Thay đổi gần nhất: ' + tm(d.updatedAt) + ' (UTC+7). Bảng chỉ cập nhật khi danh sách mã hoặc trạng thái thay đổi; giá là giá tại thời điểm ghi nhận.';
    } catch (e) {
      $('qfMeta').textContent = 'Chưa đọc được dữ liệu mã đạt chuẩn.';
    } finally {
      clearTimeout(timer);
      busy = false;
    }
  }
  function start() {
    if (!$('v-qualified')) return;
    load();
    setInterval(load, 60000);
    const rf = $('refresh');
    if (rf) rf.addEventListener('click', load);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
