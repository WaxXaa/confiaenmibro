import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MarketsModule } from './modules/markets/markets.module';
import { EventsModule } from './modules/events/events.module';
import { WebsocketModule } from './modules/websocket/websocket.module';
import { NewsModule } from './modules/news/news.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { LedgerModule } from './modules/ledger/ledger.module';
import { AuthModule } from './modules/auth/auth.module';
import { KeysModule } from './modules/keys/keys.module';
import { BotModule } from './modules/bot/bot.module';
import { TradingModule } from './modules/trading/trading.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';
import { SimulationModule } from './modules/simulation/simulation.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    PrismaModule,
    LedgerModule,
    AuthModule,
    KeysModule,
    BotModule,
    TradingModule,
    PortfolioModule,
    SimulationModule,
    MarketsModule,
    EventsModule,
    WebsocketModule,
    NewsModule,
  ],
})
export class AppModule {}