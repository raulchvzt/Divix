import { Module } from '@nestjs/common';
import { PronosticoDemandaService } from '../../services/pronostico-demanda.service.js';
import { PronosticoDemandaController } from './pronostico-demanda.controller.js';
import { OperacionesModule } from '../operaciones/operaciones.module.js';

@Module({
  imports: [OperacionesModule],
  controllers: [PronosticoDemandaController],
  providers: [PronosticoDemandaService],
  exports: [PronosticoDemandaService],
})
export class PronosticoDemandaModule {}
