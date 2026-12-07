import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { TipoCambio } from '../../entities/tipo-cambio.entity.js';
import { Moneda } from '../../entities/moneda.entity.js';
import { TiposCambioService } from '../../services/tipos-cambio.service.js';
import { TiposCambioController } from './tipos-cambio.controller.js';

@Module({
  imports: [DatabaseModule.forFeature([TipoCambio, Moneda])],
  controllers: [TiposCambioController],
  providers: [TiposCambioService],
  exports: [TiposCambioService],
})
export class TiposCambioModule {}
