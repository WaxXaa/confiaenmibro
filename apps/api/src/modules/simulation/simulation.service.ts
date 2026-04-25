import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { randomUUID } from 'crypto';

@Injectable()
export class SimulationService {
  private readonly logger = new Logger(SimulationService.name);
  private readonly defaultBalance = 200; // USDC

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  getInitialBalance(): number {
    return this.config.get('SIMULATION_BALANCE', this.defaultBalance);
  }

  async getOrCreateDemoUser(): Promise<{ id: string; address: string; balance: number }> {
    const demoAddress = '0xDEMO000000000000000000000000000000000000';

    let user = await this.prisma.user.findUnique({
      where: { address: demoAddress },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          id: randomUUID(),
          address: demoAddress,
          nickname: 'PaperTrader',
        },
      });
    }

    return {
      id: user.id,
      address: demoAddress,
      balance: this.getInitialBalance(),
    };
  }

  async getBalance(userId: string): Promise<number> {
    const trades = await this.prisma.trade.findMany({
      where: { userId, isPaper: true },
    });

    const totalPnL = trades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const totalSpent = trades
      .filter(t => t.side === 'BUY')
      .reduce((sum, t) => sum + (t.price * t.size + t.fees), 0);

    return this.getInitialBalance() - totalSpent + totalPnL;
  }

  async executePaperTrade(
    userId: string,
    data: {
      marketId: string;
      marketQuestion?: string;
      assetId: string;
      side: 'BUY' | 'SELL';
      price: number;
      size: number;
      strategyId?: string;
    },
  ) {
    const balance = await this.getBalance(userId);
    const cost = data.price * data.size;
    const fees = cost * 0.002;

    if (data.side === 'BUY' && cost + fees > balance) {
      return { success: false, errorMsg: 'Insufficient simulated balance', balance };
    }

    const tradeId = randomUUID();

    await this.prisma.trade.create({
      data: {
        id: tradeId,
        userId,
        strategyId: data.strategyId || null,
        marketId: data.marketId,
        marketQuestion: data.marketQuestion?.slice(0, 255),
        assetId: data.assetId,
        side: data.side,
        price: data.price,
        size: data.size,
        status: 'filled',
        fees,
        isPaper: true,
        clobOrderId: `paper_${tradeId.slice(0, 8)}`,
      },
    });

    const newBalance = balance - cost - fees;

    return {
      success: true,
      orderID: `paper_${tradeId.slice(0, 8)}`,
      cost,
      fees,
      balance: newBalance,
    };
  }

  async getPaperPositions(userId: string) {
    const trades = await this.prisma.trade.findMany({
      where: { userId, isPaper: true },
      orderBy: { executedAt: 'desc' },
      select: {
        marketId: true,
        marketQuestion: true,
        assetId: true,
        side: true,
        price: true,
        size: true,
        pnl: true,
        executedAt: true,
      },
    });

    const positionMap = new Map<string, { size: number; price: number; side: string }>();

    for (const trade of trades) {
      const key = trade.marketId;
      const existing = positionMap.get(key);
      if (existing) {
        if (trade.side === existing.side) {
          existing.size += trade.size;
        } else {
          const remaining = existing.size - trade.size;
          if (remaining <= 0) {
            positionMap.delete(key);
          } else {
            existing.size = remaining;
          }
        }
      } else {
        positionMap.set(key, {
          size: trade.size,
          price: trade.price,
          side: trade.side,
        });
      }
    }

    return Array.from(positionMap.entries()).map(([marketId, pos]) => ({
      marketId,
      tokenId: pos.side === 'BUY' ? 'YES' : 'NO',
      side: pos.side,
      size: pos.size,
      avgPrice: pos.price,
    }));
  }
}
