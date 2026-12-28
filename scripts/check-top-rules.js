#!/usr/bin/env node
'use strict';
// Kiểm tra 6 quy tắc Top 3 SHORT + Top 3 LONG bản 21.38, đánh giá side-aware, và giữ nguyên ngưỡng v21.35.
const fs = require('fs');
const path = require('path');
const Q = require('../js/core.js');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/top_rules.json'), 'utf8'));
const r1425 = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/r1425_strategy.json'), 'utf8'));

let failed = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { failed++; console.error('FAIL', name, 'got', got, 'want', want); }
  else console.log('ok', name);
}
function near(name, got, want, eps = 1e-9) {
  const ok = typeof got === 'number' && typeof want === 'number' && Math.abs(got - want) <= eps;
  if (!ok) { failed++; console.error('FAIL', name, 'got', got, 'want', want); }
  else console.log('ok', name);
}
function truth(name, cond) {
  if (!cond) { failed++; console.error('FAIL', name); }
  else console.log('ok', name);
}

eq('PE_RULE.VWAP24', Q.PE_RULE.VWAP24, -1.5777);
eq('PE_RULE.TAKER', Q.PE_RULE.TAKER, 0.8512);
eq('PE_RULE.BTC_ATR', Q.PE_RULE.BTC_ATR, 1.2732);
eq('PE_RULE.BTC_RET4H', Q.PE_RULE.BTC_RET4H, -0.826);
eq('PE_RULE.VOL_SURGE', Q.PE_RULE.VOL_SURGE, 0.5922);
eq('r1425 still SHORT #1 id', r1425.strategy, 'rolling2h_rank4to6_short_r1425');
eq('version', meta.version, '21.38');
eq('six rules', meta.rules.length, 6);
eq('live remains R-1425', meta.liveEntries.ruleId, 'rolling2h_rank4to6_short_r1425');

const ids = [
  'rolling2h_rank4to6_short_r1425',
  'rolling2h_rank4to6_short_ruleA_x4h3',
  'fixed4h_rank4to6_short_ruleA',
  'rolling4h_rank4to5_long_tp45_slbl7d',
  'rolling30m_rank2to4_long_ruleA_x4h3_x1h3',
  'rolling4h_rank4to6_long_tp45_x1hTopGain3'
];
eq('ids', meta.rules.map(r => r.id), ids);

const byId = Object.fromEntries(meta.rules.map(r => [r.id, r]));
eq('SHORT #1 ranks', byId[ids[0]].ranks, [4, 5, 6]);
eq('SHORT #1 tp', byId[ids[0]].tpByDcaPct, [2.5, 3.5, 1.2, 0.5]);
eq('SHORT #1 sl', byId[ids[0]].slUsd, 240);
eq('SHORT #1 blacklist', byId[ids[0]].slBlacklistHours, 168);
eq('SHORT #1 live', byId[ids[0]].liveSource, true);
eq('SHORT #1 verified', byId[ids[0]].status, 'verified');
eq('SHORT #1 high consistency', byId[ids[0]].highConsistency, true);
eq('SHORT #2 ranks', byId[ids[1]].ranks, [4, 5, 6]);
eq('SHORT #2 tp Rule A', byId[ids[1]].tpByDcaPct, [2.5, 3.5, 3.5, 3.5]);
eq('SHORT #2 sl', byId[ids[1]].slUsd, 180);
eq('SHORT #2 blacklist', byId[ids[1]].slBlacklistHours, 0);
eq('SHORT #2 skip 4h only', byId[ids[1]].skipRules, [{ window: { type: 'rolling', minutes: 240 }, topK: 3, basis: 'gainers_desc' }]);
eq('SHORT #3 window fixed', byId[ids[2]].window, { type: 'fixed', minutes: 240 });
eq('SHORT #3 no skip', byId[ids[2]].skipRules, []);
eq('SHORT #3 tp', byId[ids[2]].tpByDcaPct, [2.5, 3.5, 3.5, 3.5]);
eq('SHORT #3 sl', byId[ids[2]].slUsd, 180);
eq('LONG #1 ranks', byId[ids[3]].ranks, [4, 5]);
eq('LONG #1 tp', byId[ids[3]].tpByDcaPct, [4.5, 3.5, 3.5, 3.5]);
eq('LONG #1 sl', byId[ids[3]].slUsd, 180);
eq('LONG #1 blacklist', byId[ids[3]].slBlacklistHours, 168);
eq('LONG #2 ranks', byId[ids[4]].ranks, [2, 3, 4]);
eq('LONG #2 window 30m', byId[ids[4]].window, { type: 'rolling', minutes: 30 });
eq('LONG #3 ranks', byId[ids[5]].ranks, [4, 5, 6]);
eq('LONG #3 skip 1h gainers', byId[ids[5]].skipRules, [{ window: { type: 'rolling', minutes: 60 }, topK: 3, basis: 'gainers_desc' }]);

