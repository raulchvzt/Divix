import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { Operacion } from '../../entities/operacion.entity.js';
import { OperacionesService } from '../../services/operaciones.service.js';
import { OperacionesController } from './operaciones.controller.js';
import { TiposCambioModule } from '../tipos-cambio/tipos-cambio.module.js';
import { CorteCaja } from '../../entities/corte-caja.entity.js';
import { MovimientosCajaModule } from '../movimientos-caja/movimientos-caja.module.js';

@Module({
  imports: [DatabaseModule.forFeature([Operacion, CorteCaja]), TiposCambioModule, MovimientosCajaModule],
  controllers: [OperacionesController],
  providers: [OperacionesService],
  exports: [OperacionesService],
})
export class OperacionesModule {}
