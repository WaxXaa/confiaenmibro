import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { randomUUID } from 'crypto';

const ethers = require('ethers');

interface SiweMessage {
  address: string;
  message: string;
  signature: string;
  nonce?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private ledger: LedgerService,
  ) {}

  generateNonce(): string {
    return randomUUID();
  }

  async verifySignature({ address, message, signature }: SiweMessage): Promise<boolean> {
    try {
      const recoveredAddr = ethers.verifyMessage(message, signature);
      return recoveredAddr.toLowerCase() === address.toLowerCase();
    } catch (err) {
      this.logger.warn('Signature verification failed', err.message);
      return false;
    }
  }

  async login(address: string): Promise<{ token: string; user: any }> {
    const normalizedAddr = address.toLowerCase();

    let user = await this.prisma.user.findUnique({ where: { address: normalizedAddr } });
    if (!user) {
      user = await this.prisma.user.create({
        data: { address: normalizedAddr, id: randomUUID() },
      });

      await this.ledger.createAccount({
        id: user.id,
        userId: user.id,
        type: 'user',
      });
    }

    const payload = { sub: user.id, address: user.address };
    const token = this.jwt.sign(payload);

    await this.prisma.session.create({
      data: {
        userId: user.id,
        token,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    return { token, user };
  }

  async validateUser(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId } });
  }
}
