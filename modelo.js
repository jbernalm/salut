// La meua salut · fechas, tipos de ficha y cálculos (medicación, síntomas, eventos y resumen anual)
'use strict';

const M = (() => {
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const deIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const hoy = () => iso(new Date());
  const ahora = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const suma = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const dif = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5); // días de a hasta b
  const corta = (s) => (s ? s.split('-').reverse().join('/') : '');
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const larga = (s) => { const d = deIso(s); return `${mayus(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
  const numTxt = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2 });
  const pl = (n, uno, varios) => `${numTxt(n)} ${Number(n) === 1 ? uno : varios}`;
  const normal = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esFecha = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(deIso(s)) === s;

  // Colores de la gama (variables --k0…--k11)
  const color = (n) => `var(--k${Number.isInteger(n) && n >= 0 && n < 18 ? n : 11})`;

  const CITAS = {
    familia: { nombre: 'Médico de familia', icono: 'stethoscope', k: 9 },
    alergologo: { nombre: 'Alergólogo', icono: 'flower', k: 2 },
    dermatologo: { nombre: 'Dermatólogo', icono: 'bandaids', k: 8 },
    dentista: { nombre: 'Dentista', icono: 'tooth', k: 12 },
    urgencias: { nombre: 'Urgencias', icono: 'ambulance', k: 1 }
  };
  const DOCS = {
    analitica: { nombre: 'Analítica', plural: 'Analíticas', icono: 'test-tube', k: 1 },
    espirometria: { nombre: 'Espirometría', plural: 'Espirometrías', icono: 'pulse', k: 4 },
    receta: { nombre: 'Receta', plural: 'Recetas', icono: 'prescription', k: 5 },
    revision: { nombre: 'Revisión', plural: 'Revisiones', icono: 'clipboard-text', k: 0 },
    informe: { nombre: 'Informe', plural: 'Informes', icono: 'file-text', k: 2 },
    otro: { nombre: 'Otro', plural: 'Otros', icono: 'file', k: 11 }
  };
  const RENOVAR = { nombre: 'Renovar recetas', icono: 'prescription', k: 5 };
  const RECOGIDA = { nombre: 'Recogida', icono: 'package', k: 6 };
  const CRISIS = { nombre: 'Crisis asmática', icono: 'lightning', k: 3 };
  const INTENSIDAD = { 1: 'Leve', 2: 'Moderada', 3: 'Fuerte' };
  const MOCOS = { transparente: 'Transparente', blanco: 'Blanco', amarillo: 'Amarillo', verde: 'Verde', marron: 'Marrón', sangre: 'Con sangre' };
  const UNIDADES = { inhalacion: ['inhalación', 'inhalaciones'], comprimido: ['comprimido', 'comprimidos'], capsula: ['cápsula', 'cápsulas'], pulverizacion: ['pulverización', 'pulverizaciones'], sobre: ['sobre', 'sobres'], gota: ['gota', 'gotas'], ml: ['ml', 'ml'], dosis: ['dosis', 'dosis'] };
  const cant = (n, u) => pl(n, ...(UNIDADES[u] || UNIDADES.dosis));

  // Vía inferior (asma) en tonos cálidos y vía superior (rinitis) en tonos fríos
  const VIAS = {
    inf: { nombre: 'Asma', sub: 'vía inferior', k: 1, tonos: [1, 3, 5, 17, 8] },
    sup: { nombre: 'Rinitis', sub: 'vía superior', k: 0, tonos: [0, 7, 4, 10, 12, 13, 14, 15, 16] },
    gen: { nombre: 'Otros', sub: '', k: 11, tonos: [11] }
  };
  const SINTOMAS = [
    { id: 'aire', nombre: 'Falta de aire', via: 'inf', k: 1 }, { id: 'pitos', nombre: 'Pitos (sibilancias)', via: 'inf', k: 3 }, { id: 'tosseca', nombre: 'Tos seca', via: 'inf', k: 5 }, { id: 'tosprod', nombre: 'Tos productiva', via: 'inf', k: 17 }, { id: 'despertares', nombre: 'Despertares por asma', via: 'inf', k: 8 },
    { id: 'congestion', nombre: 'Congestión nasal', via: 'sup', k: 0 }, { id: 'moqueo', nombre: 'Moqueo acuoso', via: 'sup', k: 7 }, { id: 'estornudos', nombre: 'Estornudos en serie', via: 'sup', k: 4 }, { id: 'picor', nombre: 'Picor nasal', via: 'sup', k: 10 },
    { id: 'mocos', nombre: 'Mocos de color', via: 'sup', k: 12 }, { id: 'lagrimeo', nombre: 'Lagrimeo', via: 'sup', k: 13 }, { id: 'oido', nombre: 'Oídos taponados', via: 'sup', k: 14 }, { id: 'olfato', nombre: 'Pérdida de olfato', via: 'sup', k: 15 }, { id: 'cabeza', nombre: 'Dolor de cabeza', via: 'sup', k: 16 },
    { id: 'fiebre', nombre: 'Fiebre', via: 'gen', k: 11 }, { id: 'otro', nombre: 'Otro síntoma', via: 'gen', k: 11 }
  ];
  const MOMENTOS = { despertar: 'Al despertar', dia: 'Durante el día', acostar: 'Al acostarme', noche: 'Durante la noche', h24: '24 horas' };
  const LIMITA = { ejercicio: 'Ejercicio físico', trabajo: 'Trabajo o estudios', tareas: 'Tareas cotidianas' };
  const FRECUENCIA = { mas: 'Más de 4 días por semana', menos: '4 días o menos por semana' };
  const IMPACTO = { sueno: 'Sueño', vida: 'Actividades, ocio o deporte', trabajo: 'Trabajo o estudios', molestos: 'Resultan molestos' };
  const GRUPOS = { mantenimiento: 'Mantenimiento del asma', rescate: 'Rescate del asma', cortico: 'Corticoide sistémico (oral o inyectado)', antihistaminico: 'Antihistamínico', nasal: 'Espray nasal', otro: 'Otro' };
  const sintomas = () => { const c = DB.get('conf-sintomas'); return c && Array.isArray(c.lista) ? c.lista : SINTOMAS; };
  const sintoma = (id) => sintomas().find((s) => s.id === id) || { id, nombre: 'Síntoma borrado', k: 11, via: 'gen' };
  const viasDe = (e) => Object.keys(VIAS).filter((v) => e.sintomas.some((s) => (sintoma(s).via || 'gen') === v));
  const tiene = (e, v) => viasDe(e).includes(v);

  const COLS = ['med', 'cita', 'recogida', 'uso', 'olvido', 'epoca', 'crisis', 'doc', 'conf'];
  function valido(o) {
    if (!o || typeof o !== 'object' || !/^[\w-]{1,64}$/.test(o.id || '') || !COLS.includes(o.col)) return false;
    if (['cita', 'recogida', 'uso', 'olvido', 'crisis', 'doc'].includes(o.col) && !esFecha(o.fecha)) return false;
    if (o.col === 'epoca' && (!esFecha(o.desde) || !Array.isArray(o.sintomas) || (o.hasta && !esFecha(o.hasta)))) return false;
    if (o.col === 'recogida' && !Array.isArray(o.items)) return false;
    if (o.col === 'cita' && (!CITAS[o.clase] || (o.alta && !esFecha(o.alta)))) return false;
    if (o.col === 'doc' && !DOCS[o.tipo]) return false;
    return true;
  }

  // ----- medicación -----
  const med = (id) => DB.get(id);
  const meds = (tipo) => DB.todos('med').filter((m) => !tipo || m.tipo === tipo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const enUso = (m, f = hoy()) => !m.archivado && !(m.tipo === 'continua' && m.hasta && m.hasta < f);
  const alDia = (m) => (Number(m.porToma) || 0) * (Number(m.tomas) || 0);
  const pauta = (m) => (m.tipo === 'continua'
    ? `${cant(m.porToma || 1, m.unidad)}, ${m.tomas == 1 ? 'una vez' : `${numTxt(m.tomas || 1)} veces`} al día${m.pauta ? ` (${m.pauta})` : ''}`
    : `${cant(m.porToma || 1, m.unidad)} cuando hace falta${m.pauta ? ` (${m.pauta})` : ''}`);
  const recogidas = (id) => DB.todos('recogida').filter((r) => r.items.some((i) => i.medId === id)).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));

  // Día en que se acaba lo recogido: se descuenta el consumo diario, con los cambios de pauta y las tomas olvidadas
  function seAcaba(m) {
    if (m.tipo !== 'continua' || !(Number(m.envase) > 0) || !alDia(m)) return null;
    const entradas = new Map();
    recogidas(m.id).filter((r) => r.hecha).forEach((r) => r.items.filter((i) => i.medId === m.id).forEach((i) => entradas.set(r.fecha, (entradas.get(r.fecha) || 0) + (Number(i.envases) || 0) * m.envase)));
    if (!entradas.size) return null;
    const fechas = [...entradas.keys()].sort(), ultima = fechas[fechas.length - 1];
    const olvidos = new Map();
    DB.todos('olvido').filter((o) => o.medId === m.id).forEach((o) => olvidos.set(o.fecha, (olvidos.get(o.fecha) || 0) + (Number(o.tomas) || 1)));
    const ritmo = (f) => {
      if (f >= m.desde) return alDia(m);
      const h = (m.hist || []).find((x) => f >= x.desde && f <= x.hasta);
      return h ? alDia(h) : 0;
    };
    let f = fechas[0], u = 0;
    for (let i = 0; i < 6000; i++, f = suma(f, 1)) {
      u += entradas.get(f) || 0;
      const r = Math.max(0, ritmo(f) - (olvidos.get(f) || 0) * (Number(m.porToma) || 0));
      if (f >= ultima && f >= m.desde && u < r - 1e-9) return f;
      if (f > suma(ultima, 1500)) return null;
      u = Math.max(0, u - r);
    }
    return null;
  }
  // Próxima recogida de un medicamento: la programada a mano o, si no hay, la calculada
  function proxima(m) {
    const prog = recogidas(m.id).filter((r) => !r.hecha).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))[0];
    if (prog) return { fecha: prog.fecha, id: prog.id, acaba: seAcaba(m) };
    if (!enUso(m)) return null;
    const acaba = seAcaba(m);
    if (!acaba || (m.hasta && acaba > m.hasta)) return null;
    const ult = recogidas(m.id).find((r) => r.hecha);
    let fecha = suma(acaba, -App.ajustes.margen);
    if (fecha <= ult.fecha) fecha = suma(ult.fecha, 1);
    return { fecha, acaba, calculada: true };
  }
  const previstas = () => meds('continua').map((m) => ({ m, p: proxima(m) })).filter((x) => x.p && x.p.calculada);

  // ----- plan de medicación: último día para recoger en la farmacia. Se agrupan los que acaban el mismo día -----
  function renovaciones() {
    const g = new Map();
    meds().filter((m) => esFecha(m.plan) && enUso(m)).forEach((m) => { if (!g.has(m.plan)) g.set(m.plan, []); g.get(m.plan).push(m); });
    return [...g].map(([plan, l]) => ({ plan, aviso: suma(plan, -14), meds: l })).sort((a, b) => (a.plan < b.plan ? -1 : 1));
  }

  // ----- síntomas -----
  const finEpoca = (e) => e.hasta || (e.desde > hoy() ? e.desde : hoy());
  const epocasDe = (f) => DB.todos('epoca').filter((e) => e.desde <= f && f <= finEpoca(e)).sort((a, b) => (a.desde < b.desde ? -1 : 1));

  // Todo lo de un día
  function delDia(f) {
    const es = (c) => DB.todos(c).filter((o) => o.fecha === f).sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
    return { citas: es('cita'), recogidas: es('recogida'), previstas: previstas().filter((x) => x.p.fecha === f), renovar: renovaciones().filter((r) => r.aviso === f), crisis: es('crisis'), usos: es('uso'), olvidos: es('olvido'), docs: es('doc'), epocas: epocasDe(f) };
  }

  // ----- eventos de Google Calendar: la lista completa que debería haber desde ahora -----
  function eventos() {
    const l = [], ya = Date.now();
    const t = (f, h) => { const d = deIso(f); const [x, y] = h.split(':').map(Number); d.setHours(x, y, 0, 0); return d.getTime(); };
    // Una notificación a las 7:00 del día anterior
    const aviso = (f, h) => [Math.round((t(f, h) - t(suma(f, -1), '07:00')) / 60000)];
    DB.todos('cita').filter((c) => c.cal && c.clase !== 'urgencias' && c.hora).forEach((c) => l.push({ k: 'c-' + c.id, v: 'cita', esp: c.clase, t: t(c.fecha, c.hora), avisos: aviso(c.fecha, c.hora) }));
    const dias = new Set();
    DB.todos('recogida').filter((r) => r.cal && !r.hecha).forEach((r) => dias.add(r.fecha));
    previstas().filter((x) => x.m.cal).forEach((x) => dias.add(x.p.fecha));
    dias.forEach((f) => l.push({ k: 'r-' + f, v: 'recogida', t: t(f, '10:00'), avisos: aviso(f, '10:00') }));
    // Un único evento por fecha de fin de plan: 14 días antes, a las 9:00, con notificación a las 7:00
    if (App.ajustes.avisarPlan) renovaciones().forEach((r) => l.push({ k: 'p-' + r.plan, v: 'renovar', t: t(r.aviso, '09:00'), avisos: [120] }));
    return l.filter((e) => e.t > ya).sort((x, y) => x.t - y.t).slice(0, 100);
  }

  // ----- rinitis según ARIA -----
  // Persistente: más de 4 días por semana y más de 4 semanas seguidas. Moderada-grave: si afecta al sueño, a la vida diaria,
  // al trabajo o resulta molesta. Las épocas seguidas se cuentan como una sola.
  function rinitisDe() {
    const l = [];
    DB.todos('epoca').filter((e) => tiene(e, 'sup')).sort((a, b) => (a.desde < b.desde ? -1 : 1)).forEach((e) => {
      const fin = finEpoca(e), frec = e.frec === 'menos' ? 'menos' : 'mas';
      const u = l.filter((x) => x.frec === 'mas' && frec === 'mas').pop();
      if (u && e.desde <= suma(u.hasta, 1)) { if (fin > u.hasta) u.hasta = fin; u.ids.push(e.id); u.abierta = u.abierta || !e.hasta; (e.impacto || []).forEach((i) => u.impacto.add(i)); } else l.push({ desde: e.desde, hasta: fin, abierta: !e.hasta, frec, ids: [e.id], impacto: new Set(e.impacto || []) });
    });
    l.forEach((x) => { x.dias = dif(x.desde, x.hasta) + 1; x.persistente = x.frec === 'mas' && x.dias > 28; x.grave = x.impacto.size > 0; x.nombre = `${x.persistente ? 'Persistente' : 'Intermitente'} ${x.grave ? 'moderada-grave' : 'leve'}`; });
    return l;
  }
  const claseRinitis = (e) => (rinitisDe().find((x) => x.ids.includes(e.id)) || {}).nombre || '';

  // ----- corticoides sistémicos: tandas. Dos usos con una semana o más sin tomarlos son tandas distintas -----
  function tandas() {
    const f = new Set(), esC = (m) => m && m.grupo === 'cortico', H = hoy();
    DB.todos('med').filter(esC).forEach((m) => {
      const t = (m.hist || []).concat(m.tipo === 'continua' ? [{ desde: m.desde, hasta: m.hasta }] : []);
      t.forEach((x) => { const b = x.hasta && x.hasta < H ? x.hasta : H; for (let d = x.desde; d <= b; d = suma(d, 1)) f.add(d); });
    });
    DB.todos('uso').filter((u) => esC(med(u.medId))).forEach((u) => f.add(u.fecha));
    DB.todos('crisis').concat(DB.todos('cita')).filter((x) => x.cortico && x.fecha <= H).forEach((x) => f.add(x.fecha));
    const l = [];
    [...f].sort().forEach((d) => { const u = l[l.length - 1]; if (u && dif(u.hasta, d) <= 7) { u.hasta = d; u.dias++; } else l.push({ desde: d, hasta: d, dias: 1 }); });
    return l;
  }

  // ----- resumen de un año o de los últimos 12 meses -----
  function anios() {
    const s = new Set([new Date().getFullYear()]);
    DB.todos().forEach((o) => { const f = o.fecha || (o.col === 'epoca' && o.desde); if (f && f <= hoy()) s.add(Number(f.slice(0, 4))); });
    return [...s].sort((a, b) => b - a);
  }
  // per: un año (número), 'ult3', 'ult6', 'ult' (12 meses) o { a, b } con dos fechas
  function periodo(per) {
    const H = hoy();
    if (typeof per === 'number') return { a: `${per}-01-01`, b: `${per}-12-31`, nombre: String(per) };
    if (typeof per === 'object') return { a: per.a, b: per.b, nombre: `Del ${corta(per.a)} al ${corta(per.b)}` };
    const n = { ult3: 3, ult6: 6 }[per] || 12, d = deIso(H), dia1 = new Date(d.getFullYear(), d.getMonth() - n, 1);
    dia1.setDate(Math.min(d.getDate(), new Date(dia1.getFullYear(), dia1.getMonth() + 1, 0).getDate()) + 1);
    return { a: iso(dia1), b: H, nombre: `Últimos ${n} meses` };
  }
  function resumen(per) {
    const H = hoy(), { a: A, b: B, nombre } = periodo(per), dentro = (f) => f >= A && f <= B;
    const en = (c) => DB.todos(c).filter((o) => dentro(o.fecha)).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
    const citas = en('cita').filter((c) => c.fecha <= H), crisis = en('crisis'), usos = en('uso'), olvidos = en('olvido'), docs = en('doc'), recog = en('recogida').filter((r) => r.hecha);
    const epocas = DB.todos('epoca').filter((e) => e.desde <= B && finEpoca(e) >= A).sort((a, b) => (a.desde < b.desde ? -1 : 1));
    const meses = [], ind = new Map();
    for (let y = Number(A.slice(0, 4)), m = Number(A.slice(5, 7)) - 1; `${y}-${pad(m + 1)}` <= B.slice(0, 7); m === 11 ? (y++, m = 0) : m++) { ind.set(`${y}-${pad(m + 1)}`, meses.length); meses.push({ y, m, inf: new Set(), sup: new Set(), crisis: 0, rescate: 0, usos: {}, citas: 0, urg: 0 }); }
    const mes = (f) => meses[ind.get(f.slice(0, 7))];
    const dias = new Map(), via = { inf: new Set(), sup: new Set(), gen: new Set() }, noche = new Set(), limita = {}, impacto = {}, cuando = { inf: {}, sup: {} }, otros = [];
    let temp = null, despertares = 0;
    const pon = (o, k, f) => (o[k] = o[k] || new Set()).add(f);
    epocas.forEach((e) => {
      const a = e.desde < A ? A : e.desde, b = finEpoca(e) > B ? B : finEpoca(e), vs = viasDe(e);
      const nocturna = vs.includes('inf') && ((e.momento || []).some((k) => k === 'noche' || k === 'h24') || e.sintomas.includes('despertares'));
      for (let f = a; f <= b; f = suma(f, 1)) {
        vs.forEach((v) => { via[v].add(f); if (v !== 'gen') mes(f)[v].add(f); });
        e.sintomas.forEach((s) => { if (!dias.has(s)) dias.set(s, new Set()); dias.get(s).add(f); });
        if (nocturna) noche.add(f);
        ['inf', 'sup'].forEach((v) => { if (vs.includes(v)) (e.momento || []).forEach((k) => pon(cuando[v], k, f)); });
        if (vs.includes('inf')) (e.limita || []).forEach((k) => pon(limita, k, f));
        if (vs.includes('sup')) (e.impacto || []).forEach((k) => pon(impacto, k, f));
      }
      if (e.sintomas.includes('otro') && e.otro) otros.push({ desde: e.desde, hasta: e.hasta, texto: e.otro });
      if (e.sintomas.includes('despertares') && dentro(e.desde)) despertares += Number(e.noches) || 0;
      if (e.sintomas.includes('fiebre') && e.temp && (temp === null || e.temp > temp)) temp = e.temp;
    });
    crisis.forEach((c) => mes(c.fecha).crisis++);
    citas.forEach((c) => { mes(c.fecha).citas++; if (c.clase === 'urgencias') mes(c.fecha).urg++; });
    const usosMed = new Map(), rescate = { usos: 0, cant: 0, dias: new Set() };
    usos.forEach((u) => {
      const m = mes(u.fecha), n = Number(u.cant) || 0, x = usosMed.get(u.medId) || { veces: 0, cant: 0, dias: new Set() };
      m.usos[u.medId] = (m.usos[u.medId] || 0) + 1;
      x.veces++; x.cant += n; x.dias.add(u.fecha); usosMed.set(u.medId, x);
      if ((med(u.medId) || {}).grupo === 'rescate') { m.rescate++; rescate.usos++; rescate.dias.add(u.fecha); }
    });
    const envases = new Map();
    recog.forEach((r) => r.items.forEach((i) => { const x = envases.get(i.medId) || { veces: 0, n: 0 }; x.veces++; x.n += Number(i.envases) || 0; envases.set(i.medId, x); }));
    const tramos = [];
    DB.todos('med').forEach((m) => {
      (m.hist || []).forEach((h) => tramos.push(Object.assign({ m }, h)));
      if (m.tipo === 'continua') tramos.push({ m, desde: m.desde, hasta: m.hasta || '', porToma: m.porToma, tomas: m.tomas, pauta: m.pauta });
    });
    const continuas = tramos.filter((t) => t.desde <= B && (!t.hasta || t.hasta >= A)).sort((a, b) => a.m.nombre.localeCompare(b.m.nombre, 'es') || (a.desde < b.desde ? -1 : 1));
    const urg = citas.filter((c) => c.clase === 'urgencias'), lim = new Set(Object.values(limita).flatMap((s) => [...s]));
    return { per, nombre, a: A, b: B, citas, crisis, usos, olvidos, docs, recog, epocas, meses, temp, envases, usosMed, continuas, impacto, cuando, otros,
      asma: { crisis: crisis.length, urgencias: urg.filter((c) => c.porAsma).length, ingresos: urg.filter((c) => c.porAsma && c.ingreso), tandas: tandas().filter((t) => dentro(t.desde)), dias: via.inf.size, noche: noche.size, despertares, rescate, limita, limDias: lim.size },
      rinitis: { dias: via.sup.size, epocas: rinitisDe().filter((x) => x.desde <= B && x.hasta >= A), sueno: (impacto.sueno || new Set()).size },
      urgencias: urg.length, sintomas: [...dias].map(([id, s]) => ({ id, n: s.size, via: sintoma(id).via || 'gen' })).sort((a, b) => b.n - a.n) };
  }

  return { RENOVAR, renovaciones, pad, iso, deIso, hoy, ahora, suma, dif, corta, larga, MESES, mayus, numTxt, pl, normal, esFecha, color, CITAS, DOCS, RECOGIDA, CRISIS, INTENSIDAD, MOCOS, UNIDADES, cant,
    SINTOMAS, sintomas, sintoma, valido, med, meds, enUso, alDia, pauta, recogidas, seAcaba, proxima, previstas, finEpoca, epocasDe, delDia, eventos, anios, resumen, VIAS, MOMENTOS, LIMITA, FRECUENCIA, IMPACTO, GRUPOS, viasDe, tiene, rinitisDe, claseRinitis, periodo };
})();

(self.SALUT_V = self.SALUT_V || {}).modelo = 'v2';
