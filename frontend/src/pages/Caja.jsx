import { useState } from 'react'
import { Wallet, Vault, ArrowRightLeft, Check, Printer } from 'lucide-react'
import { dinero } from '../utils/formato'
import { imprimirCorte } from '../utils/imprimirCorte'
import { useCarga } from '../api/useCarga'
import { obtenerDivisas } from '../api/divisas'
import { avisarCambioCaja } from '../hooks/useEstadoCaja'
import InputNumero from '../components/InputNumero'
import SelectorBilletes from '../components/SelectorBilletes'
import { billetesVacios, billetesValidos, cantidadBilletes } from '../utils/billetes'
import {
  obtenerCorteActivo,
  obtenerUltimoCierre,
  abrirCorte,
  cerrarCorte,
  registrarMovimiento,
} from '../api/caja'

const denominaciones = [100, 50, 20, 10, 5, 2, 1]
const vacio = () => ({})
const cantidadesVacias = () => Object.fromEntries(denominaciones.map((valor) => [valor, '']))
const num = (valor) => Number(valor ?? 0)

/**
 * Monedas que maneja la caja: pesos, dólares y las divisas activas de Configuración.
 * También las que todavía tengan saldo aunque ya se hayan desactivado, para que
 * se sigan contando en el corte y no se pierdan del inventario.
 */
function listaMonedas(divisas, activo, ultimo) {
  const codigos = ['MXN', 'USD']
  const agregar = (codigo) => {
    const c = String(codigo ?? '').toUpperCase()
    if (/^[A-Z]{3}$/.test(c) && !codigos.includes(c)) codigos.push(c)
  }
  for (const d of divisas ?? []) agregar(d.codigo)
  for (const [c, v] of Object.entries(activo?.esperados ?? {})) if (c !== 'reserva' && num(v) !== 0) agregar(c)
  for (const [c, v] of Object.entries(ultimo?.saldosFinales ?? {})) if (num(v) !== 0) agregar(c)
  return codigos
}
const importe = (valor) => Math.round(Number(valor) * 100) / 100
const fechaCorta = (f) => new Date(f).toLocaleDateString('es-MX')
const hora = (f) => new Date(f).toLocaleTimeString('es-MX')
// En el conteo de dólares se captura el IMPORTE de cada denominación y se calcula cuántos billetes son.
const totalUSD = (importes) => denominaciones.reduce((total, valor) => total + Number(importes[valor] || 0), 0)
const cuantosBilletes = (valor, importe) => (importe === '' ? null : Number(importe) / valor)
/** Del conteo por importe al mapa de billetes que guarda el backend: { "100": 25, ... }. */
const conteoABilletes = (importes) =>
  Object.fromEntries(denominaciones.map((valor) => [String(valor), Math.round(Number(importes[valor] || 0) / valor)]))
/** "falta 1 de $20, sobra 1 de $10" a partir de las diferencias por billete. */
const describirDiferencias = (dif) =>
  denominaciones
    .filter((valor) => dif?.[valor])
    .map((valor) => `${dif[valor] < 0 ? 'falta' : 'sobra'}${Math.abs(dif[valor]) === 1 ? '' : 'n'} ${Math.abs(dif[valor])} de $${valor}`)
    .join(', ')
const etiquetaMovimiento = { entrada: 'entrada', salida: 'salida', reposicion: 'reposición' }

const inputClase = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm'
const botonClase = 'rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50'

