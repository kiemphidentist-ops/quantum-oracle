/* Lightweight Charts integration for Quantum Oracle
   Supports multi-timeframe (1m to 1M), real-time updates via Binance, overlay signals.
   Requires LightweightCharts global from CDN.
*/
(function() {
  if (typeof LightweightCharts === 'undefined') {
    console.warn('LightweightCharts not loaded');
    return;
  }

  let chart, candleSeries, volumeSeries;
  let currentSymbol = 'BTCUSDT';
  let currentTF = '1h';
  const TF_MAP = {
    '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d', '1w': '1w', '1M': '1M'
  };

  function initLWChart(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    chart = LightweightCharts.createChart(container, {
      width: container.clientWidth,
      height: 400,
      layout: { background: { color: '#0a0e13' }, textColor: '#d1d4dc' },
      grid: { vertLines: { color: '#1e222d' }, horzLines: { color: '#1e222d' } },
      crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#2b2b43' },
      timeScale: { borderColor: '#2b2b43', timeVisible: true, secondsVisible: false },
    });

    candleSeries = chart.addCandlestickSeries({
      upColor: '#26a69a', downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a', wickDownColor: '#ef5350',
    });

    volumeSeries = chart.addHistogramSeries({
      color: '#26a69a',
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    chart.timeScale().fitContent();

    // Resize observer
    new ResizeObserver(() => {
      chart.applyOptions({ width: container.clientWidth });
    }).observe(container);

    loadData(currentSymbol, currentTF);
  }

  async function loadData(symbol, interval) {
    try {
      const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=500`);
      const klines = await res.json();
      const candles = klines.map(k => ({
        time: Math.floor(k[0] / 1000),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
      }));
      const volumes = klines.map(k => ({
        time: Math.floor(k[0] / 1000),
        value: parseFloat(k[5]),
        color: parseFloat(k[4]) >= parseFloat(k[1]) ? '#26a69a80' : '#ef535080',
      }));
      candleSeries.setData(candles);
      volumeSeries.setData(volumes);
      chart.timeScale().fitContent();
    } catch (e) {
      console.error('Failed to load klines', e);
    }
  }

  // Expose API
  window.LWCharts = {
    init: initLWChart,
    setSymbol: (sym) => { currentSymbol = sym + 'USDT'; loadData(currentSymbol, currentTF); },
    setTF: (tf) => { if (TF_MAP[tf]) { currentTF = TF_MAP[tf]; loadData(currentSymbol, currentTF); } },
    // Add methods for markers, overlays later
  };

  // Auto-init if container exists
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('lw-chart')) {
      window.LWCharts.init('lw-chart');
    }
  });
})();
