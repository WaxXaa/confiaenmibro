import { Controller, Get, Query } from '@nestjs/common';
import { NewsService } from './news.service';

@Controller('news')
export class NewsController {
  constructor(private readonly newsService: NewsService) {}

  @Get()
  async getNews(@Query('limit') limit?: string) {
    return this.newsService.getCryptoNews();
  }

  @Get('search')
  async searchNews(@Query('q') q: string) {
    return this.newsService.getNewsByKeyword(q);
  }
}