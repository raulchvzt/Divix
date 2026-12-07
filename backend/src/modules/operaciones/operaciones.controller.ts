import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { OperacionesService } from '../../services/operaciones.service.js';
import { CrearOperacionDto } from '../../dto/operaciones/crear-operacion.dto.js';
import { ModificarOperacionDto } from '../../dto/operaciones/modificar-operacion.dto.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

@UseGuards(AuthGuard, RolesGuard)
@Controller('operaciones')
export class OperacionesController {
  constructor(private readonly operacionesService: OperacionesService) {}

  // El cajero solo ve sus propias operaciones; el administrador ve todas.
  @Roles('cajero', 'administrador')
  @Get()
  listar(
    @CurrentUser() usuario: { sub: number; rol: string },
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
    @Query('idCliente') idCliente?: number,
    @Query('idUsuario') idUsuario?: number,
  ) {
    return this.operacionesService.listar({
      fechaInicio: fechaInicio ? new Date(fechaInicio) : undefined,
      fechaFin: fechaFin ? new Date(fechaFin) : undefined,
      idCliente,
      idUsuario: usuario.rol === 'cajero' ? usuario.sub : idUsuario,
    });
  }

  // Cualquier rol autenticado puede ver el resumen de SU propio día;
  // la restricción real a "solo lo propio" se valida en el service
  // cuando se integre el control de pertenencia (ver nota más abajo).
  @Get('resumen-dia')
  resumenDia(@CurrentUser('sub') idUsuario: number) {
    return this.operacionesService.resumenDia(idUsuario);
  }

  @Get(':id')
  obtenerPorId(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() usuario: { sub: number; rol: string },
  ) {
    return this.operacionesService.obtenerPorId(
      id,
      usuario.rol === 'cajero' ? usuario.sub : undefined,
    );
  }

  @Roles('cajero', 'administrador')
  @Post()
  crear(@Body() dto: CrearOperacionDto, @CurrentUser('sub') idUsuario: number) {
    return this.operacionesService.crear(dto, idUsuario);
  }

  // Corregir tipo de cambio y cantidad de una operación del turno abierto.
  @Roles('administrador')
  @Patch(':id')
  modificar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ModificarOperacionDto,
    @CurrentUser() usuario: { sub: number; usuario: string },
  ) {
    return this.operacionesService.modificar(id, dto, usuario);
  }
}
