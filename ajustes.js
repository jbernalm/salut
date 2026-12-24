// La meua salut · ajustes: seguridad, Drive y Google Calendar, síntomas, copias y borrado
'use strict';

function aplicarTema() {
  const t = App.tema, oscuro = t === 'oscuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  $('meta[name="theme-color"]').content = oscuro ? '#121714' : '#ebdcc8';
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);

function pintarAjustes() {
  const a = App.ajustes, ir = (acc, ic, t) => `<button class="fila-ir" data-accion="${acc}">${ico(ic)}<span>${t}</span>${ico('caret-right')}</button>`;
  $('#p-ajustes').innerHTML = `
    <section class="bloque"><h3>${ico('palette')}Tema</h3><div class="chips varias">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([k, t]) => `<button class="chip${App.tema === k ? ' activo' : ''}" data-accion="tema" data-t="${k}">${t}</button>`).join('')}</div></section>
    <section class="bloque"><h3>${ico('shield-check')}Seguridad</h3><p>Todo está cifrado en este móvil, en la hoja y en Drive. La app se bloquea al abrirla y tras 5 minutos en segundo plano.</p>
      <div id="huella-fila"></div>${ir('cambiar-pin', 'lock-simple', 'Cambiar el PIN')}${ir('cambiar-frase', 'pencil-simple', 'Cambiar la frase de cifrado')}${ir('bloquear', 'lock-simple', 'Bloquear ahora')}<p><b>Si olvidas la frase, no hay forma de recuperar los datos.</b></p></section>
    <section class="bloque"><h3>${ico('cloud-arrow-up')}Copia en Drive</h3>
      <label class="campo"><span>URL del script (termina en /exec)</span><input id="a-url" type="url" value="${esc(a.url)}" placeholder="https://script.google.com/…/exec" autocomplete="off"></label>
      <label class="campo"><span>Clave del script</span><input id="a-clave" type="password" value="${esc(a.clave)}" autocomplete="off"></label>
      <label class="interruptor"><span>Enviar los cambios solo</span><input type="checkbox" role="switch" id="a-auto"${a.auto ? ' checked' : ''}></label>
      <p id="estado-sync"></p><div class="botones"><button class="btn" data-accion="probar">Probar</button><button class="btn primario" data-accion="sync">Enviar ahora</button></div>${ir('ayuda', 'question', 'Cómo preparar la hoja')}</section>
    <section class="bloque"><h3>${ico('bell')}Google Calendar</h3><p>Los eventos se crean desde la hoja: «🚑 Cita médica · especialista», «🚑 Recogida de medicación» y «🚑 Renovar recetas». Google ve esos títulos, pero nada más. El aviso llega a las 7:00 del día anterior.</p>
      <label class="interruptor"><span>Avisar para renovar recetas<small>14 días antes de que acabe el plan de medicación, a las 7:00</small></span><input type="checkbox" role="switch" id="a-plan"${a.avisarPlan ? ' checked' : ''}></label>
      <label class="campo"><span>Recoger antes de que se acabe</span><select id="a-margen">${[0, 2, 3, 5, 7, 10, 15].map((d) => `<option value="${d}"${a.margen === d ? ' selected' : ''}>${d ? M.pl(d, 'día', 'días') + ' antes' : 'El mismo día'}</option>`).join('')}</select></label></section>
    <section class="bloque"><h3>${ico('cloud-sun')}El tiempo</h3><label class="interruptor"><span>Registrar el tiempo con los síntomas<small>Se envían a Open-Meteo la fecha y una ubicación aproximada (1 km), nunca tus síntomas</small></span><input type="checkbox" role="switch" id="a-tiempo"${a.tiempo ? ' checked' : ''}></label>
      ${!a.tiempo ? '' : `<h4>Lugares (el primero es el habitual)</h4>${Tiempo.lugares().map((l, i) => `<div class="paso">${ico('map-pin')}<span><b>${esc(l.n)}</b></span>${i ? `<button class="redondo" data-accion="lugar-habitual" data-i="${i}" aria-label="Hacer habitual ${esc(l.n)}">${ico('arrow-up')}</button>` : ''}<button class="redondo" data-accion="lugar-quitar" data-i="${i}" aria-label="Quitar ${esc(l.n)}">${ico('x')}</button></div>`).join('') || '<p>Ninguno. Guarda el lugar donde vives para poder comparar.</p>'}
      <div class="botones"><button class="btn" data-accion="lugar-aqui">${ico('map-pin')}Estoy aquí</button><button class="btn" data-accion="lugar-buscar">${ico('magnifying-glass')}Buscar</button></div>
      <label class="campo"><span>Apunto todos mis síntomas desde</span><input type="date" id="a-desde" min="${M.suma(M.hoy(), -1095)}" max="${M.hoy()}" value="${esc(a.sinDesde)}"></label><p>Desde ese día, los que no tengan nada apuntado cuentan como días sin síntomas. Si lo dejas vacío, se cuenta desde tu primer apunte.</p>
      <h4>Cuenta como cambio brusco</h4><div class="dos">${[['hum', 'Humedad (puntos)'], ['temp', 'Temperatura (°C)'], ['pres', 'Presión (hPa)'], ['polen', 'Polen (granos/m³)'], ['polvo', 'Polvo (µg/m³)']].map(([k, t]) => `<label class="campo"><span>${t}</span><input data-umbral="${k}" type="text" inputmode="decimal" maxlength="5" value="${String(a.umbral[k]).replace('.', ',')}"></label>`).join('')}</div>
      ${Tiempo.lugares().length && Tiempo.fichas().some((o) => !Tiempo.bien(o.lugar)) ? ir('tiempo-anteriores', 'clock', 'Completar los apuntes anteriores') : ''}
      ${Tiempo.estado.error ? `<p><em class="alerta">${esc(Tiempo.estado.error)}</em></p>` : ''}<p>Datos de <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (CC BY 4.0). Polen y polvo: CAMS, Copernicus.</p>`}</section>
    <section class="bloque">${ir('sintomas', 'wind', 'Lista de síntomas')}${ir('ayuda', 'question', 'Ayuda')}</section>
    <section class="bloque"><h3>${ico('floppy-disk')}Copia de seguridad</h3><p>Un archivo con todo, documentos incluidos, cifrado con tu frase. Se abre en la pantalla de inicio de un móvil nuevo.</p><button class="btn ancho" data-accion="exportar">${ico('upload-simple')}Exportar copia</button></section>
    <section class="bloque"><h3>${ico('hard-drives')}Datos de este móvil</h3><p id="espacio"></p><button class="btn-texto" data-accion="borrar-todo">${ico('trash')}Borrar los datos de este móvil</button></section>
    <p class="version">La meua salut ${App.VERSION}</p>`;
  ['url', 'clave'].forEach((k) => $('#a-' + k).addEventListener('input', (e) => { a[k] = e.target.value.trim(); App.guardarAjustes(); pintarNube(); }));
  $('#a-auto').addEventListener('change', (e) => { a.auto = e.target.checked; App.guardarAjustes(); Sync.programar(500); });
  $('#a-margen').addEventListener('change', (e) => { a.margen = Number(e.target.value); App.guardarAjustes(); Sync.programar(); });
  $('#a-plan').addEventListener('change', (e) => { a.avisarPlan = e.target.checked; App.guardarAjustes(); Sync.programar(); });
  $('#a-tiempo').addEventListener('change', (e) => { a.tiempo = e.target.checked; App.guardarAjustes(); const y = scrollY; pintarAjustes(); scrollTo(0, y); Tiempo.completar(); });
  if ($('#a-desde')) $('#a-desde').addEventListener('change', (e) => { const v = e.target.value; if (v && (!M.esFecha(v) || v > M.hoy())) { e.target.value = a.sinDesde; return aviso('Pon una fecha de hoy o anterior.'); } a.sinDesde = v; App.guardarAjustes(); });
  $$('[data-umbral]').forEach((i) => i.addEventListener('change', () => { const n = num(i.value); if (n > 0 && n <= 1000) { a.umbral[i.dataset.umbral] = n; App.guardarAjustes(); } else { i.value = String(a.umbral[i.dataset.umbral]).replace('.', ','); aviso('Pon un número mayor que cero.'); } }));
  pintarHuella(); pintarNube(); pintarEspacio();
}
async function pintarEspacio() {
  const n = DB.todos().filter((o) => o.col !== 'conf').length, na = (await DB.idsArchivos()).length;
  let t = `${M.pl(n, 'ficha', 'fichas')} y ${M.pl(na, 'archivo', 'archivos')}.`;
  try { const s = await navigator.storage.estimate(); t += ` Todas tus apps ocupan ${Archivos.tam(s.usage)}.`; } catch (e) { /* sin API */ }
  if (DB.dañados) t += ` Hay ${M.pl(DB.dañados, 'ficha dañada', 'fichas dañadas')} que no se pueden abrir.`;
  if ($('#espacio')) $('#espacio').textContent = t;
}
async function pintarHuella() {
  if (!(await Huella.disponible())) return;
  const c = $('#huella-fila');
  if (c) c.innerHTML = `<label class="interruptor">${ico('fingerprint-simple')}<span>Desbloquear con huella</span><input type="checkbox" role="switch" id="a-huella"${Bloqueo.leer(Bloqueo.K.huella) ? ' checked' : ''}></label>`;
}
async function pintarNube() {
  if (!App.listo) return;
  const n = await DB.contarCola(), conf = Sync.configurado(), b = $('#b-nube'), err = Sync.estado.error || Sync.estado.errorCal, a = App.ajustes;
  b.classList.toggle('error', conf && !!err);
  b.classList.toggle('girando', Sync.enCurso);
  b.innerHTML = ico(!conf ? 'cloud-slash' : err ? 'cloud-x' : n || Sync.enCurso ? 'cloud-arrow-up' : 'cloud-check') + (conf && n ? `<span>${n}</span>` : '');
  const el = $('#estado-sync');
  if (!el) return;
  const d = new Date(a.ultimaSync), p = [];
  if (!conf) p.push('Sin configurar: los datos solo están en este móvil y no se crean eventos.');
  else {
    if (Sync.enCurso) p.push('Enviando…');
    else if (a.ultimaSync) p.push(`Último envío: ${M.corta(M.iso(d))} a las ${M.pad(d.getHours())}:${M.pad(d.getMinutes())}.`);
    p.push(n ? `${M.pl(n, 'cambio', 'cambios')} sin enviar.` : 'Todo enviado.');
    if (Sync.estado.error) p.push(`<em class="alerta">${esc(Sync.estado.error)}</em>`);
    if (Sync.estado.errorCal) p.push(`<em class="alerta">Google Calendar: ${esc(Sync.estado.errorCal)}</em>`);
  }
  el.innerHTML = p.join(' ');
}

