import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { MarketsService } from './markets.service';

@Controller('markets')
export class MarketsController {
  constructor(private readonly marketsService: MarketsService) {}

  @Get()
  async getMarkets(
    @Query('limit') limit?: string,
    @Query('closed') closed?: string,
    @Query('archived') archived?: string,
    @Query('tag') tag?: string,
    @Query('text') text?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: 'asc' | 'desc',
  ) {
    return this.marketsService.getMarkets({
      limit: limit ? parseInt(limit) : undefined,
      closed: closed === 'true' ? true : closed === 'false' ? false : undefined,
      archived: archived === 'true' ? true : archived === 'false' ? false : undefined,
      tag,
      text,
      sort,
      order,
    });
  }

  @Get('tags')
  async getTags() {
    return this.marketsService.getTags();
  }

  @Get('search')
  async search(@Query('q') q: string) {
    return this.marketsService.search(q);
  }

  @Get(':id')
  async getMarketById(@Param('id') id: string) {
    return this.marketsService.getMarketById(id);
  }

  @Get('slug/:slug')
  async getMarketBySlug(@Param('slug') slug: string) {
    return this.marketsService.getMarketBySlug(slug);
  }

  @Get(':id/price')
  async getPrice(@Param('id') id: string) {
    return this.marketsService.getPrice(id);
  }

  @Get(':id/prices')
  async getPrices(@Body() body: { assetIds: string[] }) {
    return this.marketsService.getPrices(body.assetIds);
  }

  @Get(':id/orderbook')
  async getOrderBook(@Param('id') id: string) {
    return this.marketsService.getOrderBook(id);
  }

  @Get(':id/history')
  async getPriceHistory(
    @Param('id') id: string,
    @Query('interval') interval?: string,
    @Query('start') start?: string,
    @Query('end') end?: string,
  ) {
    return this.marketsService.getPricesHistory(id, {
      interval,
      start: start ? parseInt(start) : undefined,
      end: end ? parseInt(end) : undefined,
    });
  }

  @Get(':id/spread')
  async getSpread(@Param('id') id: string) {
    return this.marketsService.getSpread(id);
  }

  @Get(':id/midpoint')
  async getMidpoint(@Param('id') id: string) {
    return this.marketsService.getMidpoint(id);
  }

  @Get(':id/oi')
  async getOpenInterest(@Param('id') id: string) {
    return this.marketsService.getOpenInterest(id);
  }

  @Get(':id/trades')
  async getTrades(
    @Param('id') id: string,
    @Query('limit') limit?: string,
  ) {
    return this.marketsService.getTrades({
      assetId: id,
      limit: limit ? parseInt(limit) : undefined,
    });
  }
}