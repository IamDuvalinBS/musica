// Funciones inspiradas en Musify (gokadzev/Musify), reescritas para web.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const RADIOS = [['Capital London', 'https://media-ssl.musicradio.com/CapitalMP3'], ['Top Hits', 'https://cdn.onlyhitsradio.net/tophits'], ['bigFM', 'https://stream.bigfm.de/deutschland/mp3-128/'], ['KissFM 104.5', 'https://ice-11.spilarinn.is/kissfm']];
let D = { favs: [], listas: [], hist: [] };
try { Object.assign(D, JSON.parse(localStorage.getItem('musica')) || {}); } catch {}
const local = () => { try { localStorage.setItem('musica', JSON.stringify(D)); } catch {} };
const guarda = () => { D.ts = Date.now(); local(); clearTimeout(espera); espera = setTimeout(sube, 3000); };
let espera, usuario = null, doc = null;
let repite = false, pidiendo = false, vistas = [], cola = [], pos = 0, azar = false, resultados = [], yt = null, listo = false, pendiente = null, abierta = null;

// ───── Misma canción resubida (letra, fondo, video oficial...) ─────
const palabras = c => new Set(c.t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[([][^)\]]*[)\]]/g, ' ')
  .replace(/\b(lyrics?|letra|official|oficial|video|audio|visualizer|hd|4k|fondo|feat|ft)\b/g, ' ')
  .match(/[a-z0-9]+/g) || []);
function igual(x, y) {
  if (x.id === y.id) return true;
  const a = palabras(x), b = palabras(y), n = Math.min(a.size, b.size);
  return n > 0 && [...a].filter(p => b.has(p)).length / n >= 0.8;
}
const unicas = (lista, ya = []) => lista.reduce((r, c) => (r.some(x => igual(x, c)) || ya.some(x => igual(x, c)) ? r : [...r, c]), []);

// ───── Reproductor ─────
window.onYouTubeIframeAPIReady = () => {
  yt = new YT.Player('yt', { playerVars: { playsinline: 1, controls: 0 }, events: {
    onReady: () => { listo = true; if (pendiente) yt.loadVideoById(pendiente); },
    onStateChange: e => {
      if (e.data === 0) { if (repite) yt.playVideo(); else salta(1); }
      if (e.data === 1 || e.data === 2) estado(e.data === 1);
    },
    onError: () => salta(1)
  } });
};
function toca(lista, i) {
  cola = [...lista]; pos = i;
  const c = cola[pos];
  $('#radio').pause();
  $('#dock').hidden = false; $('#video').hidden = false; $('#letra').hidden = true;
  $('#ahora').innerHTML = `<b>${esc(c.t)}</b><small>${esc(c.a)}</small>`;
  if (listo) yt.loadVideoById(c.id); else pendiente = c.id;
  D.hist = [c, ...D.hist].slice(0, 200); guarda();
  corazon(); estado(true);
  if (pos >= cola.length - 1) rellena();
}

// Reproducción automática: al llegar a la última, agrega más del mismo artista
async function rellena() {
  const lista = cola, c = lista[pos];
  if (pidiendo === lista) return;
  pidiendo = lista;
  try {
    const pide = async u => { const r = await fetch(u); return r.ok ? r.json() : []; };
    const ya = [...lista, ...D.hist.slice(0, 30)];
    let nuevas = unicas(await pide('/api/mix?v=' + c.id), ya);
    if (!nuevas.length) nuevas = unicas(await pide('/api/buscar?q=' + encodeURIComponent(c.a || c.t)), ya);
    if (cola === lista) cola.push(...nuevas);
  } catch {} finally { if (pidiendo === lista) pidiendo = false; }
}

