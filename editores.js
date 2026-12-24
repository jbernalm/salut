// La meua salut · un editor para todas las fichas, descrito por campos
'use strict';

const NUEVO = {
  med: () => ({ nombre: '', grupo: '', tipo: 'continua', unidad: 'inhalacion', porToma: 1, tomas: 1, pauta: '', desde: M.hoy(), hasta: '', envase: '', cal: false, plan: '', notas: '', hist: [] }),
  cita: (x) => ({ clase: x.clase || 'familia', fecha: E.dia, hora: '', lugar: '', quien: '', motivo: '', notas: '', cal: false, porAsma: true, cortico: false, ingreso: false, alta: '' }),
  recogida: (x) => ({ fecha: x.fecha || E.dia, hecha: (x.fecha || E.dia) <= M.hoy(), items: x.medId ? [{ medId: x.medId, envases: 1 }] : [], cal: false, notas: '' }),
  uso: (x) => ({ medId: x.medId || (M.meds('puntual')[0] || {}).id || '', fecha: E.dia, hora: M.ahora(), cant: (M.med(x.medId) || M.meds('puntual')[0] || {}).porToma || 1, motivo: '' }),
  olvido: (x) => ({ medId: x.medId || (M.meds('continua')[0] || {}).id || '', fecha: E.dia > M.hoy() ? M.hoy() : E.dia, tomas: 1, notas: '' }),
  epoca: () => ({ sintomas: [], desde: E.dia > M.hoy() ? M.hoy() : E.dia, hasta: '', intensidad: 1, momento: [], otro: '', noches: '', limita: [], frec: 'mas', impacto: [], temp: '', mocos: '', notas: '', lugar: null }),
  crisis: () => ({ fecha: E.dia > M.hoy() ? M.hoy() : E.dia, hora: M.ahora(), intensidad: 2, duracion: '', causa: '', cortico: false, notas: '', lugar: null }),
  doc: (x) => ({ tipo: x.tipo || 'analitica', titulo: '', fecha: x.fecha || (E.dia > M.hoy() ? M.hoy() : E.dia), archivos: [], citaId: x.citaId || '', notas: '' })
};
const TITULO = { med: ['Nuevo medicamento', 'Medicamento'], cita: ['Nueva visita', 'Visita'], recogida: ['Nueva recogida', 'Recogida'], uso: ['Nuevo uso', 'Uso puntual'], olvido: ['Toma olvidada', 'Toma olvidada'], epoca: ['Nuevos síntomas', 'Síntomas'], crisis: ['Nueva crisis', 'Crisis asmática'], doc: ['Nuevo documento', 'Documento'] };

