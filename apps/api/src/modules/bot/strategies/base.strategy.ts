export interface MarketAnalysis {
  marketId: string;
  assetId: string;
  currentPrice: number;
  orderBook: { bids: { price: number; size: number }[]; asks: { price: number; size: number }[] };
  volume: number;
  openInterest: number;
  timestamp: number;
}

export interface TradeSignal {
  assetId: string;
  tokenId: string;
  side: 'BUY' | 'SELL';
  price: number;
  size: number;
  confidence: number;
  reason: string;
}

export interface StrategyConfig {
  name: string;
  type: string;
  maxPositionSize: number;
  stopLossPercent: number;
  takeProfitPercent: number;
  minConfidence: number;
  cooldownMs: number;
  [key: string]: any;
}

export abstract class BaseStrategy {
  abstract name: string;
  abstract type: string;

  protected config: StrategyConfig;
  protected lastTradeTime: Map<string, number> = new Map();

  constructor(config: StrategyConfig) {
    this.config = config;
  }

  abstract analyze(market: MarketAnalysis): Promise<TradeSignal | null>;

  protected inCooldown(marketId: string): boolean {
    const last = this.lastTradeTime.get(marketId);
    if (!last) return false;
    return Date.now() - last < this.config.cooldownMs;
  }

  protected recordTrade(marketId: string): void {
    this.lastTradeTime.set(marketId, Date.now());
  }

  protected calculatePositionSize(
    price: number,
    bankroll: number,
    riskPercent: number,
    confidence: number,
  ): number {
    if (confidence < this.config.minConfidence) return 0;
    const riskAmount = bankroll * (riskPercent / 100);
    const baseSize = riskAmount / price;
    const adjustedSize = baseSize * (confidence / 100);
    return Math.floor(Math.min(adjustedSize, this.config.maxPositionSize));
  }
}
