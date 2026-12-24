// La meua salut · pantallas: calendario, medicación, medicamento, documentos y fichas de cita y documento
'use strict';

const cuadro = (icono, k, k2) => `<span class="cuadro${k2 === undefined ? '' : ' doble'}" style="--c:${M.color(k)}${k2 === undefined ? '' : `;--d:${M.color(k2)}`}">${ico(icono)}</span>`;
function tarj({ icono, k, k2, t1, t2 = '', t3 = '', attr = '', lado = '' }) {
  return `<div class="tarjeta"><button class="tj" ${attr}>${cuadro(icono, k, k2)}<span class="txt"><b>${esc(t1)}</b>${t2 ? `<span>${esc(t2)}</span>` : ''}${t3 ? `<small>${t3}</small>` : ''}</span></button>${lado}</div>`;
}
const nombreMed = (id) => (M.med(id) || { nombre: 'Medicamento borrado' }).nombre;
const abre = (o) => `data-abrir="${esc(o.id)}"`;

function tarjCita(c, conFecha) {
  const t = M.CITAS[c.clase];
  return tarj({ icono: t.icono, k: t.k, t1: t.nombre, attr: abre(c), t2: [conFecha && M.corta(c.fecha), c.hora, c.lugar, c.ingreso && 'con ingreso'].filter(Boolean).join(' · '), t3: esc(c.motivo || ''), lado: c.cal && c.fecha >= M.hoy() ? `<span class="marca-cal" title="Con evento en Google Calendar">${ico('bell')}</span>` : '' });
}
function tarjRecogida(r, conFecha) {
  const que = r.items.map((i) => `${nombreMed(i.medId)}${i.envases > 1 ? ` × ${M.numTxt(i.envases)}` : ''}`).join(', ');
  const tarde = !r.hecha && r.fecha < M.hoy();
  return tarj({ icono: 'package', k: M.RECOGIDA.k, attr: abre(r), t1: r.hecha ? 'Recogida hecha' : 'Recoger medicación', t2: [conFecha && M.corta(r.fecha), que].filter(Boolean).join(' · '), t3: tarde ? '<em class="alerta">Pendiente</em>' : esc(r.notas || ''),
    lado: r.hecha ? '' : `<button class="redondo" data-accion="hecha" data-id="${esc(r.id)}" aria-label="Marcar como recogida">${ico('check')}</button>` });
}
function tarjPrevista({ m, p }, conFecha) {
  return tarj({ icono: 'package', k: M.RECOGIDA.k, attr: `data-accion="ver-med" data-id="${esc(m.id)}"`, t1: `Recoger ${m.nombre}`, t2: [conFecha && M.corta(p.fecha), `se acaba el ${M.corta(p.acaba)}`].filter(Boolean).join(' · '), t3: p.fecha < M.hoy() ? '<em class="alerta">Ya toca</em>' : 'Fecha calculada',
    lado: `<button class="redondo" data-accion="recoger" data-id="${esc(m.id)}" aria-label="Apuntar recogida">${ico('check')}</button>` });
}
// Medicamentos cuyo plan acaba el mismo día
function tarjRenovar(r) {
  const H = M.hoy(), s = r.plan < H ? `<em class="alerta">El plan acabó el ${M.corta(r.plan)}</em>` : r.aviso <= H ? `<em class="alerta">Pide la renovación: acaba el ${M.corta(r.plan)}</em>` : `El plan acaba el ${M.corta(r.plan)}`;
  return tarj({ icono: M.RENOVAR.icono, k: M.RENOVAR.k, attr: `data-accion="renovar" data-plan="${esc(r.plan)}"`, t1: M.RENOVAR.nombre, t2: [r.aviso > H && r.aviso !== E.dia && M.corta(r.aviso), r.meds.map((m) => m.nombre).join(', ')].filter(Boolean).join(' · '), t3: s, lado: `<button class="redondo" data-accion="renovar" data-plan="${esc(r.plan)}" aria-label="Ya las he renovado">${ico('check')}</button>` });
}
const cambiosTxt = (o) => { const c = Tiempo.activo() ? Tiempo.deFicha(o) : null; return c && c.length ? c.map((x) => x.txt).join(', ') : ''; };
const sumaSintomas = (e) => e.sintomas.map((s) => (s === 'otro' && e.otro ? e.otro : M.sintoma(s).nombre)).join(', ');
const momentos = (e) => (e.momento || []).map((k) => M.MOMENTOS[k]).filter(Boolean).join(', ').toLowerCase();
function tarjEpoca(e) {
  const extra = [M.INTENSIDAD[e.intensidad], e.sintomas.includes('fiebre') && e.temp && `${M.numTxt(e.temp)} °C`, e.mocos && `mocos: ${M.MOCOS[e.mocos].toLowerCase()}`, momentos(e), (e.limita || []).length && `limita: ${e.limita.map((x) => M.LIMITA[x]).join(', ').toLowerCase()}`, M.tiene(e, 'sup') && `rinitis ${M.claseRinitis(e).toLowerCase()}`].filter(Boolean).join(' · ');
  const vs = M.viasDe(e);
  return tarj({ icono: 'wind', k: M.VIAS[vs[0]].k, k2: vs[1] && M.VIAS[vs[1]].k, attr: abre(e), t1: sumaSintomas(e), t2: e.hasta === e.desde ? M.corta(e.desde) : `Del ${M.corta(e.desde)} ${e.hasta ? `al ${M.corta(e.hasta)}` : '· sigue abierta'}`, t3: esc(extra) + (cambiosTxt(e) ? `<br><em class="clima-txt">${ico('cloud-sun')}${esc(cambiosTxt(e))}</em>` : ''),
    lado: e.hasta ? '' : `<button class="btn peque" data-accion="cerrar-epoca" data-id="${esc(e.id)}">Terminó</button>` });
}
const tarjCrisis = (c) => tarj({ icono: 'lightning', k: M.CRISIS.k, attr: abre(c), t1: M.CRISIS.nombre, t2: [c.hora, M.INTENSIDAD[c.intensidad], c.duracion && `${c.duracion} min`, c.cortico && 'con corticoides'].filter(Boolean).join(' · '), t3: esc(c.causa || '') + (cambiosTxt(c) ? `${c.causa ? '<br>' : ''}<em class="clima-txt">${ico('cloud-sun')}${esc(cambiosTxt(c))}</em>` : '') });
const tarjUso = (u) => tarj({ icono: iconoMed(M.med(u.medId)), k: 9, attr: abre(u), t1: nombreMed(u.medId), t2: [u.hora, M.cant(u.cant, (M.med(u.medId) || {}).unidad)].filter(Boolean).join(' · '), t3: esc(u.motivo || '') });
const tarjOlvido = (o) => tarj({ icono: 'prohibit', k: 11, attr: abre(o), t1: `No tomé ${nombreMed(o.medId)}`, t2: M.pl(o.tomas || 1, 'toma', 'tomas'), t3: esc(o.notas || '') });
const tarjDoc = (d, conFecha = true) => {
  const t = M.DOCS[d.tipo], a = d.archivos || [], foto = a.find((x) => x.mime !== 'application/pdf');
  return `<div class="tarjeta"><button class="tj" ${abre(d)}>${foto ? `<span class="cuadro foto"><img data-img="${esc(foto.id)}" alt=""></span>` : cuadro(a.length ? 'file-pdf' : t.icono, t.k)}
    <span class="txt"><b>${esc(d.titulo || t.nombre)}</b><span>${[t.nombre, conFecha && M.corta(d.fecha)].filter(Boolean).join(' · ')}</span>${a.length > 1 ? `<small>${a.length} archivos</small>` : ''}</span></button></div>`;
};
const iconoMed = (m) => (m && { inhalacion: 'inhalador', pulverizacion: 'spray-bottle' }[m.unidad]) || 'pill';

