import { Controller, Get, Post, Patch, Delete, UseGuards, Body, Param, Req } from '@nestjs/common';
import { BotService } from './bot.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('bot')
@UseGuards(JwtAuthGuard)
export class BotController {
  constructor(private bot: BotService) {}

  @Get('status')
  getStatus() {
    return this.bot.getStatus();
  }

  @Get('strategies')
  getStrategies(@Req() req: any) {
    return this.bot.getStrategies(req.user.id);
  }

  @Post('strategies')
  createStrategy(@Req() req: any, @Body() body: any) {
    return this.bot.createStrategy(req.user.id, body);
  }

  @Patch('strategies/:id')
  updateStrategy(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.bot.updateStrategy(id, req.user.id, body);
  }

  @Delete('strategies/:id')
  deleteStrategy(@Req() req: any, @Param('id') id: string) {
    return this.bot.deleteStrategy(id, req.user.id);
  }

  @Post('start')
  start() {
    this.bot.start();
    return { running: true };
  }

  @Post('stop')
  stop() {
    this.bot.stop();
    return { running: false };
  }
}
