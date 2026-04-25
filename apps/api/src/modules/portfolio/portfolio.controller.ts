import { Controller, Get, UseGuards, Req, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RiskManager } from '../bot/risk-manager.service';

@Controller('portfolio')
@UseGuards(JwtAuthGuard)
export class PortfolioController {
  constructor(
    private prisma: PrismaService,
    private risk: RiskManager,
  ) {}

  @Get('trades')
  async getTrades(
    @Req() req: any,
    @Query('limit') limit?: string,
    @Query('strategyId') strategyId?: string,
  ) {
    return this.prisma.trade.findMany({
      where: {
        userId: req.user.id,
        ...(strategyId ? { strategyId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit || '50', 10),
    });
  }

  @Get('stats')
  async getStats(@Req() req: any) {
    const strategies = await this.prisma.botStrategy.findMany({
      where: { userId: req.user.id },
      select: { id: true, name: true, type: true, totalTrades: true, totalPnl: true, winRate: true, isActive: true },
    });

    const trades = await this.prisma.trade.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const totalPnl = strategies.reduce((sum, s) => sum + s.totalPnl, 0);
    const totalTrades = strategies.reduce((sum, s) => sum + s.totalTrades, 0);
    const activeCount = strategies.filter(s => s.isActive).length;

    const today = this.prisma.trade.findMany({
      where: {
        userId: req.user.id,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    const riskStats = this.risk.getStats();

    return {
      totalPnl,
      totalTrades,
      activeStrategies: activeCount,
      totalStrategies: strategies.length,
      riskStats,
      strategies,
      recentTrades: trades.slice(0, 20),
    };
  }
}
