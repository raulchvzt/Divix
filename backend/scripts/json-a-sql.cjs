#!/usr/bin/env node
/**
 * Convierte la base JSON de pruebas (backend/data/*.json) en un script SQL
 * para cargarlo en MySQL, conservando los mismos id.
 *
 * Uso (desde la carpeta backend):
 *   node scripts/json-a-sql.cjs
 *   mysql -u root -p divix < data/datos-json.sql
 *
 * Antes hay que haber ejecutado sql/schema.sql. El script:
 *  - actualiza (no duplica) los datos iniciales del schema: roles, usuarios,
 *    monedas y tipos de cambio, para que los id coincidan con los de las operaciones;
 *  - asigna todas las operaciones al "Cliente General" (el JSON no guarda clientes);
 *  - corre dentro de una transacción: si algo falla, no queda nada a medias;
 *  - solo escribe un archivo: no toca el JSON ni la base.
 * Las fechas se escriben en la hora local de la computadora donde corre este
 * script, que es como el backend las lee de MySQL (misma zona que la base).
 */
const fs = require('fs');
const path = require('path');

const dirDatos = path.join(__dirname, '..', 'data');
const salida = path.join(dirDatos, 'datos-json.sql');

function leer(nombre) {
  const ruta = path.join(dirDatos, `${nombre}.json`);
  if (!fs.existsSync(ruta)) return [];
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

const texto = (v) =>
  v === null || v === undefined ? 'NULL' : `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
const num = (v) => (v === null || v === undefined || v === '' ? 'NULL' : String(Number(v)) === 'NaN' ? 'NULL' : String(v));
const bool = (v) => (v === false || v === 0 ? '0' : '1');
const dos = (n) => String(n).padStart(2, '0');
const fecha = (v) => {
  if (!v) return 'NULL';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new Error(`Fecha inválida: ${v}`);
  // Hora local, igual que la lee el backend desde MySQL.
  return (
    `'${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ` +
    `${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}'`
  );
};
const json = (v) => (v === null || v === undefined ? 'NULL' : texto(JSON.stringify(v)));

const roles = leer('roles');
const usuarios = leer('usuarios');
const monedas = leer('monedas');
const tiposCambio = leer('tiposcambio');
const operaciones = leer('operaciones');
const config = leer('configuracionnegocio');
const cortes = leer('cortescaja');
const movimientos = leer('movimientoscaja');
const consultas = leer('consultasasistente');

// Validación previa: que todo apunte a algo que existe.
const ids = (lista) => new Set(lista.map((x) => x.id));
const idsU = ids(usuarios);
const idsM = ids(monedas);
const idsT = ids(tiposCambio);
const idsC = ids(cortes);
const errores = [];
for (const u of usuarios) if (!ids(roles).has(u.rolId)) errores.push(`Usuario ${u.id}: rol ${u.rolId} no existe`);
for (const t of tiposCambio) {
  if (!idsM.has(t.monedaId)) errores.push(`TipoCambio ${t.id}: moneda ${t.monedaId} no existe`);
  if (!idsU.has(t.usuarioId)) errores.push(`TipoCambio ${t.id}: usuario ${t.usuarioId} no existe`);
}
for (const o of operaciones) {
  if (!idsU.has(o.usuarioId)) errores.push(`Operación ${o.id}: usuario ${o.usuarioId} no existe`);
  if (!idsM.has(o.monedaId)) errores.push(`Operación ${o.id}: moneda ${o.monedaId} no existe`);
  if (!idsT.has(o.tipoCambioId)) errores.push(`Operación ${o.id}: tipo de cambio ${o.tipoCambioId} no existe`);
}
for (const c of cortes) if (!idsU.has(c.usuarioId)) errores.push(`Corte ${c.id}: usuario ${c.usuarioId} no existe`);
for (const m of movimientos) {
  if (!idsC.has(m.corteId)) errores.push(`Movimiento ${m.id}: corte ${m.corteId} no existe`);
  if (!idsU.has(m.usuarioId)) errores.push(`Movimiento ${m.id}: usuario ${m.usuarioId} no existe`);
}
for (const c of consultas) if (!idsU.has(c.usuarioId)) errores.push(`Consulta ${c.id}: usuario ${c.usuarioId} no existe`);
if (errores.length) {
  console.error('No se generó el SQL. Datos con referencias rotas:\n- ' + errores.slice(0, 20).join('\n- '));
  process.exit(1);
}

const sql = [];
const w = (s) => sql.push(s);
const filas = (tabla, columnas, lista, mapa, actualizar) => {
  if (!lista.length) return;
  const lote = 500;
  for (let i = 0; i < lista.length; i += lote) {
    const valores = lista.slice(i, i + lote).map((x) => '  (' + mapa(x).join(', ') + ')');
    const upd = actualizar
      ? '\nON DUPLICATE KEY UPDATE ' + actualizar.map((c) => `${c} = VALUES(${c})`).join(', ')
      : '';
    w(`INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES\n${valores.join(',\n')}${upd};`);
  }
};

w('-- Generado por scripts/json-a-sql.cjs a partir de backend/data/*.json');
w('-- Se ejecuta DESPUÉS de sql/schema.sql.  Fechas en la hora local de quien generó el archivo.');
w('SET NAMES utf8mb4;');
w('START TRANSACTION;');

filas('Roles', ['id_rol', 'nombre_rol', 'descripcion', 'activo', 'fecha_creacion'], roles,
  (r) => [r.id, texto(r.nombreRol), texto(r.descripcion), bool(r.activo), fecha(r.fechaCreacion)],
  ['nombre_rol', 'descripcion', 'activo']);

