// ───── Compartir: tarjeta con portada y colores, enlace y QR ─────
const COLORES = ['#e91e63', '#9c27b0', '#673ab7', '#3f51b5', '#2196f3', '#00bcd4', '#009688'];
const enlaceDe = c => `${location.origin}/?${new URLSearchParams({ c: c.id, t: c.t, a: c.a })}`;

function globito(texto) {
  const p = document.createElement('p');
  p.id = 'globito'; p.setAttribute('role', 'status'); p.textContent = texto;
  document.body.append(p); setTimeout(() => p.remove(), 2200);
}
async function copia(url) {
  try { await navigator.clipboard.writeText(url); return globito('Enlace copiado'); } catch {}
  // Algunos teléfonos (y la app Android) no dejan usar el portapapeles moderno
  const t = document.createElement('textarea');
  t.value = url; t.readOnly = true; t.style.cssText = 'position:fixed;opacity:0';
  document.body.append(t); t.select();
  const bien = document.execCommand('copy');
  t.remove();
  bien ? globito('Enlace copiado') : prompt('Copia el enlace:', url);
}

const cargaImagen = src => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
async function portadaGrande(c) {
  const urls = c.m?.f ? [c.m.f] : [`https://i.ytimg.com/vi/${c.id}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${c.id}/mqdefault.jpg`];
  for (const u of urls) {
    try { return await cargaImagen(/^https:/.test(u) ? '/api/portada?u=' + encodeURIComponent(u) : u); } catch {}
  }
  return null;
}
// Color promedio de la portada, apagado para que las letras blancas se lean
function colorDe(img) {
  if (!img) return '#5b5675';
  const x = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  x.drawImage(img, 0, 0, 1, 1);
  const p = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
  const k = Math.min(1, 150 / Math.max(1, (p[0] * 3 + p[1] * 6 + p[2]) / 10));
  return '#' + p.map(v => Math.round(v * k).toString(16).padStart(2, '0')).join('');
}
function dibujaTarjeta(lienzo, c, img, color) {
  const x = lienzo.getContext('2d');
  const caja = (px, py, w, h, r) => { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); };
  const corta = (t, max) => { if (x.measureText(t).width <= max) return t; while (t && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
  x.fillStyle = color; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = '#ffffff55'; x.fillRect(0, 0, 1080, 1920); // fondo más claro que la tarjeta
  x.fillStyle = color; caja(100, 300, 880, 1220, 40); x.fill();
  x.save(); caja(150, 350, 780, 780, 24); x.clip();
  if (img) {
    const l = Math.min(img.width, img.height);
    x.drawImage(img, (img.width - l) / 2, (img.height - l) / 2, l, l, 150, 350, 780, 780);
  } else {
    x.fillStyle = '#0005'; x.fillRect(150, 350, 780, 780);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '300px Figtree, sans-serif'; x.fillText('♪', 540, 850);
  }
  x.restore();
  x.textAlign = 'left'; x.fillStyle = '#fff';
  x.font = '800 66px Figtree, sans-serif'; x.fillText(corta(nombre(c), 780), 150, 1250);
  x.fillStyle = '#ffffffcc'; x.font = '600 46px Figtree, sans-serif'; x.fillText(corta(autores(c), 780), 150, 1325);
  x.fillStyle = '#ff4d8d'; x.beginPath(); x.arc(182, 1430, 32, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '800 36px Figtree, sans-serif'; x.fillText('M', 182, 1443);
  x.textAlign = 'left'; x.font = '700 42px Figtree, sans-serif'; x.fillText('Mambo Music', 232, 1445);
  x.textAlign = 'center'; x.font = '600 28px Figtree, sans-serif'; x.fillText('No afiliado con los artistas o propietarios de la música', 540, 1640);
}
function dibujaQR(lienzo, url) {
  const q = QR(url), n = q.getModuleCount(), m = 8, lado = (n + 8) * m; // 4 módulos de margen para que se lea
  lienzo.width = lienzo.height = lado;
  const x = lienzo.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, lado, lado); x.fillStyle = '#000';
  for (let f = 0; f < n; f++) for (let k = 0; k < n; k++) if (q.isDark(f, k)) x.fillRect((k + 4) * m, (f + 4) * m, m, m);
}

async function comparte(c) {
  const url = enlaceDe(c), texto = `${nombre(c)} - ${autores(c)}`;
  document.querySelector('#hoja')?.remove();
  const h = document.createElement('div');
  h.id = 'hoja';
  h.innerHTML = `<div class="dentro compartir" role="dialog" aria-label="Compartir canción"><div class="asa"></div>
    <div class="arriba"><h2>Compartir canción</h2><button data-s="cierra" aria-label="Cerrar">✕</button></div>
    <canvas class="tarjeta" width="1080" height="1920"></canvas>
    <canvas class="qr" hidden></canvas>
    <div class="colores"></div>
    <button class="pri grande" data-s="envia" disabled>Preparando…</button>
    <div class="par"><button data-s="copia">Copiar enlace</button><button data-s="qr">Compartir QR</button></div></div>`;
  document.body.append(h);
  const lienzo = h.querySelector('.tarjeta'), qr = h.querySelector('.qr'), envia = h.querySelector('[data-s=envia]');
  let img = null, archivo = null, turno = 0, enQR = false;

  // El archivo se prepara antes de tocar "Compartir": el teléfono solo deja compartir justo al tocar
  const prepara = () => {
    const n = ++turno;
    archivo = null;
    (enQR ? qr : lienzo).toBlob(b => { if (n === turno && b) archivo = new File([b], enQR ? 'qr.png' : 'cancion.png', { type: 'image/png' }); });
  };
  h.onsubmit = null;
  h.onclick = async e => {
    if (e.target === h) return h.remove();
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.color) {
      dibujaTarjeta(lienzo, c, img, b.dataset.color);
      h.querySelectorAll('[data-color]').forEach(x => x.classList.toggle('on', x === b));
      return prepara();
    }
    const s = b.dataset.s;
    if (s === 'cierra') return h.remove();
    if (s === 'copia') return copia(url);
    if (s === 'qr') {
      enQR = !enQR;
      if (enQR) dibujaQR(qr, url);
      qr.hidden = !enQR; lienzo.hidden = h.querySelector('.colores').hidden = enQR;
      b.textContent = enQR ? 'Ver tarjeta' : 'Compartir QR';
      return prepara();
    }
    if (s === 'envia') {
      const datos = { title: texto, text: `${texto}\n${url}` };
      try {
        if (archivo && navigator.canShare?.({ files: [archivo] })) return await navigator.share({ ...datos, files: [archivo] });
        // En la app Android se comparte con la función nativa (APK nueva); la anterior no la tiene
        if (window.App?.comparteImagen && archivo) {
          const lector = new FileReader();
          lector.onload = () => App.comparteImagen(lector.result.split(',')[1], datos.text);
          return lector.readAsDataURL(archivo);
        }
        if (navigator.share) return await navigator.share(datos);
        copia(url);
      } catch (err) { if (err.name !== 'AbortError') copia(url); }
    }
  };

  img = await portadaGrande(c);
  await document.fonts?.load('800 66px Figtree').catch(() => {});
  if (!h.isConnected) return;
  const colores = [colorDe(img), ...COLORES];
  h.querySelector('.colores').innerHTML = colores.map((k, i) => `<button data-color="${k}" style="background:${k}" class="${i ? '' : 'on'}" aria-label="Color ${i + 1}"></button>`).join('');
  dibujaTarjeta(lienzo, c, img, colores[0]);
  prepara();
  envia.disabled = false; envia.textContent = 'Compartir';
}
