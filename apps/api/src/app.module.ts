import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MarketsModule } from './modules/markets/markets.module';
import { EventsModule } from './modules/events/events.module';
import { WebsocketModule } from './modules/websocket/websocket.module';
import { NewsModule } from './modules/news/news.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MarketsModule,
    EventsModule,
    WebsocketModule,
    NewsModule,
  ],
})
export class AppModule {}