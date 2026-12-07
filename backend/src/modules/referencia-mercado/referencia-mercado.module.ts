import { Module } from '@nestjs/common';
import { ReferenciaMercadoService } from '../../services/referencia-mercado.service.js';
import { ReferenciaMercadoController } from './referencia-mercado.controller.js';
import { TiposCambioModule } from '../tipos-cambio/tipos-cambio.module.js';

@Module({
  imports: [TiposCambioModule],
  controllers: [ReferenciaMercadoController],
  providers: [ReferenciaMercadoService],
})
export class ReferenciaMercadoModule {}
