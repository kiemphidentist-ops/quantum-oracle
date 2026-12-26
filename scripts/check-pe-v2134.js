#!/usr/bin/env node
'use strict';
// Kiểm tra nhanh bản 21.34: volSurge4h và bộ lọc chính 4 điều kiện.
const Q = require('../js/core.js');

let failed = 0;
function eq(name, got, want) {
  const ok = Object.is(got, want) || (typeof got === 'number' && typeof want === 'number' && Number.isNaN(got) && Number.isNaN(want))
    || (typeof got === 'number' && typeof want === 'number' && Math.abs(got - want) < 1e-12);
  if (!ok) { failed++; console.error('FAIL', name, 'got', got, 'want', want); }
  else console.log('ok', name);
}
function truth(name, cond) {
  if (!cond) { failed++; console.error('FAIL', name); }
  else console.log('ok', name);
}

const H4 = 14400000;
const t0 = 1_700_000_000_000;
const kPrev = { t: t0 - H4, qv: 120, o: 1, h: 2, l: 1, c: 1.5 };
const kCur = { t: t0, qv: 60, o: 1, h: 2, l: 1, c: 1.5 };
const pair = [kPrev, kCur];
const qv24 = 600; // qv24 / 6 = 100

eq('PE_RULE.VOL_SURGE', Q.PE_RULE.VOL_SURGE, 0.5922);
eq('PE_RULE unchanged TAKER', Q.PE_RULE.TAKER, 0.8512);
eq('PE_RULE unchanged BTC_ATR', Q.PE_RULE.BTC_ATR, 1.2732);
eq('PE_RULE unchanged BTC_RET4H', Q.PE_RULE.BTC_RET4H, -0.826);
eq('PE_RULE unchanged RANGE', Q.PE_RULE.RANGE, 0.2925);
eq('PE_RULE unchanged ATR4H', Q.PE_RULE.ATR4H, 5.0683);

const raw = [
  [t0 - H4, '1', '2', '1', '1.5', '10', t0 - 1, '120'],
  [t0, '1', '2', '1', '1.5', '5', t0 + H4 - 1, '60']
];
const parsed = Q.peKlines(raw);
eq('peKlines keeps t', parsed[1].t, t0);
eq('peKlines keeps qv', parsed[1].qv, 60);
eq('peKlines keeps prev qv', parsed[0].qv, 120);

eq('frac=0', Q.volSurge4h(pair, qv24, t0), (60 + 1 * 120) / 100);
eq('frac=0.5', Q.volSurge4h(pair, qv24, t0 + H4 / 2), (60 + 0.5 * 120) / 100);
eq('frac=1', Q.volSurge4h(pair, qv24, t0 + H4), (60 + 0 * 120) / 100);
eq('frac clamps below 0', Q.volSurge4h(pair, qv24, t0 - 1000), (60 + 1 * 120) / 100);
eq('frac clamps above 1', Q.volSurge4h(pair, qv24, t0 + H4 + 5000), (60 + 0 * 120) / 100);

eq('qv24<=0', Q.volSurge4h(pair, 0, t0), NaN);
eq('qv24 negative', Q.volSurge4h(pair, -1, t0), NaN);
eq('qv24 missing', Q.volSurge4h(pair, NaN, t0), NaN);
eq('missing klines', Q.volSurge4h(null, qv24, t0), NaN);
eq('one kline', Q.volSurge4h([kCur], qv24, t0), NaN);
eq('missing k_prev qv', Q.volSurge4h([{ t: t0 - H4 }, kCur], qv24, t0), NaN);
eq('missing k_cur t', Q.volSurge4h([kPrev, { qv: 60 }], qv24, t0), NaN);
eq('non-finite result', Q.volSurge4h([{ t: t0 - H4, qv: Infinity }, kCur], qv24, t0), NaN);

const base = { advTaker: 0.8512, btcAtr1h: 1.2732, btcAdvRet4h: -0.826, volSurge4h: 0.5922, advDistVwap24: -1.5777, rangePos: 0.2925, atr4h: 5.0683, rep24: 0 };
eq('filter pass at thresholds', Q.peEval(base).primary, 'ok');
eq('filter fail volSurge', Q.peEval({ ...base, volSurge4h: 0.59219 }).primary, 'warn');
eq('filter fail atr', Q.peEval({ ...base, btcAtr1h: 1.27321 }).primary, 'warn');
eq('filter fail taker', Q.peEval({ ...base, advTaker: 0.85119 }).primary, 'warn');
eq('filter fail btc ret', Q.peEval({ ...base, btcAdvRet4h: -0.82601 }).primary, 'warn');
eq('filter na missing volSurge', Q.peEval({ ...base, volSurge4h: NaN }).primary, 'na');
eq('stable still independent', Q.peEval({ ...base, volSurge4h: 0.1 }).stable, 'ok');
eq('atrHigh unchanged', Q.peEval({ ...base, atr4h: 5.06831 }).atrHigh, true);
eq('repWarn unchanged', Q.peEval({ ...base, rep24: 2 }).repWarn, true);
truth('warning-only: peEval does not add a hard-block field', Q.peEval(base).primary === 'ok' && Q.peEval({ ...base, volSurge4h: 0 }).primary === 'warn');

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('all checks passed');