for (const r of meta.rules) {
  eq(r.id + ' filter', r.filter, 'v21.35');
  eq(r.id + ' noBackfill', r.noBackfill, true);
  eq(r.id + ' leverage', r.leverage, 5);
  eq(r.id + ' dca', r.dcaRungsPct, [5.625, 7.5, 9.375]);
  truth(r.id + ' metrics trades', r.metrics && r.metrics.trades > 0);
  truth(r.id + ' metrics net', r.metrics && isFinite(r.metrics.netPnlUsd));
  truth(r.id + ' metrics pf', r.metrics && r.metrics.profitFactor > 1);
  truth(r.id + ' h1/h2', r.metrics && r.metrics.h1 && r.metrics.h2);
  eq(r.id + ' quarterPf length', r.metrics.quarterPf.length, 4);
  if (r.side === 'LONG') {
    eq(r.id + ' researchOnly', r.researchOnly, true);
    eq(r.id + ' badge', r.badgeVi, 'Research / Tham khảo (không chạy lệnh thật)');
    eq(r.id + ' not live', r.liveSource, false);
    eq(r.id + ' minMove', r.minMovePct, -2.0);
    eq(r.id + ' rankBasis', r.rankBasis, 'losers_asc');
    eq(r.id + ' entry buy', r.entry.direction, 'buy_below');
  } else {
    eq(r.id + ' not research', r.researchOnly, false);
    eq(r.id + ' verified badge', r.badgeVi, 'Đã kiểm chứng');
    eq(r.id + ' minMove', r.minMovePct, 2.0);
    eq(r.id + ' rankBasis', r.rankBasis, 'gainers_desc');
    eq(r.id + ' entry sell', r.entry.direction, 'sell_above');
  }
}

eq('SHORT #1 metrics n', byId[ids[0]].metrics.trades, 1397);
near('SHORT #1 net', byId[ids[0]].metrics.netPnlUsd, 9856.13);
near('SHORT #1 pf', byId[ids[0]].metrics.profitFactor, 2.156);
near('SHORT #2 net', byId[ids[1]].metrics.netPnlUsd, 9334.48);
near('SHORT #3 net', byId[ids[2]].metrics.netPnlUsd, 8394.32);
near('LONG #1 net', byId[ids[3]].metrics.netPnlUsd, 3697.71);
near('LONG #2 net', byId[ids[4]].metrics.netPnlUsd, 3568.08);
near('LONG #3 net', byId[ids[5]].metrics.netPnlUsd, 3408.32);
near('LONG #1 dd', byId[ids[3]].metrics.maxDdUsd, 2491.28);
near('LONG #2 dd', byId[ids[4]].metrics.maxDdUsd, 2279.67);
near('LONG #3 dd', byId[ids[5]].metrics.maxDdUsd, 2664.54);

// Nến 5 phút giả: 52 nến, giá tăng dần để rolling và nến 4h cố định tính được.
const open4h = 1_700_006_400_000; // chia hết cho 4h
const lastT = open4h + 3 * 3600e3; // nến 5 phút mở lúc +3h
const now = lastT + Q.TOP_UNI.K5; // ngay sau khi nến đó đóng
function fakeKlines(lastClose) {
  const out = [];
  for (let i = 51; i >= 0; i--) {
    const t = lastT - i * Q.TOP_UNI.K5;
    out.push([t, lastClose, lastClose, lastClose, lastClose, 1, t + Q.TOP_UNI.K5 - 1]);
  }
  const setBack = (bars, ret) => { const t = lastT - bars * Q.TOP_UNI.K5; const row = out.find(x => x[0] === t); if (row) row[4] = lastClose / (1 + ret); };
  setBack(6, 0.01); setBack(12, 0.015); setBack(24, 0.025); setBack(48, 0.04);
  const openBar = out.find(x => x[0] === open4h);
  if (openBar) openBar[1] = lastClose / 1.03;
  return out;
}
const kl = fakeKlines(103);
near('roll 30m', Q.rollRet5m(kl, 6, now), 0.01, 1e-12);
near('roll 1h', Q.rollRet5m(kl, 12, now), 0.015, 1e-12);
near('roll 2h', Q.rollRet5m(kl, 24, now), 0.025, 1e-12);
near('roll 4h', Q.rollRet5m(kl, 48, now), 0.04, 1e-12);
near('fixed 4h', Q.fixed4hRet5m(kl, now), 0.03, 1e-12);
truth('topMovesFromKlines', !!Q.topMovesFromKlines(kl, now));

