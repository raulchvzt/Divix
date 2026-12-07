import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from '../../services/auth.service.js';
import { LoginDto } from '../../dto/auth/login.dto.js';
import { RefreshDto } from '../../dto/auth/refresh.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // Sin AuthGuard: justo se usa cuando el access token ya venció.
  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  // Recibe el refresh token (no el de acceso), así funciona aunque el de acceso ya haya vencido.
  @Post('logout')
  logout(@Body() dto: RefreshDto) {
    return this.authService.logout(dto.refreshToken);
  }
}