// ----- piezas de formulario (data-f = campo) -----
const F = {
  campo: (f, txt, tipo = 'text', extra = '') => `<label class="campo"><span>${txt}</span><input data-f="${f}" type="${tipo}" value="${esc(E.edit[f])}" ${tipo === 'text' ? 'maxlength="200"' : ''} autocomplete="off" ${extra}></label>`,
  num: (f, txt, extra = '') => `<label class="campo"><span>${txt}</span><input data-f="${f}" data-num="1" type="text" inputmode="decimal" maxlength="8" value="${esc(E.edit[f] === '' || E.edit[f] === undefined ? '' : String(E.edit[f]).replace('.', ','))}" autocomplete="off" ${extra}></label>`,
  area: (f, txt) => `<label class="campo"><span>${txt}</span><textarea data-f="${f}" maxlength="4000" rows="3">${esc(E.edit[f])}</textarea></label>`,
  sel: (f, txt, ops) => `<label class="campo"><span>${txt}</span><select data-f="${f}">${ops.map(([k, t]) => `<option value="${esc(k)}"${String(E.edit[f]) === String(k) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`,
  chips: (f, txt, ops) => `<div class="campo"><span>${txt}</span><div class="chips varias">${ops.map(([k, t]) => `<button type="button" class="chip${String(E.edit[f]) === String(k) ? ' activo' : ''}" data-chip="${f}" data-v="${esc(k)}" aria-pressed="${String(E.edit[f]) === String(k)}">${esc(t)}</button>`).join('')}</div></div>`,
  multi: (f, txt, ops) => `<div class="campo"><span>${txt}</span><div class="chips varias">${ops.map(([k, t]) => { const on = (E.edit[f] || []).includes(k); return `<button type="button" class="chip${on ? ' activo' : ''}" data-multi="${f}" data-v="${esc(k)}" aria-pressed="${on}">${esc(t)}</button>`; }).join('')}</div></div>`,
  sino: (f, txt, sub = '', icono = '') => `<label class="interruptor">${icono ? ico(icono) : ''}<span>${txt}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" role="switch" data-f="${f}"${E.edit[f] ? ' checked' : ''}></label>`,
  dos: (...x) => `<div class="dos">${x.join('')}</div>`
};
const nota = () => (Sync.configurado() ? '' : ' Se creará cuando configures la hoja en Ajustes.');
const AVISO_CAL = 'aviso a las 7:00 del día anterior';
const fechaIni = (o) => (o.col === 'epoca' ? o.desde : o.fecha);
// Lugar del que se registra el tiempo
function bloqueTiempo(o) {
  if (!Tiempo.activo()) return '';
  const l = Tiempo.lugares(), otro = Tiempo.bien(o.lugar) && !l.some((x) => Tiempo.mismo(x, o.lugar)), hoy = fechaIni(o) === M.hoy();
  const op = (v, t, s) => `<option value="${v}"${s ? ' selected' : ''}>${esc(t)}</option>`;
  return `<fieldset class="via" style="--c:${M.color(4)}"><legend>El tiempo</legend><label class="campo"><span>Dónde estabas al empezar</span><select id="ed-lugar">${op('', E.gps === 'buscando' ? 'Buscando tu ubicación…' : 'No registrar el tiempo', !Tiempo.bien(o.lugar))}${otro ? op('actual', o.lugar.n, true) : ''}${l.map((x, i) => op('l' + i, x.n, !otro && Tiempo.mismo(x, o.lugar))).join('')}${hoy ? op('gps', 'Usar mi ubicación de ahora') : ''}${op('buscar', 'Buscar un municipio…')}</select></label>
    ${E.gps && E.gps !== 'buscando' ? `<p class="nota">${esc(E.gps)}</p>` : ''}${o.tiempo && !E.nuevo ? Tiempo.tabla(o) : '<p class="nota">Se guardará el tiempo de ese día y de los 3 anteriores.</p>'}</fieldset>`;
}

const conColor = (o) => o.sintomas.includes('mocos') || o.sintomas.includes('tosprod');
const FORM = {
  med(o) {
    const c = o.tipo === 'continua', u = (M.UNIDADES[o.unidad] || M.UNIDADES.dosis)[1];
    return F.campo('nombre', 'Nombre', 'text', 'placeholder="Como sale en la caja"') + F.chips('tipo', 'Cuándo la tomas', [['continua', 'Continua, a diario'], ['puntual', 'Puntual']])
      + F.sel('grupo', 'Qué es', [['', 'Elige una opción'], ...Object.entries(M.GRUPOS)]) + (o.grupo === 'cortico' ? '<p class="nota">Cuenta como tanda de corticoides en el informe. Si es un tratamiento de unos días, elige «Continua» y pon la fecha de fin.</p>' : '')
      + F.sel('unidad', 'Se mide en', Object.entries(M.UNIDADES).map(([k, x]) => [k, M.mayus(x[1])]))
      + (c ? F.dos(F.num('porToma', `${M.mayus(u)} por toma`), F.num('tomas', 'Tomas al día')) : F.num('porToma', `${M.mayus(u)} en cada uso`))
      + F.campo('pauta', c ? 'Cuándo o cómo (opcional)' : 'Para qué (opcional)', 'text', `placeholder="${c ? 'Mañana y noche' : 'Si hay pitos o tos'}"`)
      + (c ? F.dos(F.campo('desde', 'Desde', 'date'), F.campo('hasta', 'Hasta (opcional)', 'date')) : '')
      + F.num('envase', `${M.mayus(u)} por envase${c ? ' (para calcular la recogida)' : ' (opcional)'}`)
      + (c ? F.sino('cal', 'Evento en Google Calendar', `«🚑 Recogida de medicación», ${AVISO_CAL}.${nota()}`, 'bell') : '')
      + F.campo('plan', 'Fin del plan de medicación (último día para recogerlo en la farmacia)', 'date') + (o.plan ? `<p class="nota">${M.suma(o.plan, -14) > M.hoy() ? `Te avisará 14 días antes, el ${M.corta(M.suma(o.plan, -14))}, para renovar la receta.` : 'Quedan 14 días o menos: pide ya la renovación.'}</p>` : '')
      + F.area('notas', 'Notas') + (E.nuevo ? '' : F.sino('archivado', 'Ya no la tomo', 'Se conserva todo su historial'));
  },
  cita(o) {
    const u = o.clase === 'urgencias';
    return F.chips('clase', 'Visita', Object.entries(M.CITAS).map(([k, t]) => [k, t.nombre])) + F.dos(F.campo('fecha', 'Fecha', 'date'), F.campo('hora', 'Hora', 'time')) + F.campo('lugar', u ? 'Hospital o centro' : 'Lugar') + F.campo('quien', 'Profesional (opcional)') + F.campo('motivo', 'Motivo')
      + (u ? F.sino('porAsma', 'Por el asma') + F.sino('cortico', 'Me dieron corticoides sistémicos', 'Orales o inyectados') + F.sino('ingreso', 'Me ingresaron') + (o.ingreso ? F.campo('alta', 'Fecha del alta', 'date') : '') : '')
      + F.area('notas', 'Resultado e indicaciones') + (u ? '' : F.sino('cal', 'Evento en Google Calendar', `«🚑 Cita médica · ${M.CITAS[o.clase].nombre}», ${AVISO_CAL}.${nota()}`, 'bell'));
  },
  recogida(o) {
    const l = M.meds().filter((m) => M.enUso(m) || o.items.some((i) => i.medId === m.id));
    return F.campo('fecha', 'Fecha', 'date') + F.chips('hecha', 'Estado', [[true, 'Ya recogida'], [false, 'Por recoger']])
      + `<div class="campo"><span>Medicamentos y envases</span>${l.length ? l.map((m) => { const i = o.items.find((x) => x.medId === m.id); return `<div class="paso"><span>${esc(m.nombre)}</span><button type="button" class="redondo" data-env="${esc(m.id)}" data-d="-1" aria-label="Quitar un envase"${i ? '' : ' disabled'}>−</button><b>${i ? i.envases : 0}</b><button type="button" class="redondo" data-env="${esc(m.id)}" data-d="1" aria-label="Añadir un envase">+</button></div>`; }).join('') : '<p class="vacio">Primero añade el medicamento en Medicación.</p>'}</div>`
      + (o.hecha ? '' : F.sino('cal', 'Evento en Google Calendar', `«🚑 Recogida de medicación», ${AVISO_CAL}.${nota()}`, 'bell')) + F.area('notas', 'Notas');
  },
  uso(o) {
    const l = M.meds('puntual').filter((m) => M.enUso(m) || m.id === o.medId), m = M.med(o.medId);
    if (m && !l.includes(m)) l.push(m);
    return (l.length ? F.sel('medId', 'Medicamento', l.map((x) => [x.id, x.nombre])) : '<p class="vacio">Primero añade un medicamento puntual en Medicación.</p>')
      + F.dos(F.campo('fecha', 'Fecha', 'date'), F.campo('hora', 'Hora', 'time')) + F.num('cant', M.mayus((M.UNIDADES[(m || {}).unidad] || M.UNIDADES.dosis)[1])) + F.campo('motivo', 'Motivo (opcional)');
  },
  olvido(o) {
    const l = M.meds('continua').filter((m) => M.enUso(m) || m.id === o.medId), m = M.med(o.medId);
    if (m && !l.includes(m)) l.push(m);
    return (l.length ? F.sel('medId', 'Medicamento', l.map((x) => [x.id, x.nombre])) : '<p class="vacio">No tienes medicación continua.</p>') + F.dos(F.campo('fecha', 'Fecha', 'date'), F.num('tomas', 'Tomas olvidadas')) + F.area('notas', 'Notas');
  },
  epoca(o) {
    const l = M.sintomas().filter((s) => !s.oculto || o.sintomas.includes(s.id)).concat(o.sintomas.filter((s) => !M.sintomas().some((x) => x.id === s)).map(M.sintoma));
    const inf = M.tiene(o, 'inf'), sup = M.tiene(o, 'sup');
    return Object.entries(M.VIAS).map(([v, t]) => { const x = l.filter((s) => (s.via || 'gen') === v); return x.length ? `<div class="campo via" style="--c:${M.color(t.k)}"><span>${t.nombre}${t.sub ? ` <small>${t.sub}</small>` : ''}</span><div class="chips varias">${x.map((s) => `<button type="button" class="chip${o.sintomas.includes(s.id) ? ' activo' : ''}" data-sint="${esc(s.id)}" aria-pressed="${o.sintomas.includes(s.id)}">${esc(s.nombre)}</button>`).join('')}</div></div>${v === 'gen' && o.sintomas.includes('otro') ? F.campo('otro', 'Describe el otro síntoma', 'text', 'placeholder="Opresión en el pecho, mareo…"') : ''}` : ''; }).join('')
      + F.dos(F.campo('desde', 'Desde', 'date'), F.campo('hasta', 'Hasta (vacío: sigue)', 'date')) + F.chips('intensidad', 'Intensidad', Object.entries(M.INTENSIDAD)) + F.multi('momento', 'Cuándo aparecen', Object.entries(M.MOMENTOS))
      + (inf ? `<fieldset class="via" style="--c:${M.color(1)}"><legend>Asma</legend>${o.sintomas.includes('despertares') ? F.num('noches', 'Noches en que te despertó (opcional)') : ''}${F.multi('limita', 'Me ha limitado', Object.entries(M.LIMITA))}</fieldset>` : '')
      + (sup ? `<fieldset class="via" style="--c:${M.color(0)}"><legend>Rinitis</legend>${F.chips('frec', 'Con qué frecuencia', Object.entries(M.FRECUENCIA))}${F.multi('impacto', 'Afecta a', Object.entries(M.IMPACTO))}</fieldset>` : '')
      + (o.sintomas.includes('fiebre') ? F.num('temp', 'Temperatura máxima (°C)') : '') + (conColor(o) ? F.chips('mocos', 'Color de los mocos o las flemas', Object.entries(M.MOCOS)) : '') + bloqueTiempo(o) + F.area('notas', 'Notas');
  },
  crisis: (o) => F.dos(F.campo('fecha', 'Fecha', 'date'), F.campo('hora', 'Hora', 'time')) + F.chips('intensidad', 'Intensidad', Object.entries(M.INTENSIDAD)) + F.num('duracion', 'Duración en minutos (opcional)') + F.campo('causa', 'Posible desencadenante', 'text', 'placeholder="Ejercicio, polvo, resfriado…"') + F.sino('cortico', 'Necesité corticoides sistémicos', 'Orales o inyectados. Si los apuntas también en Medicación, no se cuentan dos veces') + bloqueTiempo(o) + F.area('notas', 'Notas'),
  doc(o) {
    const cs = DB.todos('cita').filter((c) => c.fecha <= M.suma(M.hoy(), 1) || c.id === o.citaId).sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 60);
    return F.chips('tipo', 'Tipo', Object.entries(M.DOCS).map(([k, t]) => [k, t.nombre])) + F.campo('titulo', 'Título', 'text', 'placeholder="Analítica de alérgenos"') + F.campo('fecha', 'Fecha', 'date')
      + `<div class="campo"><span>Archivos (foto o PDF, 10 MB cada uno como máximo)</span>${(o.archivos || []).map((a, i) => `<div class="paso">${a.mime === 'application/pdf' ? ico('file-pdf') : `<img data-img="${esc(a.id)}" alt="">`}<span>${esc(a.nombre)}</span><button type="button" class="redondo" data-quitar="${i}" aria-label="Quitar archivo">${ico('x')}</button></div>`).join('')}
        <div class="botones"><button type="button" class="btn" data-accion="camara">${ico('camera')}Cámara</button><button type="button" class="btn" data-accion="elegir-archivo">${ico('paperclip')}Elegir archivo</button></div></div>`
      + F.sel('citaId', 'Visita relacionada', [['', 'Ninguna'], ...cs.map((c) => [c.id, `${M.corta(c.fecha)} · ${M.CITAS[c.clase].nombre}`])]) + F.area('notas', 'Notas');
  }
};
// Campos que cambian el formulario al tocarlos
const REPINTA = { med: ['tipo', 'unidad', 'grupo', 'plan'], cita: ['clase', 'ingreso'], recogida: ['hecha'], uso: ['medId'], epoca: [] };

