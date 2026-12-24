// La meua salut · núcleo: utilidades, navegación, acciones y arranque
'use strict';

// Las utilidades son funciones para que los demás archivos, que se cargan antes, puedan usarlas
const clonar = (o) => JSON.parse(JSON.stringify(o));
const AJ = 'salut-ajustes', TEMA = 'salut-tema', BORR = 'salut-borrador';
let colaAjustes = Promise.resolve();
const App = {
  VERSION: 'v3', listo: false, tema: 'auto',
  ajustes: { url: '', clave: '', auto: true, ultimaSync: 0, criptoUrl: '', eventosEnviados: '', margen: 5, fuera: [], avisarPlan: true, tiempo: true, sinDesde: '', umbral: { hum: 20, temp: 6, pres: 8, polen: 20, polvo: 50 } },
  guardarAjustes() {
    const d = clonar(this.ajustes);
    colaAjustes = colaAjustes.then(async () => { if (DB.clave()) localStorage.setItem(AJ, await Cripto.cifrar(DB.clave(), d, AJ)); }).catch((e) => aviso('No se pudieron guardar los ajustes: ' + e.message, 6000));
    return colaAjustes;
  }
};
async function cargarAjustes() {
  let a = {};
  try { a = await Cripto.descifrar(DB.clave(), localStorage.getItem(AJ), AJ); } catch (e) { a = {}; }
  const d = App.ajustes;
  ['url', 'clave', 'criptoUrl', 'eventosEnviados'].forEach((k) => { if (typeof a[k] === 'string') d[k] = a[k]; });
  if (typeof a.auto === 'boolean') d.auto = a.auto;
  if (Number.isFinite(a.ultimaSync)) d.ultimaSync = a.ultimaSync;
  if (Number.isInteger(a.margen) && a.margen >= 0 && a.margen <= 60) d.margen = a.margen;
  if (Array.isArray(a.fuera)) d.fuera = a.fuera.filter((k) => Object.keys(SECCIONES).includes(k));
  ['avisarPlan', 'tiempo'].forEach((k) => { if (typeof a[k] === 'boolean') d[k] = a[k]; });
  if (M.esFecha(a.sinDesde) && a.sinDesde <= M.hoy()) d.sinDesde = a.sinDesde;
  Object.keys(d.umbral).forEach((k) => { const n = a.umbral && a.umbral[k]; if (Number.isFinite(n) && n > 0 && n <= 1000) d.umbral[k] = n; });
}

const E = { mes: null, dia: M.hoy(), medId: null, verId: null, edit: null, original: '', nuevo: false, subidos: [], filtroDoc: '', buscaDoc: '', anio: new Date().getFullYear(), serie: 'inf', capa: 'todo', desde: '', hasta: '' };

// ---------- avisos y diálogos ----------
let tAviso = null;
function aviso(texto, ms = 3000, boton = null) {
  const a = $('#aviso');
  a.textContent = texto;
  if (boton) { const b = document.createElement('button'); b.textContent = boton.texto; b.onclick = () => { a.classList.remove('ver'); boton.fn(); }; a.appendChild(b); }
  a.classList.add('ver');
  clearTimeout(tAviso);
  tAviso = setTimeout(() => a.classList.remove('ver'), ms);
}
let modalActual = null;
function modal(html) {
  return new Promise((res) => {
    const caja = $('#modal .modal-caja');
    caja.innerHTML = html; caja.scrollTop = 0;
    $('#modal').hidden = false;
    modalActual = { res, caja, resultado: null };
    history.pushState({ modal: 1 }, '');
  });
}
function cerrarModal(v) {
  if (!modalActual || modalActual.resultado) return;
  const datos = {};
  $$('[name]', modalActual.caja).forEach((i) => { datos[i.name] = i.type === 'checkbox' ? i.checked : i.value; });
  modalActual.resultado = { v, datos };
  history.back();
}
const confirmar = (t, texto, si) => modal(`<h3>${t}</h3><p>${texto}</p><div class="modal-botones"><button class="btn" data-r="no">Cancelar</button><button class="btn primario" data-r="si">${si}</button></div>`).then((r) => r.v === 'si');

