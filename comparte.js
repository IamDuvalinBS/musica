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
function dibujaTarjeta(lienzo, c, img, color, logo) {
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
  if (logo) x.drawImage(logo, 150, 1390, 80, 80);
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '700 42px Figtree, sans-serif'; x.fillText('DarkStar Music', 250, 1445);
  x.textAlign = 'center'; x.font = '600 28px Figtree, sans-serif'; x.fillText('No afiliado con los artistas o propietarios de la música', 540, 1640);
}
function dibujaQR(lienzo, url) {
  const q = QR(url), n = q.getModuleCount(), m = 8, lado = (n + 8) * m; // 4 módulos de margen para que se lea
  lienzo.width = lienzo.height = lado;
  const x = lienzo.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, lado, lado); x.fillStyle = '#000';
  for (let f = 0; f < n; f++) for (let k = 0; k < n; k++) if (q.isDark(f, k)) x.fillRect((k + 4) * m, (f + 4) * m, m, m);
}

// ───── Video con la canción: la tarjeta + 30 s de audio en MP4 ─────
const SEG = 30, FPS = 10, HZ = 44100;
// El teléfono comparte el video desde el navegador, o desde la APK si ya trae la función
const puedeVideo = () => !!(window.VideoEncoder && window.AudioEncoder && (window.App?.comparteVideo ||
  navigator.canShare?.({ files: [new File([], 'a.mp4', { type: 'video/mp4' })] })));

// El audio sale de tus descargas o por el mismo camino que ellas (en la APK lo baja el teléfono)
let ultimoAudio = {};
async function audioDeCancion(id) {
  const ya = await (await caches.open(CAJA)).match('/offline/' + id);
  if (ya) return ya.arrayBuffer();
  if (ocupado) throw new Error('hay una descarga en curso');
  ocupado = true;
  try {
    const r = await pideAudio(id);
    if (!r.ok) throw new Error('audio ' + r.status);
    const b = await r.arrayBuffer();
    window.App?.limpia?.(id);
    return b;
  } finally { ocupado = false; }
}
async function trozoDe(c, desde) {
  if (ultimoAudio.id !== c.id) ultimoAudio = { id: c.id, p: audioDeCancion(c.id) };
  let datos;
  try { datos = await ultimoAudio.p; } catch (e) { ultimoAudio = {}; throw e; }
  // decodeAudioData vacía el original, por eso va una copia
  const todo = await new OfflineAudioContext(2, 1, HZ).decodeAudioData(datos.slice(0));
  const largo = Math.min(SEG * HZ, todo.length);
  // Si la canción está sonando, desde donde vas; si no, hacia el coro
  const ini = Math.max(0, Math.min(Math.floor((desde ?? todo.duration * .3) * HZ), todo.length - largo));
  const canales = [0, 1].map(k => todo.getChannelData(Math.min(k, todo.numberOfChannels - 1)).slice(ini, ini + largo));
  for (const d of canales) for (let i = 0; i < HZ && i < largo; i++) d[largo - 1 - i] *= i / HZ; // baja al final
  return canales;
}

