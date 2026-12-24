// La meua salut · el tiempo de los días de síntomas (Open-Meteo): registro, cambios bruscos y comparación
// Solo se envían la fecha y una ubicación redondeada a dos decimales (1 km aproximadamente).
'use strict';

const Tiempo = (() => {
  const VARS = 'temperature_2m,relative_humidity_2m,pressure_msl,cloud_cover,precipitation,wind_speed_10m';
  const POLEN = { olivo: ['olive_pollen', 'Olivo'], gram: ['grass_pollen', 'Gramíneas'], abedul: ['birch_pollen', 'Abedul'], aliso: ['alder_pollen', 'Aliso'], artem: ['mugwort_pollen', 'Artemisa'], ambr: ['ragweed_pollen', 'Ambrosía'] };
  const CIELO = { sol: ['Sol', 'sun'], nubes: ['Sol y nubes', 'cloud-sun'], nublado: ['Nublado', 'cloud'], lluvia: ['Lluvia', 'cloud-rain'] };
  const FACTORES = { lluvia: 'De sol a lluvia', hum: 'Cambio de humedad', temp: 'Cambio de temperatura', pres: 'Cambio de presión', polen: 'Polen alto', polvo: 'Polvo en suspensión' };
  const CL = 'salut-clima', DIAS_ANTES = 3, POCOS = 10;
  const estado = { error: '' };
  const r1 = (n) => Math.round(n * 10) / 10;
  const activo = () => App.ajustes.tiempo;
  const bien = (l) => !!l && Number.isFinite(l.lat) && Number.isFinite(l.lon) && Math.abs(l.lat) <= 90 && Math.abs(l.lon) <= 180;
  const redondo = (l) => ({ n: String(l.n || 'Mi ubicación').slice(0, 80), lat: Math.round(l.lat * 100) / 100, lon: Math.round(l.lon * 100) / 100 });
  const ini = (o) => (o.col === 'epoca' ? o.desde : o.fecha);

  // ----- lugares -----
  const lugares = () => { const c = DB.get('conf-lugares'); return c && Array.isArray(c.lista) ? c.lista.filter(bien) : []; };
  const guardarLugares = (lista) => DB.guardar({ id: 'conf-lugares', col: 'conf', lista: lista.slice(0, 20), creado: (DB.get('conf-lugares') || {}).creado });
  const mismo = (a, b) => bien(a) && bien(b) && a.lat === b.lat && a.lon === b.lon;
  const km = (a, b) => { const g = Math.PI / 180, x = (b.lon - a.lon) * g * Math.cos(((a.lat + b.lat) / 2) * g), y = (b.lat - a.lat) * g; return Math.sqrt(x * x + y * y) * 6371; };
  function ubicar() {
    return new Promise((ok, ko) => {
      if (!navigator.geolocation) return ko(new Error('Este móvil no da la ubicación.'));
      navigator.geolocation.getCurrentPosition((p) => {
        const l = redondo({ lat: p.coords.latitude, lon: p.coords.longitude }), cerca = lugares().map((x) => [km(x, l), x]).sort((a, b) => a[0] - b[0])[0];
        ok(Object.assign(l, cerca && cerca[0] < 15 ? { n: cerca[1].n } : {}, { gps: true }));
      }, (e) => ko(new Error(e.code === 1 ? 'No has dado permiso para la ubicación.' : 'No se pudo obtener la ubicación.')), { timeout: 20000, maximumAge: 600000 });
    });
  }

  // ----- Open-Meteo -----
  async function json(url) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
    let r, j;
    try { r = await fetch(url, { signal: c.signal, credentials: 'omit' }); j = await r.json(); } catch (e) { throw new Error(navigator.onLine ? 'No se pudo conectar con Open-Meteo.' : 'Sin conexión.'); } finally { clearTimeout(t); }
    if (!r.ok || j.error) throw new Error(/limit/i.test(j.reason || '') ? 'Open-Meteo ha llegado a su límite de consultas. Se volverá a intentar.' : 'Open-Meteo no ha dado los datos.');
    return j;
  }
  const buscar = async (txt) => ((await json(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(txt)}&count=8&language=es`)).results || []).map((x) => Object.assign(redondo({ n: x.name, lat: x.latitude, lon: x.longitude }), { sub: [x.admin2, x.admin1, x.country].filter((s, i, l) => s && l.indexOf(s) === i).join(', ') })).filter(bien);
  // Agrupa por días una respuesta por horas
  function porDias(j) {
    const m = new Map(), h = j && j.hourly;
    if (!h || !Array.isArray(h.time)) return m;
    h.time.forEach((t, i) => {
      const f = String(t).slice(0, 10);
      if (!M.esFecha(f)) return;
      if (!m.has(f)) m.set(f, {});
      Object.keys(h).forEach((k) => { if (k !== 'time' && Array.isArray(h[k]) && Number.isFinite(h[k][i])) (m.get(f)[k] = m.get(f)[k] || []).push(h[k][i]); });
    });
    return m;
  }
  const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  async function traer(l, a, b) {
    const donde = `latitude=${l.lat}&longitude=${l.lon}&timezone=auto`, corte = M.suma(M.hoy(), -8), dias = [], tramos = [];
    if (a <= corte) tramos.push(['https://archive-api.open-meteo.com/v1/archive', a, b < corte ? b : corte]);
    if (b > corte) tramos.push(['https://api.open-meteo.com/v1/forecast', a > corte ? a : M.suma(corte, 1), b]);
    for (const [u, x, y] of tramos) {
      for (const [f, d] of porDias(await json(`${u}?${donde}&hourly=${VARS}&start_date=${x}&end_date=${y}`))) {
        if (!d.temperature_2m || !d.relative_humidity_2m) continue;
        dias.push({ f, tm: r1(media(d.temperature_2m)), tx: r1(Math.max(...d.temperature_2m)), tn: r1(Math.min(...d.temperature_2m)), hu: Math.round(media(d.relative_humidity_2m)), pr: d.pressure_msl ? r1(media(d.pressure_msl)) : null, nu: d.cloud_cover ? Math.round(media(d.cloud_cover)) : null, ll: d.precipitation ? r1(d.precipitation.reduce((p, q) => p + q, 0)) : null, vi: d.wind_speed_10m ? Math.round(Math.max(...d.wind_speed_10m)) : null });
      }
    }
    // El polen y el polvo son un extra: si fallan, se guarda el resto
    try {
      const m = porDias(await json(`https://air-quality-api.open-meteo.com/v1/air-quality?${donde}&hourly=dust,${Object.values(POLEN).map((p) => p[0]).join(',')}&start_date=${a}&end_date=${b}`));
      dias.forEach((d) => {
        const x = m.get(d.f);
        if (!x) return;
        if (x.dust) d.po = Math.round(media(x.dust));
        Object.entries(POLEN).forEach(([k, [v]]) => { if (x[v]) (d.pl = d.pl || {})[k] = r1(Math.max(...x[v])); });
      });
    } catch (e) { /* sin polen */ }
    return dias.sort((x, y) => (x.f < y.f ? -1 : 1));
  }

  // ----- qué ha cambiado -----
  const cielo = (d) => (d.ll >= 1 ? 'lluvia' : d.nu === null ? 'nubes' : d.nu >= 70 ? 'nublado' : d.nu >= 30 ? 'nubes' : 'sol');
  const polenMax = (d) => (d.pl ? Object.entries(d.pl).sort((a, b) => b[1] - a[1])[0] : null);
  // dias: Map fecha → día. Compara el día f con los tres anteriores
  function cambios(dias, f) {
    const hoy = dias.get(f), antes = [3, 2, 1].map((n) => dias.get(M.suma(f, -n))).filter(Boolean), u = App.ajustes.umbral;
    if (!hoy || antes.length < DIAS_ANTES) return null;
    const l = [], todos = [...antes, hoy];
    if (todos.some((a, i) => cielo(a) === 'sol' && todos.slice(i + 1).some((b) => b.ll >= 1))) l.push({ k: 'lluvia', txt: 'De sol a lluvia' });
    const salto = (k, c, min, txt, uni) => {
      const d = antes.filter((a) => a[c] !== null && hoy[c] !== null).map((a) => hoy[c] - a[c]).sort((a, b) => Math.abs(b) - Math.abs(a))[0];
      if (d !== undefined && Math.abs(d) >= min) l.push({ k, txt: `${txt} ${d > 0 ? '+' : '−'}${M.numTxt(Math.round(Math.abs(d)))} ${uni}` });
    };
    salto('hum', 'hu', u.hum, 'Humedad', 'puntos'); salto('temp', 'tm', u.temp, 'Temperatura', '°C'); salto('pres', 'pr', u.pres, 'Presión', 'hPa');
    const p = todos.map(polenMax).filter(Boolean).sort((a, b) => b[1] - a[1])[0];
    if (p && p[1] >= u.polen) l.push({ k: 'polen', txt: `Polen de ${POLEN[p[0]][1].toLowerCase()}: ${M.numTxt(p[1])} granos/m³` });
    const po = Math.max(...todos.map((d) => d.po || 0));
    if (po >= u.polvo) l.push({ k: 'polvo', txt: `Polvo: ${po} µg/m³` });
    return l;
  }
  const mapa = (l) => new Map((l || []).map((d) => [d.f, d]));
  const deFicha = (o) => (o.tiempo && Array.isArray(o.tiempo.dias) ? cambios(mapa(o.tiempo.dias), ini(o)) : null);

  // ----- completar las fichas con lugar y sin datos (también al volver la conexión) -----
  const falta = (o) => bien(o.lugar) && (!o.tiempo || o.tiempo.f !== ini(o) || !mismo(o.tiempo.l, o.lugar) || (o.tiempo.prov && o.tiempo.f < M.hoy()));
  const fichas = () => DB.todos('epoca').concat(DB.todos('crisis'));
  const pendientes = () => (activo() ? fichas().filter(falta) : []);
  let enCurso = false;
  async function completar() {
    if (enCurso || !App.listo || !navigator.onLine) return;
    enCurso = true; estado.error = '';
    let n = 0;
    try {
      for (const { id } of pendientes()) {
        const o = DB.get(id);
        if (!o || (E.edit && E.edit.id === id)) continue;
        const f = ini(o), l = o.lugar, dias = await traer(l, M.suma(f, -DIAS_ANTES), f), ya = DB.get(id);
        // Mientras se esperaba, la ficha puede haber cambiado
        if (!ya || (E.edit && E.edit.id === id) || ini(ya) !== f || !mismo(ya.lugar, l) || !dias.length) continue;
        await DB.guardar(Object.assign(clonar(ya), { tiempo: { f, l: { lat: l.lat, lon: l.lon }, dias, prov: f >= M.hoy() || dias.length <= DIAS_ANTES } }));
        n++;
      }
    } catch (e) { estado.error = e.message; }
    enCurso = false;
    if (n && !E.edit && !modalActual) { const y = scrollY; mostrar(); scrollTo(0, y); }
  }
  window.addEventListener('online', () => setTimeout(completar, 2000));

  // ----- histórico del lugar habitual, para comparar con los días sin síntomas (solo en el móvil, cifrado) -----
  // Desde qué día se da por hecho que un día sin apuntes es un día sin síntomas: el que diga el usuario o su primer apunte
  const desdeSin = () => App.ajustes.sinDesde || fichas().map(ini).sort()[0] || '';
  let clima = null, cargando = false;
  async function cargarClima() {
    const l = lugares()[0], fs = fichas();
    if (!activo() || !l || !fs.length || cargando) return false;
    const H = M.hoy(), tope = M.suma(H, -1), prim = desdeSin(), a = [M.suma(prim, -DIAS_ANTES), M.suma(H, -1095)].sort()[1];
    const habia = !!clima; // si se acaba de leer del móvil, hay que volver a pintar
    if (!clima) { try { clima = await Cripto.descifrar(DB.clave(), localStorage.getItem(CL), CL); } catch (e) { clima = null; } }
    if (clima && (!Array.isArray(clima.dias) || !mismo(clima.l, l))) clima = null;
    if (clima && clima.a <= a && clima.b >= tope) return !habia;
    const leido = !habia && !!clima;
    if (a > tope) return leido;
    if (!navigator.onLine) { estado.error = 'Sin conexión.'; return leido; }
    cargando = true; estado.error = '';
    try {
      // Si ya hay historial, solo se piden los días que faltan (y se repasan los últimos, que eran provisionales)
      const sigue = clima && clima.a <= a, desde = sigue ? M.suma(clima.b, -3) : a, nuevos = await traer(l, desde, tope);
      clima = { l: { lat: l.lat, lon: l.lon }, a: sigue ? clima.a : a, b: tope, dias: (sigue ? clima.dias.filter((d) => d.f < desde) : []).concat(nuevos) };
      localStorage.setItem(CL, await Cripto.cifrar(DB.clave(), clima, CL));
      return true;
    } catch (e) { estado.error = e.message; return leido; } finally { cargando = false; }
  }
  // Porcentaje de comienzos de síntomas y de días sin síntomas en que se dio cada factor
  function analisis(a, b) {
    const H = M.hoy(), fin = b > H ? H : b, casos = { inf: new Map(), sup: new Map() }, conSint = new Set();
    fichas().forEach((o) => {
      const f = ini(o);
      for (let d = f; d <= (o.col === 'epoca' ? M.finEpoca(o) : f); d = M.suma(d, 1)) conSint.add(d);
      if (f < a || f > fin) return;
      const c = deFicha(o);
      if (c) (o.col === 'crisis' ? ['inf'] : M.viasDe(o)).forEach((v) => { if (casos[v]) casos[v].set(f, c); });
    });
    const resto = [];
    if (clima && mismo(clima.l, lugares()[0])) {
      const m = mapa(clima.dias);
      for (const f of m.keys()) if (f >= a && f <= fin && f >= desdeSin() && !conSint.has(f)) { const c = cambios(m, f); if (c) resto.push(c); }
    }
    const pct = (l, k) => (l.length ? Math.round((l.filter((c) => c.some((x) => x.k === k)).length / l.length) * 100) : null);
    const inf = [...casos.inf.values()], sup = [...casos.sup.values()];
    return { inf: inf.length, sup: sup.length, resto: resto.length, pocos: Math.max(inf.length, sup.length) < POCOS || resto.length < 30, filas: Object.entries(FACTORES).map(([k, n]) => ({ k, n, inf: pct(inf, k), sup: pct(sup, k), resto: pct(resto, k) })) };
  }

  // Por qué no hay todavía días sin síntomas con los que comparar
  function sinDias() {
    if (!lugares().length) return 'Guarda tu lugar habitual en Ajustes para comparar con los días sin síntomas.';
    if (cargando) return 'Descargando el tiempo de los días sin síntomas…';
    const abierta = DB.todos('epoca').filter((e) => !e.hasta).sort((x, y) => (x.desde < y.desde ? -1 : 1))[0], ayer = M.suma(M.hoy(), -1);
    if ((!clima || !mismo(clima.l, lugares()[0]) || clima.b < ayer) && desdeSin() <= ayer && estado.error) return `No se ha podido descargar el tiempo de los días sin síntomas: ${estado.error} Se volverá a intentar al entrar en Informes.`;
    return `Aún no hay días sin síntomas para comparar. Se suman solos, al día siguiente.${abierta ? ` Tu época del ${M.corta(abierta.desde)} sigue abierta: cuando se te pase, pulsa «Terminó» en el calendario.` : ' En Ajustes puedes indicar desde qué día apuntas todos tus síntomas.'}`;
  }

  // ----- pintar -----
  function tabla(o) {
    const l = o.tiempo && o.tiempo.dias;
    if (!Array.isArray(l) || !l.length) return '';
    const c = deFicha(o) || [], n = (v, s = '') => (Number.isFinite(v) ? M.numTxt(v) + s : '–');
    const fila = (t, fn) => `<tr><th scope="row">${t}</th>${l.map((d) => `<td>${fn(d)}</td>`).join('')}</tr>`;
    return `<div class="tarjeta clima"><table><thead><tr><th></th>${l.map((d) => `<th scope="col">${d.f === ini(o) ? '<b>Día</b>' : `−${M.dif(d.f, ini(o))}`}<br>${M.corta(d.f).slice(0, 5)}</th>`).join('')}</tr></thead><tbody>
      ${fila('Cielo', (d) => { const x = CIELO[cielo(d)]; return `<span title="${x[0]}" aria-label="${x[0]}">${ico(x[1])}</span>`; })}${fila('Temp. °C', (d) => `${n(Math.round(d.tn))}–${n(Math.round(d.tx))}`)}${fila('Humedad %', (d) => n(d.hu))}${fila('Lluvia mm', (d) => n(d.ll))}${fila('Presión', (d) => n(Math.round(d.pr)))}${fila('Viento km/h', (d) => n(d.vi))}
      ${l.some((d) => d.pl) ? fila('Polen', (d) => { const p = polenMax(d); return p ? (p[1] < 1 ? 'nulo' : `${n(Math.round(p[1]))}<br><small>${POLEN[p[0]][1]}</small>`) : '–'; }) : ''}${l.some((d) => d.po !== undefined) ? fila('Polvo', (d) => n(d.po)) : ''}</tbody></table>
      <p>${c.length ? c.map((x) => `<span class="cambio">${esc(x.txt)}</span>`).join('') : 'Sin cambios destacados.'}${o.tiempo.prov ? ' <small>Datos provisionales.</small>' : ''}</p></div>`;
  }

  return { sinDias, POCOS, lugares, guardarLugares, mismo, bien, ubicar, buscar, traer, cambios, deFicha, pendientes, completar, cargarClima, analisis, tabla, activo, ini, fichas, estado, FACTORES };
})();

(self.SALUT_V = self.SALUT_V || {}).tiempo = 'v3';
