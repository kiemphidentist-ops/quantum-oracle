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
ok('research_summary optional', live.research_summary == null || typeof live.research_summary === 'object');
ok('45d window present for collapsed summary', live.backtest && live.backtest.windows && live.backtest.windows['45d'] && live.backtest.windows['45d'].strong);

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
ok('plan DCA count follows config', QL.planOf(E, 0.01, { ...cfg.plan, dca_pct: [-10, -20] }, 100).dca.length === 2);
ok('plan supports four DCA levels', QL.planOf(E, 0.01, { ...cfg.plan, dca_pct: [-8, -16, -24, -32] }, 100).dca.length === 4);
ok('plan with no DCA still prices entry and stop', QL.planOf(E, 0.01, { ...cfg.plan, dca_pct: [] }, 100).dca.length === 0);
ok('default rung prefers research_summary.rung_usd', QL.defaultRungUsd({ research_summary: { rung_usd: 150 }, plan: { example_usd_per_rung: 100 } }) === 150);
ok('default rung falls back to plan example', QL.defaultRungUsd({ plan: { example_usd_per_rung: 100 } }) === 100);
ok('live default rung comes from file', QL.defaultRungUsd(live) === +(live.research_summary && live.research_summary.rung_usd > 0 ? live.research_summary.rung_usd : live.plan.example_usd_per_rung));
ok('live DCA count matches file', QL.planOf(100, 0, live.plan, QL.defaultRungUsd(live)).dca.length === live.plan.dca_pct.length);
ok('live plan uses two DCA rungs', Array.isArray(live.plan.dca_pct) && live.plan.dca_pct.length === 2);
ok('live DCA rungs are -25 and -35', live.plan.dca_pct[0] === -25 && live.plan.dca_pct[1] === -35);
ok('live research rung is 150', live.research_summary && +live.research_summary.rung_usd === 150);
ok('live snapshot rows have two DCA prices', (live.snapshot || []).every(s => Array.isArray(s.dca) && s.dca.length === 2));
ok('live regime stays btc_7d_up', live.regime_filter && live.regime_filter.rule === 'btc_7d_up');
ok('live side is LONG', live.side === 'LONG');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
ok('page has no bottom tabs', !indexHtml.includes('nav class="tabs"') && !indexHtml.includes('id="tabs"'));
ok('page does not load old dashboard scripts', !indexHtml.includes('js/ui.js') && !indexHtml.includes('js/core.js') && !indexHtml.includes('data/unlocks.js'));
ok('page keeps Long board', indexHtml.includes('id="qlBoard"') && indexHtml.includes('js/long-ui.js'));
ok('stats start collapsed', indexHtml.includes('id="qlStatsBox"') && !/id="qlStatsBox"[^>]*\sopen/.test(indexHtml));
ok('short risk note stays visible', indexHtml.includes('id="qlRisk"'));
ok('old disclaimer banner removed', !indexHtml.includes('id="disc"'));
ok('live max loss scales with file rung', (() => {
  const a = QL.planOf(100, 0, live.plan, 100);
  const b = QL.planOf(100, 0, live.plan, QL.defaultRungUsd(live));
  return Math.abs(b.maxLoss - a.maxLoss * QL.defaultRungUsd(live) / 100) < 0.05;
})());

const plan2 = QL.planOf(E, 0.01, cfg.plan, 50);
near('max loss scales with rung', plan2.maxLoss, plan.maxLoss / 2, 0.05);

const ladder = QL.ladderRows(plan, [31.5, 9.9, 4.1]);
ok('ladder has entry plus 3 DCA', ladder.length === 4);
near('entry pct from entry', ladder[0].pct, 0, 1e-9);
near('dca1 pct from plan', ladder[1].pct, cfg.plan.dca_pct[0], 1e-6);
near('entry usd', ladder[0].usd, cfg.plan.example_usd_per_rung, 1e-9);
near('cum capital after dca3', ladder[3].cum, cfg.plan.example_usd_per_rung * 4, 1e-9);
ok('avg cost falls after each long DCA', ladder[1].avg < ladder[0].avg && ladder[2].avg < ladder[1].avg && ladder[3].avg < ladder[2].avg);
near('trail arm after entry uses entry avg', ladder[0].arm, plan.entry * (1 + cfg.plan.trail_arm_pct / 100), 1e-6);
ok('stop loss after full ladder near plan max loss', Math.abs(ladder[3].loss - plan.maxLoss) < 0.2, `${ladder[3].loss} vs ${plan.maxLoss}`);
near('historical fill dca1', ladder[1].fill, 31.5, 1e-9);
ok('1x long liq is 0', QL.liqLong(ladder[3].avg, 1, 0.01) === 0);
ok('2x liq below full-ladder stop', QL.liqLong(ladder[3].avg, 2, 0.01) < plan.stop);
const safe = QL.maxSafeLeverage(plan, 0.01, 20);
ok('max safe leverage at least 1', safe >= 1);
ok('max safe leverage keeps ladder above liq', QL.ladderSafeAt(plan, safe, 0.01));
if (safe < 20) ok('next leverage is unsafe', !QL.ladderSafeAt(plan, safe + 1, 0.01));

