import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const TB = require('tigerbeetle-node');

export interface LedgerAccount {
  id: string;
  userId?: string;
  type: 'user' | 'strategy' | 'exchange' | 'fees' | 'pnl';
}

export interface LedgerTransfer {
  id: string;
  debitAccountId: string;
  creditAccountId: string;
  amount: bigint;
  userId?: string;
  strategyId?: string;
  marketId?: string;
  tradeId?: string;
}

@Injectable()
export class LedgerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LedgerService.name);
  private client: any;
  private initialized = false;
  private readonly clusterId: bigint;
  private readonly replicaAddresses: string[];

  constructor(private config: ConfigService) {
    this.clusterId = BigInt(this.config.get('TIGERBEETLE_CLUSTER_ID', '0'));
    this.replicaAddresses = [this.config.get('TIGERBEETLE_ADDRESS', '127.0.0.1:3000')];
  }

  async onModuleInit() {
    try {
      this.client = TB.createClient({
        cluster_id: this.clusterId,
        replica_addresses: this.replicaAddresses,
      });
      this.initialized = true;
      this.logger.log('TigerBeetle client connected');
    } catch (err) {
      this.logger.warn('TigerBeetle not available, running in degraded mode', err);
      this.initialized = false;
    }
  }

  onModuleDestroy() {
    if (this.client) {
      this.client.destroy();
    }
  }

  private toU128(id: string): bigint {
    const hex = id.replace(/-/g, '');
    const padded = hex.padStart(32, '0');
    return BigInt('0x' + padded);
  }

  isAvailable(): boolean {
    return this.initialized && !!this.client;
  }

  async createAccount(account: LedgerAccount): Promise<void> {
    if (!this.isAvailable()) return;
    const accountId = this.toU128(account.id);
    const code = { user: 1, strategy: 2, exchange: 3, fees: 4, pnl: 5 }[account.type] || 0;

    const errors = await this.client.createAccounts([
      {
        id: accountId,
        user_data_128: account.userId ? this.toU128(account.userId) : 0n,
        user_data_64: 0n,
        user_data_32: 0,
        reserved: 0,
        ledger: 1,
        code,
        flags: 0,
        debits_pending: 0n,
        debits_posted: 0n,
        credits_pending: 0n,
        credits_posted: 0n,
        timestamp: 0n,
      },
    ]);

    if (errors && errors.length > 0) {
      this.logger.warn('TigerBeetle createAccounts error', errors);
    }
  }

  async createTransfer(transfer: LedgerTransfer): Promise<void> {
    if (!this.isAvailable()) return;

    const errors = await this.client.createTransfers([
      {
        id: this.toU128(transfer.id),
        debit_account_id: this.toU128(transfer.debitAccountId),
        credit_account_id: this.toU128(transfer.creditAccountId),
        amount: transfer.amount,
        pending_id: 0n,
        user_data_128: transfer.userId ? this.toU128(transfer.userId) : 0n,
        user_data_64: transfer.strategyId ? this.toU128(transfer.strategyId) : 0n,
        user_data_32: 0,
        timeout: 0,
        ledger: 1,
        code: 1,
        flags: 0,
        timestamp: 0n,
      },
    ]);

    if (errors && errors.length > 0) {
      this.logger.warn('TigerBeetle createTransfer error', errors);
    }
  }

  async getAccountBalance(accountId: string): Promise<{ credits: bigint; debits: bigint }> {
    if (!this.isAvailable()) return { credits: 0n, debits: 0n };
    const accounts = await this.client.lookupAccounts([this.toU128(accountId)]);
    if (!accounts || accounts.length === 0) return { credits: 0n, debits: 0n };
    const acc = accounts[0];
    return {
      credits: BigInt(acc.credits_posted) - BigInt(acc.credits_pending),
      debits: BigInt(acc.debits_posted) - BigInt(acc.debits_pending),
    };
  }
}
