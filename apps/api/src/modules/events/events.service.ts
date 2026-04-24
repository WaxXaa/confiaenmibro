import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Event, POLYMARKET_APIS } from '@polymarket/shared';

@Injectable()
export class EventsService {
  constructor(private readonly httpService: HttpService) {}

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

  async getEventBySlug(slug: string): Promise<Event> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>(`${POLYMARKET_APIS.gamma}/events/slug/${slug}`),
      );
      return data;
    } catch (error) {
      throw new HttpException('Event not found', HttpStatus.NOT_FOUND);
    }
  }
}