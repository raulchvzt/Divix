/**
 * Inicio y fin del día en la zona horaria del negocio (no la del servidor).
 *
 * En Vercel el servidor corre en UTC: si se usara setHours(0, 0, 0, 0), "hoy"
 * empezaría a las 18:00 del día anterior en México. Con estas funciones el día
 * siempre va de 00:00 a 23:59:59 en ZONA_HORARIA (por defecto America/Mexico_City),
 * sin importar dónde corra el backend.
 */

const ZONA_POR_DEFECTO = 'America/Mexico_City';
const zona = () => process.env.ZONA_HORARIA || ZONA_POR_DEFECTO;

/** Milisegundos transcurridos desde la medianoche, en la zona del negocio. */
function desdeMedianoche(fecha: Date): number {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: zona(),
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(fecha)
      .map((p) => [p.type, p.value]),
  );
  return ((Number(partes.hour) * 60 + Number(partes.minute)) * 60 + Number(partes.second)) * 1000 + fecha.getMilliseconds();
}

/** 00:00:00.000 del día de `fecha` en la zona del negocio. */
export function inicioDelDia(fecha: Date = new Date()): Date {
  return new Date(fecha.getTime() - desdeMedianoche(fecha));
}

/** 23:59:59.999 del día de `fecha` en la zona del negocio. */
export function finDelDia(fecha: Date = new Date()): Date {
  // México no tiene horario de verano desde 2022: el día siempre dura 24 h.
  return new Date(inicioDelDia(fecha).getTime() + 24 * 60 * 60 * 1000 - 1);
}

/** Inicio del día de hace `dias` días (0 = hoy), en la zona del negocio. */
export function inicioDeHaceDias(dias: number, fecha: Date = new Date()): Date {
  return inicioDelDia(new Date(fecha.getTime() - dias * 24 * 60 * 60 * 1000));
}
