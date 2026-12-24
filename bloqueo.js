// La meua salut · primer uso (frase y PIN obligatorios) y pantalla de bloqueo (PIN, huella o frase)
// La clave de datos (DEK) solo se abre aquí y vive en memoria, no extraíble.
'use strict';

const Bloqueo = (() => {
  const K = { frase: 'salut-cripto-frase', pin: 'salut-cripto-pin', huella: 'salut-cripto-huella', fallos: 'salut-pin-fallos' };
  const MAX_FALLOS = 5;
  const sobreOk = (s) => !!s && typeof s === 'object' && typeof s.dek === 'string' && /^[A-Za-z0-9+/=]+$/.test(s.dek);
  const leer = (k) => { try { const s = JSON.parse(localStorage.getItem(k)); return sobreOk(s) ? s : null; } catch (e) { return null; } };
  const guardar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const activo = () => !!leer(K.frase);

  let el = null, resolver = null, extra = {};

  function pedir(perdidos) {
    return new Promise((res) => {
      resolver = res; extra = {};
      el = document.createElement('div');
      el.id = 'bloqueo';
      document.body.appendChild(el);
      document.body.classList.add('bloqueada');
      if (!activo()) bienvenida(perdidos);
      else if (leer(K.pin)) modoPin();
      else modoFrase('Escribe tu frase de cifrado para entrar y elegir un PIN.');
    });
  }
  function terminar(dek) {
    localStorage.setItem(K.fallos, '0');
    el.remove(); el = null;
    document.body.classList.remove('bloqueada');
    resolver(Object.assign({ dek }, extra));
  }
  const cabecera = (msg) => `<div class="bl-cab"><img src="icon-192.png" alt=""><h1>La meua salut</h1><p id="bl-msg" role="status">${esc(msg)}</p></div>`;
  const msg = (t, error) => { const m = el && $('#bl-msg', el); if (m) { m.textContent = t; m.classList.toggle('error', !!error); } };
  const temblar = () => { const p = el && $('.bl-puntos', el); if (p) { p.classList.remove('mal'); void p.offsetWidth; p.classList.add('mal'); } };

  function teclado(texto, alCompletar, { huella = false, olvido = false } = {}) {
    let pin = '', ocupado = false;
    el.className = '';
    el.innerHTML = cabecera(texto) + `<div class="bl-puntos">${'<i></i>'.repeat(6)}</div>
      <div class="bl-teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join('')}
        ${huella ? `<button data-h="1" aria-label="Usar huella">${ico('fingerprint-simple')}</button>` : '<span></span>'}<button data-n="0">0</button><button data-b="1" aria-label="Borrar">${ico('backspace')}</button></div>
      ${olvido ? '<button class="btn-texto" data-o="1">¿Olvidaste el PIN?</button>' : ''}`;
    const puntos = () => $$('.bl-puntos i', el).forEach((p, i) => p.classList.toggle('on', i < pin.length));
    el.onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b || ocupado) return;
      if (b.dataset.h) return usarHuella();
      if (b.dataset.o) return modoFrase('Escribe tu frase de cifrado para elegir un PIN nuevo.');
      if (b.dataset.b) { pin = pin.slice(0, -1); return puntos(); }
      if (b.dataset.n === undefined || pin.length >= 6) return;
      pin += b.dataset.n;
      puntos();
      if (pin.length === 6) {
        ocupado = true;
        const p = pin;
        pin = '';
        await alCompletar(p);
        ocupado = false;
        if (el) puntos();
      }
    };
  }

  // ----- desbloquear -----
  async function modoPin() {
    const conHuella = !!leer(K.huella) && await Huella.disponible();
    teclado('Escribe tu PIN', async (pin) => {
      msg('Abriendo…');
      let dek;
      try { dek = await Cripto.abrir(leer(K.pin), pin, false); } catch (e) {
        const f = (Number(localStorage.getItem(K.fallos)) || 0) + 1;
        localStorage.setItem(K.fallos, String(f));
        if (f >= MAX_FALLOS) {
          localStorage.removeItem(K.pin);
          return modoFrase(`Has fallado el PIN ${MAX_FALLOS} veces. Escribe tu frase para elegir uno nuevo.`);
        }
        msg(`PIN incorrecto. ${MAX_FALLOS - f === 1 ? 'Te queda 1 intento' : `Te quedan ${MAX_FALLOS - f} intentos`}.`, true);
        return temblar();
      }
      terminar(dek);
    }, { huella: conHuella, olvido: true });
    if (conHuella) setTimeout(() => { if (el) usarHuella(true); }, 300);
  }
  async function usarHuella(automatico) {
    let dek;
    try { msg('Pon el dedo en el sensor…'); dek = await Huella.abrir(leer(K.huella)); } catch (e) {
      if (!el) return;
      if (e && e.name === 'NotAllowedError') msg(automatico ? 'Escribe tu PIN o toca el icono de la huella.' : 'Huella cancelada. Usa el PIN.');
      else msg('No se pudo usar la huella (quizá borraste la llave). Usa el PIN y vuelve a activarla en Ajustes.', true);
      return;
    }
    if (el) terminar(dek);
  }
  function modoFrase(texto) {
    pedirFrase(texto, leer(K.frase), (dekX) => nuevoPin(dekX, leer(K.frase)), leer(K.pin) && { texto: 'Volver al PIN', fn: modoPin });
  }

  // ----- formularios -----
  function formulario(texto, campos, boton, alEnviar, volver) {
    el.className = 'arriba';
    el.innerHTML = cabecera(texto) + `<form class="bl-form" autocomplete="off">${campos}<button class="btn primario ancho" type="submit">${boton}</button></form>
      ${volver ? `<button class="btn-texto" data-volver="1">${esc(volver.texto)}</button>` : ''}`;
    el.scrollTop = 0;
    let ocupado = false;
    el.onclick = (e) => { if (e.target.closest('[data-volver]') && !ocupado) volver.fn(); };
    $('form', el).onsubmit = async (e) => {
      e.preventDefault();
      if (ocupado) return;
      ocupado = true;
      const d = {};
      $$('[name]', el).forEach((i) => { d[i.name] = i.type === 'checkbox' ? i.checked : i.value; });
      try { await alEnviar(d); } catch (err) { msg(err.message, true); el.scrollTop = 0; }
      ocupado = false;
    };
  }
  const secreto = (name, txt) => `<label class="campo"><span>${txt}</span><input type="password" name="${name}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  function pedirFrase(texto, sobre, alAbrir, volver) {
    formulario(texto, secreto('frase', 'Frase de cifrado'), 'Abrir', async (d) => {
      msg('Abriendo…');
      let dekX;
      try { dekX = await Cripto.abrir(sobre, d.frase, true); } catch (e) { throw new Error('Frase incorrecta.'); }
      await alAbrir(dekX);
    }, volver);
  }
  // Elegir PIN (dos veces) a partir de la DEK extraíble. antes(): lo que hay que hacer justo antes de guardar las llaves
  function nuevoPin(dekX, sobreFrase, antes) {
    let primero = null;
    teclado('Elige un PIN de 6 cifras', async (pin) => {
      if (!primero) { primero = pin; msg('Repite el PIN'); return; }
      if (pin !== primero) { primero = null; msg('No coinciden. Elige el PIN otra vez.', true); temblar(); return; }
      msg('Guardando…');
      const s = await Cripto.sobre(dekX, pin), dek = await Cripto.abrir(s, pin, false);
      if (antes) await antes();
      guardar(K.frase, sobreFrase);
      guardar(K.pin, s);
      terminar(dek);
    });
  }

  // ----- primer uso -----
  function bienvenida(perdidos) {
    el.className = 'arriba';
    el.innerHTML = cabecera(perdidos ? 'El móvil ha borrado los datos de la app. Recupéralos desde Drive o con una copia.' : 'Tus citas, tu medicación, tus síntomas y tus documentos, cifrados.')
      + `<div class="bl-form">
        <button class="opcion" data-b="crear">${ico('shield-check')}<span><b>Empezar de cero</b><small>Eliges una frase de cifrado y un PIN</small></span></button>
        <button class="opcion" data-b="drive">${ico('cloud-arrow-up')}<span><b>Recuperar desde Drive</b><small>Con la URL y la clave del script y tu frase</small></span></button>
        <button class="opcion" data-b="copia">${ico('floppy-disk')}<span><b>Abrir una copia</b><small>El archivo que exportaste y tu frase</small></span></button></div>`;
    el.onclick = (e) => { const b = e.target.closest('[data-b]'); if (b) ({ crear, drive, copia })[b.dataset.b](); };
  }
  const aInicio = { texto: 'Volver', fn: () => { extra = {}; bienvenida(); } };
  const limpiar = async () => { await DB.vaciar(); [K.huella, 'salut-ajustes', 'salut-borrador'].forEach((k) => localStorage.removeItem(k)); };

  function crear() {
    formulario('Primero, tu frase de cifrado', `<p class="nota-fuerte">${ico('warning')}<span>Si olvidas la frase, nadie podrá recuperar tus datos. Guárdala en un gestor de contraseñas o en papel.</span></p>
      ${secreto('f1', 'Frase (16 caracteres o más; mejor, 4 palabras o más)')}${secreto('f2', 'Repite la frase')}
      <label class="marca"><input type="checkbox" name="ok"><span>Entiendo que sin la frase no se pueden recuperar</span></label>`, 'Seguir', async (d) => {
      const e = validaFrase(d.f1, d.f2);
      if (e) throw new Error(e);
      if (!d.ok) throw new Error('Marca la casilla para seguir.');
      msg('Preparando…');
      const dekX = await Cripto.nuevaDek();
      nuevoPin(dekX, await Cripto.sobre(dekX, d.f1), limpiar);
    }, aInicio);
  }
  function drive() {
    formulario('Los datos de tu script', `<label class="campo"><span>URL del script (termina en /exec)</span><input name="url" type="url" autocomplete="off" placeholder="https://script.google.com/…/exec"></label>${secreto('clave', 'Clave del script')}`, 'Seguir', async (d) => {
      const con = { url: d.url.trim(), clave: d.clave.trim() };
      msg('Conectando…');
      const sobre = await Sync.leerCripto(con);
      if (!sobre) throw new Error('Esa hoja todavía no guarda datos. Elige «Empezar de cero» y configúrala en Ajustes.');
      pedirFrase('Ahora, tu frase de cifrado', sobre, async (dekX) => {
        msg('Bajando tus datos…');
        const objs = await Sync.bajar(con, dekX);
        extra = { objs, con };
        nuevoPin(dekX, sobre, limpiar);
      }, aInicio);
    }, aInicio);
  }
  async function copia() {
    const f = await elegirArchivo('.json,application/json');
    if (!f) return;
    let c;
    try { c = JSON.parse(await f.text()); } catch (e) { c = null; }
    if (!c || c.app !== 'salut' || !sobreOk(c.sobre) || typeof c.datos !== 'string') return msg('Ese archivo no es una copia de La meua salut.', true);
    pedirFrase('Escribe la frase de la copia', c.sobre, async (dekX) => {
      const objs = (await Cripto.descifrar(dekX, c.datos, 'copia')).filter(M.valido);
      extra = { objs, archivos: c.archivos || {} };
      nuevoPin(dekX, c.sobre, limpiar);
    }, aInicio);
  }

  return { K, leer, guardar, activo, pedir, sobreOk };
})();

const validaFrase = (a, b) => ((a || '').length < 16 ? 'La frase tiene que tener 16 caracteres o más.' : a !== b ? 'Las dos frases no coinciden.' : '');
const validaPin = (a, b) => (!/^\d{6}$/.test(a || '') ? 'El PIN tiene que tener 6 cifras.' : a !== b ? 'Los dos PIN no coinciden.' : '');

(self.SALUT_V = self.SALUT_V || {}).bloqueo = 'v2';
