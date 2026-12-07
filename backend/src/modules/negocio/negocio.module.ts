import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { ConfiguracionNegocio } from '../../entities/configuracion-negocio.entity.js';
import { NegocioService } from '../../services/negocio.service.js';
import { NegocioController } from './negocio.controller.js';

@Module({
  imports: [DatabaseModule.forFeature([ConfiguracionNegocio])],
  controllers: [NegocioController],
  providers: [NegocioService],
})
export class NegocioModule {}
