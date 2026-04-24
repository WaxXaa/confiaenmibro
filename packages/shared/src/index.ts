export interface Market {
  id: string;
  question: string;
  description: string;
  slug: string;
  volume: number;
  openInterest: number;
  outcomePrices: string[];
  tags: string[];
  endsAt: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  closedAt?: string;
  active: boolean;
  acceptingOrders: boolean;
  archived: boolean;
  groupItemTitle?: string;
  creator?: string;
  conditionId?: string;
  clobTokenIds?: string[];
}

export interface Event {
  id: string;
  title: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  markets: Market[];
  tags: string[];
  openInterest: number;
  volume: number;
  endsAt?: string;
  createdAt: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  category?: string;
  volume?: number;
}

export interface PriceData {
  assetId: string;
  price: number;
  side: 'BUY' | 'SELL';
  timestamp: number;
}

export interface OrderBookEntry {
  price: number;
  size: number;
}

export interface OrderBook {
  assetId: string;
  bids: OrderBookEntry[];
  asks: OrderBookEntry[];
  market?: Market;
}

export interface PriceHistory {
  assetId: string;
  prices: Array<{
    timestamp: number;
    price: number;
  }>;
}

export interface Trade {
  id: string;
  assetId: string;
  price: number;
  size: number;
  side: 'BUY' | 'SELL';
  timestamp: number;
  transactionHash?: string;
  userAddress?: string;
}

export interface Position {
  address: string;
  assetId: string;
  marketId: string;
  size: number;
  side: 'BUY' | 'SELL';
  entryPrice: number;
  currentPrice: number;
  unrealizedPnl?: number;
  realizedPnl?: number;
}

export interface MarketStats {
  marketId: string;
  volume24h: number;
  volumeChange: number;
  openInterest: number;
  priceChange: number;
  high24h: number;
  low24h: number;
}

export type Category = 'politics' | 'sports' | 'crypto' | 'macro' | 'entertainment' | 'science' | 'other';

export const CATEGORIES: Record<Category, string> = {
  politics: 'Politics',
  sports: 'Sports',
  crypto: 'Crypto',
  macro: 'Macro',
  entertainment: 'Entertainment',
  science: 'Science',
  other: 'Other',
};

export const POLYMARKET_APIS = {
  gamma: 'https://gamma-api.polymarket.com',
  clob: 'https://clob.polymarket.com',
  data: 'https://data-api.polymarket.com',
} as const;

export const WEBSOCKET_ENDPOINTS = {
  market: 'wss://ws-subscriptions-clob.polymarket.com/ws/market',
  user: 'wss://ws-subscriptions-clob.polymarket.com/ws/user',
  rtds: 'wss://ws-live-data.polymarket.com',
} as const;