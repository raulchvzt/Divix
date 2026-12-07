import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { Cliente } from '../../entities/cliente.entity.js';
import { Operacion } from '../../entities/operacion.entity.js';
import { ClientesService } from '../../services/clientes.service.js';
import { ClientesController } from './clientes.controller.js';

@Module({
  imports: [DatabaseModule.forFeature([Cliente]), DatabaseModule.forFeature([Operacion])],
  controllers: [ClientesController],
  providers: [ClientesService],
})
export class ClientesModule {}