// ---------- calendario ----------
function pintarCalendario() {
  if (!E.mes) { const d = M.deIso(E.dia); E.mes = { y: d.getFullYear(), m: d.getMonth() }; }
  const { y, m } = E.mes, total = new Date(y, m + 1, 0).getDate(), desfase = (new Date(y, m, 1).getDay() + 6) % 7;
  const f = (d) => `${y}-${M.pad(m + 1)}-${M.pad(d)}`, hoy = M.hoy(), ini = f(1), fin = f(total);
  const iconos = new Map(), puntos = new Map();
  const pon = (o, t, clase = '') => { if (o.fecha < ini || o.fecha > fin) return; if (!iconos.has(o.fecha)) iconos.set(o.fecha, new Map()); iconos.get(o.fecha).set(t.nombre, { t, clase }); };
  DB.todos('cita').forEach((c) => pon(c, M.CITAS[c.clase]));
  DB.todos('crisis').forEach((c) => pon(c, M.CRISIS));
  DB.todos('recogida').forEach((r) => pon(r, M.RECOGIDA, r.hecha ? '' : 'hueco'));
  M.previstas().forEach((x) => pon({ fecha: x.p.fecha }, M.RECOGIDA, 'hueco'));
  if (App.ajustes.avisarPlan) M.renovaciones().forEach((r) => pon({ fecha: r.aviso }, M.RENOVAR, 'hueco'));
  DB.todos('uso').forEach((u) => puntos.set(u.fecha, (puntos.get(u.fecha) || 0) + 1));
  const epocas = DB.todos('epoca').filter((e) => e.desde <= fin && M.finEpoca(e) >= ini);
  // «Todo»: una franja por vía (asma, rinitis, generales). «Asma» o «Rinitis»: una por síntoma
  const porVia = E.capa === 'todo', orden = porVia ? Object.keys(M.VIAS) : M.sintomas().map((s) => s.id);
  const pinta = (s) => (porVia ? M.VIAS[s] : M.sintoma(s));
  let html = '', enMes = new Set();
  for (let ini0 = 1 - desfase; ini0 <= total; ini0 += 7) {
    // Franjas de la semana: una línea por síntoma
    const dias = Array.from({ length: 7 }, (_, i) => (ini0 + i >= 1 && ini0 + i <= total ? f(ini0 + i) : null));
    const lineas = new Map();
    epocas.forEach((e) => (porVia ? M.viasDe(e) : e.sintomas.filter((s) => M.sintoma(s).via === E.capa)).forEach((s) => dias.forEach((d, i) => {
      if (!d || d < e.desde || d > M.finEpoca(e)) return;
      if (!lineas.has(s)) lineas.set(s, Array(7).fill(0));
      lineas.get(s)[i] = Math.max(lineas.get(s)[i], e.intensidad || 1);
    })));
    const ls = [...lineas].sort((a, b) => orden.indexOf(a[0]) - orden.indexOf(b[0]));
    ls.forEach(([s]) => enMes.add(s));
    const vis = ls.slice(0, ls.length > 5 ? 4 : 5);
    html += dias.map((d, i) => {
      if (!d) return '<span class="celda vacia"></span>';
      const ic = [...(iconos.get(d) || new Map()).values()], n = puntos.get(d) || 0;
      const bandas = vis.map(([s, v]) => (v[i] ? `<i class="b b${v[i]}${i === 0 || !v[i - 1] ? ' ini' : ''}${i === 6 || !v[i + 1] ? ' fin' : ''}" style="--c:${M.color(pinta(s).k)}"></i>` : '<i class="b"></i>')).join('');
      const mas = ls.slice(vis.length).filter(([, v]) => v[i]).length;
      return `<button class="celda${d === hoy ? ' hoy' : ''}${d === E.dia ? ' sel' : ''}" data-dia="${d}" aria-label="${esc(M.larga(d))}"><span class="num">${Number(d.slice(8))}${n ? `<em>${'<i></i>'.repeat(Math.min(n, 3))}</em>` : ''}</span>
        <span class="ics">${ic.slice(0, ic.length > 2 ? 1 : 2).map(({ t, clase }) => `<span class="ic ${clase}" style="--c:${M.color(t.k)}">${ico(t.icono)}</span>`).join('')}${ic.length > 2 ? `<small>+${ic.length - 1}</small>` : ''}</span>
        <span class="bandas">${bandas}${mas ? `<small>+${mas}</small>` : ''}</span></button>`;
    }).join('');
  }
  const punt = M.meds('puntual').filter((x) => M.enUso(x));
  $('#p-calendario').innerHTML = `<div class="mes"><button class="flecha" data-accion="mes" data-d="-1" aria-label="Mes anterior">${ico('caret-left')}</button>
      <button id="mes-titulo" data-accion="mes-hoy" title="Ir a hoy">${M.mayus(M.MESES[m])} ${y}</button>
      <button class="flecha" data-accion="mes" data-d="1" aria-label="Mes siguiente">${ico('caret-right')}</button></div>
    <div class="semana">${'LMXJVSD'.split('').map((x) => `<span>${x}</span>`).join('')}</div>
    <div class="cal${porVia ? ' ancha' : ''}" id="cal">${html}</div>
    <div class="chips capas">${[['todo', 'Todo'], ['inf', 'Asma'], ['sup', 'Rinitis']].map(([k, n]) => `<button class="chip${E.capa === k ? ' activo' : ''}" data-accion="capa" data-k="${k}">${k === 'todo' ? '' : `<i style="--c:${M.color(M.VIAS[k].k)}"></i>`}${n}</button>`).join('')}</div>
    ${enMes.size ? `<div class="leyenda">${orden.filter((s) => enMes.has(s)).map((s) => `<span><i style="--c:${M.color(pinta(s).k)}"></i>${esc(pinta(s).nombre)}${porVia && pinta(s).sub ? ` (${pinta(s).sub})` : ''}</span>`).join('')}</div>` : E.capa === 'todo' ? '' : `<p class="nota">Sin síntomas de ${M.VIAS[E.capa].nombre.toLowerCase()} este mes.</p>`}
    ${punt.length ? `<h2>Uso rápido</h2><div class="chips">${punt.map((x) => `<button class="chip" data-accion="uso-rapido" data-id="${esc(x.id)}">${ico(iconoMed(x))}${esc(x.nombre)} · ${esc(M.numTxt(x.porToma || 1))}</button>`).join('')}</div>` : ''}
    <div id="dia"></div><div id="proximo"></div>
    <button class="fab" data-accion="anadir" aria-label="Añadir">${ico('plus')}</button>`;
  pintarDia();
}
function pintarDia() {
  const d = M.delDia(E.dia);
  const l = [...d.citas.map((c) => tarjCita(c)), ...d.crisis.map(tarjCrisis), ...d.recogidas.map((r) => tarjRecogida(r)), ...d.previstas.map((x) => tarjPrevista(x)), ...d.renovar.map(tarjRenovar), ...d.usos.map(tarjUso), ...d.olvidos.map(tarjOlvido), ...d.epocas.map(tarjEpoca), ...d.docs.map((x) => tarjDoc(x, false))];
  $('#dia').innerHTML = `<h2>${M.larga(E.dia)}${E.dia === M.hoy() ? ' <small>hoy</small>' : ''}</h2>${l.length ? `<div class="lista">${l.join('')}</div>` : '<p class="vacio">Nada apuntado. Toca «+» para añadir.</p>'}`;
  const hoy = M.hoy(), tope = M.suma(hoy, 30);
  const px = [
    ...DB.todos('cita').filter((c) => c.fecha >= hoy && c.fecha <= tope).map((c) => [c.fecha, tarjCita(c, true)]),
    ...DB.todos('recogida').filter((r) => !r.hecha && r.fecha <= tope).map((r) => [r.fecha, tarjRecogida(r, true)]),
    ...M.previstas().filter((x) => x.p.fecha <= tope).map((x) => [x.p.fecha, tarjPrevista(x, true)]),
    ...M.renovaciones().filter((r) => r.aviso <= tope).map((r) => [r.aviso, tarjRenovar(r)])
  ].filter(([f]) => f !== E.dia).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  $('#proximo').innerHTML = px.length ? `<h2>Próximos 30 días</h2><div class="lista">${px.map((x) => x[1]).join('')}</div>` : '';
  Archivos.pintar($('#dia'));
}

