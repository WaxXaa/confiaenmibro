import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { KeysService } from '../keys/keys.service';

const ethers = require('ethers');

export interface ClobOrder {
  tokenID: string;
  price: number;
  size: number;
  side: 'BUY' | 'SELL';
  feeRateBps?: number;
  nonce?: number;
}

export interface ClobApiResponse {
  success: boolean;
  orderID?: string;
  errorMsg?: string;
}

@Injectable()
export class ClobService {
  private readonly logger = new Logger(ClobService.name);
  private readonly clobBase = 'https://clob.polymarket.com';
  private readonly l2Base = 'https://clob.polymarket.com';
  private readonly axios = require('axios');

  constructor(
    private config: ConfigService,
    private keys: KeysService,
  ) {}

  private async getClobAuthHeaders(
    userId: string,
    method: string,
    path: string,
    body?: string,
  ): Promise<Record<string, string>> {
    const credentials = await this.keys.getApiKey(userId);
    if (!credentials) throw new Error('CLOB API keys not configured');

    const address = (await this.keys as any).getUserAddress?.(userId) || '';
    const timestamp = Date.now().toString();

    const message = `${method}\n${path}\n${body || ''}\n${timestamp}`;
    const signer = new ethers.Wallet(credentials.secret);
    const signature = await signer.signMessage(message);

    return {
      POLY_ADDRESS: address,
      POLY_SIGNATURE: signature,
      POLY_TIMESTAMP: timestamp,
      POLY_API_KEY: credentials.key,
      POLY_PASSPHRASE: credentials.passphrase || '',
    };
  }

  private async request(
    userId: string,
    method: string,
    path: string,
    body?: any,
  ): Promise<any> {
    const bodyStr = body ? JSON.stringify(body) : undefined;
    const headers = await this.getClobAuthHeaders(userId, method, path, bodyStr);
    headers['Content-Type'] = 'application/json';

    const url = `${this.clobBase}${path}`;
    const response = await this.axios({
      method: method.toLowerCase(),
      url,
      headers,
      data: bodyStr,
    }).catch((err: any) => {
      this.logger.error(`CLOB API error: ${method} ${path}`, err.response?.data || err.message);
      throw err;
    });

    return response.data;
  }

  async placeOrder(userId: string, order: ClobOrder): Promise<ClobApiResponse> {
    const body = {
      tokenID: order.tokenID,
      price: order.price,
      size: order.size,
      side: order.side,
      feeRateBps: order.feeRateBps || 0,
      nonce: order.nonce || 0,
    };

    const result = await this.request(userId, 'POST', '/order', body);
    return result;
  }

  async cancelOrder(userId: string, orderId: string): Promise<ClobApiResponse> {
    return this.request(userId, 'DELETE', `/order/${orderId}`);
  }

  async cancelAllOrders(userId: string): Promise<ClobApiResponse> {
    return this.request(userId, 'DELETE', '/orders');
  }

  async getOpenOrders(userId: string, market?: string): Promise<any[]> {
    const path = market ? `/orders?market=${market}` : '/orders';
    return this.request(userId, 'GET', path);
  }

  async getPositions(userId: string): Promise<any[]> {
    return this.request(userId, 'GET', '/positions');
  }

  async getBalanceAllowance(userId: string): Promise<any> {
    return this.request(userId, 'GET', '/balance-allowance');
  }

  async getOrderBook(tokenId: string, userId?: string): Promise<any> {
    return this.request(userId || '', 'GET', `/book?token_id=${tokenId}`);
  }
}
