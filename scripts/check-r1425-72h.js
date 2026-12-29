#!/usr/bin/env node
'use strict';
// Cổng 72h R-1425: đạt khi ≤ +15, trượt khi > +15, trượt khi thiếu số, không lấy bù hạng 7.
const Q = require('../js/core.js');
let failed = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { failed++; console.error('FAIL', name, 'got', got, 'want', want); }
  else console.log('ok', name);
}
function truth(name, cond) {
  if (!cond) { failed++; console.error('FAIL', name); }
  else console.log('ok', name);
}

eq('gate pass at +15', Q.r1425Gate72(15).ok, true);
eq('gate pass below +15', Q.r1425Gate72(14.99).ok, true);
eq('gate pass negative', Q.r1425Gate72(-3).ok, true);
eq('gate fail above +15', Q.r1425Gate72(15.0001).ok, false);
eq('gate fail above why', Q.r1425Gate72(15.01).why, 'above');
eq('gate fail missing null', Q.r1425Gate72(null).ok, false);
eq('gate fail missing undefined', Q.r1425Gate72(undefined).why, 'missing');
eq('gate fail missing NaN', Q.r1425Gate72(NaN).why, 'missing');
eq('gate fail missing Infinity', Q.r1425Gate72(Infinity).why, 'missing');
truth('ret72 formula', Math.abs(Q.r1425Ret72h(115, 100) - 15) < 1e-9);
eq('ret72 missing close', Number.isNaN(Q.r1425Ret72h(100, NaN)), true);
eq('ret72 missing price', Number.isNaN(Q.r1425Ret72h(0, 100)), true);

const K5 = Q.R1425.K5;
function kl(open, close, closeTime) { return [open, '1', '1', '1', String(close), '1', closeTime != null ? closeTime : open + K5 - 1]; }
// Nến đang chạy mở lúc T0, now = T0+3 phút: giá hiện tại = close nến đang chạy, timestamp = now.
const T0 = 1_700_000_000_000 - (1_700_000_000_000 % K5);
const now = T0 + 3 * 60e3;
const forming = [];
for (let i = 53; i >= 1; i--) forming.push(kl(T0 - i * K5, 100));
forming.push(kl(T0, 110, T0 + K5 - 1)); // forming candle, close 110
const cur = Q.r1425Now(forming, now);
eq('now price from forming close', cur.p, 110);
eq('now timestamp is scan time while candle forming', cur.t, now);
const mv = Q.r1425Moves(forming, now);
eq('moves use forming close as current price', mv.p, 110);
eq('moves timestamp matches current price', mv.at, now);
// 2h trước now = T0+3m-2h. Nến đóng gần nhất phải quanh đó, không phải 24 nến trước nến đã đóng cuối.
const ref2 = Q.r1425NearestClose(forming, now - Q.R1425.H2);
truth('2h ref close exists', ref2.close > 0);
truth('2h ref within 7.5m of timestamp-2h', ref2.dist <= Q.R1425.NEAR_MS);
truth('2h window not stretched by last closed candle', Math.abs((now - ref2.ct) - Q.R1425.H2) <= Q.R1425.NEAR_MS);
truth('2h return uses same current price', Math.abs(mv.r2h - Q.r1425Pct(110, ref2.close)) < 1e-9);
truth('1h and 4h use same current price', Math.abs(mv.r1h - Q.r1425Pct(110, Q.r1425LookbackClose(forming, now, Q.R1425.H1))) < 1e-9);

// Nếu lấy ticker live + lookback từ nến đã đóng cuối, cửa sổ 2h bị kéo dài. Cách mới không làm vậy.
const oldRefOpen = T0 - K5 - 24 * K5;
truth('old last-closed lookback would span more than 2h from live now', now - (oldRefOpen + K5 - 1) > Q.R1425.H2 + 60e3);
truth('new 2h span stays near 2h', Math.abs((mv.at - ref2.ct) - Q.R1425.H2) <= Q.R1425.NEAR_MS);

// 72h: chọn nến có giờ đóng gần timestamp-72h nhất.
const at = now, target72 = at - Q.R1425.H72;
const nearOpen = target72 - (target72 % K5); // open of candle covering target-ish
const k72 = [
  kl(nearOpen - 2 * K5, 90),
  kl(nearOpen - K5, 95),
  kl(nearOpen, 100),
  kl(nearOpen + K5, 105)
];
const c72 = Q.r1425Close72(k72, at);
const n72 = Q.r1425NearestClose(k72, target72);
eq('72h picks nearest close', c72, n72.close);
truth('72h nearest within 7.5m', n72.dist <= Q.R1425.NEAR_MS);
truth('72h return uses same current price 110', Math.abs(Q.r1425Ret72h(110, c72) - Q.r1425Pct(110, c72)) < 1e-12);

// Nến gần nhất lệch hơn 7,5 phút: thiếu số, cổng trượt.
const far = [kl(target72 - 20 * 60e3 - K5, 80)];
eq('72h missing when nearest > 7.5m', Number.isNaN(Q.r1425Close72(far, at)), true);
eq('gate fails closed on far 72h kline', Q.r1425Gate72(Q.r1425Ret72h(110, Q.r1425Close72(far, at))).why, 'missing');
eq('72h missing empty klines', Number.isNaN(Q.r1425Close72([], at)), true);

