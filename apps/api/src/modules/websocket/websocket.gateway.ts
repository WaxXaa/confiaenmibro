import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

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

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialized');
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
    const clientSubscriptions = this.subscribedClients.get(client.id);
    if (clientSubscriptions) {
      clientSubscriptions.add(payload.assetId);
      client.join(`market:${payload.assetId}`);
      this.logger.log(`Client ${client.id} subscribed to market ${payload.assetId}`);
    }
    return { event: 'subscribed', data: { assetId: payload.assetId } };
  }

  @SubscribeMessage('unsubscribeMarket')
  handleUnsubscribeMarket(client: Socket, payload: { assetId: string }) {
    const clientSubscriptions = this.subscribedClients.get(client.id);
    if (clientSubscriptions) {
      clientSubscriptions.delete(payload.assetId);
      client.leave(`market:${payload.assetId}`);
    }
    return { event: 'unsubscribed', data: { assetId: payload.assetId } };
  }

  broadcastPriceUpdate(assetId: string, priceData: any) {
    this.server.to(`market:${assetId}`).emit('priceUpdate', {
      assetId,
      ...priceData,
      timestamp: Date.now(),
    });
  }

  broadcastTrade(assetId: string, trade: any) {
    this.server.to(`market:${assetId}`).emit('trade', {
      assetId,
      ...trade,
      timestamp: Date.now(),
    });
  }

  broadcastOrderBookUpdate(assetId: string, orderBook: any) {
    this.server.to(`market:${assetId}`).emit('orderBookUpdate', {
      assetId,
      ...orderBook,
      timestamp: Date.now(),
    });
  }
}