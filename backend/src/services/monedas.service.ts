import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Moneda } from '../entities/moneda.entity.js';
import { CrearMonedaDto } from '../dto/monedas/crear-moneda.dto.js';
import { ActualizarMonedaDto } from '../dto/monedas/actualizar-moneda.dto.js';

@Injectable()
export class MonedasService {
  constructor(
    @InjectRepository(Moneda)
    private readonly monedasRepo: Repository<Moneda>,
  ) {}

  listar() {
    // Incluye las desactivadas: la pantalla de Configuración las muestra para poder reactivarlas.
    return this.monedasRepo.find({ order: { id: 'ASC' } });
  }

  async obtenerPorId(id: number) {
    const moneda = await this.monedasRepo.findOne({ where: { id } });
    if (!moneda) throw new NotFoundException('Moneda no encontrada');
    return moneda;
  }

  async crear(dto: CrearMonedaDto) {
    // MXN es la moneda nacional: la caja ya la maneja como pesos y no puede ser una divisa.
    if (dto.codigo.toUpperCase() === 'MXN') {
      throw new BadRequestException('MXN es la moneda nacional: ya se maneja como pesos en la caja');
    }
    const existente = await this.monedasRepo.findOne({ where: { codigo: dto.codigo.toUpperCase() } });
    if (existente) throw new ConflictException('Ya existe una moneda con ese código');
    const codigo = dto.codigo.toUpperCase();
    const moneda = this.monedasRepo.create({ codigo, nombre: dto.nombre, simbolo: dto.simbolo ?? codigo });
    return this.monedasRepo.save(moneda);
  }

  async actualizar(id: number, dto: ActualizarMonedaDto) {
    const moneda = await this.obtenerPorId(id);
    Object.assign(moneda, dto);
    return this.monedasRepo.save(moneda);
  }

  async activar(id: number) {
    const moneda = await this.obtenerPorId(id);
    moneda.activo = true;
    return this.monedasRepo.save(moneda);
  }

  async desactivar(id: number) {
    const moneda = await this.obtenerPorId(id);
    moneda.activo = false;
    return this.monedasRepo.save(moneda);
  }
}
