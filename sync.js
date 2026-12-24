// La meua salut · copia cifrada en Drive (hoja de Google + Apps Script) y eventos de Google Calendar
// El móvil manda: los cambios van del móvil a la hoja. «Restaurar» trae todo de vuelta.
'use strict';

const Sync = (() => {
  const LOTE = 40, K_FRASE = 'salut-cripto-frase';
  let version = 0, enCurso = false, repetir = false, oyente = null, temporizador = null;
  const estado = { error: null, errorCal: null };
  const aj = () => App.ajustes;
  const configurado = () => !!(aj().url && aj().clave);
  const avisar = () => { if (oyente) oyente(); };

  async function llamar(cuerpo, ms = 180000, con = aj()) {
    if (!/^https:\/\/script\.google\.com\/[\w\-./]+\/exec$/.test(con.url || '')) throw new Error('La URL tiene que ser la del script de Google (https://script.google.com/…/exec).');
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);
    let j;
    try {
      let r;
      try { r = await fetch(con.url, { method: 'POST', body: JSON.stringify(Object.assign({ clave: con.clave || '' }, cuerpo)), signal: ctrl.signal, redirect: 'follow' }); }
      catch (e) { throw new Error(navigator.onLine ? 'No se pudo conectar con el script. Revisa la URL y que el acceso sea «Cualquier usuario».' : 'Sin conexión'); }
      try { j = await r.json(); } catch (e) { throw new Error('El script no ha respondido bien. Revisa que la URL termine en /exec.'); }
    } finally { clearTimeout(t); }
    if (con === aj()) version = Number(j.script) || 1;
    if (!j.ok) throw new Error(j.error || 'Error del script');
    return j;
  }
  const leerCripto = async (con) => {
    const s = (await llamar({ accion: 'leerCripto' }, 40000, con)).sobre;
    if (!s) return null;
    if (typeof s.sal !== 'string' || typeof s.dek !== 'string' || !(s.iter >= 100000 && s.iter <= 5000000)) throw new Error('El cifrado de la hoja está dañado.');
    return s;
  };
  const guardarCripto = (sobre, cambiarFrase) => llamar({ accion: 'guardarCripto', sobre, cambiarFrase: !!cambiarFrase }, 40000);

  // La primera vez que se usa una hoja: sube el sobre de la frase y vuelve a enviar todo
  async function asegurarHoja() {
    if (aj().criptoUrl === aj().url) return;
    const mio = JSON.parse(localStorage.getItem(K_FRASE)), suyo = await leerCripto();
    if (!suyo) await guardarCripto(mio);
    else if (suyo.dek !== mio.dek || suyo.sal !== mio.sal) throw new Error('Esa hoja ya guarda datos con otra frase de cifrado. Usa una hoja nueva.');
    await DB.encolarTodo();
    aj().criptoUrl = aj().url; aj().eventosEnviados = '';
    await App.guardarAjustes();
  }

  async function enviarEventos() {
    const lista = M.eventos(), firma = JSON.stringify(lista);
    if (firma === (aj().eventosEnviados || '[]')) return;
    if (!version) await llamar({ accion: 'leerCripto' }, 40000);
    if (version < 2) throw new Error('cambia el Codigo.gs de la hoja por el de la v2 y publica una versión nueva de la implementación.');
    await llamar({ accion: 'eventos', lista }, 90000);
    aj().eventosEnviados = firma;
    await App.guardarAjustes();
  }

  async function ahora({ manual = false } = {}) {
    if (enCurso) { repetir = true; return; }
    if (!configurado()) { if (manual) aviso('Primero pon la URL y la clave del script en Ajustes.'); return; }
    if (!navigator.onLine) { estado.error = 'Sin conexión'; avisar(); if (manual) aviso('Sin conexión. Se enviará al volver internet.'); return; }
    enCurso = true; repetir = false; estado.error = estado.errorCal = null; avisar();
    try {
      await asegurarHoja();
      const usados = DB.usados();
      for (const id of (await DB.sinSubir()).filter((x) => usados.has(x))) {
        await llamar({ accion: 'subirArchivo', id, datos: Cripto.b64((await DB.crudo(id)).b) });
        await DB.marcarSubida(id);
      }
      const cola = await DB.cola();
      for (let i = 0; i < cola.length; i += LOTE) {
        const lote = cola.slice(i, i + LOTE), cambios = [];
        for (const e of lote) {
          const o = !e.img && !e.borrar && DB.get(e.id);
          cambios.push(e.img ? { archivo: e.img, borrar: true } : o ? { id: o.id, tipo: 'c', c: await Cripto.cifrar(DB.clave(), o, o.id) } : { id: e.id, borrar: true });
        }
        await llamar({ accion: 'guardar', cambios });
        await DB.quitarDeCola(lote);
      }
      try { await enviarEventos(); } catch (e) { estado.errorCal = e.message; }
      aj().ultimaSync = Date.now();
      await App.guardarAjustes();
      if (manual) aviso(estado.errorCal ? 'Datos guardados, pero Google Calendar ha fallado: ' + estado.errorCal : 'Todo guardado en Drive', estado.errorCal ? 6000 : 2500);
    } catch (e) {
      estado.error = e.message;
      if (manual) aviso(e.message, 6000);
    } finally {
      enCurso = false; avisar();
      if (repetir && !estado.error) programar(500);
    }
  }

  // Fichas de la hoja, ya descifradas. No toca nada del móvil.
  async function bajar(con, dek) {
    const j = await llamar({ accion: 'bajar' }, 180000, con), objs = [];
    for (const f of j.filas) {
      let o;
      try { o = await Cripto.descifrar(dek, f.c, f.id); } catch (e) { throw new Error('Hay datos de la hoja que no se pueden abrir con tu frase. No se ha cambiado nada en el móvil.'); }
      if (o.id === f.id && M.valido(o)) objs.push(o);
    }
    return objs;
  }
  async function bajarArchivos(objs, progreso) {
    const tengo = new Set(await DB.idsArchivos());
    const faltan = objs.filter((o) => o.col === 'doc').flatMap((d) => d.archivos || []).filter((a) => /^[\w-]{1,64}$/.test(a.id) && !tengo.has(a.id));
    let fallos = 0, n = 0;
    for (const a of faltan) {
      progreso(++n, faltan.length);
      try {
        const r = await llamar({ accion: 'bajarArchivo', id: a.id });
        await Archivos.recuperar(a, await Cripto.descifrarBytes(DB.clave(), Cripto.deb64(r.datos), 'img:' + a.id), true);
      } catch (e) { fallos++; }
    }
    return { total: faltan.length, fallos };
  }

  function programar(ms = 4000) {
    if (!aj().auto || !configurado()) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => ahora(), ms);
  }
  window.addEventListener('online', () => { if (App.listo) { estado.error = null; programar(1000); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && App.listo && aj().auto && configurado()) { clearTimeout(temporizador); ahora(); } });

  return { ahora, llamar, leerCripto, guardarCripto, bajar, bajarArchivos, programar, configurado, probar: (con) => llamar({ accion: 'probar' }, 40000, con),
    alCambiar: (fn) => { oyente = fn; }, get enCurso() { return enCurso; }, estado };
})();

(self.SALUT_V = self.SALUT_V || {}).sync = 'v2';
