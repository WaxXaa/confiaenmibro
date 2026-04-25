import { Module } from '@nestjs/common';
import { ClobService } from './clob.service';
import { TradingController } from './trading.controller';
import { KeysModule } from '../keys/keys.module';
import { LedgerModule } from '../ledger/ledger.module';

@Module({
  imports: [KeysModule, LedgerModule],
  controllers: [TradingController],
  providers: [ClobService],
  exports: [ClobService],
})
export class TradingModule {}
