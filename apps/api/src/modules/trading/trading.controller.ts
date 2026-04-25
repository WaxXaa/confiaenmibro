import { Controller, Post, Get, Delete, UseGuards, Body, Param, Req, Query } from '@nestjs/common';
import { ClobService } from './clob.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('trading')
@UseGuards(JwtAuthGuard)
export class TradingController {
  constructor(private clob: ClobService) {}

  @Post('orders')
  async placeOrder(@Req() req: any, @Body() body: {
    tokenID: string;
    price: number;
    size: number;
    side: 'BUY' | 'SELL';
    feeRateBps?: number;
    nonce?: number;
  }) {
    return this.clob.placeOrder(req.user.id, body);
  }

  @Delete('orders/:orderId')
  async cancelOrder(@Req() req: any, @Param('orderId') orderId: string) {
    return this.clob.cancelOrder(req.user.id, orderId);
  }

  @Delete('orders')
  async cancelAll(@Req() req: any) {
    return this.clob.cancelAllOrders(req.user.id);
  }

  @Get('orders')
  async getOpenOrders(@Req() req: any, @Query('market') market?: string) {
    return this.clob.getOpenOrders(req.user.id, market);
  }

  @Get('positions')
  async getPositions(@Req() req: any) {
    return this.clob.getPositions(req.user.id);
  }

  @Get('balance')
  async getBalance(@Req() req: any) {
    return this.clob.getBalanceAllowance(req.user.id);
  }

  @Get('orderbook/:tokenId')
  async getOrderBook(@Param('tokenId') tokenId: string, @Req() req: any) {
    return this.clob.getOrderBook(tokenId, req.user?.id);
  }
}
