import { BaseStrategy, MarketAnalysis, TradeSignal, StrategyConfig } from './base.strategy';

export class MomentumStrategy extends BaseStrategy {
  name = 'Momentum';
  type = 'momentum';

  private priceHistory: Map<string, number[]> = new Map();
  private readonly minChangePercent = 3;
  private readonly windowSize = 10;

  constructor() {
    super({
      name: 'Momentum',
      type: 'momentum',
      maxPositionSize: 200,
      stopLossPercent: 3,
      takeProfitPercent: 5,
      minConfidence: 60,
      cooldownMs: 60000,
    });
  }

  async analyze(market: MarketAnalysis): Promise<TradeSignal | null> {
    if (this.inCooldown(market.marketId)) return null;

    const history = this.priceHistory.get(market.marketId) || [];
    history.push(market.currentPrice);
    const recent = history.slice(-this.windowSize);
    this.priceHistory.set(market.marketId, recent);

    if (recent.length < this.windowSize) return null;

    const oldest = recent[0];
    const latest = recent[recent.length - 1];
    const changePercent = ((latest - oldest) / oldest) * 100;

    if (Math.abs(changePercent) < this.minChangePercent) return null;

    const direction = changePercent > 0 ? 'BUY' : 'SELL';
    const trendStrength = recent.reduce((acc, p, i) => {
      if (i === 0) return acc;
      return acc + (p >= recent[i - 1] ? 1 : -1);
    }, 0);

    if (direction === 'BUY' && trendStrength < 3) return null;
    if (direction === 'SELL' && trendStrength > -3) return null;

    const confidence = Math.min(90, 50 + Math.abs(changePercent) * 10);

    return {
      assetId: market.assetId,
      tokenId: market.assetId,
      side: direction,
      price: latest,
      size: this.calculatePositionSize(latest, 1000, 2, confidence),
      confidence,
      reason: `Momentum: ${changePercent.toFixed(1)}% move in ${this.windowSize} ticks, trend=${trendStrength}`,
    };
  }
}
