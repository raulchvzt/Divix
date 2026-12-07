import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { Rol } from './rol.entity.js';
import { TipoCambio } from './tipo-cambio.entity.js';
import { Operacion } from './operacion.entity.js';
import { CorteCaja } from './corte-caja.entity.js';
import { MovimientoCaja } from './movimiento-caja.entity.js';
import { ConsultaAsistente } from './consulta-asistente.entity.js';

@Entity('Usuarios')
export class Usuario {
  @PrimaryGeneratedColumn({ name: 'id_usuario' })
  id: number;

  @Column({ length: 100 })
  nombre: string;

  @Column({ name: 'apellido_paterno', length: 100 })
  apellidoPaterno: string;

  @Column({ name: 'apellido_materno', length: 100, nullable: true })
  apellidoMaterno: string;

  @Column({ length: 50, unique: true })
  usuario: string;

  @Column({ type: 'varchar', length: 150, unique: true, nullable: true })
  correo: string | null;

  // Nunca exponer este campo en respuestas: usar un DTO/serializer que lo excluya.
  @Column({ name: 'contrasena_hash', length: 255, select: false })
  contrasenaHash: string;

  // Foto de perfil como data URL (JPEG pequeño que recorta el navegador).
  // select: false para no cargarla en listados; se pide solo en el perfil.
  @Column({ type: 'mediumtext', nullable: true, select: false })
  foto: string | null;

  // Sube en 1 al cerrar sesión: los refresh tokens emitidos antes dejan de servir.
  @Column({ name: 'version_sesion', type: 'int', default: 0 })
  versionSesion: number;

  @ManyToOne(() => Rol, (rol) => rol.usuarios)
  @JoinColumn({ name: 'id_rol' })
  rol: Relation<Rol>;

  @Column({ default: true })
  activo: boolean;

  @CreateDateColumn({ name: 'fecha_registro' })
  fechaRegistro: Date;

  @UpdateDateColumn({ name: 'fecha_actualizacion' })
  fechaActualizacion: Date;

  @OneToMany(() => TipoCambio, (tc) => tc.usuario)
  tiposCambioRegistrados: TipoCambio[];

  @OneToMany(() => Operacion, (op) => op.usuario)
  operaciones: Operacion[];

  @OneToMany(() => CorteCaja, (corte) => corte.usuario)
  cortesCaja: CorteCaja[];

  @OneToMany(() => MovimientoCaja, (mov) => mov.usuario)
  movimientosCaja: MovimientoCaja[];

  @OneToMany(() => ConsultaAsistente, (consulta) => consulta.usuario)
  consultasAsistente: ConsultaAsistente[];
}
