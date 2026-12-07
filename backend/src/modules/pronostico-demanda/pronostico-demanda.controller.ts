import { Controller, Get, UseGuards } from '@nestjs/common';
import { PronosticoDemandaService } from '../../services/pronostico-demanda.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';

@UseGuards(AuthGuard, RolesGuard)
@Controller('pronostico-demanda')
export class PronosticoDemandaController {
  constructor(private readonly pronosticoService: PronosticoDemandaService) {}

  // Demanda esperada de cada divisa en los próximos meses (de todo el negocio).
  @Roles('cajero', 'administrador')
  @Get()
  pronosticar() {
    return this.pronosticoService.pronosticar();
  }
}
