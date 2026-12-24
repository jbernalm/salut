// La meua salut · informe anual en pantalla y en PDF (generado en el móvil, sin librerías)
'use strict';

function columnasMes(R) {
  const c = [{ k: 'inf', nombre: 'Días con síntomas de asma', corto: 'Asma', pdf: 'Días con asma', color: 1, v: (m) => m.inf.size }, { k: 'sup', nombre: 'Días con síntomas de rinitis', corto: 'Rinitis', pdf: 'Días con rinitis', color: 0, v: (m) => m.sup.size },
    { k: 'crisis', nombre: 'Crisis asmáticas', corto: 'Crisis', v: (m) => m.crisis }, { k: 'rescate', nombre: 'Usos de medicación de rescate', corto: 'Rescate', pdf: 'Usos de rescate', v: (m) => m.rescate }, { k: 'urg', nombre: 'Visitas a urgencias', corto: 'Urgencias', v: (m) => m.urg }];
  [...R.usosMed.keys()].filter((id) => (M.med(id) || {}).grupo !== 'rescate').sort((a, b) => nombreMed(a).localeCompare(nombreMed(b), 'es')).forEach((id) => c.push({ k: 'u-' + id, nombre: `Usos de ${nombreMed(id)}`, corto: nombreMed(id), pdf: `Usos de ${nombreMed(id)}`, v: (m) => m.usos[id] || 0 }));
  return c;
}
const detalleTandas = (l) => l.map((t) => (t.desde === t.hasta ? M.corta(t.desde) : `${M.corta(t.desde)} – ${M.corta(t.hasta)}`)).join(', ');
const detalleIngresos = (l) => l.map((c) => `${M.corta(c.fecha)}${c.alta ? ` – ${M.corta(c.alta)}` : ''}`).join(', ');
const listaDias = (o, nombres) => Object.keys(nombres).filter((k) => o[k]).map((k) => `${nombres[k]}: ${M.pl(o[k].size, 'día', 'días')}`);
const SECCIONES = { asma: 'Asma', rinitis: 'Rinitis', otros: 'Otros síntomas', tiempo: 'El tiempo', meses: 'Mes a mes', crisis: 'Crisis', epocas: 'Épocas de síntomas', visitas: 'Visitas', puntual: 'Medicación puntual', continua: 'Medicación continua', recogidas: 'Recogidas', documentos: 'Documentos' };
const incluye = (k) => !App.ajustes.fuera.includes(k);
const perActual = () => (E.anio === 'fechas' ? { a: E.desde, b: E.hasta } : E.anio);
function elegirPeriodo(v) {
  if (v === 'fechas') { const p = M.periodo(perActual()); E.desde = p.a; E.hasta = p.b > M.hoy() ? M.hoy() : p.b; }
  E.anio = /^\d+$/.test(v) ? Number(v) : v;
  pintarInformes();
}
function cambiarFechas() {
  const a = $('#per-desde').value, b = $('#per-hasta').value;
  if (!M.esFecha(a) || !M.esFecha(b)) return;
  if (a > b) return aviso('La primera fecha tiene que ser anterior a la segunda.');
  if (M.dif(a, b) > 3700) return aviso('El periodo puede ser de 10 años como máximo.');
  E.desde = a; E.hasta = b; pintarInformes();
}
function pintarInformes() {
  const anios = M.anios();
  if (typeof E.anio === 'number' && !anios.includes(E.anio)) E.anio = anios[0];
  const R = M.resumen(perActual()), cols = columnasMes(R), S = R.asma, N = R.rinitis;
  if (!cols.some((c) => c.k === E.serie)) E.serie = 'inf';
  const s = cols.find((c) => c.k === E.serie), vals = R.meses.map(s.v), max = Math.max(1, ...vals), act = M.hoy().slice(0, 7);
  const cifra = (n, t) => `<div class="cifra"><b>${M.numTxt(n)}</b><span>${t}</span></div>`, nc = (k) => R.citas.filter((c) => c.clase === k).length;
  const hay = R.citas.length || R.crisis.length || R.usos.length || R.epocas.length || R.recog.length || R.docs.length || R.continuas.length;
  const reparto = (v) => { const l = R.sintomas.filter((x) => x.via === v), m = Math.max(1, ...R.sintomas.map((x) => x.n)); return l.length ? `<div class="tarjeta reparto"><small>Días con cada síntoma</small>${l.map((x) => `<div><span>${esc(M.sintoma(x.id).nombre)}</span><b>${x.n}</b><i style="--c:${M.color(M.sintoma(x.id).k)};width:${Math.max(2, Math.round((x.n / m) * 100))}%"></i></div>`).join('')}</div>` : ''; };
  const dato = (a, b) => (b ? `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>` : '');
  const titulo = (v) => `<h2 class="via" style="--c:${M.color(M.VIAS[v].k)}">${M.VIAS[v].nombre} <small>${M.VIAS[v].sub}</small></h2>`;
  $('#p-informes').innerHTML = `<div class="fila-anio"><select id="anio" aria-label="Periodo">${[['ult3', 'Últimos 3 meses'], ['ult6', 'Últimos 6 meses'], ['ult', 'Últimos 12 meses'], ...anios.map((a) => [a, a]), ['fechas', 'Elegir fechas']].map(([k, t]) => `<option value="${k}"${k === E.anio ? ' selected' : ''}>${t}</option>`).join('')}</select><button class="btn primario" data-accion="pdf"${hay ? '' : ' disabled'}>${ico('file-pdf')}PDF</button></div>
    ${E.anio === 'fechas' ? `<div class="dos fechas"><label class="campo"><span>Desde</span><input id="per-desde" type="date" value="${esc(E.desde)}"></label><label class="campo"><span>Hasta</span><input id="per-hasta" type="date" value="${esc(E.hasta)}"></label></div>` : ''}
    <details class="contenido"${E.verContenido ? ' open' : ''}><summary>Qué incluye el informe <small>${Object.keys(SECCIONES).filter(incluye).length} de ${Object.keys(SECCIONES).length}</small>${ico('caret-down')}</summary><div class="chips varias">${Object.entries(SECCIONES).map(([k, t]) => `<button class="chip${incluye(k) ? ' activo' : ''}" data-accion="seccion" data-k="${k}" aria-pressed="${incluye(k)}">${incluye(k) ? ico('check') : ''}${t}</button>`).join('')}</div></details>
    ${!incluye('asma') ? '' : `${titulo('inf')}<div class="cifras">${cifra(S.crisis, 'crisis')}${cifra(S.urgencias, 'urgencias por asma')}${cifra(S.ingresos.length, S.ingresos.length === 1 ? 'ingreso hospitalario' : 'ingresos hospitalarios')}${cifra(S.tandas.length, S.tandas.length === 1 ? 'tanda de corticoides' : 'tandas de corticoides')}${cifra(S.rescate.usos, 'usos de rescate')}${cifra(S.dias, 'días con síntomas')}</div>
    <dl class="datos">${dato('Síntomas nocturnos', S.noche ? `${M.pl(S.noche, 'día', 'días')}${S.despertares ? ` · ${M.pl(S.despertares, 'noche con despertar', 'noches con despertar')}` : ''}` : '')}${dato('Cuándo aparecen', listaDias(R.cuando.inf, M.MOMENTOS).join('\n'))}${dato('Medicación de rescate', S.rescate.usos ? `${M.pl(S.rescate.dias.size, 'día', 'días')} con algún uso` : '')}${dato('Limitación de la actividad', listaDias(S.limita, M.LIMITA).join('\n'))}${dato('Corticoides sistémicos', detalleTandas(S.tandas))}${dato('Ingresos', detalleIngresos(S.ingresos))}</dl>${reparto('inf')}`}
    ${!incluye('rinitis') ? '' : `${titulo('sup')}<div class="cifras">${cifra(N.dias, 'días con síntomas')}${cifra(N.epocas.length, N.epocas.length === 1 ? 'época' : 'épocas')}${cifra(N.sueno, 'días con el sueño afectado')}</div>
    ${N.epocas.length ? `<dl class="datos">${N.epocas.map((x) => dato(`${M.corta(x.desde)} – ${x.abierta ? 'sigue' : M.corta(x.hasta)} · ${M.pl(x.dias, 'día', 'días')}`, x.nombre)).join('')}${dato('Cuándo aparecen', listaDias(R.cuando.sup, M.MOMENTOS).join('\n'))}${dato('Afecta a', listaDias(R.impacto, M.IMPACTO).join('\n'))}</dl><p class="nota">Clasificación de la guía ARIA, calculada con lo que has apuntado.</p>` : ''}${reparto('sup')}`}
    ${incluye('otros') && R.sintomas.some((x) => x.via === 'gen') ? `<h2>Otros síntomas</h2>${reparto('gen')}${R.otros.length ? `<dl class="datos">${R.otros.map((x) => dato(`${M.corta(x.desde)} – ${x.hasta ? M.corta(x.hasta) : 'sigue'}`, x.texto)).join('')}</dl>` : ''}` : ''}${incluye('otros') && R.temp ? `<p class="nota">Temperatura más alta: ${M.numTxt(R.temp)} °C.</p>` : ''}
    ${incluye('tiempo') && Tiempo.activo() ? seccionTiempo(R) : ''}
    ${!incluye('meses') ? '' : `<h2>Mes a mes</h2><div class="chips">${cols.map((c) => `<button class="chip${c.k === E.serie ? ' activo' : ''}" data-accion="serie" data-k="${esc(c.k)}">${esc(c.corto)}</button>`).join('')}</div>
    <div class="tarjeta grafica"><small>${esc(s.nombre)}</small><div class="barras${vals.length > 13 ? ' largas' : ''}">${vals.map((v, i) => { const m = R.meses[i]; return `<div class="col${`${m.y}-${M.pad(m.m + 1)}` === act ? ' act' : ''}"><em>${v || ''}</em><i style="height:${Math.round((v / max) * 100)}px"></i><span>${M.MESES[m.m][0].toUpperCase()}</span></div>`; }).join('')}</div></div>`}
    ${incluye('puntual') && R.usosMed.size ? `<h2>Medicación puntual</h2><div class="lista">${[...R.usosMed].map(([id, x]) => tarj({ icono: iconoMed(M.med(id)), k: 9, attr: `data-accion="ver-med" data-id="${esc(id)}"`, t1: nombreMed(id), t2: `${M.pl(x.veces, 'uso', 'usos')} en ${M.pl(x.dias.size, 'día', 'días')}`, t3: M.cant(x.cant, (M.med(id) || {}).unidad) })).join('')}</div>` : ''}
    ${incluye('continua') && R.continuas.length ? `<h2>Medicación continua</h2><div class="lista">${R.continuas.map((t) => tarj({ icono: iconoMed(t.m), k: 6, attr: `data-accion="ver-med" data-id="${esc(t.m.id)}"`, t1: t.m.nombre, t2: M.pauta({ tipo: 'continua', unidad: t.m.unidad, porToma: t.porToma, tomas: t.tomas, pauta: t.pauta }), t3: `Del ${M.corta(t.desde)} ${t.hasta ? `al ${M.corta(t.hasta)}` : '· la sigo tomando'}` })).join('')}</div>` : ''}
    ${incluye('crisis') && R.crisis.length ? `<h2>Crisis</h2><div class="lista">${R.crisis.map((c) => tarj({ icono: 'lightning', k: M.CRISIS.k, attr: abre(c), t1: `${M.corta(c.fecha)}${c.hora ? ` · ${c.hora}` : ''}`, t2: [M.INTENSIDAD[c.intensidad], c.duracion && `${c.duracion} min`, c.cortico && 'con corticoides'].filter(Boolean).join(' · '), t3: esc(c.causa || '') })).join('')}</div>` : ''}
    ${incluye('visitas') && R.citas.length ? `<h2>Visitas <small>${Object.keys(M.CITAS).filter(nc).map((k) => `${M.CITAS[k].nombre}: ${nc(k)}`).join(' · ')}</small></h2><div class="lista">${R.citas.map((c) => tarjCita(c, true)).join('')}</div>` : ''}
    ${incluye('epocas') && R.epocas.length ? `<h2>Épocas de síntomas</h2><div class="lista">${R.epocas.map(tarjEpoca).join('')}</div>` : ''}
    ${incluye('recogidas') && R.envases.size ? `<h2>Recogidas</h2><div class="lista">${[...R.envases].map(([id, x]) => tarj({ icono: 'package', k: M.RECOGIDA.k, attr: `data-accion="ver-med" data-id="${esc(id)}"`, t1: nombreMed(id), t2: `${M.pl(x.n, 'envase', 'envases')} en ${M.pl(x.veces, 'recogida', 'recogidas')}` })).join('')}</div>` : ''}
    ${incluye('documentos') && R.docs.length ? `<h2>Documentos</h2><div class="lista">${R.docs.map((d) => tarjDoc(d)).join('')}</div>` : ''}`;
  Archivos.pintar($('#p-informes'));
  if (incluye('tiempo')) Tiempo.cargarClima().then((si) => { if (si && pila[pila.length - 1] === 'informes' && !modalActual) { const y = scrollY; pintarInformes(); scrollTo(0, y); } else if ($('#nota-tiempo')) { const p = M.periodo(perActual()); $('#nota-tiempo').textContent = notaTiempo(Tiempo.analisis(p.a, p.b)); } });
}
const pct = (n) => (n === null ? '–' : `${n} %`);
const notaTiempo = (T) => (!T.resto ? Tiempo.sinDias() : T.pocos ? `Todavía no se pueden sacar conclusiones: hacen falta al menos ${Tiempo.POCOS} comienzos de asma o de rinitis y 30 días sin síntomas.` : 'Si el porcentaje de asma o rinitis es claramente mayor que el del resto de días, puede haber relación. Es un indicio, no una prueba: la estación del año también influye.');
function seccionTiempo(R) {
  const T = Tiempo.analisis(R.a, R.b), p = Tiempo.pendientes().length;
  if (!T.inf && !T.sup) return `<h2>El tiempo</h2><p class="vacio">${p ? 'Buscando el tiempo de tus apuntes…' : 'Ningún comienzo de síntomas de este periodo tiene el tiempo registrado.'}</p>`;
  return `<h2>El tiempo</h2><div class="tarjeta clima"><table><caption>Con qué frecuencia hubo cada cambio en los 3 días anteriores</caption><thead><tr><th></th><th scope="col">Asma<br><small>${T.inf}</small></th><th scope="col">Rinitis<br><small>${T.sup}</small></th><th scope="col">Sin síntomas<br><small>${T.resto} días</small></th></tr></thead><tbody>${T.filas.map((f) => `<tr><th scope="row">${f.n}</th><td>${pct(f.inf)}</td><td>${pct(f.sup)}</td><td>${pct(f.resto)}</td></tr>`).join('')}</tbody></table></div><p class="nota" id="nota-tiempo">${esc(notaTiempo(T))}</p>`;
}

