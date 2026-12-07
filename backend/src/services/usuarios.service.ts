import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { Usuario } from '../entities/usuario.entity.js';
import { CrearUsuarioDto } from '../dto/usuarios/crear-usuario.dto.js';
import { ActualizarUsuarioDto } from '../dto/usuarios/actualizar-usuario.dto.js';
import { CambiarPasswordDto } from '../dto/usuarios/cambiar-password.dto.js';
import { ActualizarPerfilDto } from '../dto/usuarios/actualizar-perfil.dto.js';

const RONDAS_SALT = 10;

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuariosRepo: Repository<Usuario>,
  ) {}

  async listar(pagina = 1, limite = 20) {
    const [datos, total] = await this.usuariosRepo.findAndCount({
      relations: { rol: true },
      skip: (pagina - 1) * limite,
      take: limite,
      order: { fechaRegistro: 'DESC' },
    });
    return { datos, total, pagina, limite };
  }

  async obtenerPorId(id: number) {
    const usuario = await this.usuariosRepo.findOne({
      where: { id },
      relations: { rol: true },
    });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    return usuario;
  }

  /** "Ana María Pérez López" -> nombre / paterno / materno (convención mexicana). */
  private separarNombre(completo: string) {
    const t = completo.trim().split(/\s+/).filter(Boolean);
    if (t.length >= 4) return { nombre: t.slice(0, t.length - 2).join(' '), paterno: t[t.length - 2], materno: t[t.length - 1] };
    if (t.length === 3) return { nombre: t[0], paterno: t[1], materno: t[2] };
    if (t.length === 2) return { nombre: t[0], paterno: t[1], materno: undefined };
    return { nombre: t[0] ?? '', paterno: '', materno: undefined };
  }

  async crear(dto: CrearUsuarioDto) {
    const correo = dto.correo.trim().toLowerCase();
    const login = (dto.usuario ?? correo).trim();
    if (await this.usuariosRepo.findOne({ where: { usuario: login } })) {
      throw new ConflictException('El nombre de usuario ya está en uso');
    }
    if (await this.usuariosRepo.findOne({ where: { correo } })) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }

    const partes = dto.apellidoPaterno
      ? { nombre: dto.nombre.trim(), paterno: dto.apellidoPaterno, materno: dto.apellidoMaterno }
      : this.separarNombre(dto.nombre);

    const temporal = dto.contrasena ? null : randomBytes(9).toString('base64url');
    const contrasenaHash = await bcrypt.hash(dto.contrasena ?? temporal!, RONDAS_SALT);

    const nuevo = this.usuariosRepo.create({
      nombre: partes.nombre,
      apellidoPaterno: partes.paterno,
      apellidoMaterno: partes.materno,
      usuario: login,
      correo,
      contrasenaHash,
      rol: { id: dto.idRol } as any,
    });

    const guardado = await this.usuariosRepo.save(nuevo);
    // save() devuelve la entidad tal como la armamos, con el hash incluido:
    // se quita para que nunca viaje en la respuesta HTTP.
    const { contrasenaHash: _hash, ...sinHash } = guardado;
    const conRol = await this.obtenerPorId(sinHash.id);
    return temporal ? Object.assign(conRol, { contrasenaTemporal: temporal }) : conRol;
  }

  async actualizar(id: number, dto: ActualizarUsuarioDto) {
    const usuario = await this.obtenerPorId(id);
    if (dto.nombre !== undefined) usuario.nombre = dto.nombre;
    if (dto.apellidoPaterno !== undefined) usuario.apellidoPaterno = dto.apellidoPaterno;
    if (dto.apellidoMaterno !== undefined) usuario.apellidoMaterno = dto.apellidoMaterno;
    if (dto.idRol) usuario.rol = { id: dto.idRol } as any;
    return this.usuariosRepo.save(usuario);
  }

  async desactivar(id: number) {
    const usuario = await this.obtenerPorId(id);
    usuario.activo = false;
    return this.usuariosRepo.save(usuario);
  }

  async activar(id: number) {
    const usuario = await this.obtenerPorId(id);
    usuario.activo = true;
    return this.usuariosRepo.save(usuario);
  }

  async cambiarPassword(id: number, dto: CambiarPasswordDto) {
    const usuario = await this.usuariosRepo
      .createQueryBuilder('usuario')
      .addSelect('usuario.contrasenaHash')
      .where('usuario.id = :id', { id })
      .getOne();

    if (!usuario) throw new NotFoundException('Usuario no encontrado');

    const coincide = await bcrypt.compare(dto.contrasenaActual, usuario.contrasenaHash);
    if (!coincide) throw new BadRequestException('La contraseña actual no es correcta');

    usuario.contrasenaHash = await bcrypt.hash(dto.contrasenaNueva, RONDAS_SALT);
    await this.usuariosRepo.save(usuario);
    return { mensaje: 'Contraseña actualizada correctamente' };
  }

  /** Perfil propio, con la foto (que no sale en los listados). */
  async obtenerPerfil(id: number) {
    const usuario = await this.usuariosRepo
      .createQueryBuilder('usuario')
      .addSelect('usuario.foto')
      .leftJoinAndSelect('usuario.rol', 'rol')
      .where('usuario.id = :id', { id })
      .getOne();
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    // La base JSON trae todas las columnas ocultas con addSelect: el hash nunca sale.
    const { contrasenaHash: _hash, ...perfil } = usuario;
    return { ...perfil, foto: perfil.foto ?? null };
  }

  /**
   * Cambios al perfil propio. Cualquiera cambia su foto; nombre, apellidos y
   * correo solo el administrador (el resto los pide al administrador, porque
   * salen en tickets y cortes).
   */
  async actualizarPerfil(id: number, rol: string, dto: ActualizarPerfilDto) {
    const datosPersonales = (['nombre', 'apellidoPaterno', 'apellidoMaterno', 'correo'] as const).filter(
      (c) => dto[c] !== undefined,
    );
    if (datosPersonales.length && rol !== 'administrador') {
      throw new ForbiddenException('Solo el administrador puede cambiar nombre y correo');
    }

    const usuario = await this.obtenerPorId(id);
    if (dto.correo !== undefined) {
      const correo = dto.correo.trim().toLowerCase();
      const otro = await this.usuariosRepo.findOne({ where: { correo } });
      if (otro && otro.id !== id) throw new ConflictException('Ya existe un usuario con ese correo');
      usuario.correo = correo;
    }
    if (dto.nombre !== undefined) usuario.nombre = dto.nombre.trim();
    if (dto.apellidoPaterno !== undefined) usuario.apellidoPaterno = dto.apellidoPaterno.trim();
    if (dto.apellidoMaterno !== undefined) usuario.apellidoMaterno = dto.apellidoMaterno.trim();
    if (dto.foto !== undefined) usuario.foto = dto.foto;

    await this.usuariosRepo.save(usuario);
    return this.obtenerPerfil(id);
  }
}
