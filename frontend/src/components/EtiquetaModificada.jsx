import { History } from 'lucide-react'
import { dinero } from '../utils/formato'

/**
 * Marca una operación corregida por el administrador. Al pasar el cursor
 * (o tocarla) muestra quién la cambió, cuándo y con qué valores estaba antes.
 * `historial`: lista de cambios que guarda el servidor (más antiguo primero).
 */
export default function EtiquetaModificada({ historial, divisa }) {
  if (!historial?.length) return null
  const detalle = historial
    .map((c) => {
      const fecha = new Date(c.fecha).toLocaleString('es-MX', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
      const a = c.anterior
      return `${fecha} · ${c.usuario}: antes ${Number(a.cantidadDivisa).toLocaleString('en-US')} ${divisa} a ${dinero(Number(a.tipoCambioAplicado))} (${dinero(Number(a.importeTotal))} MXN)`
    })
    .join('\n')
  return (
    <span
      title={`Operación modificada\n${detalle}`}
      className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 cursor-help"
    >
      <History size={12} />
      Modificada{historial.length > 1 ? ` (${historial.length})` : ''}
    </span>
  )
}