const spec0 = QL.recommendationSpec({ tiers: cfg.tiers });
ok('default recommendation uses strong min_score', spec0.min_score === cfg.tiers[0].min_score);
ok('default recommendation uses strong max_rows', spec0.max_items === cfg.tiers[0].max_rows);
ok('default does not require positive recent', spec0.require_positive_recent === false);
const split = QL.splitRecommendations([
  { symbol: 'AAAUSDT', score: 99, tier: 'strong' },
  { symbol: 'BBBUSDT', score: 98, tier: 'strong' },
  { symbol: 'CCCUSDT', score: 91, tier: 'long' }
], cfg);
ok('strong rows become recommendations', split.recs.map(r => r.symbol).join(',') === 'AAAUSDT,BBBUSDT');
ok('weaker long tier stays on watch list', split.watch.map(r => r.symbol).join(',') === 'CCCUSDT');
const blockedCfg = JSON.parse(JSON.stringify(cfg));
blockedCfg.recommendation = { min_score: 97, max_items: 8, require_positive_recent: true };
blockedCfg.backtest = { windows: { '14d': { strong: { trade: { avg_pnl_usd: -1 } }, long: { trade: { avg_pnl_usd: 1 } } } } };
const blocked = QL.splitRecommendations([{ symbol: 'AAAUSDT', score: 99, tier: 'strong' }], blockedCfg);
ok('negative recent pnl blocks recommendations', blocked.blocked && blocked.recs.length === 0);
const passCfg = JSON.parse(JSON.stringify(blockedCfg));
passCfg.backtest.windows['14d'].strong.trade.avg_pnl_usd = 1.2;
const passed = QL.splitRecommendations([{ symbol: 'AAAUSDT', score: 99, tier: 'strong' }], passCfg);
ok('positive recent pnl keeps recommendations', !passed.blocked && passed.recs.length === 1);

ok('missing regime defaults to none', QL.regimeSpec({}).rule === 'none');
ok('none always allowed', QL.evalRegime('none', {}).allowed === true);
const upBars = [];
for (let i = 0; i < 800; i++) upBars.push([i, '1', '1', '1', String(100 + i), '1', i + 1, '1']);
const dnBars = [];
for (let i = 0; i < 800; i++) dnBars.push([i, '1', '1', '1', String(900 - i), '1', i + 1, '1']);
ok('btc_7d_up ignores closed 1h bars', QL.evalRegime('btc_7d_up', { btcBars: upBars }).allowed === false);
ok('btc_7d_up true when live price is above price 168h earlier', QL.evalRegime('btc_7d_up', { btcNow: 110, btcThen: 100 }).allowed === true);
ok('btc_7d_up false when live price is below price 168h earlier', QL.evalRegime('btc_7d_up', { btcNow: 90, btcThen: 100 }).allowed === false);
ok('btc_7d_up fails closed without live prices', QL.evalRegime('btc_7d_up', {}).ok === false && QL.evalRegime('btc_7d_up', {}).allowed === false);
const t0 = 1_700_000_000_000;
const m1 = [
  [t0 - 120000, '100', '101', '99', '100.5', '1', t0 - 60001],
  [t0 - 60000, '100.5', '102', '100', '101.2', '1', t0 - 1],
  [t0, '101.2', '103', '101', '102.4', '1', t0 + 59999]
];
ok('priceAtTime interpolates inside the 1m futures bar covering the lookback time', Math.abs(QL.priceAtTime(m1, t0 + 15000) - (101.2 + (102.4 - 101.2) * (15000 / 59999))) < 1e-9);
ok('priceAtTime uses the open at the exact start of the lookback minute', QL.priceAtTime(m1, t0) === 101.2);
ok('priceAtTime fails when lookback bar is missing', !isFinite(QL.priceAtTime([], t0)));
ok('btc_above_sma30 true on rising closes', QL.evalRegime('btc_above_sma30', { btcBars: upBars }).allowed === true);
ok('btc_below_sma30 true on falling closes', QL.evalRegime('btc_below_sma30', { btcBars: dnBars }).allowed === true);
ok('sma rule fails closed without 720 bars', QL.evalRegime('btc_above_sma30', { btcBars: upBars.slice(0, 100) }).allowed === false);
const breadthHi = [{ r24: 0.1 }, { r24: 0.2 }, { r24: -0.1 }];
const breadthLo = [{ r24: -0.1 }, { r24: -0.2 }, { r24: 0.1 }];
ok('breadth24_gt50', QL.evalRegime('breadth24_gt50', { eligible: breadthHi }).allowed === true);
ok('breadth24_lt50', QL.evalRegime('breadth24_lt50', { eligible: breadthLo }).allowed === true);
ok('mkt7d_up', QL.evalRegime('mkt7d_up', { eligible: [{ r7d: 0.1 }, { r7d: 0.2 }, { r7d: -0.01 }] }).allowed === true);
ok('btc_and_breadth needs both', QL.evalRegime('btc_and_breadth', { btcBars: upBars, eligible: breadthHi }).allowed === true);
ok('unknown rule not allowed', QL.evalRegime('nope', {}).allowed === false);
ok('snapshot does not trust stored open_allowed', QL.snapshotRegime({ regime_filter: { rule: 'btc_7d_up', open_allowed: true } }).allowed === false);
ok('snapshot regime stays closed until live prices exist', QL.snapshotRegime({ regime_filter: { rule: 'btc_7d_up', open_allowed: true } }).ok === false);
ok('regimeSpec ignores stored open_allowed', QL.regimeSpec({ regime_filter: { rule: 'btc_7d_up', open_allowed: true } }).open_allowed == null);
const retiered = QL.retierRows([
  { symbol: 'AAAUSDT', score: 99, tier: 'long', label: 'Long' },
  { symbol: 'BBBUSDT', score: 91, tier: 'long', label: 'Long' }
], cfg);
ok('retier restores strong from score', retiered[0].tier === 'strong' && retiered[0].label === cfg.tiers[0].label);
const gated = QL.splitRecommendations([{ symbol: 'AAAUSDT', score: 99, tier: 'strong', label: 'Long mạnh' }], cfg, { allowed: false });
ok('closed regime yields no recommendations', gated.recs.length === 0);
ok('closed regime demotes strong to watch', gated.watch[0].tier === 'long' && gated.watch[0].demoted);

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