function editar(o, nuevo) {
  E.gps = '';
  E.edit = clonar(o); E.nuevo = nuevo; E.original = JSON.stringify(E.edit); E.subidos = [];
  irA('editor');
}
function nuevaFicha(col, x = {}) {
  const o = Object.assign({ id: DB.uid(), col }, NUEVO[col](x)), clima = Tiempo.activo() && (col === 'epoca' || col === 'crisis'), hoy = clima && fechaIni(o) === M.hoy();
  if (clima && !hoy) o.lugar = Tiempo.lugares()[0] || null;
  editar(o, true);
  if (hoy) usarGps();
}
// Pone un lugar en la ficha que se edita. Si es automático, no cuenta como cambio del usuario
function ponerLugar(l, solo) {
  const limpio = solo && JSON.stringify(E.edit) === E.original;
  E.edit.lugar = l ? { n: l.n, lat: l.lat, lon: l.lon, ...(l.gps ? { gps: true } : {}) } : null;
  if (limpio) E.original = JSON.stringify(E.edit);
  repintarEditor();
}
async function usarGps() {
  const id = E.edit.id;
  E.gps = 'buscando'; repintarEditor();
  let l = null, error = '';
  try { l = await Tiempo.ubicar(); } catch (e) { error = e.message; l = Tiempo.lugares()[0] || null; if (l) error += ` Uso «${l.n}».`; }
  if (E.edit && E.edit.id === id) {
    if (E.gps !== 'buscando') return; // el usuario ya eligió otro lugar
    E.gps = error; ponerLugar(l, true);
  } else { // se guardó antes de tener la ubicación
    const o = DB.get(id);
    if (o && l && !o.lugar) { await DB.guardar(Object.assign(clonar(o), { lugar: l })); Tiempo.completar(); }
  }
}
async function elegirLugar(v) {
  if (v === 'gps') return usarGps();
  if (v === 'actual') return;
  let l = v[0] === 'l' ? Tiempo.lugares()[Number(v.slice(1))] : null;
  if (v === 'buscar') { l = await buscarLugar(); if (!l) return repintarEditor(); }
  E.gps = ''; ponerLugar(l);
}
async function buscarLugar() {
  const r = await modal(`<h3>Buscar un municipio</h3><label class="campo"><span>Nombre (si no sale, prueba en castellano)</span><input name="q" maxlength="60" autocomplete="off"></label><div class="modal-botones"><button class="btn" data-r="no">Cancelar</button><button class="btn primario" data-r="si">Buscar</button></div>`);
  const q = r.v === 'si' ? r.datos.q.trim() : '';
  if (q.length < 2) return null;
  aviso('Buscando…', 20000);
  let l;
  try { l = await Tiempo.buscar(q); } catch (e) { aviso(e.message, 5000); return null; }
  if (!l.length) { aviso(`No encuentro «${q}».`, 4000); return null; }
  $('#aviso').classList.remove('ver');
  const s = await modal(`<h3>¿Cuál es?</h3><div class="lista">${l.map((x, i) => `<button class="opcion" data-r="${i}">${ico('map-pin')}<span><b>${esc(x.n)}</b><small>${esc(x.sub)}</small></span></button>`).join('')}</div>`);
  const x = s.v === null ? null : l[Number(s.v)];
  if (!x) return null;
  if (!Tiempo.lugares().some((y) => Tiempo.mismo(x, y))) await Tiempo.guardarLugares(Tiempo.lugares().concat({ n: x.n, lat: x.lat, lon: x.lon }));
  return x;
}
function pintarEditor() {
  if (!E.edit) return;
  $('#p-editor').innerHTML = `<form class="form" autocomplete="off">${FORM[E.edit.col](E.edit)}</form>
    ${E.nuevo ? '' : `<button class="btn-texto centro" data-accion="borrar-ficha">${ico('trash')}Borrar</button>`}
    <div class="barra-guardar"><button class="btn" data-accion="cancelar">Cancelar</button><button class="btn primario" data-accion="guardar">Guardar</button></div>`;
  Archivos.pintar($('#p-editor'));
}

