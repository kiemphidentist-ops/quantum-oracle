/* High-quality Lightweight Charts integration for Quantum Oracle
   Multi-timeframe (1m to 1M), volume, EMA overlays, Binance data, auto-resize.
   Matches app dark theme. Auto-inits on #lw-chart container.
*/
(function() {
  if (typeof LightweightCharts === 'undefined') {
    console.warn('Add LightweightCharts CDN script first');
    return;
  }

  let chart, candleSeries, volumeSeries, ema20, ema50, ema200;
  let currentSymbol = 'BTCUSDT';
  let currentTF = '4h';

  const TF_MAP = {
    '1m':'1m','5m':'5m','15m':'15m','1h':'1h','4h':'4h','1d':'1d','1w':'1w','1M':'1M'
  };

  function calcEMA(data, period) {
    if (!data.length) return [];
    const k = 2 / (period + 1);
    let ema = data[0].close;
    const result = [{ time: data[0].time, value: ema }];
    for (let i = 1; i < data.length; i++) {
      ema = data[i].close * k + ema * (1 - k);
      result.push({ time: data[i].time, value: ema });
    }
    return result;
  }

  function initLWChart(containerId = 'lw-chart') {
    const container = document.getElementById(containerId);
    if (!container) return;

    chart = LightweightCharts.createChart(container, {
      width: container.clientWidth,
      height: 480,
      layout: {
        background: { type: 'solid', color: '#0a0e13' },
        textColor: '#c9d1d9',
      },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.05)' },
        horzLines: { color: 'rgba(255,255,255,0.05)' },
      },
      crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#30363d' },
      timeScale: {
        borderColor: '#30363d',
        timeVisible: true,
        secondsVisible: false,
      },
    });

    candleSeries = chart.addCandlestickSeries({
      upColor: '#1fcf7a',
      downColor: '#ff4d5e',
      borderVisible: false,
      wickUpColor: '#1fcf7a',
      wickDownColor: '#ff4d5e',
    });

    volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    ema20 = chart.addLineSeries({ color: '#ffd166', lineWidth: 1, title: 'EMA20' });
    ema50 = chart.addLineSeries({ color: '#4f8dff', lineWidth: 1, title: 'EMA50' });
    ema200 = chart.addLineSeries({ color: '#c9a0ff', lineWidth: 1, title: 'EMA200' });

    new ResizeObserver(() => {
      chart.applyOptions({ width: container.clientWidth });
    }).observe(container);

    loadData(currentSymbol, currentTF);
  }

  async function loadData(symbol, interval) {
    try {
      const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=500`;
      const res = await fetch(url);
      const klines = await res.json();
      if (!Array.isArray(klines)) return;

      const candles = klines.map(k => ({
        time: Math.floor(k[0] / 1000),
        open: +k[1], high: +k[2], low: +k[3], close: +k[4],
      }));

      const volumes = klines.map(k => ({
        time: Math.floor(k[0] / 1000),
        value: +k[5],
        color: +k[4] >= +k[1] ? '#1fcf7a80' : '#ff4d5e80',
      }));

      candleSeries.setData(candles);
      volumeSeries.setData(volumes);

      ema20.setData(calcEMA(candles, 20));
      ema50.setData(calcEMA(candles, 50));
      ema200.setData(calcEMA(candles, 200));

      chart.timeScale().fitContent();
    } catch (err) {
      console.error('Chart load error', err);
    }
  }

  window.LWCharts = {
    init: initLWChart,
    setSymbol(sym) {
      currentSymbol = (sym.endsWith('USDT') ? sym : sym + 'USDT').toUpperCase();
      loadData(currentSymbol, currentTF);
    },
    setTF(tf) {
      if (TF_MAP[tf]) {
        currentTF = TF_MAP[tf];
        loadData(currentSymbol, currentTF);
      }
    },
    getChart() { return chart; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.LWCharts.init());
  } else {
    window.LWCharts.init();
  }
})();
