#!/usr/bin/env node
'use strict';
// Kiểm tra điểm, hạng và kế hoạch lệnh của bảng Long-only.
// Vector ql-1 gắn với fixture scripts/ql1_model.json, không phụ thuộc data/long_model.json đang chạy.
const fs = require('fs');
const path = require('path');
const QL = require('../js/long-core.js');

const root = path.join(__dirname, '..');
const live = JSON.parse(fs.readFileSync(path.join(root, 'data/long_model.json'), 'utf8'));
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'ql1_model.json'), 'utf8'));
const vec = JSON.parse(fs.readFileSync(path.join(__dirname, 'test_vector.json'), 'utf8'));

let failed = 0;
function ok(name, cond, detail) {
  if (cond) console.log('ok', name);
  else { failed++; console.error('FAIL', name, detail == null ? '' : detail); }
}
function near(name, got, want, tol) {
  ok(name, Math.abs(got - want) <= tol, `got ${got} want ${want} tol ${tol}`);
}

ok('live config parses', live && typeof live === 'object');
ok('live has features', Array.isArray(live.features) && live.features.length > 0);
ok('live has score_map', live.score_map && Array.isArray(live.score_map.raw) && Array.isArray(live.score_map.score));
ok('live has tiers', Array.isArray(live.tiers) && live.tiers.length > 0);
ok('live has plan', live.plan && Array.isArray(live.plan.dca_pct));
ok('live has universe', live.universe && live.universe.min_quote_vol_24h > 0);
ok('live refresh_seconds positive', +live.refresh_seconds > 0);

ok('fixture version', cfg.version === vec.version, cfg.version);
ok('fixture side LONG', cfg.side === 'LONG');
ok('fixture refresh 300s', cfg.refresh_seconds === 300);
ok('two long tiers', (cfg.tiers || []).map(t => t.id).join(',') === 'strong,long');
ok('no short/wait tiers', !(cfg.tiers || []).some(t => /short|wait|doi|đợi/i.test(t.id + t.label)));

const scored = QL.scoreFeatures(vec.features, cfg);
near('test vector raw', scored.raw, vec.raw, 1e-4);
near('test vector score', scored.score, vec.score, 0.1);
ok('display truncated to 1 decimal', scored.score1 === Math.trunc(vec.score * 10) / 10, scored.score1);

const bumped = JSON.parse(JSON.stringify(cfg));
bumped.features[0].weight = (bumped.features[0].weight || 0) + 0.05;
const scored2 = QL.scoreFeatures(vec.features, bumped);
ok('weight change alters raw without code edits', Math.abs(scored2.raw - scored.raw) > 1e-6, `${scored.raw} -> ${scored2.raw}`);

const missing = { ...vec.features, r4: null, atr7d: undefined };
const scoredM = QL.scoreFeatures(missing, cfg);
ok('missing feature uses missing_z', scoredM.parts.find(p => p.name === 'r4').z === cfg.scoring.missing_z);

const hi = QL.interpScore(cfg.score_map.raw[cfg.score_map.raw.length - 1] + 1, cfg.score_map);
const lo = QL.interpScore(cfg.score_map.raw[0] - 1, cfg.score_map);
ok('score clamps high', hi === cfg.score_map.score[cfg.score_map.score.length - 1]);
ok('score clamps low', lo === cfg.score_map.score[0]);

const rows = [
  { symbol: 'AAAUSDT', score: 99.2 },
  { symbol: 'BBBUSDT', score: 98.1 },
  { symbol: 'CCCUSDT', score: 97.0 },
  { symbol: 'DDDUSDT', score: 96.9 },
  { symbol: 'EEEUSDT', score: 90.0 },
  { symbol: 'FFFUSDT', score: 89.9 }
];
const tiny = [
  { id: 'strong', label: 'Long mạnh', min_score: 97, max_rows: 2 },
  { id: 'long', label: 'Long', min_score: 90, max_rows: 2 }
];
const buckets = QL.assignTiers(rows, tiny);
ok('strong cap drops overflow, does not move down', buckets[0].rows.map(r => r.symbol).join(',') === 'AAAUSDT,BBBUSDT');
ok('long tier keeps next qualifying rows', buckets[1].rows.map(r => r.symbol).join(',') === 'DDDUSDT,EEEUSDT');
ok('below lowest tier omitted', !QL.flattenTiers(buckets).some(r => r.symbol === 'FFFUSDT'));
ok('overflow strong not listed as long', !buckets[1].rows.some(r => r.symbol === 'CCCUSDT'));

