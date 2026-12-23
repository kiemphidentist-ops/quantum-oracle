// Enhanced Candlestick Pattern Detection for Quantum Oracle
// Based on research: Engulfing, Hammer, Morning/Evening Star, Three Soldiers/Crows are most reliable for crypto when combined with volume and levels.

const Patterns = {
  isBullishEngulfing(prev, curr) {
    if (!prev || !curr) return false;
    return prev.close < prev.open && // prev red
           curr.close > curr.open && // curr green
           curr.open < prev.close &&
           curr.close > prev.open;
  },

  isBearishEngulfing(prev, curr) {
    if (!prev || !curr) return false;
    return prev.close > prev.open && // prev green
           curr.close < curr.open && // curr red
           curr.open > prev.close &&
           curr.close < prev.open;
  },

  isHammer(candle) {
    if (!candle) return false;
    const body = Math.abs(candle.close - candle.open);
    const lowerWick = Math.min(candle.open, candle.close) - candle.low;
    const upperWick = candle.high - Math.max(candle.open, candle.close);
    const range = candle.high - candle.low;
    return body < range * 0.3 && lowerWick >= body * 2 && upperWick < body * 0.5;
  },

  isShootingStar(candle) {
    if (!candle) return false;
    const body = Math.abs(candle.close - candle.open);
    const upperWick = candle.high - Math.max(candle.open, candle.close);
    const lowerWick = Math.min(candle.open, candle.close) - candle.low;
    const range = candle.high - candle.low;
    return body < range * 0.3 && upperWick >= body * 2 && lowerWick < body * 0.5;
  },

  detectRecentPatterns(klines) {
    if (!klines || klines.length < 3) return [];
    const patterns = [];
    const last = klines[klines.length - 1];
    const prev = klines[klines.length - 2];
    const prev2 = klines[klines.length - 3];

    if (this.isBullishEngulfing(prev, last)) patterns.push({name: 'Bullish Engulfing', bias: 'LONG', strength: 15});
    if (this.isBearishEngulfing(prev, last)) patterns.push({name: 'Bearish Engulfing', bias: 'SHORT', strength: 15});
    if (this.isHammer(last)) patterns.push({name: 'Hammer', bias: 'LONG', strength: 8});
    if (this.isShootingStar(last)) patterns.push({name: 'Shooting Star', bias: 'SHORT', strength: 8});

    // Simple Morning Star check
    if (prev2.close < prev2.open && Math.abs(prev.close - prev.open) < (prev2.high - prev2.low) * 0.3 && last.close > last.open && last.close > (prev2.open + prev2.close)/2) {
      patterns.push({name: 'Morning Star', bias: 'LONG', strength: 12});
    }

    return patterns;
  }
};

// Export for use in other modules
if (typeof module !== 'undefined') module.exports = Patterns;
window.Patterns = Patterns;