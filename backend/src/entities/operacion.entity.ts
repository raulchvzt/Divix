import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
  type Relation,
} from 'typeorm';
import { Cliente } from './cliente.entity.js';
import { Usuario } from './usuario.entity.js';
import { Moneda } from './moneda.entity.js';
import { TipoCambio } from './tipo-cambio.entity.js';

export enum TipoOperacion {
  COMPRA = 'compra',
  VENTA = 'venta',
}

// importe_total y tipo_cambio_aplicado son SNAPSHOT histórico: se calculan
// una sola vez al crear el registro (en el service), nunca se recalculan
// ni se aceptan directamente desde el cliente/frontend.
/** Una corrección de la operación (ver OperacionesService.modificar). */
export type CambioOperacion = {
  fecha: string;
  idUsuario: number;
  usuario: string;
  anterior: { cantidadDivisa: string; tipoCambioAplicado: string; importeTotal: string };
  nuevo: { cantidadDivisa: string; tipoCambioAplicado: string; importeTotal: string };
};

@Entity('Operaciones')
@Index(['fechaHora'])
@Index(['cliente'])
export class Operacion {
  @PrimaryGeneratedColumn({ name: 'id_operacion' })
  id: number;

  @ManyToOne(() => Cliente, (cliente) => cliente.operaciones)
  @JoinColumn({ name: 'id_cliente' })
  cliente: Relation<Cliente>;

  @ManyToOne(() => Usuario, (usuario) => usuario.operaciones)
  @JoinColumn({ name: 'id_usuario' })
  usuario: Relation<Usuario>;

  @ManyToOne(() => Moneda, (moneda) => moneda.operaciones)
  @JoinColumn({ name: 'id_moneda' })
  moneda: Relation<Moneda>;

  @ManyToOne(() => TipoCambio, (tc) => tc.operaciones)
  @JoinColumn({ name: 'id_tipo_cambio' })
  tipoCambio: Relation<TipoCambio>;

  @Column({ name: 'tipo_operacion', type: 'enum', enum: TipoOperacion })
  tipoOperacion: TipoOperacion;

  @Column({ name: 'cantidad_divisa', type: 'decimal', precision: 15, scale: 4 })
  cantidadDivisa: string;

  @Column({ name: 'tipo_cambio_aplicado', type: 'decimal', precision: 15, scale: 4 })
  tipoCambioAplicado: string;

  @Column({ name: 'importe_total', type: 'decimal', precision: 15, scale: 4 })
  importeTotal: string;

  // Solo USD: billetes por denominación que entraron o salieron { "100": 4, "50": 2 }.
  @Column({ type: 'json', nullable: true })
  billetes: Record<string, number> | null;

  // Correcciones hechas por el administrador, de la más antigua a la más reciente:
  // quién, cuándo y los valores de antes y después. null si nunca se modificó.
  @Column({ name: 'historial_cambios', type: 'json', nullable: true })
  historialCambios: CambioOperacion[] | null;

  @CreateDateColumn({ name: 'fecha_hora' })
  fechaHora: Date;
}
