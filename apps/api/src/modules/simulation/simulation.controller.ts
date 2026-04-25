import { Controller, Post, Get, UseGuards, Body, Req } from '@nestjs/common';
import { SimulationService } from './simulation.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('simulation')
@UseGuards(JwtAuthGuard)
export class SimulationController {
  constructor(private sim: SimulationService) {}

  @Get('balance')
  async getBalance(@Req() req: any) {
    const balance = await this.sim.getBalance(req.user.id);
    return { balance };
  }

  @Post('trade')
  async placeTrade(
    @Req() req: any,
    @Body() body: {
      marketId: string;
      marketQuestion?: string;
      assetId: string;
      side: 'BUY' | 'SELL';
      price: number;
      size: number;
      strategyId?: string;
    },
  ) {
    return this.sim.executePaperTrade(req.user.id, body);
  }

  @Get('positions')
  async getPositions(@Req() req: any) {
    return this.sim.getPaperPositions(req.user.id);
  }
}
