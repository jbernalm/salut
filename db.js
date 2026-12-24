// La meua salut · almacenamiento en el móvil (IndexedDB «salut-datos»), siempre cifrado
//   datos    → { id, c }            fichas (medicamentos, citas, recogidas, usos, síntomas, crisis, documentos…)
//   archivos → { id, subida, b, m } bytes cifrados del archivo y de su miniatura
//   cola     → { id, c }            cambios pendientes de enviar a Drive
// En memoria está descifrado solo mientras la app está desbloqueada.
'use strict';

const DB = (() => {
  const NOMBRE = 'salut-datos', STORES = ['datos', 'archivos', 'cola'];
  let db = null, dek = null, oyente = null;
  const memoria = new Map();

  const req = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const fin = (t) => new Promise((ok, ko) => { t.oncomplete = () => ok(); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error || new Error('Transacción cancelada')); });

  async function abrirBase() {
    if (db) return;
    const r = indexedDB.open(NOMBRE, 1);
    r.onupgradeneeded = () => STORES.forEach((s) => r.result.createObjectStore(s, { keyPath: 'id' }));
    db = await req(r);
  }
  const aad = (store, id) => (store === 'datos' ? id : `${store}:${id}`);
  const sellar = async (store, o) => ({ id: o.id, c: await Cripto.cifrar(dek, o, aad(store, o.id)) });
  const abrirSello = (store, r) => Cripto.descifrar(dek, r.c, aad(store, r.id));

  let dañados = 0;
  async function iniciar() {
    await abrirBase();
    const todos = await req(db.transaction('datos').objectStore('datos').getAll());
    memoria.clear(); dañados = 0;
    const abiertos = await Promise.all(todos.map((r) => abrirSello('datos', r).catch(() => null)));
    abiertos.forEach((o) => { if (o && M.valido(o)) memoria.set(o.id, o); else dañados++; });
  }
  const contar = async () => { await abrirBase(); return req(db.transaction('datos').objectStore('datos').count()); };
  // Empieza por letra para que la hoja de Google no lo convierta en un número
  const uid = () => 'x' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => x.toString(16).padStart(2, '0')).join('');

  const todos = (col) => [...memoria.values()].filter((o) => !col || o.col === col);
  const get = (id) => memoria.get(id) || null;

  async function guardar(objs) {
    objs = [].concat(objs);
    const ahora = Date.now(), sd = [], sc = [];
    for (const o of objs) {
      if (!o.creado) o.creado = ahora;
      o.mod = ahora;
      sd.push(await sellar('datos', o));
      sc.push(await sellar('cola', { id: o.id, mod: ahora }));
    }
    const t = db.transaction(['datos', 'cola'], 'readwrite');
    sd.forEach((r) => t.objectStore('datos').put(r));
    sc.forEach((r) => t.objectStore('cola').put(r));
    await fin(t);
    objs.forEach((o) => memoria.set(o.id, o));
    avisar();
  }
  async function borrar(ids) {
    ids = [].concat(ids);
    const sc = [];
    for (const id of ids) sc.push(await sellar('cola', { id, mod: Date.now(), borrar: true }));
    const t = db.transaction(['datos', 'cola'], 'readwrite');
    ids.forEach((id) => t.objectStore('datos').delete(id));
    sc.forEach((r) => t.objectStore('cola').put(r));
    await fin(t);
    ids.forEach((id) => memoria.delete(id));
    avisar();
  }
  async function encolarTodo() {
    const sc = [];
    for (const o of memoria.values()) sc.push(await sellar('cola', { id: o.id, mod: o.mod || Date.now() }));
    const l = await req(db.transaction('archivos').objectStore('archivos').getAll());
    const t = db.transaction(['cola', 'archivos'], 'readwrite');
    sc.forEach((r) => t.objectStore('cola').put(r));
    l.forEach((r) => { r.subida = false; t.objectStore('archivos').put(r); });
    await fin(t);
  }

  // ----- archivos (fotos y PDF) -----
  async function guardarArchivo({ id, bytes, mini = null, subida = false }) {
    const r = { id, subida, b: await Cripto.cifrarBytes(dek, bytes, 'img:' + id), m: mini ? await Cripto.cifrarBytes(dek, mini, 'mini:' + id) : null };
    const t = db.transaction('archivos', 'readwrite');
    t.objectStore('archivos').put(r);
    await fin(t);
  }
  const crudo = async (id) => (await req(db.transaction('archivos').objectStore('archivos').get(id))) || null;
  async function archivo(id, mini) {
    const r = await crudo(id);
    if (!r) return null;
    if (mini) return r.m ? Cripto.descifrarBytes(dek, r.m, 'mini:' + id) : null;
    return Cripto.descifrarBytes(dek, r.b, 'img:' + id);
  }
  const idsArchivos = () => req(db.transaction('archivos').objectStore('archivos').getAllKeys());
  async function sinSubir() {
    const r = [];
    for (const id of await idsArchivos()) { const x = await crudo(id); if (x && !x.subida) r.push(id); }
    return r;
  }
  async function marcarSubida(id) {
    const r = await crudo(id);
    if (!r) return;
    r.subida = true;
    const t = db.transaction('archivos', 'readwrite');
    t.objectStore('archivos').put(r);
    await fin(t);
  }
  const usados = () => new Set(todos('doc').flatMap((d) => (d.archivos || []).map((a) => a.id)));
  // Borra del móvil (y apunta para Drive) los archivos que ya no usa ningún documento
  async function soltarArchivos(ids) {
    const u = usados();
    for (const id of ids) {
      if (u.has(id)) continue;
      const r = await crudo(id);
      if (!r) continue;
      const entrada = r.subida ? await sellar('cola', { id: 'img:' + id, img: id, borrar: true, mod: Date.now() }) : null;
      const t = db.transaction(['archivos', 'cola'], 'readwrite');
      t.objectStore('archivos').delete(id);
      if (entrada) t.objectStore('cola').put(entrada);
      await fin(t);
    }
    avisar();
  }

  // ----- cola -----
  async function cola() {
    const l = await req(db.transaction('cola').objectStore('cola').getAll());
    return (await Promise.all(l.map((x) => abrirSello('cola', x).catch(() => null)))).filter(Boolean);
  }
  async function quitarDeCola(entradas) {
    const actuales = new Map((await cola()).map((e) => [e.id, e]));
    const t = db.transaction('cola', 'readwrite');
    entradas.forEach((e) => { const a = actuales.get(e.id); if (a && a.mod === e.mod) t.objectStore('cola').delete(e.id); });
    await fin(t);
  }
  const contarCola = () => req(db.transaction('cola').objectStore('cola').count());

  async function vaciar() {
    await abrirBase();
    const t = db.transaction(STORES, 'readwrite');
    STORES.forEach((s) => t.objectStore(s).clear());
    await fin(t);
    memoria.clear();
  }
  // Sustituye las fichas por las traídas de Drive o de una copia
  async function reemplazar(objs, conCola) {
    const sd = [], sc = [];
    for (const o of objs) {
      sd.push(await sellar('datos', o));
      if (conCola) sc.push(await sellar('cola', { id: o.id, mod: o.mod || Date.now() }));
    }
    const t = db.transaction(['datos', 'cola'], 'readwrite');
    t.objectStore('datos').clear(); t.objectStore('cola').clear();
    sd.forEach((r) => t.objectStore('datos').put(r));
    sc.forEach((r) => t.objectStore('cola').put(r));
    await fin(t);
    memoria.clear();
    objs.forEach((o) => memoria.set(o.id, o));
  }
  function avisar() { if (oyente) oyente(); }

  return { iniciar, contar, uid, todos, get, guardar, borrar, encolarTodo, guardarArchivo, crudo, archivo, idsArchivos, sinSubir, marcarSubida, usados,
    soltarArchivos, cola, quitarDeCola, contarCola, vaciar, reemplazar, alCambiar: (fn) => { oyente = fn; },
    usarClave: (k) => { dek = k; }, clave: () => dek, get dañados() { return dañados; } };
})();

(self.SALUT_V = self.SALUT_V || {}).db = 'v1';
