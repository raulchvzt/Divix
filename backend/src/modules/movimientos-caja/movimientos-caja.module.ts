import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { MovimientoCaja } from '../../entities/movimiento-caja.entity.js';
import { MovimientosCajaService } from '../../services/movimientos-caja.service.js';
import { MovimientosCajaController } from './movimientos-caja.controller.js';

@Module({
  imports: [DatabaseModule.forFeature([MovimientoCaja])],
  controllers: [MovimientosCajaController],
  providers: [MovimientosCajaService],
  exports: [MovimientosCajaService],
})
export class MovimientosCajaModule {}
