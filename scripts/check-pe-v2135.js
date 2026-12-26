#!/usr/bin/env node
'use strict';
// Kiểm tra nhanh bản 21.35: advDistVwap24 và bộ lọc chính 5 điều kiện.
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

eq('PE_RULE.VWAP24', Q.PE_RULE.VWAP24, -1.5777);
eq('PE_RULE unchanged TAKER', Q.PE_RULE.TAKER, 0.8512);
eq('PE_RULE unchanged BTC_ATR', Q.PE_RULE.BTC_ATR, 1.2732);
eq('PE_RULE unchanged BTC_RET4H', Q.PE_RULE.BTC_RET4H, -0.826);
eq('PE_RULE unchanged VOL_SURGE', Q.PE_RULE.VOL_SURGE, 0.5922);
eq('PE_RULE unchanged RANGE', Q.PE_RULE.RANGE, 0.2925);
eq('PE_RULE unchanged ATR4H', Q.PE_RULE.ATR4H, 5.0683);

// d = (price / vwap - 1) * 100; Long: -d; Short: d
eq('price at vwap long', Q.advDistVwap24(100, 100, true), 0);
eq('price at vwap short', Q.advDistVwap24(100, 100, false), 0);
eq('long 1% above vwap is adverse', Q.advDistVwap24(101, 100, true), -1);
eq('short 1% above vwap is favorable', Q.advDistVwap24(101, 100, false), 1);
eq('long 1% below vwap is favorable', Q.advDistVwap24(99, 100, true), 1);
eq('short 1% below vwap is adverse', Q.advDistVwap24(99, 100, false), -1);
eq('BLESSUSDT SHORT live example ~ -1.80%', Q.advDistVwap24(98.2, 100, false), -1.8);

eq('vwap<=0', Q.advDistVwap24(100, 0, true), NaN);
eq('vwap negative', Q.advDistVwap24(100, -1, false), NaN);
eq('price<=0', Q.advDistVwap24(0, 100, true), NaN);
eq('price negative', Q.advDistVwap24(-1, 100, false), NaN);
eq('price missing', Q.advDistVwap24(undefined, 100, true), NaN);
eq('vwap missing', Q.advDistVwap24(100, undefined, false), NaN);
eq('price NaN', Q.advDistVwap24(NaN, 100, true), NaN);
eq('vwap NaN', Q.advDistVwap24(100, NaN, false), NaN);
eq('price Infinity', Q.advDistVwap24(Infinity, 100, true), NaN);
eq('vwap Infinity', Q.advDistVwap24(100, Infinity, false), NaN);

const base = { advTaker: 0.8512, btcAtr1h: 1.2732, btcAdvRet4h: -0.826, volSurge4h: 0.5922, advDistVwap24: -1.5777, rangePos: 0.2925, atr4h: 5.0683, rep24: 0 };
eq('filter pass at 5 thresholds', Q.peEval(base).primary, 'ok');
eq('filter fail vwap just below -1.5777', Q.peEval({ ...base, advDistVwap24: -1.57771 }).primary, 'warn');
eq('filter pass vwap just above -1.5777', Q.peEval({ ...base, advDistVwap24: -1.57769 }).primary, 'ok');
eq('filter fail atr', Q.peEval({ ...base, btcAtr1h: 1.27321 }).primary, 'warn');
eq('filter fail taker', Q.peEval({ ...base, advTaker: 0.85119 }).primary, 'warn');
eq('filter fail btc ret', Q.peEval({ ...base, btcAdvRet4h: -0.82601 }).primary, 'warn');
eq('filter fail volSurge', Q.peEval({ ...base, volSurge4h: 0.59219 }).primary, 'warn');
eq('filter na missing advDistVwap24', Q.peEval({ ...base, advDistVwap24: NaN }).primary, 'na');
eq('filter na missing volSurge', Q.peEval({ ...base, volSurge4h: NaN }).primary, 'na');
eq('stable still independent', Q.peEval({ ...base, advDistVwap24: -9 }).stable, 'ok');
eq('stable still uses range and atr', Q.peEval({ ...base, rangePos: 0.2924 }).stable, 'warn');
eq('atrHigh unchanged', Q.peEval({ ...base, atr4h: 5.06831 }).atrHigh, true);
eq('atrHigh false at threshold', Q.peEval(base).atrHigh, false);
eq('repWarn unchanged', Q.peEval({ ...base, rep24: 2 }).repWarn, true);
eq('repWarn false below 2', Q.peEval(base).repWarn, false);
truth('warning-only: peEval does not add a hard-block field', Q.peEval(base).primary === 'ok' && Q.peEval({ ...base, advDistVwap24: -9 }).primary === 'warn' && Q.peEval(base).block == null && Q.peEval(base).skip == null);
truth('advDistVwap24 exported', typeof Q.advDistVwap24 === 'function');

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('all checks passed');
