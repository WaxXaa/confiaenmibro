import { Module } from '@nestjs/common';
import { PortfolioController } from './portfolio.controller';
import { BotModule } from '../bot/bot.module';

@Module({
  imports: [BotModule],
  controllers: [PortfolioController],
})
export class PortfolioModule {}