const PLAY = 'M8 5v14l11-7z', PAUSA = 'M6 5h4v14H6zm8 0h4v14h-4z';
function estado(sonando) {
  $('#play path')?.setAttribute('d', sonando ? PAUSA : PLAY);
  const c = cola[pos];
  if (c) window.App?.estado(c.t, c.a, sonando); // notificación de la app Android
}
const corazon = () => { $('#gusta').textContent = D.favs.some(f => f.id === cola[pos]?.id) ? '♥' : '♡'; };
const reloj = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
setInterval(() => {
  if (!listo || !cola.length) return;
  const t = yt.getCurrentTime?.() || 0, d = yt.getDuration?.() || 0;
  $('#barra').max = d || 100; $('#barra').value = t;
  $('#t1').textContent = reloj(t); $('#t2').textContent = reloj(d);
}, 500);
document.addEventListener('input', e => { if (e.target.id === 'barra' && listo) yt.seekTo(+e.target.value, true); });

// Botones de la notificación y de los audífonos
window.mando = x => {
  if (x === 'sig') return salta(1);
  if (x === 'ant') return salta(-1);
  const r = $('#radio');
  if (!cola.length) { x === 'play' ? r.play() : r.pause(); return window.App?.estado('Radio en vivo', 'Mambo Music', x === 'play'); }
  if (listo) x === 'play' ? yt.playVideo() : yt.pauseVideo();
};
let saltos = 0, ultimo = 0;
async function salta(d) {
  if (!cola.length) return;
  if (d === 1 && !azar && pos >= cola.length - 1) await rellena();
  const ahora = Date.now(); saltos = ahora - ultimo < 3000 ? saltos + 1 : 0; ultimo = ahora;
  if (saltos > 5) return; // evita un bucle si todo falla
  const i = azar ? Math.floor(Math.random() * cola.length) : (pos + d + cola.length) % cola.length;
  toca(cola, i);
}

// ───── Cuenta de Google (Firebase): favoritos, listas e historial en la nube ─────
if (window.firebase) {
  firebase.initializeApp({ apiKey: 'AIzaSyAcS58AJUF-S3R2duqd8PycGFHWwjZYLng', authDomain: 'maxi-bot-b7dfc.firebaseapp.com', projectId: 'maxi-bot-b7dfc', appId: '1:245481846097:web:32c840fe292fc3dbb34f70' });
  firebase.auth().onAuthStateChanged(async u => {
    usuario = u; doc = null;
    $('#cuenta').textContent = u ? 'Salir' : 'Entrar con Google';
    if (!u) return;
    try {
      const ref = firebase.firestore().collection('musica').doc(u.uid);
      const nube = (await ref.get({ source: 'server' })).data();
      if (usuario !== u) return;
      const remoto = nube ? JSON.parse(nube.json) : null;
      if (!D.uid) D = junta(remoto, D); // primera vez: junta lo del teléfono con la nube
      else if (D.uid !== u.uid || (remoto && remoto.ts > (D.ts || 0))) D = remoto || { favs: [], listas: [], hist: [] };
      D.uid = u.uid; doc = ref; if (D.gustos) $('#alta')?.remove(); local(); sube(); pinta();
    } catch (e) { console.error(e); alert('No pude sincronizar tu cuenta: ' + (e.code || e.message)); }
  });
}
function junta(a, b) {
  if (!a) return b;
  const porId = (x, y) => [...x, ...y.filter(c => !x.some(d => d.id === c.id))];
  const listas = a.listas.map(l => ({ ...l, c: porId(l.c, b.listas.find(m => m.n === l.n)?.c || []) }));
  return { gustos: a.gustos || b.gustos, favs: porId(a.favs, b.favs), listas: [...listas, ...b.listas.filter(l => !a.listas.some(m => m.n === l.n))], hist: [...b.hist, ...a.hist].slice(0, 200), ts: Date.now() };
}
function sube() {
  if (doc) return doc.set({ json: JSON.stringify(D) , ts: D.ts || Date.now() }).catch(e => console.error(e));
}
async function cuenta() {
  if (!window.firebase) return alert('Sin conexión con Google.');
  if (usuario) {
    sube(); // sin internet queda pendiente; no bloquea el cierre
    await firebase.auth().signOut();
    D = { favs: [], listas: [], hist: [] }; local(); return pinta();
  }
  if (window.App?.google) return window.App.google(); // en la app Android
  try { await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()); }
  catch (e) { alert('No se pudo entrar: ' + e.code); }
}

