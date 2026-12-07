import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { CorteCaja } from '../../entities/corte-caja.entity.js';
import { CortesCajaService } from '../../services/cortes-caja.service.js';
import { CortesCajaController } from './cortes-caja.controller.js';
import { OperacionesModule } from '../operaciones/operaciones.module.js';
import { MovimientosCajaModule } from '../movimientos-caja/movimientos-caja.module.js';
import { TiposCambioModule } from '../tipos-cambio/tipos-cambio.module.js';

@Module({
  imports: [
    DatabaseModule.forFeature([CorteCaja]),
    OperacionesModule,
    MovimientosCajaModule,
    TiposCambioModule,
  ],
  controllers: [CortesCajaController],
  providers: [CortesCajaService],
  exports: [CortesCajaService],
})
export class CortesCajaModule {}