// ---------- seguridad ----------
const secreto = (name, t, pin) => `<label class="campo"><span>${t}</span><input type="password" name="${name}" ${pin ? 'inputmode="numeric" maxlength="6"' : 'autocapitalize="off" spellcheck="false"'} autocomplete="off"></label>`;
const siNo = (si) => `<div class="modal-botones"><button class="btn" data-r="no">Cancelar</button><button class="btn primario" data-r="si">${si}</button></div>`;

async function cambiarPin() {
  const r = await modal(`<h3>Cambiar el PIN</h3>${secreto('actual', 'PIN actual', 1)}${secreto('pin', 'PIN nuevo', 1)}${secreto('pin2', 'Repite el PIN nuevo', 1)}${siNo('Cambiar')}`);
  if (r.v !== 'si') return;
  const e = validaPin(r.datos.pin, r.datos.pin2);
  if (e) return aviso(e, 4500);
  aviso('Comprobando…', 20000);
  let k;
  try { k = await Cripto.abrir(Bloqueo.leer(Bloqueo.K.pin), r.datos.actual, true); } catch (x) { return aviso('El PIN actual no es correcto.', 4000); }
  Bloqueo.guardar(Bloqueo.K.pin, await Cripto.sobre(k, r.datos.pin));
  aviso('PIN cambiado');
}
async function cambiarFrase() {
  const r = await modal(`<h3>Cambiar la frase</h3><p>Las copias que ya hayas exportado se seguirán abriendo con la frase antigua.</p>${secreto('actual', 'Frase actual')}${secreto('f', 'Frase nueva (16 caracteres o más)')}${secreto('f2', 'Repite la frase nueva')}${siNo('Cambiar')}`);
  if (r.v !== 'si') return;
  const e = validaFrase(r.datos.f, r.datos.f2);
  if (e) return aviso(e, 4500);
  aviso('Comprobando…', 20000);
  let k;
  try { k = await Cripto.abrir(Bloqueo.leer(Bloqueo.K.frase), r.datos.actual, true); } catch (x) { return aviso('La frase actual no es correcta.', 4000); }
  const s = await Cripto.sobre(k, r.datos.f);
  // Si la hoja ya se usa, el sobre nuevo tiene que llegar a ella antes de cambiar nada aquí
  if (App.ajustes.criptoUrl) {
    try { if (!Sync.configurado()) throw new Error('falta la URL o la clave'); await Sync.guardarCripto(s, true); } catch (x) { return aviso('Hace falta conexión con la hoja para cambiar la frase: ' + x.message, 6000); }
  }
  Bloqueo.guardar(Bloqueo.K.frase, s);
  aviso('Frase cambiada');
}
async function cambiarHuella(activar) {
  if (!activar) { localStorage.removeItem(Bloqueo.K.huella); aviso('Huella desactivada'); return pintarHuella(); }
  const r = await modal(`<h3>Desbloquear con huella</h3><p>El PIN sigue sirviendo y la frase sigue siendo la llave maestra.</p>${secreto('pin', 'Tu PIN', 1)}${siNo('Seguir')}`);
  try {
    if (r.v === 'si') {
      let k;
      try { k = await Cripto.abrir(Bloqueo.leer(Bloqueo.K.pin), r.datos.pin, true); } catch (e) { throw new Error('PIN incorrecto.'); }
      try { Bloqueo.guardar(Bloqueo.K.huella, await Huella.registrar(k)); } catch (e) { throw new Error(e.message === 'sin-prf' ? 'Tu móvil o tu gestor de contraseñas no permite usar la huella en esta app.' : e.name === 'NotAllowedError' ? 'Cancelado.' : 'No se pudo activar la huella.'); }
      aviso('Huella activada');
    }
  } catch (e) { aviso(e.message, 5000); }
  pintarHuella();
}

