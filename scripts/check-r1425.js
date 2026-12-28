#!/usr/bin/env node
'use strict';
// Kiểm tra metadata R-1425 bản 21.37 và giữ nguyên ngưỡng v21.35.
const fs = require('fs');
const Q = require('../js/core.js');
const meta = JSON.parse(fs.readFileSync(require('path').join(__dirname, '../data/r1425_strategy.json'), 'utf8'));
let failed = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { failed++; console.error('FAIL', name, 'got', got, 'want', want); }
  else console.log('ok', name);
}
eq('strategy', meta.strategy, 'rolling2h_rank4to6_short_r1425');
eq('ranks', meta.ranks, [4, 5, 6]);
eq('tp', meta.tpByDcaPct, [2.5, 3.5, 1.2, 0.5]);
eq('slUsd', meta.slUsd, 240);
eq('blacklistHours', meta.slBlacklistHours, 168);
eq('filter', meta.filter, 'v21.35');
eq('PE_RULE.VWAP24', Q.PE_RULE.VWAP24, -1.5777);
eq('PE_RULE.TAKER', Q.PE_RULE.TAKER, 0.8512);
eq('PE_RULE.BTC_ATR', Q.PE_RULE.BTC_ATR, 1.2732);
eq('PE_RULE.BTC_RET4H', Q.PE_RULE.BTC_RET4H, -0.826);
eq('PE_RULE.VOL_SURGE', Q.PE_RULE.VOL_SURGE, 0.5922);
if (failed) process.exit(1);
console.log('R-1425 metadata ok');