// ---------- medicación ----------
function estadoMed(m) {
  const f = M.enUso(m) && M.proxima(m), e = estadoBase(m);
  return m.plan && f && f.fecha > m.plan ? `${e}, cuando ya habrá acabado el plan (${M.corta(m.plan)})` : e;
}
function estadoBase(m) {
  if (m.tipo !== 'continua') {
    const u = DB.todos('uso').filter((x) => x.medId === m.id), mes = u.filter((x) => x.fecha > M.suma(M.hoy(), -30)).length;
    return mes ? `${M.pl(mes, 'uso', 'usos')} en los últimos 30 días` : 'Sin usos en los últimos 30 días';
  }
  if (!M.enUso(m)) return `Del ${M.corta(m.desde)}${m.hasta ? ` al ${M.corta(m.hasta)}` : ''}`;
  const p = M.proxima(m), acaba = M.seAcaba(m);
  if (!acaba) return p ? `Recoger el ${M.corta(p.fecha)}` : m.envase ? 'Apunta la última recogida para calcular la próxima' : 'Sin unidades por envase: no se calcula la recogida';
  const n = M.dif(M.hoy(), acaba);
  return `${n > 0 ? `Quedan ${M.pl(n, 'día', 'días')}` : 'Se ha acabado'}${p ? ` · recoger el ${M.corta(p.fecha)}` : ''}`;
}
function pintarMedicacion() {
  const uso = M.meds().filter((m) => M.enUso(m)), no = M.meds().filter((m) => !M.enUso(m));
  const t = (m) => { const p = M.proxima(m); return tarj({ icono: iconoMed(m), k: m.tipo === 'continua' ? 6 : 9, attr: `data-accion="ver-med" data-id="${esc(m.id)}"`, t1: m.nombre, t2: M.pauta(m), t3: `${p && p.fecha <= M.hoy() ? '<em class="alerta">Toca recoger</em> · ' : ''}${esc(estadoMed(m))}`,
    lado: M.enUso(m) && m.tipo === 'puntual' ? `<button class="redondo" data-accion="uso-hoy" data-id="${esc(m.id)}" aria-label="Apuntar un uso ahora">${ico('plus')}</button>` : '' }); };
  const g = (tit, l, vacio) => `<h2>${tit}</h2>${l.length ? `<div class="lista">${l.map(t).join('')}</div>` : `<p class="vacio">${vacio}</p>`}`;
  const urge = M.renovaciones().filter((r) => r.aviso <= M.hoy());
  $('#p-medicacion').innerHTML = (urge.length ? `<h2>Renovar</h2><div class="lista">${urge.map(tarjRenovar).join('')}</div>` : '') + g('Continua, a diario', uso.filter((m) => m.tipo === 'continua'), 'La que tomas todos los días, como un inhalador de mantenimiento.')
    + g('Puntual, cuando hace falta', uso.filter((m) => m.tipo === 'puntual'), 'Por ejemplo, el inhalador de rescate o el antihistamínico.')
    + (no.length ? g('Ya no la tomo', no) : '')
    + `<button class="fab" data-accion="nuevo" data-c="med" aria-label="Añadir medicamento">${ico('plus')}</button>`;
}
function pintarMed() {
  const m = M.med(E.medId);
  if (!m) return;
  const rec = M.recogidas(m.id), usos = DB.todos('uso').filter((u) => u.medId === m.id).sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora)), olv = DB.todos('olvido').filter((o) => o.medId === m.id).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  const p = M.proxima(m), acaba = M.seAcaba(m), dato = (a, b) => (b ? `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>` : '');
  $('#p-med').innerHTML = `<div class="ficha">${cuadro(iconoMed(m), m.tipo === 'continua' ? 6 : 9)}<div><b>${esc(m.nombre)}</b><span>${m.tipo === 'continua' ? 'Medicación continua' : 'Medicación puntual'}</span></div></div>
    <dl class="datos">${dato('Qué es', M.GRUPOS[m.grupo])}${dato('Pauta', M.pauta(m))}${m.tipo === 'continua' ? dato('Desde', M.corta(m.desde)) + dato('Hasta', M.corta(m.hasta)) : ''}${dato('Envase', m.envase ? M.cant(m.envase, m.unidad) : '')}${dato('Se acaba', M.corta(acaba))}${p ? dato('Próxima recogida', `${M.corta(p.fecha)}${p.calculada ? ' (calculada)' : ''}`) : ''}${m.tipo === 'continua' && m.cal ? dato('Google Calendar', 'Evento «🚑 Recogida de medicación»') : ''}${dato('Fin del plan de medicación', m.plan ? `${M.corta(m.plan)} (aviso el ${M.corta(M.suma(m.plan, -14))})` : '')}${dato('Notas', m.notas)}</dl>
    <div class="botones">${m.tipo === 'puntual' ? `<button class="btn primario" data-accion="uso-hoy" data-id="${esc(m.id)}">${ico('plus')}Apuntar uso</button><button class="btn" data-accion="recoger" data-id="${esc(m.id)}">${ico('package')}Recogida</button>` : `<button class="btn primario" data-accion="recoger" data-id="${esc(m.id)}">${ico('package')}Apuntar recogida</button><button class="btn" data-accion="olvido" data-id="${esc(m.id)}">${ico('prohibit')}No la tomé</button>`}</div>
    ${(m.hist || []).length ? `<h2>Pautas anteriores</h2><dl class="datos">${m.hist.slice().reverse().map((h) => dato(`${M.corta(h.desde)} – ${M.corta(h.hasta)}`, M.pauta(Object.assign({ tipo: 'continua', unidad: m.unidad }, h)))).join('')}</dl>` : ''}
    ${rec.length ? `<h2>Recogidas</h2><div class="lista">${rec.slice(0, 24).map((r) => tarjRecogida(r, true)).join('')}</div>` : ''}
    ${usos.length ? `<h2>Usos <small>${usos.length}</small></h2><div class="lista">${usos.slice(0, 40).map((u) => tarj({ icono: iconoMed(m), k: 9, attr: abre(u), t1: `${M.corta(u.fecha)} · ${u.hora}`, t2: M.cant(u.cant, m.unidad), t3: esc(u.motivo || '') })).join('')}</div>` : ''}
    ${olv.length ? `<h2>Tomas olvidadas</h2><div class="lista">${olv.slice(0, 40).map((o) => tarj({ icono: 'prohibit', k: 11, attr: abre(o), t1: M.corta(o.fecha), t2: M.pl(o.tomas || 1, 'toma', 'tomas'), t3: esc(o.notas || '') })).join('')}</div>` : ''}`;
}

