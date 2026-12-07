import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { ConsultaAsistente } from '../../entities/consulta-asistente.entity.js';
import { AsistenteIaService } from '../../services/asistente-ia.service.js';
import { AsistenteIaController } from './asistente-ia.controller.js';
import { TiposCambioModule } from '../tipos-cambio/tipos-cambio.module.js';

import { CortesCajaModule } from '../cortes-caja/cortes-caja.module.js';
import { OperacionesModule } from '../operaciones/operaciones.module.js';

@Module({
  imports: [DatabaseModule.forFeature([ConsultaAsistente]), TiposCambioModule, OperacionesModule, CortesCajaModule],
  controllers: [AsistenteIaController],
  providers: [AsistenteIaService],
})
export class AsistenteIaModule {}