function validar(o) {
  const f = (k) => M.esFecha(o[k]);
  if (o.col === 'med') {
    if (!o.nombre.trim()) return 'Escribe el nombre del medicamento.';
    if (!M.GRUPOS[o.grupo]) return 'Elige qué es: rescate, mantenimiento, antihistamínico…';
    if (!(o.porToma > 0)) return 'La cantidad tiene que ser mayor que cero.';
    if (o.plan && !M.esFecha(o.plan)) return 'Revisa la fecha del plan.';
    if (o.envase !== '' && !(o.envase > 0)) return 'Las unidades por envase tienen que ser más que cero.';
    if (o.tipo === 'continua') {
      if (!(o.tomas > 0 && o.tomas <= 24)) return 'Pon entre 1 y 24 tomas al día.';
      if (!f('desde')) return 'Falta la fecha de inicio.';
      if (o.hasta && o.hasta < o.desde) return 'La fecha de fin es anterior a la de inicio.';
    }
    return '';
  }
  if (o.col === 'epoca') {
    if (!o.sintomas.length) return 'Elige al menos un síntoma.';
    if (o.sintomas.includes('otro') && !o.otro.trim()) return 'Describe el otro síntoma.';
    if (!f('desde')) return 'Falta la fecha de inicio.';
    if (o.hasta && o.hasta < o.desde) return 'La fecha de fin es anterior a la de inicio.';
    if (o.temp !== '' && o.sintomas.includes('fiebre') && !(o.temp >= 34 && o.temp <= 43)) return 'La temperatura tiene que estar entre 34 y 43 °C.';
    return '';
  }
  if (!f('fecha')) return 'Falta la fecha.';
  if (o.col === 'cita' && o.cal && !o.hora) return 'Para crear el evento hace falta la hora.';
  if (o.col === 'cita' && o.clase === 'urgencias' && o.ingreso && o.alta && o.alta < o.fecha) return 'El alta es anterior al ingreso.';
  if (o.col === 'recogida' && !o.items.length) return 'Añade al menos un medicamento.';
  if (o.col === 'recogida' && o.hecha && o.fecha > M.hoy()) return 'Una recogida ya hecha no puede tener una fecha futura.';
  if ((o.col === 'uso' || o.col === 'olvido') && !o.medId) return 'Falta el medicamento.';
  if (o.col === 'uso' && !(o.cant > 0)) return 'La cantidad tiene que ser mayor que cero.';
  if (['uso', 'crisis', 'olvido'].includes(o.col) && o.fecha > M.hoy()) return 'La fecha no puede ser futura.';
  if (o.col === 'olvido' && !(o.tomas > 0)) return 'Pon cuántas tomas.';
  if (o.col === 'doc' && !o.archivos.length && !o.titulo.trim() && !o.notas.trim()) return 'Añade un archivo o, al menos, un título.';
  return '';
}

