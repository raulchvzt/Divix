import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { Usuario } from '../../entities/usuario.entity.js';
import { UsuariosService } from '../../services/usuarios.service.js';
import { UsuariosController } from './usuarios.controller.js';

@Module({
  imports: [DatabaseModule.forFeature([Usuario])],
  controllers: [UsuariosController],
  providers: [UsuariosService],
  exports: [UsuariosService],
})
export class UsuariosModule {}
