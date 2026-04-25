import { Controller, Post, Body, HttpCode, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SimulationService } from '../simulation/simulation.service';

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private simulation: SimulationService,
  ) {}

  @Post('nonce')
  @HttpCode(HttpStatus.OK)
  getNonce() {
    return { nonce: this.auth.generateNonce() };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: { address: string; message: string; signature: string },
  ) {
    const isValid = await this.auth.verifySignature(body);
    if (!isValid) {
      throw new UnauthorizedException('Invalid signature');
    }
    return this.auth.login(body.address);
  }

  @Post('paper-login')
  @HttpCode(HttpStatus.OK)
  async paperLogin() {
    const demo = await this.simulation.getOrCreateDemoUser();
    return this.auth.login(demo.address);
  }
}
