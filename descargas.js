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
  if (!window.App?.baja) return fetch('/api/offline?v=' + id);
  return new Promise((ok, mal) => {
    window.bajada = (v, error) => {
      if (v !== id) return;
      if (error) return mal(new Error(error));
      ok(fetch('/api/nativo?v=' + id));
    };
    App.baja(id);
  });
}

async function descargar(c) {
  if (bajadas.some(x => x.id === c.id)) return alert('Ya está en tus descargas.');
  boton.disabled = true; boton.textContent = 'Descargando…';
  try {
    const r = await pideAudio(c.id);
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).e || r.status);
    const audio = await r.blob();
    if (!audio.size) throw new Error('archivo vacío');
    await (await caches.open(CAJA)).put('/offline/' + c.id, new Response(audio, { headers: { 'content-type': 'audio/mp4' } }));
    window.App?.limpia?.(c.id);
    bajadas.unshift({ id: c.id, t: c.t, a: c.a }); anota();
    navigator.storage?.persist?.();
    alert('Lista. Está en el menú, en Descargas.');
    if (location.hash === '#descargas') pinta();
  } catch (e) { alert('No se pudo descargar: ' + e.message); }
  finally { boton.disabled = false; boton.textContent = 'Descargar'; }
}

async function suena(id) {
  const r = await (await caches.open(CAJA)).match('/offline/' + id);
  if (!r) return alert('Ese audio ya no está guardado. Bórralo y descárgalo otra vez.');
  if (urlActual) URL.revokeObjectURL(urlActual);
  urlActual = URL.createObjectURL(await r.blob());
  sonandoId = id; audioLocal.src = urlActual; audioLocal.hidden = false;
  if (listo) yt.pauseVideo();
  audioLocal.play();
}

audioLocal.addEventListener('ended', () => {
  const i = bajadas.findIndex(x => x.id === sonandoId);
  if (bajadas[i + 1]) suena(bajadas[i + 1].id);
});

function descargas() {
  return '<h1>Descargas</h1>' + (bajadas.map(c => `<div class="fila"><button class="t" data-d="suena" data-id="${esc(c.id)}"><b>${esc(c.t)}</b><small>${esc(c.a)}</small></button><button data-d="borra" data-id="${esc(c.id)}" aria-label="Borrar descarga">✕</button></div>`).join('') || '<p>Aún no has descargado nada.</p>');
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const { d, id } = b.dataset;
  if (d === 'bajar') return cola[pos] && descargar(cola[pos]);
  if (d === 'suena') return suena(id);
  if (!confirm('¿Borrar esta descarga?')) return;
  await (await caches.open(CAJA)).delete('/offline/' + id);
  bajadas = bajadas.filter(x => x.id !== id); anota(); pinta();
});
