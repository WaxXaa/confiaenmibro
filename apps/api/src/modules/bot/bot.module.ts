import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { BotService } from './bot.service';
import { BotController } from './bot.controller';
import { LedgerModule } from '../ledger/ledger.module';
import { TradingModule } from '../trading/trading.module';
import { RiskManager } from './risk-manager.service';

@Module({
  imports: [LedgerModule, TradingModule, HttpModule],
  controllers: [BotController],
  providers: [BotService, RiskManager],
  exports: [BotService, RiskManager],
})
export class BotModule {}
