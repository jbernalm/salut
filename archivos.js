// La meua salut · fotos y PDF de los documentos: reducir, miniaturas, ver, abrir y compartir
'use strict';

const Archivos = (() => {
  const MAX = 2200, MINI = 220, LIMITE = 10 * 1024 * 1024;
  const urls = new Map();

  function cargar(blob) {
    return new Promise((ok, ko) => {
      const u = URL.createObjectURL(blob), im = new Image();
      im.onload = () => { ok(im); setTimeout(() => URL.revokeObjectURL(u), 1000); };
      im.onerror = () => { URL.revokeObjectURL(u); ko(new Error('No se puede leer esa imagen')); };
      im.src = u;
    });
  }
  async function jpeg(im, max, calidad) {
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', calidad));
    if (!b) throw new Error('No se pudo convertir la imagen');
    return new Uint8Array(await b.arrayBuffer());
  }
  // Guarda (cifrado) una foto o un PDF y devuelve su ficha
  async function anadir(file) {
    const id = DB.uid(), nombre = (file.name || 'documento').slice(0, 120);
    const cab = new TextDecoder('latin1').decode(new Uint8Array(await file.slice(0, 5).arrayBuffer()));
    if (cab === '%PDF-') {
      if (file.size > LIMITE) throw new Error(`«${nombre}» ocupa más de 10 MB.`);
      await DB.guardarArchivo({ id, bytes: new Uint8Array(await file.arrayBuffer()) });
      return { id, mime: 'application/pdf', nombre, tam: file.size };
    }
    let im;
    try { im = await cargar(file); } catch (e) { throw new Error(`«${nombre}» no es una foto ni un PDF.`); }
    const bytes = await jpeg(im, MAX, .85);
    if (bytes.length > LIMITE) throw new Error(`«${nombre}» ocupa más de 10 MB.`);
    await DB.guardarArchivo({ id, bytes, mini: await jpeg(im, MINI, .78) });
    return { id, mime: 'image/jpeg', nombre: nombre.replace(/\.\w+$/, '') + '.jpg', tam: bytes.length };
  }
  // Al restaurar: bytes ya descifrados
  async function recuperar(a, bytes, subida) {
    let mini = null;
    if (a.mime !== 'application/pdf') { try { mini = await jpeg(await cargar(new Blob([bytes], { type: 'image/jpeg' })), MINI, .78); } catch (e) { mini = null; } }
    await DB.guardarArchivo({ id: a.id, bytes, mini, subida });
  }
  const mimeSeguro = (a) => (a.mime === 'application/pdf' ? 'application/pdf' : 'image/jpeg');
  async function url(id, mini) {
    const k = id + (mini ? ':m' : '');
    if (urls.has(k)) return urls.get(k);
    const b = await DB.archivo(id, mini);
    if (!b) return null;
    const u = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
    urls.set(k, u);
    return u;
  }
  function pintar(raiz) {
    raiz.querySelectorAll('img[data-img]').forEach(async (el) => {
      const u = await url(el.dataset.img, el.dataset.grande !== '1').catch(() => null);
      if (u) el.src = u; else el.replaceWith(Object.assign(document.createElement('span'), { className: 'sin-img', textContent: 'No está en este móvil' }));
    });
  }
  function bajar(blob, nombre) {
    const a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  async function blobDe(a) {
    const b = await DB.archivo(a.id);
    if (!b) throw new Error('Ese archivo no está en este móvil.');
    return new Blob([b], { type: mimeSeguro(a) });
  }
  async function compartir(blob, nombre) {
    const f = new File([blob], nombre, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') throw new Error('No se pudo compartir.'); }
    } else bajar(blob, nombre);
  }
  const tam = (n) => (n > 1048576 ? `${M.numTxt(Math.round(n / 104857.6) / 10)} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);
  return { anadir, recuperar, url, pintar, bajar, blobDe, compartir, tam };
})();

(self.SALUT_V = self.SALUT_V || {}).archivos = 'v3';