// ───── Vistas ─────
function filas(canciones, quitar) {
  vistas = canciones;
  if (!canciones.length) return '';
  return `<div class="rejilla">` + canciones.map((c, i) => `<div class="fila"><button class="por" data-a="toca" data-i="${i}" aria-label="Reproducir"><img src="${portada(c)}" alt=""></button>
    <button class="t" data-a="toca" data-i="${i}">${esc(c.t)}<small>${esc(c.a)}</small></button>
    <button data-a="fav" data-i="${i}" aria-label="Favorito">${D.favs.some(f => f.id === c.id) ? '♥' : '♡'}</button>
    <button data-a="${quitar ? 'quita' : 'agrega'}" data-i="${i}" aria-label="${quitar ? 'Quitar de la lista' : 'Agregar a una lista'}">${quitar ? '✕' : '＋'}</button></div>`).join('') + '</div>';
}
const masOidas = campo => Object.entries(D.hist.reduce((n, c) => (n[c[campo]] = (n[c[campo]] || 0) + 1, n), Object.create(null)))
  .sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `<div class="fila"><span class="t">${esc(k)}</span>${v}</div>`).join('');

function pinta() {
  const p = location.hash.slice(1) || 'inicio';
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + (['listas', 'recap'].includes(p) ? 'favoritos' : p)));
  const vacio = t => `<p>${t}</p>`;
  let h = '';
  if (p === 'inicio') h = inicio();
  else if (p === 'favoritos') h = `<h1>Favoritos</h1>${filas(D.favs) || vacio('Toca ♡ en una canción para guardarla aquí.')}`;
  else if (p === 'listas') {
    const l = D.listas[abierta];
    h = l ? `<h1>${esc(l.n)}</h1><p><button data-a="volver">Volver</button> <button data-a="borra">Borrar lista</button></p><br>${filas(l.c, true) || vacio('Agrega canciones con ＋.')}`
      : `<h1>Listas</h1><form data-f="lista"><input name="v" placeholder="Nombre de la lista" required maxlength="40"><button class="pri">Crear lista</button></form>${D.listas.map((x, i) => `<div class="fila"><button class="t" data-a="abre" data-i="${i}">${esc(x.n)}<small>${x.c.length} canciones</small></button></div>`).join('')}`;
  } else if (p === 'recap') h = `<h1>Recap</h1>${D.hist.length ? `<p>Tus últimas ${D.hist.length} reproducciones.</p><h2>Canciones</h2>${masOidas('t')}<h2>Artistas</h2>${masOidas('a')}` : vacio('Escucha algo y vuelve.')}`;
  else if (p === 'radio') h = `<h1>Radio en vivo</h1>${RADIOS.map((r, i) => `<div class="fila"><button class="t" data-a="radio" data-i="${i}">${r[0]}</button></div>`).join('')}<button data-a="para">Detener radio</button>`;
  else h = `<h1>Buscar</h1><form data-f="buscar"><input name="v" type="search" placeholder="Canción o artista" required><button class="pri">Buscar</button></form><div id="res" style="display:block">${filas(resultados.length ? resultados : D.hist.filter((c, i, a) => a.findIndex(x => x.id === c.id) === i).slice(0, 10))}</div>`;
  if (['favoritos', 'listas', 'recap'].includes(p)) h = `<div class="tabs">${[['favoritos', 'Me gusta'], ['listas', 'Listas'], ['recap', 'Recap']].map(([k, n]) => `<a href="#${k}" class="${k === p ? 'on' : ''}">${n}</a>`).join('')}</div>` + h;
  $('#view').innerHTML = h;
}

