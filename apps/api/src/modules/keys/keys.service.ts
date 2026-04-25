import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto';

@Injectable()
export class KeysService {
  private readonly logger = new Logger(KeysService.name);
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;

  constructor(
    private prisma: PrismaService,
    config: ConfigService,
  ) {
    const raw = config.get('ENCRYPTION_KEY', '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef');
    this.key = createHash('sha256').update(raw).digest();
  }

  private encrypt(text: string): { encrypted: string; iv: string; tag: string } {
    const iv = randomBytes(16);
    const cipher = createCipheriv(this.algorithm, this.key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const tag = cipher.getAuthTag().toString('hex');
    return { encrypted, iv: iv.toString('hex'), tag };
  }

  private decrypt(encrypted: string, ivHex: string, tagHex: string): string {
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const decipher = createDecipheriv(this.algorithm, this.key, iv);
    decipher.setAuthTag(tag);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  async storeApiKey(
    userId: string,
    exchange: string,
    key: string,
    secret: string,
    passphrase?: string,
  ) {
    const encKey = this.encrypt(key);
    const encSecret = this.encrypt(secret);
    const encPassphrase = passphrase ? this.encrypt(passphrase) : null;

    return this.prisma.apiKey.upsert({
      where: { userId_exchange: { userId, exchange } },
      update: {
        key: JSON.stringify(encKey),
        secret: JSON.stringify(encSecret),
        passphrase: encPassphrase ? JSON.stringify(encPassphrase) : null,
        isActive: true,
      },
      create: {
        userId,
        exchange,
        key: JSON.stringify(encKey),
        secret: JSON.stringify(encSecret),
        passphrase: encPassphrase ? JSON.stringify(encPassphrase) : null,
      },
    });
  }

  async getApiKey(userId: string, exchange: string = 'polymarket') {
    const record = await this.prisma.apiKey.findUnique({
      where: { userId_exchange: { userId, exchange } },
    });
    if (!record || !record.isActive) return null;

    const keyData = JSON.parse(record.key);
    const secretData = JSON.parse(record.secret);

    return {
      key: this.decrypt(keyData.encrypted, keyData.iv, keyData.tag),
      secret: this.decrypt(secretData.encrypted, secretData.iv, secretData.tag),
      passphrase: record.passphrase
        ? this.decrypt(
            JSON.parse(record.passphrase).encrypted,
            JSON.parse(record.passphrase).iv,
            JSON.parse(record.passphrase).tag,
          )
        : null,
    };
  }

  async deleteApiKey(userId: string, exchange: string = 'polymarket') {
    return this.prisma.apiKey.update({
      where: { userId_exchange: { userId, exchange } },
      data: { isActive: false },
    });
  }

  async hasApiKey(userId: string, exchange: string = 'polymarket'): Promise<boolean> {
    const record = await this.prisma.apiKey.findUnique({
      where: { userId_exchange: { userId, exchange } },
    });
    return !!record && record.isActive;
  }
}