eq('adv taker long mirrors', Q.advTaker(0.8, true), 1 / 0.8);
eq('adv taker short keeps', Q.advTaker(0.8, false), 0.8);
eq('btc adv long', Q.btcAdvRet4h(0.5, true), -0.5);
eq('btc adv short', Q.btcAdvRet4h(0.5, false), 0.5);
near('vwap long adverse above', Q.advDistVwap24(101, 100, true), -1, 1e-12);
near('vwap short adverse below', Q.advDistVwap24(99, 100, false), -1, 1e-12);
eq('fund short skip', Q.topFundOk('SHORT', -0.0011, -0.0011, 8), false);
eq('fund short pass', Q.topFundOk('SHORT', -0.0005, -0.0005, 8), true);
eq('fund long skip', Q.topFundOk('LONG', 0.0011, 0.0011, 8), false);
eq('fund long pass', Q.topFundOk('LONG', 0.0005, 0.0005, 8), true);
eq('fund short fast skip', Q.topFundOk('SHORT', -0.0001, -0.00021, 1), false);
eq('fund long fast skip', Q.topFundOk('LONG', 0.0001, 0.00021, 1), false);

const passPe = { takerMean: 0.9, btcAtr1h: 1.0, btcRet4h: -0.2, volSurge4h: 0.7, rangePos: 0.4, atr4h: 3, rep24: 0 };
function coin(sym, moves, extra = {}) {
  return { sym, id: sym.replace(/USDT$/, ''), p: 100, vwap: 100, f8: 0.0001, r: 0.0001, fh: 8, pe: { ...passPe, price: 100, vwap: 100 }, ...moves, ...extra };
}

// 8 mã tăng 2h từ 9% xuống 2%, cộng vài mã phụ cho skip 4h/1h.
const shorts = [
  coin('AAAUSDT', { r30: 0.01, r60: 0.09, r120: 0.09, r240: 0.12, f240: 0.09 }),
  coin('BBBUSDT', { r30: 0.01, r60: 0.08, r120: 0.08, r240: 0.11, f240: 0.08 }),
  coin('CCCUSDT', { r30: 0.01, r60: 0.07, r120: 0.07, r240: 0.10, f240: 0.07 }),
  coin('DDDUSDT', { r30: 0.01, r60: 0.02, r120: 0.06, r240: 0.03, f240: 0.06 }),
  coin('EEEUSDT', { r30: 0.01, r60: 0.02, r120: 0.05, r240: 0.03, f240: 0.05 }),
  coin('FFFUSDT', { r30: 0.01, r60: 0.02, r120: 0.04, r240: 0.03, f240: 0.04 }),
  coin('GGGUSDT', { r30: 0.01, r60: 0.02, r120: 0.03, r240: 0.025, f240: 0.03 }),
  coin('HHHUSDT', { r30: 0.01, r60: 0.02, r120: 0.021, r240: 0.022, f240: 0.021 })
];
const s1 = Q.evalTopRule(byId[ids[0]], shorts, { btcAtr1h: 1.0, btcRet4h: -0.2 });
eq('SHORT #1 selected ranks', s1.selected.map(x => x.rank), [4, 5, 6]);
eq('SHORT #1 selected ids', s1.selected.map(x => x.id), ['DDD', 'EEE', 'FFF']);
truth('SHORT #1 no backfill rank 7', !s1.selected.some(x => x.rank === 7));
truth('SHORT #1 pass gate', s1.selected.every(x => x.pass));

// Đưa DDD vào top 3 rolling 4h: hạng 4 bị bỏ, không lấy bù hạng 7.
const skip4h = shorts.map(x => x.sym === 'DDDUSDT' ? { ...x, r240: 0.20 } : x);
const s1b = Q.evalTopRule(byId[ids[0]], skip4h, { btcAtr1h: 1.0, btcRet4h: -0.2 });
eq('SHORT #1 skip keeps 5 and 6', s1b.selected.map(x => x.id), ['EEE', 'FFF']);
truth('SHORT #1 skipped rank 4 no backfill', s1b.slots.find(x => x.rank === 4).skipped === true && !s1b.selected.some(x => x.id === 'GGG'));