// ───── Eventos ─────
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, v = f.v.value.trim();
  if (!v) return;
  if (f.dataset.f === 'lista') { D.listas.push({ n: v, c: [] }); guarda(); return pinta(); }
  $('#res').textContent = 'Buscando…';
  try {
    const r = await fetch('/api/buscar?q=' + encodeURIComponent(v)), d = await r.json();
    if (!r.ok) throw new Error(d.e);
    resultados = unicas(d);
    if (!d.length && $('#res')) return void ($('#res').textContent = 'Sin resultados.');
    if ($('#res')) pinta();
  } catch (err) { if ($('#res')) $('#res').textContent = err.message || 'No se pudo buscar.'; }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a, i = +b.dataset.i, c = vistas[i];
  if (a === 'toca') return location.hash === '#buscar' ? toca([c], 0) : toca(vistas, i);
  if (a === 'rep') { repite = !repite; return b.classList.toggle('on', repite); }
  if (a === 'gusta') {
    const x = cola[pos], k = D.favs.findIndex(f => f.id === x?.id);
    if (!x) return;
    k < 0 ? D.favs.push(x) : D.favs.splice(k, 1);
    guarda(); corazon(); return pinta();
  }
  if (a === 'cuenta') return cuenta();
  if (a === 'estante') return toca(EST[b.dataset.k], i);
  if (a === 'gustos') return preguntas();
  if (a === 'cerrar') return $('#dock').classList.remove('full');
  if (a === 'sig') return salta(1);
  if (a === 'ant') return salta(-1);
  if (a === 'azar') { azar = !azar; return b.classList.toggle('on', azar); }
  if (a === 'pausa') { if (listo) yt.getPlayerState() === 1 ? yt.pauseVideo() : yt.playVideo(); return; }
  if (a === 'tema') { const d = document.documentElement.dataset; d.theme = d.theme === 'light' ? '' : 'light'; try { localStorage.setItem('tema', d.theme); } catch {} return; }
  if (a === 'radio') {
    if (listo) yt.stopVideo();
    pendiente = null; cola = []; $('#dock').hidden = true;
    $('#radio').src = RADIOS[i][1];
    window.App?.estado('Radio en vivo', RADIOS[i][0], true);
    return $('#radio').play().catch(() => alert('Esa radio no respondió.'));
  }
  if (a === 'para') { window.App?.estado('Radio en vivo', 'Detenida', false); return $('#radio').pause(); }
  if (a === 'letra') {
    const s = cola[pos], el = $('#letra');
    if (!el.hidden || !s) return void (el.hidden = true);
    el.hidden = false; el.textContent = 'Buscando letra…';
    const q = s.t.replace(/[([][^)\]]*[)\]]/g, '') + (s.t.includes(' - ') ? '' : ' ' + s.a);
    try {
      const d = await (await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q.trim()))).json();
      if (cola[pos] === s) el.textContent = d.find(x => x.plainLyrics)?.plainLyrics || 'No encontré la letra.';
    } catch { el.textContent = 'No se pudo cargar la letra.'; }
    return;
  }
  if (a === 'abre') abierta = i;
  if (a === 'volver') abierta = null;
  if (a === 'borra') { if (!confirm('¿Borrar esta lista?')) return; D.listas.splice(abierta, 1); abierta = null; }
  if (a === 'fav') { const k = D.favs.findIndex(f => f.id === c.id); k < 0 ? D.favs.push(c) : D.favs.splice(k, 1); }
  if (a === 'quita') D.listas[abierta].c.splice(i, 1);
  if (a === 'agrega') {
    if (!D.listas.length) return alert('Primero crea una lista en la pestaña Listas.');
    const n = +prompt('¿A cuál lista?\n' + D.listas.map((l, k) => `${k + 1}. ${l.n}`).join('\n'));
    const l = D.listas[n - 1];
    if (!l) return;
    if (!l.c.some(x => x.id === c.id)) l.c.push(c);
  }
  guarda(); pinta();
});

try { document.documentElement.dataset.theme = localStorage.getItem('tema') || ''; } catch {}
addEventListener('hashchange', () => { abierta = null; pinta(); });
pinta();
if (!D.gustos) preguntas();

// Tocar la barra pequeña abre el reproductor completo
$('#ahora').addEventListener('click', () => $('#dock').classList.add('full'));