filas('Usuarios',
  ['id_usuario', 'nombre', 'apellido_paterno', 'apellido_materno', 'usuario', 'correo', 'contrasena_hash', 'foto', 'version_sesion', 'id_rol', 'activo', 'fecha_registro', 'fecha_actualizacion'],
  usuarios,
  (u) => [u.id, texto(u.nombre), texto(u.apellidoPaterno), texto(u.apellidoMaterno), texto(u.usuario), texto(u.correo),
    texto(u.contrasenaHash), texto(u.foto), num(u.versionSesion ?? 0), u.rolId, bool(u.activo), fecha(u.fechaRegistro), fecha(u.fechaActualizacion)],
  ['nombre', 'apellido_paterno', 'apellido_materno', 'usuario', 'correo', 'contrasena_hash', 'foto', 'version_sesion', 'id_rol', 'activo']);

filas('Monedas', ['id_moneda', 'codigo', 'nombre', 'simbolo', 'activo'], monedas,
  (m) => [m.id, texto(m.codigo), texto(m.nombre), texto(m.simbolo), bool(m.activo)],
  ['codigo', 'nombre', 'simbolo', 'activo']);

filas('TiposCambio',
  ['id_tipo_cambio', 'id_moneda', 'tipo_cambio_compra', 'tipo_cambio_venta', 'fecha_vigencia', 'id_usuario'],
  tiposCambio,
  (t) => [t.id, t.monedaId, num(t.tipoCambioCompra), num(t.tipoCambioVenta), fecha(t.fechaVigencia), t.usuarioId],
  ['id_moneda', 'tipo_cambio_compra', 'tipo_cambio_venta', 'fecha_vigencia', 'id_usuario']);

filas('ConfiguracionNegocio',
  ['id_configuracion', 'nombre', 'rfc', 'telefono', 'correo', 'direccion', 'hora_apertura', 'hora_cierre', 'fecha_actualizacion'],
  config,
  (c) => [c.id, texto(c.nombre), texto(c.rfc ?? ''), texto(c.telefono ?? ''), texto(c.correo ?? ''), texto(c.direccion ?? ''),
    texto(c.horaApertura ?? '09:00'), texto(c.horaCierre ?? '18:00'), fecha(c.fechaActualizacion)],
  ['nombre', 'rfc', 'telefono', 'correo', 'direccion', 'hora_apertura', 'hora_cierre']);

w("SET @cliente_general = (SELECT id_cliente FROM Clientes WHERE identificacion = 'CLIENTE-GENERAL');");

filas('CortesCaja',
  ['id_corte', 'id_usuario', 'fecha_apertura', 'fecha_cierre', 'efectivo_inicial', 'efectivo_final', 'total_compras', 'total_ventas',
    'diferencia_caja', 'reserva_inicial', 'reserva_final', 'saldos_iniciales', 'saldos_finales', 'diferencias',
    'billetes_iniciales', 'billetes_finales', 'diferencias_billetes', 'costos_finales', 'observaciones'],
  cortes,
  (c) => [c.id, c.usuarioId, fecha(c.fechaApertura), fecha(c.fechaCierre), num(c.efectivoInicial), num(c.efectivoFinal),
    num(c.totalCompras), num(c.totalVentas), num(c.diferenciaCaja), num(c.reservaInicial ?? 0), num(c.reservaFinal),
    json(c.saldosIniciales), json(c.saldosFinales), json(c.diferencias), json(c.billetesIniciales),
    json(c.billetesFinales), json(c.diferenciasBilletes), json(c.costosFinales), texto(c.observaciones ?? null)]);

filas('Operaciones',
  ['id_operacion', 'id_cliente', 'id_usuario', 'id_moneda', 'id_tipo_cambio', 'tipo_operacion', 'cantidad_divisa',
    'tipo_cambio_aplicado', 'importe_total', 'billetes', 'historial_cambios', 'fecha_hora'],
  operaciones,
  (o) => [o.id, '@cliente_general', o.usuarioId, o.monedaId, o.tipoCambioId, texto(o.tipoOperacion), num(o.cantidadDivisa),
    num(o.tipoCambioAplicado), num(o.importeTotal), json(o.billetes), json(o.historialCambios), fecha(o.fechaHora)]);

filas('MovimientosCaja',
  ['id_movimiento', 'id_corte', 'id_usuario', 'tipo_movimiento', 'moneda', 'monto', 'concepto', 'billetes', 'fecha_hora'],
  movimientos,
  (m) => [m.id, m.corteId, m.usuarioId, texto(m.tipoMovimiento), texto(m.moneda ?? 'MXN'), num(m.monto), texto(m.concepto),
    json(m.billetes), fecha(m.fechaHora)]);

filas('ConsultasAsistente',
  ['id_consulta', 'id_usuario', 'id_conversacion', 'pregunta', 'respuesta', 'tipo_consulta', 'fecha_hora', 'tiempo_respuesta_ms'],
  consultas,
  (c) => [c.id, c.usuarioId, texto(c.conversacionId ?? c.idConversacion), texto(c.pregunta), texto(c.respuesta),
    texto(c.tipoConsulta), fecha(c.fechaHora), num(c.tiempoRespuestaMs)]);

w('COMMIT;');

fs.writeFileSync(salida, sql.join('\n') + '\n', 'utf8');
console.log(`Listo: ${salida}`);
console.log(
  `Roles ${roles.length}, usuarios ${usuarios.length}, monedas ${monedas.length}, tipos de cambio ${tiposCambio.length}, ` +
    `operaciones ${operaciones.length}, cortes ${cortes.length}, movimientos ${movimientos.length}, consultas ${consultas.length}`,
);