// Cambio de pauta o de tipo: el periodo anterior pasa al historial del medicamento
async function cambioDePauta(o, prev) {
  const hoy = M.hoy(), cerrar = (hasta) => { if (hasta >= prev.desde) o.hist = (prev.hist || []).concat({ desde: prev.desde, hasta, porToma: prev.porToma, tomas: prev.tomas, pauta: prev.pauta }); };
  if (prev.tipo === 'continua' && o.tipo === 'puntual') { cerrar(prev.hasta && prev.hasta < hoy ? prev.hasta : M.suma(hoy, -1)); o.hasta = ''; o.cal = false; return true; }
  if (prev.tipo === 'puntual' && o.tipo === 'continua') { const h = (o.hist || []).slice(-1)[0]; if (o.desde === prev.desde || (h && o.desde <= h.hasta)) o.desde = hoy; return true; }
  if (o.tipo === 'continua' && (o.porToma !== prev.porToma || o.tomas !== prev.tomas) && prev.desde < hoy && o.desde === prev.desde) {
    const r = await modal(`<h3>¿Qué ha cambiado?</h3><p>Antes: ${esc(M.pauta(prev))}.<br>Ahora: ${esc(M.pauta(o))}.</p><div class="modal-botones col"><button class="btn primario" data-r="cambio">Cambio de pauta desde hoy</button><button class="btn" data-r="correccion">Era un error: corregirlo</button><button class="btn-texto" data-r="no">Seguir editando</button></div>`);
    if (r.v === 'cambio') { cerrar(M.suma(hoy, -1)); o.desde = hoy; } else if (r.v !== 'correccion') return false;
  }
  return true;
}