async function haceVideo(lienzo, [izq, der]) {
  if (!window.Mp4Muxer) await new Promise((ok, mal) => document.head.append(Object.assign(document.createElement('script'), { src: 'mp4.js', onload: ok, onerror: mal })));
  const chico = Object.assign(document.createElement('canvas'), { width: 720, height: 1280 });
  chico.getContext('2d').drawImage(lienzo, 0, 0, 720, 1280);
  const salida = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(), fastStart: 'in-memory',
    video: { codec: 'avc', width: 720, height: 1280 }, audio: { codec: 'aac', numberOfChannels: 2, sampleRate: HZ }
  });
  let fallo = null;
  const error = e => { fallo = e; };
  const v = new VideoEncoder({ output: (t, m) => salida.addVideoChunk(t, m), error });
  const a = new AudioEncoder({ output: (t, m) => salida.addAudioChunk(t, m), error });
  try {
    v.configure({ codec: 'avc1.42001f', width: 720, height: 1280, bitrate: 600000, framerate: FPS });
    a.configure({ codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: HZ, bitrate: 128000 });
    for (let i = 0; i < izq.length; i += HZ) {
      const n = Math.min(HZ, izq.length - i), data = new Float32Array(n * 2);
      data.set(izq.subarray(i, i + n)); data.set(der.subarray(i, i + n), n);
      const d = new AudioData({ format: 'f32-planar', sampleRate: HZ, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / HZ * 1e6), data });
      a.encode(d); d.close();
    }
    const cuadros = Math.ceil(izq.length / HZ * FPS);
    for (let i = 0; i < cuadros && !fallo; i++) {
      const f = new VideoFrame(chico, { timestamp: i * 1e6 / FPS, duration: 1e6 / FPS });
      v.encode(f, { keyFrame: i % (FPS * 2) === 0 }); f.close();
      // Sin amontonar cuadros en teléfonos de poca memoria
      while (v.encodeQueueSize > 8 && !fallo) await new Promise(ok => setTimeout(ok, 10));
    }
    await v.flush(); await a.flush();
    if (fallo) throw fallo;
    salida.finalize();
    return new File([salida.target.buffer], 'cancion.mp4', { type: 'video/mp4' });
  } finally { for (const x of [v, a]) if (x.state !== 'closed') x.close(); }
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
  let img = null, logo = null, archivo = null, turno = 0, enQR = false, trozo = null;
  const desde = cola[pos]?.id === c.id ? P()?.getCurrentTime?.() : undefined;

  // El archivo se prepara antes de tocar "Compartir": el teléfono solo deja compartir justo al tocar
  const prepara = async () => {
    const n = ++turno, qrAhora = enQR;
    archivo = null;
    envia.disabled = true; envia.textContent = 'Preparando…';
    const png = await new Promise(ok => (qrAhora ? qr : lienzo).toBlob(ok));
    let listo = png && new File([png], qrAhora ? 'qr.png' : 'cancion.png', { type: 'image/png' });
    if (!qrAhora && puedeVideo() && n === turno) {
      envia.textContent = 'Poniendo la canción…';
      try {
        trozo ||= trozoDe(c, desde);
        listo = await haceVideo(lienzo, await trozo);
      } catch (e) {
        console.error(e); trozo = null;
        if (n === turno && h.isConnected) globito('No se pudo poner la canción, se comparte la imagen');
      }
    }
    if (n !== turno) return;
    archivo = listo;
    envia.disabled = false; envia.textContent = 'Compartir';
  };
  h.onsubmit = null;
  h.onclick = async e => {
    if (e.target === h) return h.remove();
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.color) {
      dibujaTarjeta(lienzo, c, img, b.dataset.color, logo);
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
        const nativa = archivo?.type === 'video/mp4' ? 'comparteVideo' : 'comparteImagen';
        if (window.App?.[nativa] && archivo) {
          const lector = new FileReader();
          lector.onload = () => App[nativa](lector.result.split(',')[1], datos.text);
          return lector.readAsDataURL(archivo);
        }
        if (navigator.share) return await navigator.share(datos);
        copia(url);
      } catch (err) { if (err.name !== 'AbortError') copia(url); }
    }
  };

  [img, logo] = await Promise.all([portadaGrande(c), cargaImagen('logo.png').catch(() => null)]);
  await document.fonts?.load('800 66px Figtree').catch(() => {});
  if (!h.isConnected) return;
  const colores = [colorDe(img), ...COLORES];
  h.querySelector('.colores').innerHTML = colores.map((k, i) => `<button data-color="${k}" style="background:${k}" class="${i ? '' : 'on'}" aria-label="Color ${i + 1}"></button>`).join('');
  dibujaTarjeta(lienzo, c, img, colores[0], logo);
  prepara();
}