// ---------- documentos ----------
function pintarDocumentos() {
  const usados = Object.keys(M.DOCS).filter((k) => DB.todos('doc').some((d) => d.tipo === k));
  if (E.filtroDoc && !usados.includes(E.filtroDoc)) E.filtroDoc = '';
  $('#p-documentos').innerHTML = `${DB.todos('doc').length ? `<div class="buscar">${ico('magnifying-glass')}<input type="search" id="busca-doc" placeholder="Buscar por título o notas" value="${esc(E.buscaDoc)}" autocomplete="off"></div>
    <div class="chips"><button class="chip${E.filtroDoc ? '' : ' activo'}" data-accion="filtro-doc" data-k="">Todos</button>${usados.map((k) => `<button class="chip${E.filtroDoc === k ? ' activo' : ''}" data-accion="filtro-doc" data-k="${k}">${M.DOCS[k].plural}</button>`).join('')}</div>` : ''}
    <div id="docs"></div><button class="fab" data-accion="nuevo" data-c="doc" aria-label="Añadir documento">${ico('plus')}</button>`;
  pintarListaDocs();
}
function pintarListaDocs() {
  const q = M.normal(E.buscaDoc).trim();
  const l = DB.todos('doc').filter((d) => (!E.filtroDoc || d.tipo === E.filtroDoc) && (!q || M.normal(`${d.titulo} ${d.notas} ${M.DOCS[d.tipo].nombre}`).includes(q))).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  let anio = '', h = '';
  l.forEach((d) => { const y = d.fecha.slice(0, 4); if (y !== anio) { h += `${anio ? '</div>' : ''}<h2>${y}</h2><div class="lista">`; anio = y; } h += tarjDoc(d); });
  $('#docs').innerHTML = l.length ? h + '</div>' : `<p class="vacio">${DB.todos('doc').length ? 'Ningún documento coincide.' : 'Guarda aquí analíticas, espirometrías, recetas y revisiones, en foto o en PDF.'}</p>`;
  Archivos.pintar($('#docs'));
}