async function guardarEdicion() {
  const o = clonar(E.edit), prev = DB.get(o.id);
  Object.keys(o).forEach((k) => { if (typeof o[k] === 'string') o[k] = o[k].trim(); });
  const error = validar(o);
  if (error) { aviso(error, 4000); return false; }
  if (o.col === 'epoca') { if (!o.sintomas.includes('fiebre')) o.temp = ''; if (!conColor(o)) o.mocos = ''; if (!o.sintomas.includes('otro')) o.otro = ''; if (!o.sintomas.includes('despertares')) o.noches = ''; if (!M.tiene(o, 'inf')) o.limita = []; if (!M.tiene(o, 'sup')) { o.frec = 'mas'; o.impacto = []; } }
  if (o.col === 'cita') { if (o.clase === 'urgencias') o.cal = false; else o.porAsma = o.cortico = o.ingreso = false; if (!o.ingreso) o.alta = ''; }
  if (o.col === 'recogida' && o.hecha) o.cal = false;
  if (o.tiempo && (!Tiempo.bien(o.lugar) || o.tiempo.f !== fechaIni(o) || !Tiempo.mismo(o.tiempo.l, o.lugar))) delete o.tiempo;
  if (o.col === 'med' && prev && !(await cambioDePauta(o, prev))) return false;
  try { await DB.guardar(o); } catch (e) { aviso('No se pudo guardar en el móvil: ' + e.message, 7000); return false; }
  const antes = prev && prev.archivos ? prev.archivos.map((a) => a.id) : [];
  if (o.col === 'doc') await DB.soltarArchivos([...antes, ...E.subidos]);
  if (o.fecha || o.desde) { if (o.col !== 'med' && o.col !== 'doc') { E.dia = o.fecha || (E.dia >= o.desde && (!o.hasta || E.dia <= o.hasta) ? E.dia : o.desde); E.mes = null; } }
  E.edit = null; borrarBorrador();
  if (o.col === 'med' && o.plan && (!prev || prev.plan !== o.plan) && M.suma(o.plan, -14) <= M.hoy()) aviso('El plan acaba en menos de 14 días: pide ya la renovación.', 6000); else aviso('Guardado', 1500);
  if (o.col === 'epoca' || o.col === 'crisis') setTimeout(Tiempo.completar, 300);
  return true;
}
async function borrarFicha() {
  const o = DB.get(E.edit.id);
  if (!o) return;
  const ids = [o.id], cambios = [];
  let texto = 'No se puede deshacer.';
  if (o.col === 'med') {
    const suyos = DB.todos('uso').concat(DB.todos('olvido')).filter((x) => x.medId === o.id), rec = M.recogidas(o.id);
    if (suyos.length || rec.length) texto = `También se borran ${M.pl(suyos.length + rec.length, 'apunte', 'apuntes')} de este medicamento (usos, olvidos y recogidas). Si solo has dejado de tomarlo, marca «Ya no la tomo».`;
    suyos.forEach((x) => ids.push(x.id));
    rec.forEach((r) => { const items = r.items.filter((i) => i.medId !== o.id); if (items.length) cambios.push(Object.assign(clonar(r), { items })); else ids.push(r.id); });
  }
  if (!(await confirmar(`¿Borrar ${o.col === 'med' ? `«${esc(o.nombre)}»` : 'este apunte'}?`, texto, 'Borrar'))) return;
  if (o.col === 'cita') DB.todos('doc').filter((d) => d.citaId === o.id).forEach((d) => cambios.push(Object.assign(clonar(d), { citaId: '' })));
  if (cambios.length) await DB.guardar(cambios);
  await DB.borrar(ids);
  if (o.col === 'doc') await DB.soltarArchivos((o.archivos || []).map((a) => a.id).concat(E.subidos));
  E.edit = null; borrarBorrador();
  aviso('Borrado', 1500);
  // Si se venía de su ficha, esa pantalla ya no existe
  if (['ver', 'med'].includes(pila[pila.length - 2]) && !DB.get(pila[pila.length - 2] === 'ver' ? E.verId : E.medId)) volverDos(); else salir();
}

