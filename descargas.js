// Descargas: guarda el audio en el teléfono y lo reproduce sin internet
const CAJA = 'mambo-offline';
let bajadas = [];
try { bajadas = JSON.parse(localStorage.getItem('descargas')) || []; } catch {}
const audioLocal = document.querySelector('#audioLocal');
const boton = document.querySelector('#bajar');
let sonandoId = null, urlActual = null;
const anota = () => localStorage.setItem('descargas', JSON.stringify(bajadas));

// En el APK la descarga la hace el teléfono; en el navegador sigue usando el servidor
function pideAudio(id) {
  if (!window.App?.baja) return fetch('/api/offline?v=' + id + (A.ahorro ? '&q=baja' : ''));
  return new Promise((ok, mal) => {
    window.bajada = (v, error) => {
      if (v !== id) return;
      if (error) return mal(new Error(error));
      ok(fetch('/api/nativo?v=' + id));
    };
    App.baja(id);
  });
}

let ocupado = false;
async function descargaTodo(lista, b) {
  if (ocupado || !lista?.length) return;
  const faltan = lista.filter(c => !bajadas.some(x => x.id === c.id));
  let bien = 0;
  const antes = b.textContent;
  b.disabled = true;
  for (const [n, c] of faltan.entries()) {
    b.textContent = `Descargando ${n + 1} de ${faltan.length}…`;
    if (await descargar(c, true)) bien++;
  }
  b.disabled = false; b.textContent = antes;
  alert(faltan.length ? `Descargué ${bien} de ${faltan.length} canciones.` : 'Ya tienes estas canciones.');
}
async function descargar(c, callado) {
  if (ocupado) return alert('Espera a que termine la descarga.');
  if (bajadas.some(x => x.id === c.id)) return alert('Ya está en tus descargas.');
  ocupado = true;
  boton.disabled = true; boton.classList.add('bajando');
  try {
    const r = await pideAudio(c.id);
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).e || r.status);
    const audio = await r.blob();
    if (!audio.size) throw new Error('archivo vacío');
    await (await caches.open(CAJA)).put('/offline/' + c.id, new Response(audio, { headers: { 'content-type': 'audio/mp4' } }));
    window.App?.limpia?.(c.id);
    bajadas.unshift({ id: c.id, t: c.t, a: c.a, m: c.m }); anota();
    D.bajadas = [bajadas[0], ...(D.bajadas || []).filter(x => x.id !== c.id)]; guarda();
    navigator.storage?.persist?.();
    if (!callado) alert('Lista. Está en el menú, en Descargas.');
    if (location.hash === '#descargas') pinta();
    return true;
  } catch (e) { if (!callado) alert('No se pudo descargar: ' + e.message); }
  finally { ocupado = false; boton.disabled = false; boton.classList.remove('bajando'); }
}

let enLocal = false;
const LOC = {
  playVideo: () => audioLocal.play(), pauseVideo: () => audioLocal.pause(),
  getPlayerState: () => audioLocal.paused ? 2 : 1,
  getCurrentTime: () => audioLocal.currentTime, getDuration: () => audioLocal.duration || 0,
  seekTo: t => audioLocal.currentTime = t
};
const P = () => enLocal ? LOC : yt;
async function suena(id) {
  const r = await (await caches.open(CAJA)).match('/offline/' + id);
  if (cola[pos]?.id !== id) return;
  if (!r) { bajadas = bajadas.filter(x => x.id !== id); anota(); return toca(cola, pos); }
  if (urlActual) URL.revokeObjectURL(urlActual);
  urlActual = URL.createObjectURL(await r.blob());
  audioLocal.src = urlActual; audioLocal.volume = A.volumen / 100;
  audioLocal.play().catch(() => estado(false));
}
audioLocal.addEventListener('play', () => enLocal && estado(true));
audioLocal.addEventListener('pause', () => enLocal && estado(false));
audioLocal.addEventListener('ended', () => repite ? audioLocal.play() : salta(1));
if (navigator.mediaSession) for (const [k, f] of Object.entries({ play: () => mando('play'), pause: () => mando('pausa'), previoustrack: () => mando('ant'), nexttrack: () => mando('sig'), seekto: e => P().seekTo(e.seekTime) }))
  navigator.mediaSession.setActionHandler(k, f);

// Las que están en tu cuenta pero no en este teléfono
const pendientes = () => (D.bajadas || []).filter(c => !bajadas.some(x => x.id === c.id));
function porBajar() {
  const l = pendientes();
  if (!l.length) return '';
  return `<h2>En tu cuenta (${l.length})</h2><p><button class="pri" data-d="todas">Volver a descargar</button></p>` +
    l.map(c => `<div class="fila"><span class="t"><b>${esc(nombre(c))}</b><small>${esc(autores(c))}</small></span><button data-d="quitar" data-id="${esc(c.id)}" aria-label="Quitar de la cuenta">✕</button></div>`).join('');
}

function descargas() {
  return '<h1>Descargas</h1>' + (bajadas.map(c => `<div class="fila"><button class="t" data-d="suena" data-id="${esc(c.id)}"><b>${esc(nombre(c))}</b><small>${esc(autores(c))}</small></button><button data-d="borra" data-id="${esc(c.id)}" aria-label="Borrar descarga">✕</button></div>`).join('') || '<p>No hay descargas en este teléfono.</p>') + porBajar();
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const { d, id } = b.dataset;
  if (d === 'bajar') return cola[pos] && descargar(cola[pos]);
  if (d === 'todas') return descargaTodo(pendientes(), b);
  if (d === 'quitar') { D.bajadas = (D.bajadas || []).filter(x => x.id !== id); guarda(); return pinta(); }
  if (d === 'suena') return toca(bajadas, bajadas.findIndex(x => x.id === id));
  if (!confirm('¿Borrar esta descarga?')) return;
  await (await caches.open(CAJA)).delete('/offline/' + id);
  bajadas = bajadas.filter(x => x.id !== id); anota();
  D.bajadas = (D.bajadas || []).filter(x => x.id !== id); guarda(); pinta();
});
