import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@WebSocketGateway({
  cors: {
    origin: ['http://localhost:4321', 'http://localhost:3000'],
    credentials: true,
  },
})
export class WebsocketGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private logger = new Logger('WebsocketGateway');
  private subscribedClients = new Map<string, Set<string>>();
  private polymarketWs: any = null;
  private reconnectTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private config: ConfigService) {}

  afterInit() {
    this.logger.log('WebSocket Gateway initialized');
    this.connectPolymarket();
    this.reconnectTimer = setInterval(() => this.connectPolymarket(), 30000);
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
    this.subscribedClients.set(client.id, new Set());
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.subscribedClients.delete(client.id);
  }

  @SubscribeMessage('subscribeMarket')
  handleSubscribeMarket(client: Socket, payload: { assetId: string }) {
    const subs = this.subscribedClients.get(client.id);
    if (subs) {
      subs.add(payload.assetId);
      client.join(`market:${payload.assetId}`);
    }
    return { event: 'subscribed', data: { assetId: payload.assetId } };
  }

  @SubscribeMessage('unsubscribeMarket')
  handleUnsubscribeMarket(client: Socket, payload: { assetId: string }) {
    const subs = this.subscribedClients.get(client.id);
    if (subs) {
      subs.delete(payload.assetId);
      client.leave(`market:${payload.assetId}`);
    }
    return { event: 'unsubscribed', data: { assetId: payload.assetId } };
  }

  private connectPolymarket() {
    if (this.polymarketWs?.readyState === 1) return;
    try {
      const WebSocket = require('ws');
      this.polymarketWs = new WebSocket('wss://ws-live-data.polymarket.com');

      this.polymarketWs.on('open', () => {
        this.logger.log('Connected to Polymarket WS');
        this.polymarketWs.send(JSON.stringify({ type: 'subscribe', channel: 'all' }));
      });

      this.polymarketWs.on('message', (data: Buffer) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.event === 'price') {
            this.handlePolymarketPrice(msg);
          } else if (msg.event === 'trade') {
            this.handlePolymarketTrade(msg);
          }
        } catch {}
      });

      this.polymarketWs.on('close', () => {
        this.logger.warn('Polymarket WS disconnected');
        this.polymarketWs = null;
      });

      this.polymarketWs.on('error', (err: Error) => {
        this.logger.warn('Polymarket WS error', err.message);
      });
    } catch (err) {
      this.logger.warn('Cannot connect to Polymarket WS', err);
    }
  }

  private handlePolymarketPrice(msg: any) {
    const assetId = msg.asset_id || msg.assetId;
    this.server.emit('priceUpdate', {
      assetId,
      price: msg.price,
      side: msg.side || 'BUY',
      timestamp: msg.timestamp || Date.now(),
    });
  }

  private handlePolymarketTrade(msg: any) {
    const assetId = msg.asset_id || msg.assetId;
    this.server.emit('trade', {
      assetId,
      price: msg.price,
      size: msg.size,
      side: msg.side,
      timestamp: msg.timestamp || Date.now(),
    });
  }

  broadcastPriceUpdate(assetId: string, priceData: any) {
    this.server.to(`market:${assetId}`).emit('priceUpdate', {
      assetId, ...priceData, timestamp: Date.now(),
    });
  }

  broadcastTrade(assetId: string, trade: any) {
    this.server.to(`market:${assetId}`).emit('trade', {
      assetId, ...trade, timestamp: Date.now(),
    });
  }

  broadcastOrderBookUpdate(assetId: string, orderBook: any) {
    this.server.to(`market:${assetId}`).emit('orderBookUpdate', {
      assetId, ...orderBook, timestamp: Date.now(),
    });
  }
}