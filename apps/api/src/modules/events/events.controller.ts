import { Controller, Get, Param, Query } from '@nestjs/common';
import { EventsService } from './events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  async getEvents(
    @Query('limit') limit?: string,
    @Query('closed') closed?: string,
    @Query('tag') tag?: string,
  ) {
    return this.eventsService.getEvents({
      limit: limit ? parseInt(limit) : undefined,
      closed: closed === 'true',
      tag,
    });
  }

  @Get(':id')
  async getEventById(@Param('id') id: string) {
    return this.eventsService.getEventById(id);
  }

  @Get('slug/:slug')
  async getEventBySlug(@Param('slug') slug: string) {
    return this.eventsService.getEventBySlug(slug);
  }
}