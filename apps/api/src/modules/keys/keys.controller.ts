import { Controller, Post, Get, Delete, UseGuards, Body, Req } from '@nestjs/common';
import { KeysService } from './keys.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('keys')
@UseGuards(JwtAuthGuard)
export class KeysController {
  constructor(private keys: KeysService) {}

  @Post()
  async storeKey(
    @Req() req: any,
    @Body() body: { exchange: string; key: string; secret: string; passphrase?: string },
  ) {
    await this.keys.storeApiKey(req.user.id, body.exchange, body.key, body.secret, body.passphrase);
    return { ok: true };
  }

  @Get()
  async hasKey(@Req() req: any) {
    const exists = await this.keys.hasApiKey(req.user.id);
    return { configured: exists };
  }

  @Delete()
  async deleteKey(@Req() req: any) {
    await this.keys.deleteApiKey(req.user.id);
    return { ok: true };
  }
}
