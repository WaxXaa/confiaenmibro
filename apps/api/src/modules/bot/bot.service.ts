import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { ClobService, ClobApiResponse } from '../trading/clob.service';
import { RiskManager } from './risk-manager.service';
import { StrategyFactory } from './strategies/strategy.factory';
import { BaseStrategy, MarketAnalysis } from './strategies/base.strategy';
import { randomUUID } from 'crypto';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class BotService {
  private readonly logger = new Logger(BotService.name);
  private isRunning = false;
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private strategies = new Map<string, BaseStrategy>();

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private ledger: LedgerService,
    private clob: ClobService,
    public riskManager: RiskManager,
    private http: HttpService,
  ) {}

  async getStrategies(userId: string) {
    return this.prisma.botStrategy.findMany({ where: { userId } });
  }

  async createStrategy(userId: string, data: {
    name: string;
    type: string;
    config: any;
    isPaper?: boolean;
  }) {
    const strategy = await this.prisma.botStrategy.create({
      data: {
        userId,
        name: data.name,
        type: data.type,
        config: data.config || {},
        isPaper: data.isPaper ?? true,
      },
    });

    await this.ledger.createAccount({
      id: strategy.id,
      userId,
      type: 'strategy',
    });

    return strategy;
  }

  async updateStrategy(
    id: string,
    userId: string,
    data: Partial<{ name: string; config: any; isActive: boolean; isPaper: boolean }>,
  ) {
    return this.prisma.botStrategy.update({ where: { id, userId }, data });
  }

  async deleteStrategy(id: string, userId: string) {
    return this.prisma.botStrategy.delete({ where: { id, userId } });
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    const interval = this.config.get('BOT_CHECK_INTERVAL_MS', 15000);
    this.intervalHandle = setInterval(() => this.tick(), interval);
    this.logger.log(`Bot engine started (interval: ${interval}ms)`);
  }

  stop() {
    this.isRunning = false;
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    this.strategies.clear();
    this.logger.log('Bot engine stopped');
  }

  getStatus() {
    return {
      running: this.isRunning,
      activeStrategies: this.strategies.size,
      riskStats: this.riskManager.getStats(),
    };
  }

  private async tick() {
    if (!this.isRunning) return;
    try {
      const activeStrategies = await this.prisma.botStrategy.findMany({
        where: { isActive: true },
        include: { user: true },
      });

      for (const st of activeStrategies) {
        await this.evaluateStrategy(st);
      }
    } catch (err) {
      this.logger.error('Bot tick error', err);
    }
  }

  private async evaluateStrategy(dbStrategy: any) {
    try {
      let strategy = this.strategies.get(dbStrategy.id);
      if (!strategy) {
        strategy = StrategyFactory.create(dbStrategy.type, dbStrategy.config);
        this.strategies.set(dbStrategy.id, strategy);
      }

      const markets = await this.fetchMarkets();
      if (!markets || !Array.isArray(markets)) return;

      const candidates = markets.filter((m: any) =>
        m.active === true && m.closed !== true && (m.volume || m.volumeNum) > 5000,
      ).slice(0, 10);

      for (const market of candidates) {
        const analysis = await this.buildMarketAnalysis(market);
        if (!analysis) continue;

        const signal = await strategy.analyze(analysis);
        if (!signal) continue;

        const riskCheck = this.riskManager.checkTrade(
          market.id,
          signal.side,
          signal.price,
          signal.size,
        );

        if (!riskCheck.allowed) {
          this.logger.debug(`Risk blocked: ${riskCheck.reason}`);
          continue;
        }

        const finalSize = Math.min(signal.size, riskCheck.maxSize || signal.size);
        await this.executeTrade(dbStrategy, market, signal, finalSize);
      }
    } catch (err) {
      this.logger.error(`Strategy eval error: ${dbStrategy.name}`, err);
    }
  }

  private async fetchMarkets(): Promise<any[]> {
    try {
      const res = await firstValueFrom(
        this.http.get('https://gamma-api.polymarket.com/markets', {
          params: { limit: 20, closed: false, archived: false },
        }),
      );
      return Array.isArray(res.data) ? res.data : [];
    } catch {
      return [];
    }
  }

  private async buildMarketAnalysis(market: any): Promise<MarketAnalysis | null> {
    try {
      const tokenId = market.clobTokenIds?.[0] || market.conditionId;
      if (!tokenId) return null;

      const obRes = await firstValueFrom(
        this.http.get('https://clob.polymarket.com/book', {
          params: { token_id: tokenId },
        }),
      );
      const orderBook = obRes.data;

      const price = Array.isArray(market.outcomePrices)
        ? parseFloat(market.outcomePrices[0]) || 0.5
        : parseFloat(market.outcomePrices) || 0.5;

      return {
        marketId: market.id,
        assetId: tokenId,
        currentPrice: price,
        orderBook: orderBook || { bids: [], asks: [] },
        volume: market.volumeNum || market.volume || 0,
        openInterest: market.openInterest || 0,
        timestamp: Date.now(),
      };
    } catch {
      return null;
    }
  }

  private async executeTrade(
    dbStrategy: any,
    market: any,
    signal: any,
    size: number,
  ) {
    const isPaper = dbStrategy.isPaper;

    try {
      if (!isPaper) {
        const result: ClobApiResponse = await this.clob.placeOrder(dbStrategy.userId, {
          tokenID: signal.tokenId || signal.assetId,
          price: signal.price,
          size,
          side: signal.side,
        });

        if (!result.success) {
          this.logger.warn(`Order failed: ${result.errorMsg}`);
          return;
        }
      }

      const tradeId = randomUUID();

      await this.prisma.trade.create({
        data: {
          id: tradeId,
          userId: dbStrategy.userId,
          strategyId: dbStrategy.id,
          marketId: market.id,
          marketQuestion: market.question?.slice(0, 255),
          assetId: signal.assetId,
          side: signal.side,
          price: signal.price,
          size,
          status: isPaper ? 'paper' : 'pending',
          fees: signal.price * size * 0.002,
          isPaper,
        },
      });

      if (this.ledger.isAvailable()) {
        await this.ledger.createTransfer({
          id: tradeId,
          debitAccountId: dbStrategy.userId,
          creditAccountId: dbStrategy.id,
          amount: BigInt(Math.floor(signal.price * size * 1_000_000)),
          userId: dbStrategy.userId,
          strategyId: dbStrategy.id,
          marketId: market.id,
          tradeId,
        });
      }

      this.riskManager.addPosition(market.id, signal.price * size);

      await this.prisma.botStrategy.update({
        where: { id: dbStrategy.id },
        data: {
          totalTrades: { increment: 1 },
          totalPnl: isPaper ? 0 : { decrement: signal.price * size * 0.002 },
        },
      });

      this.logger.log(
        `${isPaper ? '[PAPER]' : '[LIVE]'} Trade: ${signal.side} ${size} @ $${signal.price.toFixed(3)} | ${signal.reason}`,
      );
    } catch (err) {
      this.logger.error('Trade execution error', err);
    }
  }
}