// ---------- ficha de una cita o de un documento ----------
function pintarVer() {
  const o = DB.get(E.verId);
  if (!o) return;
  const dato = (a, b) => (b ? `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>` : ''), sec = $('#p-ver');
  if (o.col === 'cita') {
    const t = M.CITAS[o.clase], docs = DB.todos('doc').filter((d) => d.citaId === o.id);
    sec.innerHTML = `<div class="ficha">${cuadro(t.icono, t.k)}<div><b>${t.nombre}</b><span>${M.larga(o.fecha)} de ${o.fecha.slice(0, 4)}${o.hora ? `, ${o.hora}` : ''}</span></div></div>
      <dl class="datos">${dato('Lugar', o.lugar)}${dato('Profesional', o.quien)}${dato('Motivo', o.motivo)}${o.clase === 'urgencias' ? dato('Detalles', [o.porAsma && 'Por el asma', o.cortico && 'Con corticoides sistémicos', o.ingreso && `Ingreso${o.alta ? ` hasta el ${M.corta(o.alta)} (${M.pl(M.dif(o.fecha, o.alta), 'noche', 'noches')})` : ''}`].filter(Boolean).join('\n')) : ''}${dato('Resultado e indicaciones', o.notas)}${o.cal ? dato('Google Calendar', `Evento «🚑 Cita médica · ${t.nombre}»`) : ''}</dl>
      <h2>Documentos</h2>${docs.length ? `<div class="lista">${docs.map((d) => tarjDoc(d)).join('')}</div>` : '<p class="vacio">Ninguno todavía.</p>'}
      <div class="botones"><button class="btn" data-accion="doc-cita" data-id="${esc(o.id)}">${ico('paperclip')}Añadir documento</button></div>`;
  } else {
    const t = M.DOCS[o.tipo], c = o.citaId && DB.get(o.citaId);
    sec.innerHTML = `<div class="ficha">${cuadro(t.icono, t.k)}<div><b>${esc(o.titulo || t.nombre)}</b><span>${t.nombre} · ${M.corta(o.fecha)}</span></div></div>
      ${o.notas ? `<dl class="datos">${dato('Notas', o.notas)}</dl>` : ''}
      ${(o.archivos || []).map((a, i) => `<div class="archivo">${a.mime === 'application/pdf' ? `<div class="pdf">${ico('file-pdf')}<span><b>${esc(a.nombre)}</b><small>PDF · ${Archivos.tam(a.tam || 0)}</small></span></div>` : `<button class="ver-foto" data-accion="zoom" data-i="${i}" aria-label="Ampliar"><img data-img="${esc(a.id)}" data-grande="1" alt="${esc(o.titulo || t.nombre)}"></button>`}
        <div class="botones">${a.mime === 'application/pdf' ? `<button class="btn" data-accion="abrir-archivo" data-i="${i}">${ico('arrow-square-out')}Abrir PDF</button>` : ''}<button class="btn" data-accion="compartir-archivo" data-i="${i}">${ico('share-network')}Compartir</button></div></div>`).join('') || '<p class="vacio">Sin archivos.</p>'}
      ${c ? `<h2>Visita</h2><div class="lista">${tarjCita(c, true)}</div>` : ''}`;
  }
  Archivos.pintar(sec);
}

(self.SALUT_V = self.SALUT_V || {}).vistas = 'v2';
