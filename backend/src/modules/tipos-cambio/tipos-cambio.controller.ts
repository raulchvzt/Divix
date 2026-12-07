import { Body, Controller, Get, Param, Post, ParseIntPipe, UseGuards } from '@nestjs/common';
import { TiposCambioService } from '../../services/tipos-cambio.service.js';
import { CrearTipoCambioDto } from '../../dto/tipos-cambio/crear-tipo-cambio.dto.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

@UseGuards(AuthGuard, RolesGuard)
@Controller('tipos-cambio')
export class TiposCambioController {
  constructor(private readonly tiposCambioService: TiposCambioService) {}

  @Get('actual')
  actual() {
    return this.tiposCambioService.actual();
  }

  @Roles('cajero', 'administrador')
  @Get('historial/:idMoneda')
  historial(@Param('idMoneda', ParseIntPipe) idMoneda: number) {
    return this.tiposCambioService.historialPorMoneda(idMoneda);
  }

  @Roles('administrador')
  @Post()
  crear(@Body() dto: CrearTipoCambioDto, @CurrentUser('sub') idUsuario: number) {
    return this.tiposCambioService.crear(dto, idUsuario);
  }
}
