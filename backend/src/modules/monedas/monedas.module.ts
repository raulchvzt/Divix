import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { Moneda } from '../../entities/moneda.entity.js';
import { MonedasService } from '../../services/monedas.service.js';
import { MonedasController } from './monedas.controller.js';

@Module({
  imports: [DatabaseModule.forFeature([Moneda])],
  controllers: [MonedasController],
  providers: [MonedasService],
  exports: [MonedasService],
})
export class MonedasModule {}
