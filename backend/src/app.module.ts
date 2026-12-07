import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsuariosModule } from './modules/usuarios/usuarios.module.js';
import { RolesModule } from './modules/roles/roles.module.js';
import { ClientesModule } from './modules/clientes/clientes.module.js';
import { MonedasModule } from './modules/monedas/monedas.module.js';
import { TiposCambioModule } from './modules/tipos-cambio/tipos-cambio.module.js';
import { OperacionesModule } from './modules/operaciones/operaciones.module.js';
import { MovimientosCajaModule } from './modules/movimientos-caja/movimientos-caja.module.js';
import { CortesCajaModule } from './modules/cortes-caja/cortes-caja.module.js';
import { AsistenteIaModule } from './modules/asistente-ia/asistente-ia.module.js';
import { NegocioModule } from './modules/negocio/negocio.module.js';
import { ReferenciaMercadoModule } from './modules/referencia-mercado/referencia-mercado.module.js';
import { PronosticoDemandaModule } from './modules/pronostico-demanda/pronostico-demanda.module.js';

@Module({
  imports: [
    // Carga el archivo .env y lo deja disponible en toda la app
    ConfigModule.forRoot({ isGlobal: true }),

    // MySQL o base JSON temporal, según DB_DRIVER en el .env
    DatabaseModule.forRoot(),

    AuthModule,
    UsuariosModule,
    RolesModule,
    ClientesModule,
    MonedasModule,
    TiposCambioModule,
    OperacionesModule,
    MovimientosCajaModule,
    CortesCajaModule,
    AsistenteIaModule,
    NegocioModule,
    ReferenciaMercadoModule,
    PronosticoDemandaModule,
  ],
})
export class AppModule {}