// ---------- PDF mínimo: A4, Helvetica, texto, líneas y rectángulos ----------
const Pdf = (() => {
  const W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const ESP = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151 };
  const cod = (s) => [...String(s).normalize('NFC')].map((c) => { const n = c.codePointAt(0); return ESP[c] || (n >= 32 && n < 256 && !(n > 126 && n < 160) ? n : 63); });
  const ancho = (s, t, neg) => { let w = 0; for (const c of String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')) { const n = c.charCodeAt(0) - 32; w += W[n] === undefined ? 556 : W[n]; } return (w * t * (neg ? 1.07 : 1)) / 1000; };
  const txt = (s) => cod(s).map((n) => (n === 40 || n === 41 || n === 92 ? '\\' + String.fromCharCode(n) : String.fromCharCode(n))).join('');
  function partir(s, t, max, neg) {
    const l = [];
    String(s).split('\n').forEach((p) => {
      let a = '';
      p.split(/\s+/).forEach((w) => {
        while (ancho(w, t, neg) > max) { let n = w.length; while (n > 1 && ancho(w.slice(0, n), t, neg) > max) n--; if (a) { l.push(a); a = ''; } l.push(w.slice(0, n)); w = w.slice(n); }
        const b = a ? a + ' ' + w : w;
        if (ancho(b, t, neg) > max) { l.push(a); a = w; } else a = b;
      });
      l.push(a);
    });
    return l;
  }
  function crear(pie) {
    const pags = [], X0 = 48, AN = 595 - 96, FIN = 56;
    let c = null, y = 0;
    const rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
    const pagina = () => { c = []; pags.push(c); y = 842 - 52; };
    const hueco = (h) => { if (y - h < FIN) { pagina(); return true; } return false; };
    const pon = (s, x, yy, t, neg, col = '#15171a') => c.push(`BT /${neg ? 'B' : 'N'} ${t} Tf ${rgb(col)} rg ${x.toFixed(1)} ${yy.toFixed(1)} Td (${txt(s)}) Tj ET`);
    const caja = (x, yy, w, h, col) => c.push(`${rgb(col)} rg ${x.toFixed(1)} ${yy.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
    pagina();
    const api = {
      titulo(s, sub) { y -= 14; pon(s, X0, y, 20, true, '#46513a'); y -= 18; pon(sub, X0, y, 10, false, '#5c5853'); y -= 10; caja(X0, y, AN, 1.2, '#5e6b4e'); y -= 8; },
      seccion(s) { hueco(70); y -= 22; pon(s, X0, y, 13, true, '#46513a'); y -= 8; },
      parrafo(s) { partir(s, 10, AN).forEach((l) => { hueco(14); y -= 13; pon(l, X0, y, 10); }); y -= 4; },
      // cols: [{ t, w (proporción), n (numérica) }]
      tabla(cols, filas) {
        const tot = cols.reduce((a, x) => a + x.w, 0), ws = cols.map((x) => (x.w / tot) * AN);
        const fila = (celdas, neg) => {
          const ls = celdas.map((v, i) => partir(v === undefined || v === null ? '' : v, 9, ws[i] - 8, neg));
          let desde = 0;
          const max = Math.max(...ls.map((l) => l.length));
          while (desde < max) {
            const caben = Math.max(1, Math.floor((y - FIN - 7) / 11.5));
            if (y - 18.5 < FIN || (max <= 40 && desde === 0 && max > caben)) { pagina(); if (!neg) cab(); continue; }
            const n = Math.min(max - desde, caben), h = n * 11.5 + 7;
            if (neg) caja(X0, y - h, AN, h, '#e1d4bf');
            ls.forEach((l, i) => l.slice(desde, desde + n).forEach((s, j) => { const x = X0 + ws.slice(0, i).reduce((a, b) => a + b, 0) + 4; pon(s, cols[i].n ? x + ws[i] - 8 - ancho(s, 9, neg) : x, y - 12 - j * 11.5, 9, neg); }));
            y -= h; desde += n;
            if (desde >= max) caja(X0, y, AN, 0.5, '#b8ae9e');
          }
        };
        const cab = () => fila(cols.map((x) => x.t), true);
        hueco(46); y -= 2; cab(); filas.forEach((f) => fila(f)); y -= 4;
      },
      blob() {
        pags.forEach((p, i) => { c = p; const s = `${pie} · Página ${i + 1} de ${pags.length}`; pon(s, X0 + (AN - ancho(s, 8)) / 2, 30, 8, false, '#5c5853'); });
        const obj = ['<< /Type /Catalog /Pages 2 0 R /Lang (es-ES) >>', `<< /Type /Pages /Count ${pags.length} /Kids [${pags.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
          '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
        pags.forEach((p, i) => { const s = p.join('\n'); obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /N 3 0 R /B 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); });
        let d = '%PDF-1.4\n'; const pos = [];
        obj.forEach((o, i) => { pos.push(d.length); d += `${i + 1} 0 obj\n${o}\nendobj\n`; });
        const x = d.length;
        d += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
        return new Blob([Uint8Array.from(d, (ch) => ch.charCodeAt(0))], { type: 'application/pdf' });
      }
    };
    return api;
  }
  return { crear };
})();

const nombrePeriodo = (y) => M.periodo(y).nombre.replace(/^[UD]/, (x) => x.toLowerCase());
function informePdf(y, { nombre = '', notas = true } = {}) {
  const R = M.resumen(y), S = R.asma, N = R.rinitis, H = M.hoy(), c = M.corta, tit = `Informe de salud${typeof y === 'number' ? ` ${y}` : ''}`, p = Pdf.crear(tit);
  const n = (o, ...x) => [...x, notas && o.notas].filter(Boolean).join('. '), dosCol = [{ t: 'Dato', w: 3 }, { t: 'Total', w: .8, n: 1 }, { t: 'Detalle', w: 4 }];
  p.titulo(tit, [nombre, `Del ${c(R.a)} al ${c(R.b > H ? H : R.b)}`].filter(Boolean).join(' · '));
  if (incluye('asma')) {
  p.seccion('Asma (vía aérea inferior)');
  p.tabla(dosCol, [['Crisis asmáticas', S.crisis, R.crisis.map((x) => c(x.fecha)).join(', ')], ['Visitas a urgencias por asma', S.urgencias, R.citas.filter((x) => x.clase === 'urgencias' && x.porAsma).map((x) => c(x.fecha)).join(', ')],
    ['Ingresos hospitalarios por asma', S.ingresos.length, detalleIngresos(S.ingresos)], ['Tandas de corticoides sistémicos', S.tandas.length, detalleTandas(S.tandas)],
    ['Usos de medicación de rescate', S.rescate.usos, S.rescate.usos ? `En ${M.pl(S.rescate.dias.size, 'día', 'días')}` : ''], ['Días con síntomas', S.dias, R.sintomas.filter((x) => x.via === 'inf').map((x) => `${M.sintoma(x.id).nombre}: ${x.n}`).join(', ')],
    ['Días con síntomas nocturnos', S.noche, S.despertares ? M.pl(S.despertares, 'noche con despertar', 'noches con despertar') : ''], ['Días con limitación de la actividad', S.limDias, listaDias(S.limita, M.LIMITA).join('\n')], ['Cuándo aparecen los síntomas', '', listaDias(R.cuando.inf, M.MOMENTOS).join('\n')]]);
  }
  if (incluye('rinitis')) {
  p.seccion('Rinitis (vía aérea superior)');
  p.tabla(dosCol, [['Días con síntomas', N.dias, R.sintomas.filter((x) => x.via === 'sup').map((x) => `${M.sintoma(x.id).nombre}: ${x.n}`).join(', ')], ['Días con el sueño afectado', N.sueno, ''], ['Impacto en la vida diaria', '', listaDias(R.impacto, M.IMPACTO).join('\n')], ['Cuándo aparecen los síntomas', '', listaDias(R.cuando.sup, M.MOMENTOS).join('\n')]]);
  if (N.epocas.length) p.tabla([{ t: 'Desde', w: 1.1 }, { t: 'Hasta', w: 1.1 }, { t: 'Días', w: .7, n: 1 }, { t: 'Clasificación ARIA', w: 2.4 }, { t: 'Afecta a', w: 3 }], N.epocas.map((x) => [c(x.desde), x.abierta ? 'Sigue' : c(x.hasta), x.dias, x.nombre, Object.keys(M.IMPACTO).filter((k) => x.impacto.has(k)).map((k) => M.IMPACTO[k]).join(', ')]));
  }
  if (incluye('asma') || incluye('rinitis')) p.parrafo('Los días cuentan la época entera, de la fecha de inicio a la de fin. La clasificación ARIA y las tandas (separadas por una semana o más) se calculan con lo apuntado por el paciente.');
  const otros = R.sintomas.filter((x) => x.via === 'gen');
  if (incluye('otros') && otros.length) { p.seccion('Otros síntomas'); p.tabla(dosCol, otros.map((x) => [`${M.sintoma(x.id).nombre} (días)`, x.n, x.id === 'fiebre' && R.temp ? `Máxima: ${M.numTxt(R.temp)} °C` : x.id === 'otro' ? R.otros.map((o) => `${c(o.desde)}: ${o.texto}`).join('\n') : ''])); }
  if (incluye('tiempo') && Tiempo.activo()) {
    const T = Tiempo.analisis(R.a, R.b), l = R.epocas.concat(R.crisis).filter((o) => Tiempo.deFicha(o)).sort((x, z) => (Tiempo.ini(x) < Tiempo.ini(z) ? -1 : 1));
    if (T.inf || T.sup) {
      p.seccion('El tiempo en los 3 días anteriores');
      p.tabla([{ t: 'Cambio', w: 2.4 }, { t: `Asma (${T.inf} comienzos)`, w: 1.4, n: 1 }, { t: `Rinitis (${T.sup} comienzos)`, w: 1.4, n: 1 }, { t: `Sin síntomas (${T.resto} días)`, w: 1.6, n: 1 }], T.filas.map((f) => [f.n, pct(f.inf), pct(f.sup), pct(f.resto)]));
      p.parrafo(`${notaTiempo(T)} Datos: Open-Meteo (CC BY 4.0) y CAMS, Copernicus.`);
      p.tabla([{ t: 'Comienzo', w: 1.1 }, { t: 'Síntomas', w: 2.6 }, { t: 'Lugar', w: 1.5 }, { t: 'Cambios', w: 3.6 }], l.map((o) => [c(Tiempo.ini(o)), o.col === 'crisis' ? 'Crisis asmática' : sumaSintomas(o), o.lugar.n, Tiempo.deFicha(o).map((x) => x.txt).join(', ').replace(/\u2212/g, '-') || 'Sin cambios destacados']));
    }
  }
  const cols = columnasMes(R).slice(0, 8);
  if (incluye('meses')) p.seccion('Mes a mes');
  if (incluye('meses')) p.tabla([{ t: 'Mes', w: 1.6 }, ...cols.map((x) => ({ t: x.pdf || x.corto, w: 1.2, n: 1 }))], R.meses.map((m) => [`${M.mayus(M.MESES[m.m])}${typeof y === 'number' ? '' : ` ${m.y}`}`, ...cols.map((x) => x.v(m))]));
  if (incluye('crisis') && R.crisis.length) { p.seccion('Crisis asmáticas'); p.tabla([{ t: 'Fecha', w: 1.2 }, { t: 'Hora', w: .7 }, { t: 'Intensidad', w: 1 }, { t: 'Duración', w: 1 }, { t: 'Desencadenante y notas', w: 4 }], R.crisis.map((x) => [c(x.fecha), x.hora, M.INTENSIDAD[x.intensidad], x.duracion ? `${x.duracion} min` : '', n(x, x.causa, x.cortico && 'Con corticoides sistémicos')])); }
  if (incluye('epocas') && R.epocas.length) { p.seccion('Épocas de síntomas'); p.tabla([{ t: 'Desde', w: 1.1 }, { t: 'Hasta', w: 1.1 }, { t: 'Síntomas', w: 3 }, { t: 'Intensidad', w: 1 }, { t: 'Detalles', w: 2.6 }], R.epocas.map((e) => [c(e.desde), e.hasta ? c(e.hasta) : 'Sigue', sumaSintomas(e), M.INTENSIDAD[e.intensidad], n(e, momentos(e) && M.mayus(momentos(e)), (e.limita || []).length && `Limita: ${e.limita.map((x) => M.LIMITA[x]).join(', ').toLowerCase()}`, M.tiene(e, 'sup') && `Rinitis ${M.claseRinitis(e).toLowerCase()}`, e.sintomas.includes('fiebre') && e.temp && `Hasta ${M.numTxt(e.temp)} °C`, e.mocos && `Mocos: ${M.MOCOS[e.mocos].toLowerCase()}`)])); }
  if (incluye('visitas') && R.citas.length) { p.seccion('Visitas'); p.tabla([{ t: 'Fecha', w: 1.1 }, { t: 'Visita', w: 1.5 }, { t: 'Lugar y profesional', w: 1.8 }, { t: notas ? 'Motivo, resultado e indicaciones' : 'Motivo', w: 3.6 }], R.citas.map((x) => [c(x.fecha), M.CITAS[x.clase].nombre, [x.lugar, x.quien].filter(Boolean).join(', '), n(x, x.motivo, x.ingreso && `Ingreso${x.alta ? ` hasta el ${c(x.alta)}` : ''}`, x.cortico && 'Corticoides sistémicos')])); }
  if (incluye('puntual') && R.usosMed.size) { p.seccion('Medicación puntual'); p.tabla([{ t: 'Medicamento', w: 2.4 }, { t: 'Qué es', w: 2.4 }, { t: 'Usos', w: .8, n: 1 }, { t: 'Días', w: .8, n: 1 }, { t: 'Cantidad', w: 1.6 }], [...R.usosMed].map(([id, x]) => [nombreMed(id), M.GRUPOS[(M.med(id) || {}).grupo] || '', x.veces, x.dias.size, M.cant(x.cant, (M.med(id) || {}).unidad)])); }
  if (incluye('continua') && R.continuas.length) { p.seccion('Medicación continua'); p.tabla([{ t: 'Medicamento', w: 2.4 }, { t: 'Pauta', w: 3 }, { t: 'Desde', w: 1.1 }, { t: 'Hasta', w: 1.1 }, { t: 'Tomas olvidadas', w: 1, n: 1 }], R.continuas.map((t) => [t.m.nombre, M.pauta({ tipo: 'continua', unidad: t.m.unidad, porToma: t.porToma, tomas: t.tomas, pauta: t.pauta }), c(t.desde), t.hasta ? c(t.hasta) : 'Actual', R.olvidos.filter((o) => o.medId === t.m.id && o.fecha >= t.desde && (!t.hasta || o.fecha <= t.hasta)).reduce((a, o) => a + (o.tomas || 1), 0)])); }
  if (incluye('recogidas') && R.envases.size) { p.seccion('Recogidas de medicación'); p.tabla([{ t: 'Medicamento', w: 3 }, { t: 'Envases', w: 1, n: 1 }, { t: 'Fechas', w: 4 }], [...R.envases].map(([id, x]) => [nombreMed(id), x.n, R.recog.filter((r) => r.items.some((i) => i.medId === id)).map((r) => c(r.fecha)).join(', ')])); }
  if (incluye('documentos') && R.docs.length) { p.seccion('Documentos guardados'); p.tabla([{ t: 'Fecha', w: 1.1 }, { t: 'Tipo', w: 1.3 }, { t: 'Título', w: 4 }], R.docs.map((d) => [c(d.fecha), M.DOCS[d.tipo].nombre, d.titulo])); }
  return p.blob();
}
async function exportarPdf() {
  const y = perActual(), sec = Object.keys(SECCIONES).filter(incluye);
  if (!sec.length) return aviso('Marca al menos un apartado en «Qué incluye el informe».');
  const r = await modal(`<h3>Informe en PDF: ${nombrePeriodo(y)}</h3><p>Incluye: ${esc(sec.map((k) => SECCIONES[k].toLowerCase()).join(', '))}.</p><p>El archivo sale sin cifrar, para que lo puedas imprimir o enseñar en la consulta.</p>
    <label class="campo"><span>Tu nombre (opcional; no se guarda)</span><input name="nombre" maxlength="80" autocomplete="off"></label>
    <label class="interruptor"><span>Incluir mis notas</span><input type="checkbox" role="switch" name="notas" checked></label>
    <div class="modal-botones"><button class="btn" data-r="compartir">${ico('share-network')}Compartir</button><button class="btn primario" data-r="guardar">${ico('download-simple')}Guardar</button></div>`);
  if (!r.v) return;
  const b = informePdf(y, { nombre: r.datos.nombre.trim(), notas: r.datos.notas }), nom = `Informe de salud ${nombrePeriodo(y).replace(/\//g, '-')}.pdf`;
  if (r.v === 'compartir') return Archivos.compartir(b, nom).catch((e) => aviso(e.message));
  Archivos.bajar(b, nom);
  aviso('Informe guardado en Descargas', 3000);
}

(self.SALUT_V = self.SALUT_V || {}).informe = 'v3';
