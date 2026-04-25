import { BaseStrategy } from './base.strategy';
import { ArbitrageStrategy } from './arbitrage.strategy';
import { MomentumStrategy } from './momentum.strategy';
import { ValueStrategy } from './value.strategy';

export class StrategyFactory {
  static create(type: string, config?: any): BaseStrategy {
    switch (type) {
      case 'arbitrage':
        return new ArbitrageStrategy();
      case 'momentum':
        return new MomentumStrategy();
      case 'value':
        return new ValueStrategy();
      default:
        throw new Error(`Unknown strategy type: ${type}`);
    }
  }

  static getAllTypes(): string[] {
    return ['arbitrage', 'momentum', 'value'];
  }

  static getDescription(type: string): string {
    const descriptions: Record<string, string> = {
      arbitrage: 'Buy YES+NO when combined < $1 for risk-free profit',
      momentum: 'Follow strong price moves in either direction',
      value: 'Find mispriced markets using order book imbalance',
    };
    return descriptions[type] || 'Unknown strategy';
  }
}
