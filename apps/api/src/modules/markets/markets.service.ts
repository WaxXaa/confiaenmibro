import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import {
  Market,
  Event,
  Tag,
  PriceData,
  OrderBook,
  PriceHistory,
  Trade,
  POLYMARKET_APIS,
} from '@polymarket/shared';

@Injectable()
export class MarketsService {
  constructor(private readonly httpService: HttpService) {}

  async getMarkets(params?: {
    limit?: number;
    closed?: boolean;
    archived?: boolean;
    tag?: string;
    text?: string;
    sort?: string;
    order?: 'asc' | 'desc';
  }): Promise<Market[]> {
    try {
      const queryParams = new URLSearchParams();
      if (params?.limit) queryParams.set('limit', params.limit.toString());
      if (params?.closed === true) queryParams.set('closed', 'true');
      if (params?.archived === true) queryParams.set('archived', 'true');
      if (params?.tag) queryParams.set('tag', params.tag);
      if (params?.text) queryParams.set('text', params.text);
      if (params?.sort) queryParams.set('sort', params.sort);
      if (params?.order) queryParams.set('order', params.order);

      const url = `${POLYMARKET_APIS.gamma}/markets?${queryParams.toString()}`;
      const { data } = await firstValueFrom(this.httpService.get<any[]>(url));
      return data;
    } catch (error) {
      console.error('Error fetching markets:', error?.response?.data || error?.message || error);
      throw new HttpException(
        'Failed to fetch markets',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getMarketById(id: string): Promise<Market> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.gamma}/markets/${id}`),
      );
      return data;
    } catch (error) {
      throw new HttpException('Market not found', HttpStatus.NOT_FOUND);
    }
  }

  async getMarketBySlug(slug: string): Promise<Market> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.gamma}/markets/slug/${slug}`),
      );
      return data;
    } catch (error) {
      throw new HttpException('Market not found', HttpStatus.NOT_FOUND);
    }
  }

  async getEvents(params?: {
    limit?: number;
    closed?: boolean;
    tag?: string;
  }): Promise<Event[]> {
    try {
      const queryParams = new URLSearchParams();
      if (params?.limit) queryParams.set('limit', params.limit.toString());
      if (params?.closed !== undefined) queryParams.set('closed', params.closed.toString());
      if (params?.tag) queryParams.set('tag', params.tag);

      const url = `${POLYMARKET_APIS.gamma}/events?${queryParams.toString()}`;
      const { data } = await firstValueFrom(this.httpService.get<any[]>(url));
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch events',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getEventById(id: string): Promise<Event> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.gamma}/events/${id}`),
      );
      return data;
    } catch (error) {
      throw new HttpException('Event not found', HttpStatus.NOT_FOUND);
    }
  }

  async getTags(): Promise<Tag[]> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any[]>(`${POLYMARKET_APIS.gamma}/tags`),
      );
      return data;
    } catch (error) {
      throw new HttpException('Failed to fetch tags', HttpStatus.BAD_GATEWAY);
    }
  }

  async getPrice(assetId: string): Promise<PriceData> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.clob}/price?asset_id=${assetId}`),
      );
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch price',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getPrices(assetIds: string[]): Promise<PriceData[]> {
    try {
      const ids = assetIds.join(',');
      const { data } = await firstValueFrom(
        this.httpService.get<any[]>(`${POLYMARKET_APIS.clob}/prices?asset_id=${ids}`),
      );
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch prices',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getOrderBook(assetId: string): Promise<OrderBook> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.clob}/book?asset_id=${assetId}`),
      );
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch order book',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getPricesHistory(
    assetId: string,
    params?: { interval?: string; start?: number; end?: number },
  ): Promise<PriceHistory> {
    try {
      const queryParams = new URLSearchParams();
      if (params?.interval) queryParams.set('interval', params.interval);
      if (params?.start) queryParams.set('start', params.start.toString());
      if (params?.end) queryParams.set('end', params.end.toString());

      const url = `${POLYMARKET_APIS.clob}/prices-history?asset_id=${assetId}&${queryParams.toString()}`;
      const { data } = await firstValueFrom(this.httpService.get<any>(url));
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch price history',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getSpread(assetId: string): Promise<{ assetId: string; spread: number }> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.clob}/spread?asset_id=${assetId}`),
      );
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch spread',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getMidpoint(assetId: string): Promise<{ assetId: string; midpoint: number }> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.clob}/midpoint?asset_id=${assetId}`),
      );
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch midpoint',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getOpenInterest(marketId: string): Promise<{ marketId: string; openInterest: number }> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.data}/oi?market_id=${marketId}`),
      );
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch open interest',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getTrades(params?: {
    assetId?: string;
    marketId?: string;
    limit?: number;
  }): Promise<Trade[]> {
    try {
      const queryParams = new URLSearchParams();
      if (params?.assetId) queryParams.set('asset_id', params.assetId);
      if (params?.marketId) queryParams.set('market_id', params.marketId);
      if (params?.limit) queryParams.set('limit', params.limit.toString());

      const url = `${POLYMARKET_APIS.data}/trades?${queryParams.toString()}`;
      const { data } = await firstValueFrom(this.httpService.get<any[]>(url));
      return data;
    } catch (error) {
      throw new HttpException(
        'Failed to fetch trades',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async search(query: string): Promise<{ events: Event[]; markets: Market[] }> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.gamma}/public-search?q=${query}`),
      );
      return data;
    } catch (error) {
      throw new HttpException('Search failed', HttpStatus.BAD_GATEWAY);
    }
  }
}