export default function Caja() {
  const [version, setVersion] = useState(0)
  const { datos: corteActivo, error: errorCarga, cargando } = useCarga(obtenerCorteActivo, [version])
  const { datos: ultimo, cargando: cargandoUltimo } = useCarga(obtenerUltimoCierre, [version])
  const { datos: divisas } = useCarga(obtenerDivisas)
  const monedas = listaMonedas(divisas, corteActivo, ultimo)
  const [fondos, setFondos] = useState(vacio)
  const [reserva, setReserva] = useState('')
  const [billetes, setBilletes] = useState(cantidadesVacias)
  const [contado, setContado] = useState(vacio)
  const [reservaContada, setReservaContada] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [corte, setCorte] = useState(false)
  const [modoConteo, setModoConteo] = useState('importe') // en el corte: capturar 'importe' USD o 'cantidad' de billetes
  const [reposicion, setReposicion] = useState('')
  const [movimiento, setMovimiento] = useState({ moneda: 'MXN', tipo: 'entrada', monto: '', concepto: '' })
  const [billetesMovimiento, setBilletesMovimiento] = useState(billetesVacios)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  // Misma forma que usaba la pantalla: saldos por moneda y reserva (en pesos, no en centavos)
  const origen = corteActivo ?? null
  const caja = origen
    ? {
        estado: 'abierta',
        fecha: fechaCorta(origen.fechaApertura),
        reserva: num(origen.esperados.reserva),
        saldos: Object.fromEntries(monedas.map((m) => [m, num(origen.esperados[m])])),
        movimientos: origen.movimientos,
        // Billetes de USD que debería haber ahora (null si la caja se abrió sin conteo por billete)
        billetes: origen.billetes?.esperados ? origen.billetes : null,
      }
    : ultimo
      ? {
          estado: 'cerrada',
          fecha: fechaCorta(ultimo.fechaCierre),
          reserva: num(ultimo.reservaFinal),
          saldos: Object.fromEntries(
            monedas.map((m) => [m, m === 'MXN' ? num(ultimo.efectivoFinal) : num(ultimo.saldosFinales?.[m])]),
          ),
          movimientos: [],
          billetes: ultimo.billetesFinales ? { esperados: ultimo.billetesFinales, completo: true } : null,
        }
      : null
  const disponiblesUSD = caja?.billetes?.completo ? caja.billetes.esperados : null

  // Ejecuta una llamada al backend mostrando error o aviso, y recarga los datos.
  async function ejecutar(accion, aviso) {
    setError('')
    setMensaje('')
    setEnviando(true)
    try {
      await accion()
      setMensaje(aviso)
      setVersion((v) => v + 1)
      avisarCambioCaja()
      return true
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      setEnviando(false)
    }
  }

  function abrir(event) {
    event.preventDefault()
    const saldosIniciales = Object.fromEntries(
      monedas
        .filter((m) => m !== 'MXN')
        .map((m) => [m, String(m === 'USD' ? totalUSD(billetes) : importe(fondos[m] ?? 0))]),
    )
    ejecutar(
      () =>
        abrirCorte({
          efectivoInicial: String(importe(fondos.MXN)),
          reservaInicial: String(importe(reserva)),
          saldosIniciales,
          billetesIniciales: conteoABilletes(billetes),
        }),
      'Fondo inicial guardado. Caja abierta.',
    )
  }

  function abrirConUltimoCierre() {
    ejecutar(
      () =>
        abrirCorte({
          efectivoInicial: ultimo.efectivoFinal,
          reservaInicial: ultimo.reservaFinal,
          saldosIniciales: ultimo.saldosFinales ?? {},
          ...(ultimo.billetesFinales ? { billetesIniciales: ultimo.billetesFinales } : {}),
        }),
      'Nueva apertura con los saldos del último corte.',
    )
  }

  async function reponer(event) {
    event.preventDefault()
    const ok = await ejecutar(
      () => registrarMovimiento(origen.id, { tipoMovimiento: 'reposicion', monto: String(importe(reposicion)) }),
      'Reposición registrada. El total de pesos no cambia.',
    )
    if (ok) setReposicion('')
  }

  const movimientoUsd = movimiento.moneda === 'USD'
  const modoMovimiento = movimiento.tipo === 'salida' ? 'entregar' : 'recibir'

  async function registrar(event) {
    event.preventDefault()
    if (movimientoUsd && !billetesValidos(movimiento.monto, modoMovimiento, disponiblesUSD, billetesMovimiento)) {
      setError('Revisa los billetes: deben sumar el importe y no puedes sacar más de los que hay en caja.')
      return
    }
    const ok = await ejecutar(
      () =>
        registrarMovimiento(origen.id, {
          tipoMovimiento: movimiento.tipo,
          moneda: movimiento.moneda,
          monto: String(importe(movimiento.monto)),
          concepto: movimiento.concepto.trim(),
          ...(movimientoUsd ? { billetes: billetesMovimiento } : {}),
        }),
      'Movimiento registrado.',
    )
    if (ok) setMovimiento({ ...movimiento, monto: '', concepto: '' })
  }

  // RN-09: ¿el conteo capturado tiene faltante o sobrante (al centavo)?
  function hayDiferenciaEnConteo() {
    if (!caja) return false
    const distinto = (contadoValor, esperado) => Math.abs(importe(contadoValor) - num(esperado)) >= 0.005
    const otras = monedas.filter((m) => m !== 'USD').some((m) => (contado[m] ?? '') !== '' && distinto(contado[m], caja.saldos[m]))
    const reserva = reservaContada !== '' && distinto(reservaContada, caja.reserva)
    const usd = denominaciones.every((valor) => billetes[valor] !== '') && distinto(totalUSD(billetes), caja.saldos.USD)
    return otras || reserva || usd
  }

  async function cerrar(event) {
    event.preventDefault()
    if (hayDiferenciaEnConteo() && !observaciones.trim()) {
      setError('El corte tiene faltante o sobrante: escribe en Observaciones qué pasó.')
      return
    }
    const saldosFinales = Object.fromEntries(
      monedas
        .filter((m) => m !== 'MXN')
        .map((m) => [m, String(m === 'USD' ? totalUSD(billetes) : importe(contado[m] ?? 0))]),
    )
    const ok = await ejecutar(
      () =>
        cerrarCorte(origen.id, {
          efectivoFinal: String(importe(contado.MXN)),
          reservaFinal: String(importe(reservaContada)),
          saldosFinales,
          billetesFinales: conteoABilletes(billetes),
          ...(observaciones.trim() ? { observaciones: observaciones.trim() } : {}),
        }),
      'Corte guardado. El efectivo contado será el fondo de la siguiente apertura.',
    )
    if (ok) setCorte(false)
  }

  // esperados: billetes que debería haber (solo al cerrar), para comparar cada fila.
  // enCorte: en el conteo de cierre se puede elegir capturar el importe o la cantidad de billetes.
  function conteoUSD(esperados = null, enCorte = false) {
    const porCantidad = enCorte && modoConteo === 'cantidad'
    return (
      <div className="overflow-x-auto">
        {enCorte && (
          <div className="mb-3 inline-flex rounded-lg bg-slate-100 p-1 text-sm">
            {[['importe', 'Importe USD'], ['cantidad', 'Cantidad de billetes']].map(([id, texto]) => (
              <button key={id} type="button" onClick={() => setModoConteo(id)} className={`rounded-md px-3 py-1.5 font-semibold ${modoConteo === id ? 'bg-white text-brand-700 shadow' : 'text-slate-500'}`}>{texto}</button>
            ))}
          </div>
        )}
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th className="py-2">Billete USD</th><th>{porCantidad ? 'Cantidad de billetes' : 'Importe USD'}</th><th className="text-right">{porCantidad ? 'Importe USD' : 'Cantidad de billetes'}</th></tr></thead>
          <tbody>{denominaciones.map((valor) => {
            const cantidad = cuantosBilletes(valor, billetes[valor])
            const noCuadra = cantidad !== null && !Number.isInteger(cantidad)
            return <tr key={valor} className="border-t border-line">
              <td className="py-3">{dinero(valor)}</td>
              <td className="py-2">
                {porCantidad ? (
                  <InputNumero aria-label={`Cantidad de billetes de ${valor} dólares`} decimales={0} required placeholder="0" className={`${inputClase} max-w-40`} value={billetes[valor] === '' ? '' : String(Math.round(Number(billetes[valor]) / valor))} onChange={(event) => setBilletes({ ...billetes, [valor]: event.target.value === '' ? '' : String(Number(event.target.value) * valor) })} />
                ) : (
                <InputNumero aria-label={`Importe en billetes de ${valor} dólares`} decimales={0} multiploDe={valor} required placeholder="0" className={`${inputClase} max-w-40 ${noCuadra ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : ''}`} value={billetes[valor]} onChange={(event) => setBilletes({ ...billetes, [valor]: event.target.value })} />
                )}
                {noCuadra && <p className="text-xs font-medium text-red-600 mt-1">Debe ser múltiplo de {dinero(valor)}</p>}
              </td>
              <td className={`text-right font-medium ${noCuadra ? 'text-red-600' : ''}`}>
                {cantidad === null ? '—' : noCuadra ? 'No cuadra' : porCantidad ? dinero(Number(billetes[valor])) : `${cantidad.toLocaleString('en-US')} ${cantidad === 1 ? 'billete' : 'billetes'}`}
                {esperados && (() => {
                  const debe = esperados[valor] ?? 0
                  const dif = cantidad === null || noCuadra ? 0 : cantidad - debe
                  return <span className={`block text-xs font-normal ${dif ? 'text-amber-700' : 'text-slate-400'}`}>
                    Esperado: {debe}{dif !== 0 && ` · ${dif < 0 ? 'falta' : 'sobra'}${Math.abs(dif) === 1 ? '' : 'n'} ${Math.abs(dif)}`}
                  </span>
                })()}
              </td>
            </tr>
          })}</tbody>
          <tfoot><tr className="border-t border-line font-bold"><td className="py-3">Total USD</td><td>{dinero(totalUSD(billetes))}</td><td className="text-right">{denominaciones.reduce((t, valor) => t + Math.floor(cuantosBilletes(valor, billetes[valor]) ?? 0), 0).toLocaleString('en-US')} billetes</td></tr></tfoot>
        </table>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-sm text-slate-500">Operación / <span className="font-medium text-brand-600">Caja y cortes</span></p><h1 className="mt-2 text-2xl sm:text-[32px] font-bold tracking-tight">Caja y cortes</h1><p className="mt-1 text-sm text-slate-500">El cierre de un día es el fondo inicial del siguiente.</p></div>
        {caja?.estado === 'abierta' && !corte && <button className={botonClase} onClick={() => { setCorte(true); setBilletes(cantidadesVacias()); setContado(vacio()); setReservaContada(''); setObservaciones(''); setMensaje(''); setError('') }}>Realizar corte</button>}
      </div>
      <p className="mb-5 rounded-xl border border-line bg-white px-4 py-3 text-sm text-slate-500">Los saldos esperados incluyen las compras y ventas que registraste en Ventanilla desde que abriste caja, más los movimientos de esta pantalla. Cada moneda conserva su propio saldo.</p>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {mensaje && <p role="status" className="mb-4 rounded-xl bg-brand-50 p-4 text-sm text-brand-700">{mensaje}</p>}

      {errorCarga && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{errorCarga}</p>}
      {(cargando || cargandoUltimo) && !caja ? <p className="text-sm text-slate-400">Cargando caja…</p> : !caja ? <form onSubmit={abrir} className="rounded-2xl border border-line bg-white p-6">
        <h2 className="text-lg font-bold">Registrar fondo inicial</h2><p className="mt-1 mb-6 text-sm text-slate-500">Captura el efectivo del cierre anterior. Ingresa 0 cuando no haya existencias.</p>
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-4"><label className="block text-sm font-medium">Pesos en caja fuerte (MXN)<InputNumero className={`${inputClase} mt-2`} min="0" required placeholder="Ej. 1000000" value={reserva} onChange={(event) => setReserva(event.target.value)} /></label>
            {monedas.filter((moneda) => moneda !== 'USD').map((moneda) => <label key={moneda} className="block text-sm font-medium">{moneda === 'MXN' ? 'Pesos del cajero (MXN)' : `Saldo ${moneda}`}<InputNumero className={`${inputClase} mt-2`} min="0" required placeholder={moneda === 'MXN' ? 'Ej. 100000' : '0.00'} value={fondos[moneda] ?? ''} onChange={(event) => setFondos({ ...fondos, [moneda]: event.target.value })} /></label>)}
            <p className="text-sm font-semibold">Total MXN: {dinero(Number(reserva || 0) + Number(fondos.MXN || 0))}</p>
          </div><div><h3 className="mb-3 font-semibold">Dólares por denominación</h3>{conteoUSD()}</div>
        </div><button className={`${botonClase} mt-6`} type="submit" disabled={enviando}>Guardar fondo y abrir caja</button>
      </form> : <>
        <div className="mb-6 grid gap-4 md:grid-cols-3">
          {[{ nombre: 'Caja fuerte · MXN', valor: caja.reserva, Icono: Vault }, { nombre: 'Caja del cajero · MXN', valor: caja.saldos.MXN, Icono: Wallet }, { nombre: 'Total disponible · MXN', valor: caja.reserva + caja.saldos.MXN, Icono: ArrowRightLeft }].map(({ nombre, valor, Icono }) => <div key={nombre} className="min-w-0 rounded-2xl border border-line bg-white p-5"><Icono size={22} className="mb-3 text-brand-600" /><p className="text-sm text-slate-500">{nombre}</p><p className="mt-2 text-xl sm:text-2xl font-bold [overflow-wrap:anywhere]">{dinero(valor)}</p></div>)}
        </div>
        <section className="mb-6 rounded-2xl border border-line bg-white p-6"><div className="mb-4 flex flex-wrap justify-between gap-2"><h2 className="font-bold">Saldos por moneda</h2><span className="text-sm text-slate-500">{caja.estado === 'abierta' ? 'Caja abierta' : 'Caja cerrada'} · {caja.fecha}</span></div><div className="grid grid-cols-2 gap-4 md:grid-cols-5">{monedas.filter((moneda) => moneda !== 'MXN').map((moneda) => <div key={moneda} className="min-w-0"><p className="text-sm text-slate-500">{moneda}</p><p className="mt-1 text-lg font-bold [overflow-wrap:anywhere]">{dinero(caja.saldos[moneda])}</p></div>)}</div></section>

        {/* Billetes de USD por denominación */}
        <section className="mb-6 rounded-2xl border border-line bg-white p-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-bold">Billetes de USD</h2>
            {caja.billetes && <span className="text-sm text-slate-500">{cantidadBilletes(caja.billetes.esperados).toLocaleString('en-US')} billetes · {dinero(denominaciones.reduce((t, valor) => t + valor * (caja.billetes.esperados[valor] ?? 0), 0))}</span>}
          </div>
          {!caja.billetes ? (
            <p className="text-sm text-slate-500">Esta caja se abrió sin el conteo por billete. A partir de la próxima apertura se llevará el control de cada denominación.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {denominaciones.map((valor) => {
                  const n = caja.billetes.esperados[valor] ?? 0
                  return <div key={valor} className={`rounded-xl border px-4 py-3 ${n === 0 ? 'border-line bg-slate-50' : 'border-line bg-white'}`}>
                    <p className="text-sm font-semibold text-slate-500">${valor}</p>
                    <p className={`mt-1 text-2xl font-bold ${n === 0 ? 'text-slate-300' : ''}`}>{n.toLocaleString('en-US')}</p>
                    <p className="text-xs text-slate-400">{n === 1 ? 'billete' : 'billetes'} · {dinero(n * valor)}</p>
                  </div>
                })}
              </div>
              {!caja.billetes.completo && <p className="mt-3 text-xs text-amber-700">Hay operaciones o movimientos de USD sin detalle de billetes, así que estas cantidades son aproximadas.</p>}
              {caja.estado === 'cerrada' && <p className="mt-3 text-xs text-slate-500">Billetes contados en el último corte.</p>}
            </>
          )}
        </section>

        {caja.estado === 'cerrada' && <section className="mb-6 rounded-2xl border border-line bg-white p-6"><h2 className="mb-3 flex items-center gap-2 font-bold"><Check size={20} className="text-brand-600" /> Corte guardado · {caja.fecha}</h2><p className="mb-4 text-sm text-slate-500">Estos saldos contados se conservarán para la siguiente apertura.</p>{ultimo.ganancia && <div className="mb-4 rounded-xl bg-brand-50 px-4 py-3"><p className="text-xs font-semibold text-brand-700">Ganancia del turno (costo promedio)</p><p className="text-2xl font-bold text-brand-700">{dinero(num(ultimo.ganancia.total))} <span className="text-sm font-semibold text-slate-500">MXN</span></p>{Object.keys(ultimo.ganancia.porDivisa ?? {}).length > 0 && <p className="mt-1 text-sm text-slate-600">{Object.entries(ultimo.ganancia.porDivisa).map(([moneda, monto]) => `${moneda}: ${dinero(num(monto))}`).join(' · ')}</p>}</div>}<div className="mb-5 flex flex-wrap gap-4 text-sm">{monedas.map((moneda) => <span key={moneda}>{moneda} {moneda === 'MXN' ? '(cajero)' : ''}: diferencia {dinero(num(ultimo.diferencias?.[moneda]))}</span>)}<span>Caja fuerte MXN: diferencia {dinero(num(ultimo.diferencias?.reserva))}</span>{describirDiferencias(ultimo.diferenciasBilletes) && <span className="w-full font-medium text-amber-700">Billetes USD: {describirDiferencias(ultimo.diferenciasBilletes)}</span>}</div>{ultimo.observaciones && <p className="mb-5 rounded-xl bg-slate-50 px-4 py-3 text-sm"><span className="font-semibold">Observaciones:</span> {ultimo.observaciones}</p>}<div className="flex flex-wrap gap-3"><button className={botonClase} onClick={abrirConUltimoCierre} disabled={enviando}>Abrir con el último cierre</button><button type="button" className="flex items-center gap-2 rounded-xl border border-line px-5 py-3 text-sm font-semibold hover:bg-slate-50" onClick={() => imprimirCorte(ultimo)}><Printer size={18} /> Imprimir corte (PDF)</button></div></section>}

        {caja.estado === 'abierta' && (corte ? <form onSubmit={cerrar} className="rounded-2xl border border-line bg-white p-6"><h2 className="text-lg font-bold">Conteo de cierre</h2><p className="mt-1 mb-6 text-sm text-slate-500">Cuenta el efectivo real. Diferencia positiva: sobrante; negativa: faltante. Los campos vacíos no se consideran cero.</p><div className="grid gap-8 lg:grid-cols-2"><div className="space-y-4">
          {[...monedas.filter((moneda) => moneda !== 'USD'), 'reserva'].map((moneda) => {
            const esReserva = moneda === 'reserva'
            const valor = esReserva ? reservaContada : (contado[moneda] ?? '')
            const esperado = esReserva ? caja.reserva : caja.saldos[moneda]
            return <label key={moneda} className="block text-sm font-medium">{esReserva ? 'Caja fuerte · MXN' : moneda === 'MXN' ? 'Cajero · MXN' : moneda}<InputNumero className={`${inputClase} mt-2`} min="0" required value={valor} onChange={(event) => esReserva ? setReservaContada(event.target.value) : setContado({ ...contado, [moneda]: event.target.value })} /><span className="mt-1 block text-xs text-slate-500">Esperado: {dinero(esperado)}{valor !== '' && ` · Diferencia: ${dinero(importe(valor) - esperado)}`}</span></label>
          })}
        </div><div><h3 className="mb-3 font-semibold">Conteo de dólares</h3>{conteoUSD(disponiblesUSD, true)}<p className="text-sm text-slate-500">Esperado: {dinero(caja.saldos.USD)}{denominaciones.every((valor) => billetes[valor] !== '') && ` · Diferencia: ${dinero(totalUSD(billetes) - caja.saldos.USD)}`}</p></div></div>
        <label className="mt-6 block text-sm font-medium">
          Observaciones{hayDiferenciaEnConteo() ? <span className="ml-1 text-red-600">* obligatorias: hay faltante o sobrante</span> : <span className="ml-1 font-normal text-slate-400">(opcional)</span>}
          <textarea
            className={`${inputClase} mt-2 min-h-[80px]`}
            maxLength={500}
            required={hayDiferenciaEnConteo()}
            value={observaciones}
            onChange={(event) => setObservaciones(event.target.value)}
            placeholder="Ej. Faltan $100 MXN: se entregó cambio de más a un cliente."
          />
        </label>
        <div className="mt-6 flex gap-3"><button type="submit" disabled={enviando} className={botonClase}>Confirmar y cerrar caja</button><button type="button" className="rounded-xl border border-line px-5 py-3 text-sm font-semibold" onClick={() => setCorte(false)}>Cancelar</button></div></form> : <div className="mb-6 grid items-start gap-5 lg:grid-cols-2">
          <form onSubmit={reponer} className="rounded-2xl border border-line bg-white p-6"><h2 className="font-bold">Reposición al cajero</h2><p className="mt-1 mb-4 text-sm text-slate-500">Traslada pesos de la caja fuerte al cajero. No modifica el total.</p><label className="block text-sm font-medium">Importe MXN<InputNumero className={`${inputClase} mt-2`} min="0.01" required value={reposicion} onChange={(event) => setReposicion(event.target.value)} /></label><button type="submit" disabled={enviando} className={`${botonClase} mt-4`}>Registrar reposición</button></form>
          <form onSubmit={registrar} className="rounded-2xl border border-line bg-white p-6"><h2 className="mb-4 font-bold">Entrada o salida de efectivo</h2><div className="grid grid-cols-2 gap-3"><label className="text-sm">Moneda<select className={`${inputClase} mt-2`} value={movimiento.moneda} onChange={(event) => setMovimiento({ ...movimiento, moneda: event.target.value })}>{monedas.map((moneda) => <option key={moneda}>{moneda}</option>)}</select></label><label className="text-sm">Movimiento<select className={`${inputClase} mt-2`} value={movimiento.tipo} onChange={(event) => setMovimiento({ ...movimiento, tipo: event.target.value })}><option value="entrada">Entrada</option><option value="salida">Salida</option></select></label><label className="text-sm">Importe<InputNumero className={`${inputClase} mt-2`} decimales={movimientoUsd ? 0 : 2} min={movimientoUsd ? '1' : '0.01'} required value={movimiento.monto} onChange={(event) => setMovimiento({ ...movimiento, monto: event.target.value })} /></label><label className="text-sm">Concepto<input className={`${inputClase} mt-2`} required maxLength="120" value={movimiento.concepto} onChange={(event) => setMovimiento({ ...movimiento, concepto: event.target.value })} /></label></div>
          {movimientoUsd && Number(movimiento.monto) > 0 && <div className="mt-4"><SelectorBilletes monto={movimiento.monto} modo={modoMovimiento} disponibles={disponiblesUSD} value={billetesMovimiento} onChange={setBilletesMovimiento} /></div>}<p className="mt-3 text-xs text-slate-500">Los movimientos MXN afectan la caja del cajero. Las compras y ventas de Ventanilla ya se reflejan solas; usa esto para otros movimientos de efectivo.</p><button type="submit" disabled={enviando} className={`${botonClase} mt-4`}>Guardar movimiento</button></form>
        </div>)}

        {caja.movimientos.length > 0 && <section className="mt-6 rounded-2xl border border-line bg-white p-6"><h2 className="mb-4 font-bold">Movimientos del turno</h2><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><th className="pb-3">Hora</th><th>Movimiento</th><th>Concepto</th><th>Moneda</th><th className="text-right">Importe</th></tr></thead><tbody>{caja.movimientos.map((item) => <tr key={item.id} className="border-t border-line"><td className="py-3 pr-3">{hora(item.fechaHora)}</td><td className="pr-3">{etiquetaMovimiento[item.tipoMovimiento]}</td><td className="pr-3">{item.concepto}</td><td>{item.moneda}</td><td className="text-right">{dinero(num(item.monto))}</td></tr>)}</tbody></table></div></section>}
      </>}
    </div>
  )
}