async function anadirArchivos(files) {
  for (const f of files) {
    aviso('Cifrando el archivo…', 30000);
    try {
      const a = await Archivos.anadir(f);
      E.subidos.push(a.id);
      if (!E.edit) return DB.soltarArchivos([a.id]);
      E.edit.archivos.push(a);
      aviso('Archivo añadido', 1500);
    } catch (e) { aviso(e.message, 5000); }
  }
  pintarEditor();
}

// Escribir en el formulario
$('#p-editor').addEventListener('input', (e) => {
  const t = e.target, f = t.dataset.f;
  if (!f || !E.edit) return;
  E.edit[f] = t.type === 'checkbox' ? t.checked : t.dataset.num ? num(t.value) : t.value;
  if ((REPINTA[E.edit.col] || []).includes(f)) { if (E.edit.col === 'uso') E.edit.cant = (M.med(E.edit.medId) || {}).porToma || 1; repintarEditor(); }
  if (E.edit.col === 'recogida' && f === 'fecha' && E.nuevo && M.esFecha(t.value) && E.edit.hecha !== (t.value <= M.hoy())) { E.edit.hecha = t.value <= M.hoy(); repintarEditor(); }
});
function repintarEditor() { const y = window.scrollY; pintarEditor(); window.scrollTo(0, y); }
$('#p-editor').addEventListener('change', (e) => {
  const o = E.edit;
  if (!o) return;
  if (e.target.id === 'ed-lugar') return void elegirLugar(e.target.value);
  // En días pasados no sirve la ubicación de ahora: se propone el lugar habitual
  if (['desde', 'fecha'].includes(e.target.dataset.f) && (o.col === 'epoca' || o.col === 'crisis') && Tiempo.activo() && fechaIni(o) !== M.hoy() && ((o.lugar && o.lugar.gps && E.nuevo) || E.gps === 'buscando')) { E.gps = ''; ponerLugar(Tiempo.lugares()[0] || null); }
  else if (e.target.dataset.f === 'desde' || e.target.dataset.f === 'fecha') { if (o.col === 'epoca' || o.col === 'crisis') repintarEditor(); }
});
$('#p-editor').addEventListener('submit', (e) => e.preventDefault());
$('#p-editor').addEventListener('click', (e) => {
  const o = E.edit, q = (s) => e.target.closest(s);
  if (!o) return;
  let b;
  if ((b = q('[data-chip]'))) {
    const f = b.dataset.chip, v = b.dataset.v;
    o[f] = v === 'true' ? true : v === 'false' ? false : f === 'intensidad' ? Number(v) : f === 'mocos' && o[f] === v ? '' : v;
    repintarEditor();
  } else if ((b = q('[data-multi]'))) {
    const f = b.dataset.multi, v = b.dataset.v, l = o[f] || [];
    // «24 horas» ya incluye los demás momentos
    const resto = f === 'momento' ? l.filter((x) => (v === 'h24' ? false : x !== 'h24')) : l;
    o[f] = l.includes(v) ? l.filter((x) => x !== v) : resto.concat(v);
    repintarEditor();
  } else if ((b = q('[data-sint]'))) {
    const s = b.dataset.sint;
    o.sintomas = o.sintomas.includes(s) ? o.sintomas.filter((x) => x !== s) : o.sintomas.concat(s);
    repintarEditor();
  } else if ((b = q('[data-env]'))) {
    const id = b.dataset.env, i = o.items.find((x) => x.medId === id), n = Math.min(99, (i ? i.envases : 0) + Number(b.dataset.d));
    if (n <= 0) o.items = o.items.filter((x) => x.medId !== id); else if (i) i.envases = n; else o.items.push({ medId: id, envases: n });
    repintarEditor();
  } else if ((b = q('[data-quitar]'))) { o.archivos.splice(Number(b.dataset.quitar), 1); repintarEditor(); }
});

(self.SALUT_V = self.SALUT_V || {}).editores = 'v2';