// Đúng 7,5 phút vẫn nhận; hơn 7,5 phút thì loại.
const edgeCt = target72 - Q.R1425.NEAR_MS;
const edgeOpen = edgeCt - K5 + 1;
eq('72h accepts exactly 7.5m', Q.r1425Close72([kl(edgeOpen, 77, edgeCt)], at), 77);
eq('72h rejects just over 7.5m', Number.isNaN(Q.r1425Close72([kl(edgeOpen, 77, edgeCt - 1)], at)), true);

function row(sym, r2h, extra = {}) {
  return { sym, id: sym.replace(/USDT$/, ''), r2h, r1h: extra.r1h != null ? extra.r1h : r2h / 2, r4h: extra.r4h != null ? extra.r4h : r2h / 2, ret72h: extra.ret72h, f8: 0, r: 0, fh: 8, ...extra };
}

// 8 mã tăng ≥ +2%. Hạng 4 trượt 72h, hạng 5 đạt, hạng 6 thiếu 72h, hạng 7 đạt — không được lấy bù hạng 7.
const rows = [
  row('AAAUSDT', 12, { ret72h: 4, r1h: 20, r4h: 20 }),
  row('BBBUSDT', 11, { ret72h: 3, r1h: 19, r4h: 19 }),
  row('CCCUSDT', 10, { ret72h: 2, r1h: 18, r4h: 18 }),
  row('DDDUSDT', 9, { ret72h: 16 }),
  row('EEEUSDT', 8, { ret72h: 15 }),
  row('FFFUSDT', 7, { ret72h: NaN }),
  row('GGGUSDT', 6, { ret72h: 1 }),
  row('HHHUSDT', 5, { ret72h: 1 })
];
const sel = Q.r1425Select(rows);
eq('picked ranks', sel.ranks.map(x => x.rank), [4, 5, 6]);
eq('rank4 symbol', sel.ranks[0].sym, 'DDDUSDT');
eq('rank5 symbol', sel.ranks[1].sym, 'EEEUSDT');
eq('rank6 symbol', sel.ranks[2].sym, 'FFFUSDT');
eq('rank4 fail above 15', sel.ranks[0].ok, false);
truth('rank4 reason ret72_above', sel.ranks[0].reasons.includes('ret72_above'));
eq('rank5 pass at 15', sel.ranks[1].ok, true);
eq('rank6 fail missing 72h', sel.ranks[2].ok, false);
truth('rank6 reason missing', sel.ranks[2].reasons.includes('ret72_missing'));
eq('qualified only rank5', sel.qualified.map(x => x.sym), ['EEEUSDT']);
truth('no rank-7 backfill', !sel.qualified.some(x => x.sym === 'GGGUSDT') && !sel.ranks.some(x => x.sym === 'GGGUSDT'));

// Hạng 4 bị loại vì top 3 rolling 4h: vẫn không lấy hạng 7.
const rows2 = [
  row('AAAUSDT', 12, { ret72h: 1, r4h: 30, r1h: 1 }),
  row('BBBUSDT', 11, { ret72h: 1, r4h: 29, r1h: 1 }),
  row('CCCUSDT', 10, { ret72h: 1, r4h: 1, r1h: 1 }),
  row('DDDUSDT', 9, { ret72h: 1, r4h: 28, r1h: 1 }),
  row('EEEUSDT', 8, { ret72h: 2, r4h: 1, r1h: 1 }),
  row('FFFUSDT', 7, { ret72h: 3, r4h: 1, r1h: 1 }),
  row('GGGUSDT', 6, { ret72h: 1, r4h: 1, r1h: 1 })
];
const sel2 = Q.r1425Select(rows2);
eq('top4h skip rank4', sel2.ranks[0].sym, 'DDDUSDT');
truth('rank4 skipped for 4h top3', sel2.ranks[0].reasons.includes('top3_4h') && sel2.ranks[0].ok === false);
eq('qualified after 4h skip', sel2.qualified.map(x => x.sym), ['EEEUSDT', 'FFFUSDT']);
truth('still no rank-7 after 4h skip', !sel2.qualified.some(x => x.sym === 'GGGUSDT'));

eq('universe min lev 5', Q.r1425UniOk('SOLUSDT', 3e6, { lev: 5, mmr: 0.025 }), true);
eq('universe lev 4 fail', Q.r1425UniOk('SOLUSDT', 3e6, { lev: 4, mmr: 0.01 }), false);
eq('universe exclude BTW', Q.r1425UniOk('BTWUSDT', 9e6, { lev: 10, mmr: 0.01 }), false);
eq('R1425 max 15', Q.R1425.MAX_RET72H, 15);
eq('live bot still 10', Q.R1425.LIVE_RET72H, 10);
eq('PE thresholds unchanged', Q.PE_RULE.VWAP24, -1.5777);

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('R-1425 72h gate ok');
