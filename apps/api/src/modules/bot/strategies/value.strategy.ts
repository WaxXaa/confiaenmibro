import { BaseStrategy, MarketAnalysis, TradeSignal, StrategyConfig } from './base.strategy';

export class ValueStrategy extends BaseStrategy {
  name = 'Value Betting';
  type = 'value';

  private readonly maxEdgePercent = 5;

  constructor() {
    super({
      name: 'Value Betting',
      type: 'value',
      maxPositionSize: 300,
      stopLossPercent: 5,
      takeProfitPercent: 10,
      minConfidence: 70,
      cooldownMs: 120000,
    });
  }

  async analyze(market: MarketAnalysis): Promise<TradeSignal | null> {
    if (this.inCooldown(market.marketId)) return null;
    if (!market.volume || market.volume < 1000) return null;

    const fairProbability = this.estimateFairProbability(market);
    if (!fairProbability) return null;

    const marketProbability = market.currentPrice;
    const edge = fairProbability - marketProbability;

    if (Math.abs(edge) < this.maxEdgePercent / 100) return null;

    const side = edge > 0 ? 'BUY' : 'SELL';
    const confidence = Math.min(95, 50 + Math.abs(edge) * 200);

    return {
      assetId: market.assetId,
      tokenId: market.assetId,
      side,
      price: marketProbability,
      size: this.calculatePositionSize(marketProbability, 1000, 1.5, confidence),
      confidence,
      reason: `Value: Fair=${(fairProbability*100).toFixed(1)}% Market=${(marketProbability*100).toFixed(1)}% Edge=${(edge*100).toFixed(2)}%`,
    };
  }

  private estimateFairProbability(market: MarketAnalysis): number | null {
    const { orderBook, volume, openInterest } = market;
    if (!orderBook?.bids?.length || !orderBook?.asks?.length) return null;

    const bidVolume = orderBook.bids.slice(0, 5).reduce((s, b) => s + b.size, 0);
    const askVolume = orderBook.asks.slice(0, 5).reduce((s, a) => s + a.size, 0);

    if (bidVolume === 0 && askVolume === 0) return null;

    let fair = bidVolume / (bidVolume + askVolume);
    if (openInterest > 0 && volume > 0) {
      const oiRatio = openInterest / (volume + 1);
      if (oiRatio > 0.5 && oiRatio < 2) {
        fair = fair * 0.5 + market.currentPrice * 0.5;
      }
    }

    return Math.max(0.1, Math.min(0.9, fair));
  }
}
