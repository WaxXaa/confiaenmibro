import { BaseStrategy, MarketAnalysis, TradeSignal, StrategyConfig } from './base.strategy';

export class ArbitrageStrategy extends BaseStrategy {
  name = 'Arbitrage';
  type = 'arbitrage';

  private readonly minSpread = 0.005; // 0.5% minimum profit

  constructor() {
    super({
      name: 'Arbitrage',
      type: 'arbitrage',
      maxPositionSize: 500,
      stopLossPercent: 1,
      takeProfitPercent: 2,
      minConfidence: 80,
      cooldownMs: 30000,
    });
  }

  async analyze(market: MarketAnalysis): Promise<TradeSignal | null> {
    if (this.inCooldown(market.marketId)) return null;

    const bestBid = market.orderBook?.bids?.[0]?.price || 0;
    const bestAsk = market.orderBook?.asks?.[0]?.price || 0;

    if (bestBid <= 0 || bestAsk <= 0 || bestAsk >= 1 || bestBid >= 1) return null;

    const noPrice = 1 - market.currentPrice;
    const yesPrice = market.currentPrice;

    if (yesPrice <= 0 || noPrice <= 0) return null;

    const totalCost = yesPrice + noPrice;
    const profit = 1 - totalCost;

    if (profit > this.minSpread && totalCost < 0.99) {
      const arbSize = Math.min(
        (market.orderBook?.bids?.[0]?.size || 0) * 0.3,
        (market.orderBook?.asks?.[0]?.size || 0) * 0.3,
        100,
      );

      if (arbSize < 1) return null;

      return {
        assetId: market.assetId,
        tokenId: market.assetId,
        side: 'BUY',
        price: yesPrice,
        size: arbSize,
        confidence: Math.min(100, profit * 1000),
        reason: `Arbitrage: YES($${yesPrice.toFixed(3)}) + NO($${noPrice.toFixed(3)}) = $${totalCost.toFixed(3)}, profit: ${(profit * 100).toFixed(1)}%`,
      };
    }

    return null;
  }
}