// ---------- navegación ----------
const PANT = {
  calendario: { titulo: () => 'La meua salut', pintar: pintarCalendario },
  medicacion: { titulo: () => 'Medicación', pintar: pintarMedicacion },
  documentos: { titulo: () => 'Documentos', pintar: pintarDocumentos },
  informes: { titulo: () => 'Informes', pintar: pintarInformes },
  ajustes: { titulo: () => 'Ajustes', pintar: pintarAjustes },
  sintomas: { titulo: () => 'Síntomas', pintar: pintarSintomas },
  med: { titulo: () => 'Medicamento', pintar: pintarMed, editar: () => E.medId },
  ver: { titulo: () => { const o = DB.get(E.verId); return o && o.col === 'cita' ? 'Visita' : 'Documento'; }, pintar: pintarVer, editar: () => E.verId },
  editor: { titulo: () => (E.edit ? TITULO[E.edit.col][E.nuevo ? 0 : 1] : ''), pintar: pintarEditor },
  ayuda: { titulo: () => 'Ayuda', pintar: () => {} }
};
let pila = ['calendario'], saltarGuarda = false, extraAtras = 0;

function mostrar() {
  const p = pila[pila.length - 1], def = PANT[p];
  $$('.pantalla').forEach((s) => { s.hidden = s.id !== 'p-' + p; });
  document.body.classList.toggle('sin-nav', pila.length > 1);
  document.body.classList.toggle('en-editor', p === 'editor');
  $('#b-atras').hidden = pila.length < 2;
  $('#b-ajustes').hidden = pila.length > 1;
  $('#b-nube').hidden = pila.length > 1 && p !== 'ajustes';
  $('#b-editar').hidden = !def.editar;
  $$('#nav button').forEach((b) => { const on = b.dataset.tab === pila[0]; b.classList.toggle('activo', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  def.pintar();
  $('#titulo').textContent = def.titulo();
}
function irA(p) { pila.push(p); history.pushState({ n: pila.length }, ''); mostrar(); window.scrollTo(0, 0); }
function irTab(t) { if (pila.length > 1) return; pila = [t]; mostrar(); window.scrollTo(0, 0); }
const salir = () => { saltarGuarda = true; history.back(); };
const volverDos = () => { extraAtras = 1; salir(); };

const hayCambios = () => !!E.edit && JSON.stringify(E.edit) !== E.original;
async function descartarEdicion() {
  const s = E.subidos;
  E.edit = null; E.subidos = []; borrarBorrador();
  if (s.length) await DB.soltarArchivos(s);
}
window.addEventListener('popstate', async () => {
  if (modalActual) {
    const { res, resultado } = modalActual;
    modalActual = null;
    $('#modal').hidden = true;
    return res(resultado || { v: null, datos: {} });
  }
  if ($('#visor')) return cerrarVisor();
  if (pila[pila.length - 1] === 'editor' && !saltarGuarda && hayCambios()) {
    history.pushState({ n: pila.length }, '');
    const r = await modal(`<h3>¿Guardar los cambios?</h3><div class="modal-botones"><button class="btn" data-r="descartar">Descartar</button><button class="btn primario" data-r="guardar">Guardar</button></div>`);
    if (r.v === 'descartar' || (r.v === 'guardar' && (await guardarEdicion()))) salir();
    return;
  }
  saltarGuarda = false;
  if (pila.length > 1) {
    if (pila.pop() === 'editor') { if (E.edit) descartarEdicion(); $('#p-editor').innerHTML = ''; }
    if (extraAtras) { extraAtras--; return salir(); }
    mostrar();
  }
});

// ---------- borrador: si la app se bloquea o se cierra a medio editar ----------
const borrarBorrador = () => localStorage.removeItem(BORR);
async function guardarBorrador() {
  if (!DB.clave() || !hayCambios()) return;
  localStorage.setItem(BORR, await Cripto.cifrar(DB.clave(), { edit: E.edit, nuevo: E.nuevo, subidos: E.subidos }, BORR));
}
async function recuperarBorrador() {
  let b = null;
  try { b = await Cripto.descifrar(DB.clave(), localStorage.getItem(BORR), BORR); } catch (e) { /* no hay */ }
  if (b && b.edit && FORM[b.edit.col] && (b.nuevo || DB.get(b.edit.id))) {
    const r = await modal(`<h3>Tienes un cambio sin guardar</h3><p>${esc(TITULO[b.edit.col][b.nuevo ? 0 : 1])}, de la última vez que abriste la app.</p><div class="modal-botones"><button class="btn" data-r="no">Descartar</button><button class="btn primario" data-r="si">Seguir editando</button></div>`);
    if (r.v === 'si') { E.edit = b.edit; E.nuevo = b.nuevo; E.subidos = b.subidos || []; E.original = ''; irA('editor'); return; }
  }
  borrarBorrador();
  // Archivos que no pertenecen a ningún documento (de una edición descartada)
  const u = DB.usados(), sobran = (await DB.idsArchivos()).filter((id) => !u.has(id));
  if (sobran.length) await DB.soltarArchivos(sobran);
}

// ---------- visor de fotos ----------
async function abrirVisor(id) {
  const u = await Archivos.url(id);
  if (!u) return aviso('Esa foto no está en este móvil.');
  const v = document.createElement('div');
  v.id = 'visor';
  v.innerHTML = `<button class="cerrar" aria-label="Cerrar">${ico('x')}</button><div class="lienzo"><img src="${u}" alt="Documento"></div><p>Toca la foto para ampliar</p>`;
  document.body.appendChild(v);
  history.pushState({ visor: 1 }, '');
  const l = $('.lienzo', v), im = $('img', v);
  v.addEventListener('click', (e) => {
    if (e.target !== im) return history.back();
    const r = im.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, g = v.classList.toggle('grande');
    if (g) { l.scrollLeft = x * im.offsetWidth - l.clientWidth / 2; l.scrollTop = y * im.offsetHeight - l.clientHeight / 2; }
  });
}
const cerrarVisor = () => { const v = $('#visor'); if (v) v.remove(); };

function elegirArchivo(accept, { camara = false, varios = false } = {}) {
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.multiple = varios;
    if (camara) i.setAttribute('capture', 'environment');
    i.hidden = true; document.body.appendChild(i);
    const fin = (v) => { i.remove(); res(v); };
    i.onchange = () => fin(varios ? [...i.files] : i.files[0] || null);
    i.oncancel = () => fin(varios ? [] : null);
    i.click();
  });
}

// ---------- acciones ----------
async function apuntarUso(id, dia) {
  const m = M.med(id);
  if (!m) return;
  const u = { id: DB.uid(), col: 'uso', medId: id, fecha: dia, hora: M.ahora(), cant: m.porToma || 1, motivo: '' };
  await DB.guardar(u);
  mostrar();
  aviso(`${m.nombre}: ${M.cant(u.cant, m.unidad)}, ${dia === M.hoy() ? '' : M.corta(dia) + ' '}${u.hora}`, 6000, { texto: 'Deshacer', fn: async () => { await DB.borrar(u.id); mostrar(); } });
}
async function anadir() {
  const b = (k, ic, t, c, d) => `<button data-r="${k}">${cuadro(ic, c, d)}${t}</button>`;
  const r = await modal(`<h3>${M.larga(E.dia)}</h3><div class="rejilla">${b('epoca', 'wind', 'Síntomas', 0, 1)}${b('crisis', 'lightning', 'Crisis', 3)}${b('uso', 'inhalador', 'Uso puntual', 9)}${b('familia', 'stethoscope', 'Médico de familia', 9)}${b('alergologo', 'flower', 'Alergólogo', 2)}${b('dermatologo', 'bandaids', 'Dermatólogo', 8)}${b('dentista', 'tooth', 'Dentista', 12)}${b('urgencias', 'ambulance', 'Urgencias', 1)}${b('recogida', 'package', 'Recogida', 6)}${b('doc', 'files', 'Documento', 4)}${b('olvido', 'prohibit', 'Toma olvidada', 11)}</div>`);
  if (r.v) nuevaFicha(M.CITAS[r.v] ? 'cita' : r.v, { clase: r.v });
}
const archivoVer = (el) => DB.get(E.verId).archivos[Number(el.dataset.i)];

const ACC = {
  mes(el) { const d = new Date(E.mes.y, E.mes.m + Number(el.dataset.d), 1); E.mes = { y: d.getFullYear(), m: d.getMonth() }; pintarCalendario(); },
  'mes-hoy'() { E.dia = M.hoy(); E.mes = null; pintarCalendario(); },
  anadir, nuevo: (el) => nuevaFicha(el.dataset.c),
  'uso-rapido': (el) => apuntarUso(el.dataset.id, E.dia > M.hoy() ? M.hoy() : E.dia),
  'uso-hoy': (el) => apuntarUso(el.dataset.id, M.hoy()),
  'ver-med'(el) { if (!M.med(el.dataset.id)) return; E.medId = el.dataset.id; irA('med'); },
  recoger: (el) => nuevaFicha('recogida', { medId: el.dataset.id, fecha: M.hoy() }),
  olvido(el) { E.dia = M.hoy(); nuevaFicha('olvido', { medId: el.dataset.id }); },
  async hecha(el) { const r = clonar(DB.get(el.dataset.id)); r.hecha = true; r.cal = false; r.fecha = r.fecha > M.hoy() || r.fecha < M.hoy() ? M.hoy() : r.fecha; await DB.guardar(r); mostrar(); aviso('Recogida apuntada hoy', 2500); },
  async 'cerrar-epoca'(el) { const e = clonar(DB.get(el.dataset.id)); e.hasta = E.dia >= e.desde && E.dia <= M.hoy() && pila[0] === 'calendario' ? E.dia : M.hoy(); await DB.guardar(e); mostrar(); aviso(`Terminó el ${M.corta(e.hasta)}`, 2500); },
  capa(el) { E.capa = el.dataset.k; pintarCalendario(); },
  'filtro-doc'(el) { E.filtroDoc = el.dataset.k; pintarDocumentos(); },
  'doc-cita'(el) { const c = DB.get(el.dataset.id); nuevaFicha('doc', { citaId: c.id, fecha: c.fecha > M.hoy() ? M.hoy() : c.fecha, tipo: c.clase === 'alergologo' ? 'espirometria' : 'informe' }); },
  'editar-ficha'() { editar(DB.get(PANT[pila[pila.length - 1]].editar()), false); },
  zoom: (el) => abrirVisor(archivoVer(el).id),
  async 'abrir-archivo'(el) { const a = archivoVer(el); try { Archivos.bajar(await Archivos.blobDe(a), a.nombre); aviso('Descargado. Ábrelo desde la notificación o en Descargas.', 4500); } catch (e) { aviso(e.message); } },
  async 'compartir-archivo'(el) { const a = archivoVer(el); try { await Archivos.compartir(await Archivos.blobDe(a), a.nombre); } catch (e) { aviso(e.message); } },
  async camara() { const f = await elegirArchivo('image/*', { camara: true }); if (f) anadirArchivos([f]); },
  async 'elegir-archivo'() { const f = await elegirArchivo('image/*,application/pdf', { varios: true }); if (f.length) anadirArchivos(f); },
  async guardar(el) { el.disabled = true; try { if (await guardarEdicion()) salir(); } finally { el.disabled = false; } },
  async cancelar() { await descartarEdicion(); salir(); },
  'borrar-ficha': borrarFicha,
  seccion(el) {
    const l = App.ajustes.fuera, k = el.dataset.k;
    App.ajustes.fuera = l.includes(k) ? l.filter((x) => x !== k) : l.concat(k);
    App.guardarAjustes(); E.verContenido = true; const y = scrollY; pintarInformes(); scrollTo(0, y);
  },
  serie(el) { E.serie = el.dataset.k; pintarInformes(); }, pdf: exportarPdf,
  ajustes: () => irA('ajustes'), ayuda: () => irA('ayuda'), sintomas: () => irA('sintomas'),
  tema(el) { App.tema = el.dataset.t; localStorage.setItem(TEMA, App.tema); aplicarTema(); pintarAjustes(); },
  'cambiar-pin': cambiarPin, 'cambiar-frase': cambiarFrase, bloquear: () => location.reload(), probar, exportar, 'borrar-todo': borrarTodo,
  sync: () => Sync.ahora({ manual: true }),
  nube() { if (Sync.configurado()) return Sync.ahora({ manual: true }); if (pila.length === 1) irA('ajustes'); aviso('Para guardar en Drive, pon la URL y la clave del script.'); },
  async renovar(el) {
    const r = M.renovaciones().find((x) => x.plan === el.dataset.plan);
    if (!r) return;
    const d = await modal(`<h3>Recetas renovadas</h3><p>El plan ${r.plan < M.hoy() ? 'acabó' : 'acaba'} el ${M.corta(r.plan)}. Marca las que hayas renovado y pon la fecha nueva.</p>${r.meds.map((m) => `<label class="marca"><input type="checkbox" name="${esc(m.id)}" checked><span>${esc(m.nombre)}</span></label>`).join('')}<label class="campo"><span>Nuevo fin del plan</span><input type="date" name="plan" min="${M.suma(M.hoy(), 1)}"></label>${siNo('Guardar')}`);
    if (d.v !== 'si') return;
    if (!M.esFecha(d.datos.plan) || d.datos.plan <= M.hoy()) return aviso('Pon una fecha futura para el fin del plan.', 4000);
    const l = r.meds.filter((m) => d.datos[m.id]).map((m) => Object.assign(clonar(m), { plan: d.datos.plan }));
    if (!l.length) return aviso('No has marcado ningún medicamento.');
    await DB.guardar(l); mostrar(); aviso(`Plan renovado hasta el ${M.corta(d.datos.plan)}`, 3000);
  },
  async 'lugar-buscar'() { if (await buscarLugar()) { pintarAjustes(); Tiempo.completar(); } },
  async 'lugar-aqui'() {
    aviso('Buscando tu ubicación…', 20000);
    let l;
    try { l = await Tiempo.ubicar(); } catch (e) { return aviso(e.message, 5000); }
    $('#aviso').classList.remove('ver');
    const r = await modal(`<h3>Guardar este lugar</h3><label class="campo"><span>Nombre</span><input name="n" maxlength="40" placeholder="Casa" autocomplete="off"></label>${siNo('Guardar')}`);
    if (r.v !== 'si') return;
    await Tiempo.guardarLugares(Tiempo.lugares().filter((x) => !Tiempo.mismo(x, l)).concat({ n: r.datos.n.trim() || 'Casa', lat: l.lat, lon: l.lon })); pintarAjustes();
  },
  async 'lugar-habitual'(el) { const l = Tiempo.lugares(), x = l.splice(Number(el.dataset.i), 1); await Tiempo.guardarLugares(x.concat(l)); pintarAjustes(); },
  async 'lugar-quitar'(el) { const l = Tiempo.lugares(); l.splice(Number(el.dataset.i), 1); await Tiempo.guardarLugares(l); pintarAjustes(); },
  async 'tiempo-anteriores'() {
    const h = Tiempo.lugares()[0], l = Tiempo.fichas().filter((o) => !Tiempo.bien(o.lugar));
    if (!h || !(await confirmar('¿Completar los apuntes anteriores?', `Se buscará el tiempo de ${M.pl(l.length, 'apunte', 'apuntes')} como si hubieras estado en «${esc(h.n)}». Luego puedes cambiar el lugar en cada uno.`, 'Completar'))) return;
    await DB.guardar(l.map((o) => Object.assign(clonar(o), { lugar: { n: h.n, lat: h.lat, lon: h.lon } })));
    aviso('Buscando el tiempo…', 30000); await Tiempo.completar(); aviso(Tiempo.estado.error || 'Apuntes completados', 4000); pintarAjustes();
  },
  'sint-nuevo': () => accionSintoma('nuevo', -1), 'sint-nombre': (el) => accionSintoma('nombre', Number(el.dataset.i)), 'sint-color': (el) => accionSintoma('color', Number(el.dataset.i)),
  'sint-subir': (el) => accionSintoma('subir', Number(el.dataset.i)), 'sint-bajar': (el) => accionSintoma('bajar', Number(el.dataset.i))
};
document.addEventListener('click', (e) => {
  const q = (s) => e.target.closest(s);
  if (modalActual) {
    const r = q('[data-r]');
    if (r && $('#modal').contains(r)) return cerrarModal(r.dataset.r);
    if (e.target.id === 'modal') cerrarModal(null);
    return;
  }
  if (!App.listo) return;
  let b;
  if ((b = q('[data-tab]'))) return irTab(b.dataset.tab);
  if ((b = q('[data-accion]'))) { if (!b.disabled) Promise.resolve(ACC[b.dataset.accion](b)).catch((x) => aviso('Algo ha fallado: ' + x.message, 6000)); return; }
  if ((b = q('[data-abrir]'))) {
    const o = DB.get(b.dataset.abrir);
    if (!o) return;
    if (o.col === 'cita' || o.col === 'doc') { E.verId = o.id; if (pila[pila.length - 1] === 'ver') { mostrar(); window.scrollTo(0, 0); } else irA('ver'); } else editar(o, false);
    return;
  }
  if ((b = q('[data-dia]'))) { E.dia = b.dataset.dia; $$('#cal .celda').forEach((c) => c.classList.toggle('sel', c.dataset.dia === E.dia)); pintarDia(); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'busca-doc') { E.buscaDoc = e.target.value; pintarListaDocs(); } });
document.addEventListener('change', (e) => {
  if (e.target.id === 'anio') { elegirPeriodo(e.target.value); }
  if (e.target.id === 'per-desde' || e.target.id === 'per-hasta') cambiarFechas();
  if (e.target.id === 'a-huella') cambiarHuella(e.target.checked);
});
$('#b-atras').addEventListener('click', () => history.back());

// Deslizar el calendario para cambiar de mes
let toque = null;
$('#p-calendario').addEventListener('touchstart', (e) => { toque = e.target.closest('#cal') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
$('#p-calendario').addEventListener('touchend', (e) => {
  if (!toque) return;
  const dx = e.changedTouches[0].clientX - toque[0], dy = e.changedTouches[0].clientY - toque[1];
  toque = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) ACC.mes({ dataset: { d: dx < 0 ? 1 : -1 } });
}, { passive: true });

// ---------- bloqueo a los 5 minutos y cambio de día ----------
let ocultaDesde = 0;
document.addEventListener('visibilitychange', () => {
  if (!App.listo) return;
  if (document.hidden) { ocultaDesde = Date.now(); E.hoyVisto = M.hoy(); testigo(); guardarBorrador(); return; }
  if (ocultaDesde && Date.now() - ocultaDesde > 5 * 60000) { guardarBorrador().finally(() => location.reload()); return; }
  ocultaDesde = 0;
  if (E.hoyVisto && E.hoyVisto !== M.hoy() && !E.edit) { E.dia = M.hoy(); E.mes = null; mostrar(); }
});

// Testigo: solo cuántas fichas había. Si el navegador borra los datos, la pantalla de inicio lo explica.
async function testigo() { try { await (await caches.open('salut-testigo')).put('./__testigo__', new Response(String(DB.todos().length))); } catch (e) { /* sin caché */ } }
async function leerTestigo() { try { const r = await (await caches.open('salut-testigo')).match('./__testigo__'); return r ? Number(await r.text()) || 0 : 0; } catch (e) { return 0; } }

// ---------- arranque ----------
async function iniciar() {
  const t = localStorage.getItem(TEMA);
  App.tema = ['auto', 'claro', 'oscuro'].includes(t) ? t : 'auto';
  aplicarTema();
  const V = self.SALUT_V || {}, mal = ['iconos', 'cripto', 'db', 'modelo', 'archivos', 'sync', 'bloqueo', 'vistas', 'editores', 'informe', 'ajustes', 'tiempo'].filter((k) => V[k] !== App.VERSION);
  if (mal.length) return fatal(`La app está a medio actualizar (${mal.join(', ')}). No se ha tocado ningún dato. Comprueba que subiste todos los archivos y vuelve a abrirla con conexión.`);
  let r;
  try {
    r = await Bloqueo.pedir(!Bloqueo.activo() && (await leerTestigo()) > 0);
    DB.usarClave(r.dek);
    await DB.iniciar();
  } catch (e) { return fatal('No se pudo abrir el almacenamiento del móvil. Cierra la app y vuelve a abrirla.'); }
  await cargarAjustes();
  if (r.objs) await recuperar(r);
  DB.alCambiar(() => { pintarNube(); Sync.programar(); testigo(); });
  Sync.alCambiar(pintarNube);
  history.replaceState({ n: 1 }, '');
  App.listo = true;
  mostrar(); pintarNube(); testigo();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  Sync.programar(1500);
  setTimeout(Tiempo.completar, 2500);
  await recuperarBorrador();
}
function fatal(t) { const p = document.createElement('p'); p.className = 'fatal'; p.textContent = t; document.body.replaceChildren(p); }
// Datos traídos de Drive (con: conexión) o de una copia (archivos en el propio archivo)
async function recuperar({ objs, con, archivos }) {
  await DB.reemplazar(objs, !con);
  if (con) { Object.assign(App.ajustes, con, { criptoUrl: con.url }); await App.guardarAjustes(); }
  let fallos = 0;
  if (con) ({ fallos } = await Sync.bajarArchivos(objs, (i, n) => aviso(`Bajando documentos: ${i} de ${n}…`, 60000)));
  else for (const a of objs.filter((o) => o.col === 'doc').flatMap((d) => d.archivos || [])) {
    try { await Archivos.recuperar(a, await Cripto.descifrarBytes(DB.clave(), Cripto.deb64(archivos[a.id]), 'img:' + a.id), false); } catch (e) { fallos++; }
  }
  aviso(`Recuperado: ${M.pl(objs.filter((o) => o.col !== 'conf').length, 'ficha', 'fichas')}.${fallos ? ` ${M.pl(fallos, 'archivo no se pudo traer', 'archivos no se pudieron traer')}.` : ''}`, 5000);
}

if ('serviceWorker' in navigator) {
  const habia = !!navigator.serviceWorker.controller;
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !recargando) { recargando = true; guardarBorrador().finally(() => location.reload()); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
}
iniciar();