const s2 = Q.evalTopRule(byId[ids[1]], shorts, { btcAtr1h: 1.0, btcRet4h: -0.2 });
eq('SHORT #2 selected', s2.selected.map(x => x.id), ['DDD', 'EEE', 'FFF']);
eq('SHORT #2 plan sl', s2.selected[0].plan.slUsd, 180);
eq('SHORT #2 plan tp', s2.selected[0].plan.tpByDcaPct, [2.5, 3.5, 3.5, 3.5]);

const s3 = Q.evalTopRule(byId[ids[2]], shorts, { btcAtr1h: 1.0, btcRet4h: -0.2 });
eq('SHORT #3 uses fixed 4h ranks', s3.selected.map(x => x.id), ['DDD', 'EEE', 'FFF']);

const longs = [
  coin('L1USDT', { r30: -0.09, r60: -0.09, r120: -0.05, r240: -0.12, f240: -0.04 }),
  coin('L2USDT', { r30: -0.08, r60: -0.08, r120: -0.05, r240: -0.11, f240: -0.04 }),
  coin('L3USDT', { r30: -0.07, r60: -0.02, r120: -0.05, r240: -0.10, f240: -0.04 }),
  coin('L4USDT', { r30: -0.06, r60: -0.02, r120: -0.05, r240: -0.09, f240: -0.04 }),
  coin('L5USDT', { r30: -0.05, r60: -0.02, r120: -0.05, r240: -0.08, f240: -0.04 }),
  coin('L6USDT', { r30: -0.04, r60: -0.02, r120: -0.05, r240: -0.07, f240: -0.04 }),
  coin('L7USDT', { r30: -0.03, r60: -0.02, r120: -0.05, r240: -0.06, f240: -0.04 }),
  coin('G1USDT', { r30: 0.05, r60: 0.08, r120: 0.01, r240: 0.01, f240: 0.01 }),
  coin('G2USDT', { r30: 0.04, r60: 0.07, r120: 0.01, r240: 0.01, f240: 0.01 }),
  coin('G3USDT', { r30: 0.03, r60: 0.06, r120: 0.01, r240: 0.01, f240: 0.01 })
];
const l1 = Q.evalTopRule(byId[ids[3]], longs, { btcAtr1h: 1.0, btcRet4h: 0.2 });
eq('LONG #1 ranks 4-5', l1.selected.map(x => x.id), ['L4', 'L5']);
eq('LONG #1 plan buy below', l1.selected[0].plan.entry < l1.selected[0].p, true);
truth('LONG #1 side-aware PE uses long taker', l1.selected[0].pe.advTaker === 1 / 0.9);

const l2 = Q.evalTopRule(byId[ids[4]], longs, { btcAtr1h: 1.0, btcRet4h: 0.2 });
eq('LONG #2 ranks picked before skip', l2.slots.filter(x => !x.missing).map(x => x.rank), [2, 3, 4]);
eq('LONG #2 skip bottom 3 keeps rank 4 only', l2.selected.map(x => x.id), ['L4']);
truth('LONG #2 no backfill rank 5', !l2.selected.some(x => x.rank === 5));
truth('LONG #2 L2 skipped', l2.slots.find(x => x.rank === 2).skipped === true);
truth('LONG #2 L4 not in 4h bottom 3', !Q.topKSet(longs, 'r240', 'losers_asc', 3).has('L4USDT'));

const l3 = Q.evalTopRule(byId[ids[5]], longs, { btcAtr1h: 1.0, btcRet4h: 0.2 });
eq('LONG #3 ranks 4-6', l3.selected.map(x => x.id), ['L4', 'L5', 'L6']);

const l3skip = longs.map(x => x.sym === 'L4USDT' ? { ...x, r60: 0.09 } : x);
const l3b = Q.evalTopRule(byId[ids[5]], l3skip, { btcAtr1h: 1.0, btcRet4h: 0.2 });
truth('LONG #3 skip 1h top gainer no backfill', l3b.slots.find(x => x.rank === 4).skipped === true && l3b.selected.map(x => x.id).join() === 'L5,L6');

const all = Q.evalTopRules(meta.rules, shorts.concat(longs), { btcAtr1h: 1.0, btcRet4h: 0 });
eq('eval all 6', all.length, 6);
truth('all 6 evaluate', all.every(x => x && x.id && Array.isArray(x.slots)));
truth('exports', typeof Q.evalTopRule === 'function' && typeof Q.rollRet5m === 'function' && typeof Q.fixed4hRet5m === 'function');

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('top rules metadata and evaluation ok');
