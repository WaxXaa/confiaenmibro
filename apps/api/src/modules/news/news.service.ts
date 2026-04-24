import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  summary?: string;
  sentiment?: 'positive' | 'negative' | 'neutral';
  relatedMarkets?: string[];
}

@Injectable()
export class NewsService {
  constructor(private readonly httpService: HttpService) {}

  async getCryptoNews(): Promise<NewsItem[]> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<any>('https://cryptopanic.com/api/v1/posts/', {
          params: {
            auth_token: process.env.CRYPTOPANIC_TOKEN || '',
            public: 'true',
            filter: 'hot',
          },
        }),
      ).catch(() => ({ data: { results: [] } }));

      return (data.results || []).slice(0, 20).map((item: any) => ({
        id: item.id,
        title: item.title,
        url: item.url,
        source: item.source?.title || 'Unknown',
        publishedAt: item.published_at,
        summary: item.metadata?.description,
      }));
    } catch (error) {
      return this.getDefaultNews();
    }
  }

  async getNewsByKeyword(keyword: string): Promise<NewsItem[]> {
    const allNews = await this.getCryptoNews();
    const filtered = allNews.filter(
      (news) =>
        news.title.toLowerCase().includes(keyword.toLowerCase()) ||
        news.summary?.toLowerCase().includes(keyword.toLowerCase()),
    );
    return filtered;
  }

  private getDefaultNews(): NewsItem[] {
    return [
      {
        id: '1',
        title: 'Market activity update',
        url: '#',
        source: 'System',
        publishedAt: new Date().toISOString(),
      },
    ];
  }
}