const liveTiers = QL.assignTiers((cfg.snapshot || []).map(s => ({ symbol: s.symbol, score: s.score })), cfg.tiers);
ok('snapshot strong count within max_rows', liveTiers[0].rows.length <= cfg.tiers[0].max_rows);
ok('snapshot long count within max_rows', liveTiers[1].rows.length <= cfg.tiers[1].max_rows);

const E = 100;
const plan = QL.planOf(E, 0.01, cfg.plan, cfg.plan.example_usd_per_rung);
near('dca1', plan.dca[0], E * (1 + cfg.plan.dca_pct[0] / 100), 1e-9);
near('dca2', plan.dca[1], E * (1 + cfg.plan.dca_pct[1] / 100), 1e-9);
near('dca3', plan.dca[2], E * (1 + cfg.plan.dca_pct[2] / 100), 1e-9);
near('stop', plan.stop, E * (1 + cfg.plan.stop_pct / 100), 1e-9);
near('arm before DCA', plan.arm, E * (1 + cfg.plan.trail_arm_pct / 100), 1e-9);
near('max loss per 100 rung', plan.maxLoss, cfg.plan.max_loss_usd_per_100_rung, 0.05);
ok('plan leverage from config', plan.leverage === cfg.plan.leverage);
ok('three DCA levels', plan.dca.length === 3);

const plan2 = QL.planOf(E, 0.01, cfg.plan, 50);
near('max loss scales with rung', plan2.maxLoss, plan.maxLoss / 2, 0.05);

ok('tick rounding', QL.roundTick(1.23456, 0.01) === 1.23);
ok('funding 8h cap', QL.fundingFilterOk(0.002, 8, cfg.universe) === false);
ok('funding ok', QL.fundingFilterOk(0.0001, 8, cfg.universe) === true);
ok('short interval funding', QL.fundingFilterOk(0.0003, 2, cfg.universe) === false);

const hour = 1_700_000_000_000;
const featOk = {};
for (const f of cfg.features) featOk[f.name] = 0;
const packNow = { hour, feat: featOk, oiLoaded: false };
ok('current-hour pack usable', QL.packUsable(packNow, cfg, hour));
ok('older-hour pack rejected', !QL.packUsable({ ...packNow, hour: hour - QL.HOUR }, cfg, hour));
const missingFeat = { ...featOk };
delete missingFeat.r4;
ok('pack missing a configured feature is unusable', !QL.packUsable({ hour, feat: missingFeat }, cfg, hour));
const oiCfg = JSON.parse(JSON.stringify(cfg));
oiCfg.features = oiCfg.features.concat([{ name: 'oimc', transform: 'lin', mean: 0, std: 1, weight: 0 }]);
ok('enabling oimc requires oiLoaded', !QL.packUsable(packNow, oiCfg, hour));
ok('oiLoaded pack usable after enabling oimc', QL.packUsable({ hour, feat: { ...featOk, oimc: 0.1 }, oiLoaded: true }, oiCfg, hour));
ok('retry only missing symbols', QL.symbolsNeedingFeatures(['AAAUSDT', 'BBBUSDT'], { AAAUSDT: packNow }, cfg, hour).join(',') === 'BBBUSDT');

// Đặc trưng từ nến giả: 400 nến đóng, giá tăng dần.
const now = Date.UTC(2026, 11, 29, 19, 0, 0);
const kl = [];
for (let i = 0; i < 400; i++) {
  const open = now - (400 - i) * QL.HOUR;
  const c = 10 + i * 0.01;
  kl.push([open, String(c), String(c + 0.2), String(c - 0.1), String(c), '1', open + QL.HOUR - 1, '1000', 1, '1', '500', '0']);
}
const bars = QL.closedBars(kl, now);
ok('closed bars drop forming candle', bars.length === 400);
const feat = QL.computeFeatures(bars, {
  cfg, symbol: 'BTCUSDT', onboardDate: now - 400 * QL.DAY, funding: [], oi: []
});
ok('r4 finite', isFinite(feat.r4));
ok('v24 from last 24 quote volumes', feat.v24 === 24000);
ok('age positive', feat.age > 300);
const scoredBars = QL.scoreFeatures(feat, cfg);
ok('bar features produce finite score', isFinite(scoredBars.score));
ok('live config can score fixture features or its own names', (() => {
  try { return isFinite(QL.scoreFeatures(vec.features, live).raw); } catch { return false; }
})());

if (failed) {
  console.error(failed + ' check(s) failed');
  process.exit(1);
}
console.log('quantum long checks passed');
console.log('vector raw', scored.raw, 'score', scored.score);