// ---------- Drive, copias y borrado ----------
async function probar() {
  if (!Sync.configurado()) return aviso('Pon la URL y la clave del script.');
  if (App.ajustes.clave.length < 16) return aviso('La clave tiene que tener 16 caracteres o más, igual que en el script.', 5000);
  aviso('Conectando…', 30000);
  try { const r = await Sync.probar(); aviso(`Conectado con la hoja «${r.hoja}» y con Google Calendar`, 4000); Sync.programar(300); } catch (e) { aviso(e.message, 7000); }
}
async function exportar() {
  aviso('Preparando la copia…', 60000);
  const archivos = {};
  for (const id of DB.usados()) { const r = await DB.crudo(id); if (r) archivos[id] = Cripto.b64(r.b); }
  const c = { app: 'salut', v: 1, fecha: M.hoy(), sobre: Bloqueo.leer(Bloqueo.K.frase), datos: await Cripto.cifrar(DB.clave(), DB.todos(), 'copia'), archivos };
  Archivos.bajar(new Blob([JSON.stringify(c)], { type: 'application/json' }), `La meua salut ${M.corta(M.hoy()).replace(/\//g, '-')}.json`);
  aviso('Copia cifrada guardada en Descargas', 3000);
}
async function borrarTodo() {
  const n = await DB.contarCola(), sin = !Sync.configurado() || n;
  if (!(await confirmar('¿Borrar los datos de este móvil?', `Se borran las fichas, los documentos, el PIN y las llaves de cifrado de este móvil.${sin ? ' <b>Hay datos que no están en Drive y se perderán.</b>' : ' Lo que hay en Drive no se toca y podrás recuperarlo con tu frase.'}`, 'Borrar'))) return;
  App.listo = false;
  await DB.vaciar();
  Object.keys(localStorage).filter((k) => k.startsWith('salut-')).forEach((k) => localStorage.removeItem(k));
  await caches.delete('salut-testigo');
  location.reload();
}

