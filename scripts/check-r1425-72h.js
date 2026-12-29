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
