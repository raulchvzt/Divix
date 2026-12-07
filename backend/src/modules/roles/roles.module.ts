import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';;
import { Rol } from '../../entities/rol.entity.js';
import { RolesService } from '../../services/roles.service.js';
import { RolesController } from './roles.controller.js';

@Module({
  imports: [DatabaseModule.forFeature([Rol])],
  controllers: [RolesController],
  providers: [RolesService],
})
export class RolesModule {}
