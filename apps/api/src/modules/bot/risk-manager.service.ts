import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface RiskLimits {
  maxPositions: number;
  maxExposureUsdc: number;
  maxPositionSize: number;
  maxDrawdownPercent: number;
  defaultRiskPercent: number;
}

export interface RiskCheckResult {
  allowed: boolean;
  reason?: string;
  maxSize?: number;
}

@Injectable()
export class RiskManager {
  private readonly logger = new Logger(RiskManager.name);
  private readonly limits: RiskLimits;

  private openPositions = new Map<string, number>();
  private totalExposure = 0;
  private peakEquity = 0;
  private currentEquity = 1000;

  constructor(private config: ConfigService) {
    this.limits = {
      maxPositions: this.config.get('MAX_POSITIONS', 5),
      maxExposureUsdc: this.config.get('MAX_EXPOSURE_USDC', 1000),
      maxPositionSize: 500,
      maxDrawdownPercent: 20,
      defaultRiskPercent: this.config.get('DEFAULT_RISK_PERCENT', 2),
    };
  }

  updateEquity(equity: number): void {
    this.currentEquity = equity;
    if (equity > this.peakEquity) {
      this.peakEquity = equity;
    }
  }

  checkTrade(
    marketId: string,
    side: 'BUY' | 'SELL',
    price: number,
    size: number,
  ): RiskCheckResult {
    const cost = price * size;

    if (this.openPositions.has(marketId)) {
      return { allowed: false, reason: `Already have position in market ${marketId}` };
    }

    if (this.openPositions.size >= this.limits.maxPositions) {
      return { allowed: false, reason: `Max open positions (${this.limits.maxPositions}) reached` };
    }

    if (this.totalExposure + cost > this.limits.maxExposureUsdc) {
      return {
        allowed: false,
        reason: `Max exposure limit reached. Current: $${this.totalExposure.toFixed(0)}, adding: $${cost.toFixed(0)}, max: $${this.limits.maxExposureUsdc}`,
      };
    }

    if (cost > this.currentEquity * 0.1) {
      return { allowed: false, reason: `Trade cost $${cost.toFixed(0)} exceeds 10% of equity` };
    }

    const currentDrawdown = this.peakEquity > 0
      ? ((this.peakEquity - this.currentEquity) / this.peakEquity) * 100
      : 0;

    if (currentDrawdown > this.limits.maxDrawdownPercent) {
      return {
        allowed: false,
        reason: `Drawdown ${currentDrawdown.toFixed(1)}% exceeds max ${this.limits.maxDrawdownPercent}%`,
      };
    }

    const maxSize = Math.min(
      cost,
      this.limits.maxPositionSize,
      this.limits.maxExposureUsdc - this.totalExposure,
    );

    return { allowed: true, maxSize: Math.floor(maxSize / price) };
  }

  addPosition(marketId: string, cost: number): void {
    this.openPositions.set(marketId, cost);
    this.totalExposure += cost;
    this.logger.debug(`Position added: ${marketId}, cost: $${cost.toFixed(2)}, exposure: $${this.totalExposure.toFixed(2)}`);
  }

  removePosition(marketId: string, cost: number, pnl: number): void {
    this.openPositions.delete(marketId);
    this.totalExposure = Math.max(0, this.totalExposure - cost);
    this.currentEquity += pnl;
    this.updateEquity(this.currentEquity);
    this.logger.debug(`Position closed: ${marketId}, PnL: $${pnl.toFixed(2)}, equity: $${this.currentEquity.toFixed(2)}`);
  }

  getStats() {
    return {
      openPositions: this.openPositions.size,
      totalExposure: this.totalExposure,
      currentEquity: this.currentEquity,
      peakEquity: this.peakEquity,
      drawdownPct: this.peakEquity > 0
        ? ((this.peakEquity - this.currentEquity) / this.peakEquity) * 100
        : 0,
    };
  }
}
