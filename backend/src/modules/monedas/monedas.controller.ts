import { Body, Controller, Get, Param, Patch, Post, ParseIntPipe, UseGuards } from '@nestjs/common';
import { MonedasService } from '../../services/monedas.service.js';
import { CrearMonedaDto } from '../../dto/monedas/crear-moneda.dto.js';
import { ActualizarMonedaDto } from '../../dto/monedas/actualizar-moneda.dto.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';

@UseGuards(AuthGuard, RolesGuard)
@Controller('monedas')
export class MonedasController {
  constructor(private readonly monedasService: MonedasService) {}

  // Sin @Roles: cualquier usuario autenticado puede ver el catálogo.
  @Get()
  listar() {
    return this.monedasService.listar();
  }

  @Roles('administrador')
  @Post()
  crear(@Body() dto: CrearMonedaDto) {
    return this.monedasService.crear(dto);
  }

  @Roles('administrador')
  @Patch(':id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarMonedaDto) {
    return this.monedasService.actualizar(id, dto);
  }

  @Roles('administrador')
  @Patch(':id/activar')
  activar(@Param('id', ParseIntPipe) id: number) {
    return this.monedasService.activar(id);
  }

  @Roles('administrador')
  @Patch(':id/desactivar')
  desactivar(@Param('id', ParseIntPipe) id: number) {
    return this.monedasService.desactivar(id);
  }
}
