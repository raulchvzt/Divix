import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class CrearMonedaDto {
  // Código ISO 4217: exactamente 3 letras, sin números, símbolos ni espacios.
  @IsString()
  @Matches(/^[A-Za-z]{3}$/, { message: 'El código debe tener exactamente 3 letras (por ejemplo USD)' })
  codigo: string; // USD, EUR...

  @IsString()
  @Length(1, 50)
  nombre: string;

  // Opcional: si no se manda, se usa el código (ej. "GBP").
  @IsOptional()
  @IsString()
  @Length(1, 5)
  simbolo?: string;
}