// ---------- lista de síntomas ----------
function pintarSintomas() {
  $('#p-sintomas').innerHTML = `<p class="nota">Los ocultos no salen al apuntar, pero se conserva su historial.</p><div class="lista">${M.sintomas().map((s, i, l) => `<div class="tarjeta fila-sint"><button class="punto" data-accion="sint-color" data-i="${i}" style="--c:${M.color(s.k)}" aria-label="Cambiar el color de ${esc(s.nombre)}"></button><button class="nombre" data-accion="sint-nombre" data-i="${i}">${esc(s.nombre)}<small>${M.VIAS[s.via || 'gen'].nombre}${s.oculto ? ' · oculto' : ''}</small></button>
    <button class="redondo" data-accion="sint-subir" data-i="${i}" aria-label="Subir"${i ? '' : ' disabled'}>${ico('arrow-up')}</button><button class="redondo" data-accion="sint-bajar" data-i="${i}" aria-label="Bajar"${i < l.length - 1 ? '' : ' disabled'}>${ico('arrow-down')}</button></div>`).join('')}</div><button class="fab" data-accion="sint-nuevo" aria-label="Añadir síntoma">${ico('plus')}</button>`;
}
async function accionSintoma(a, i) {
  const l = clonar(M.sintomas()), s = l[i];
  if (a === 'subir') [l[i - 1], l[i]] = [l[i], l[i - 1]];
  else if (a === 'bajar') [l[i + 1], l[i]] = [l[i], l[i + 1]];
  else if (a === 'color') { const t = M.VIAS[s.via || 'gen'].tonos; s.k = t[(t.indexOf(s.k) + 1) % t.length]; }
  else {
    const en = s && DB.todos('epoca').some((e) => e.sintomas.includes(s.id));
    const r = await modal(`<h3>${s ? 'Síntoma' : 'Nuevo síntoma'}</h3><label class="campo"><span>Nombre</span><input name="nombre" maxlength="40" value="${esc(s ? s.nombre : '')}" autocomplete="off"></label><label class="campo"><span>Grupo</span><select name="via">${Object.entries(M.VIAS).map(([v, t]) => `<option value="${v}"${((s && s.via) || 'gen') === v ? ' selected' : ''}>${t.nombre}${t.sub ? ` (${t.sub})` : ''}</option>`).join('')}</select></label>
      ${s ? `<label class="interruptor"><span>Ocultar al apuntar</span><input type="checkbox" role="switch" name="oculto"${s.oculto ? ' checked' : ''}></label>` : ''}${s && !en ? `<button class="btn-texto" data-r="borrar">${ico('trash')}Borrar</button>` : ''}${siNo('Guardar')}`);
    if (r.v === 'borrar') l.splice(i, 1);
    else if (r.v === 'si') {
      const nombre = r.datos.nombre.trim();
      if (!nombre) return aviso('Escribe un nombre.');
      if (l.some((x, j) => j !== i && M.normal(x.nombre) === M.normal(nombre))) return aviso('Ese síntoma ya está en la lista.');
      const via = M.VIAS[r.datos.via] ? r.datos.via : 'gen', t = M.VIAS[via].tonos, k = t[l.filter((x) => x.via === via).length % t.length];
      if (s) { if (s.via !== via) { s.via = via; s.k = k; } s.nombre = nombre; s.oculto = r.datos.oculto; } else l.push({ id: 's' + DB.uid(), nombre, via, k });
    } else return;
  }
  await DB.guardar({ id: 'conf-sintomas', col: 'conf', lista: l, creado: (DB.get('conf-sintomas') || {}).creado });
  pintarSintomas();
}

(self.SALUT_V = self.SALUT_V || {}).ajustes = 'v3';
