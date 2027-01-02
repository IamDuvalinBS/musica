// Funciones inspiradas en Musify (gokadzev/Musify), reescritas para web.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let D = { favs: [], listas: [], hist: [] };
try { Object.assign(D, JSON.parse(localStorage.getItem('musica')) || {}); } catch {}
const local = () => { try { localStorage.setItem('musica', JSON.stringify(D)); } catch {} };
let usuario = null, doc = null;
const guarda = () => { D.ts = Date.now(); local(); };
// Para gastar pocas escrituras: se sube al cerrar la app (y al abrirla, si algo quedó pendiente)
const subePendiente = () => doc && D.ts > (D.subido || 0) ? sube() : null;
window.cerrando = () => {
  try { recuerda(); P()?.pauseVideo?.(); } catch {}
  local(); subePendiente();
};
let contada = false, repite = false, pidiendo = false, vistas = [], cola = [], pos = 0, azar = false, resultados = [], discos = [], yt = null, listo = false, pendiente = null, abierta = null;

// Título y artistas para mostrar (el título original se sigue usando para letras y repetidas)
function partes(c) {
  const plano = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const extra = /v[ií]deo|oficial|official|letra|lyric|audio|visualizer|estreno|\bfrom\b|[aá]lbum|\bhd\b|\b4k\b|\bfeat\b|\bft\b/i;
  const canal = c.a.replace(/\s*-\s*topic$|vevo$/i, '').replace(/ y \d+ más$/i, '').trim();
  const t = c.t.replace(/(\d)\s*[-–]\s*(?=\d)/g, '$1-').replace(/[([{【][^)\]}】]*[)\]}】]/g, x => extra.test(x) ? ' ' : x)
    .replace(/\b(v[ií]deo|audio)\s+(oficial|official)\b|\b(official|oficial)\s+(music\s+)?(video|audio)\b/gi, ' ')
    .replace(/\s(feat|ft)\.?\s.*$/i, '');
  const p = t.split(/(?:^|\s+)[-–—](?=\s|$)|\||\/\//).map(x => x.trim()).filter(Boolean);
  if (p.length < 2) return [p[0] || c.t, canal];
  const k = plano(canal), i = p.findIndex(x => k && plano(x).includes(k));
  if (i >= 0) return [p[i ? 0 : 1], p[i]];
  return [p[1], p[0]]; // lo normal en YouTube es "Artista - Título"
}
const nombre = c => c.m?.t || partes(c)[0];
const autores = c => c.m?.a || c.a.replace(/\s*-\s*topic$|vevo$/i, '');

// Pide la ficha real (título, artistas y portada del álbum) una sola vez por canción
const fichas = {};
function ficha(c) {
  if (!c || c.m !== undefined || fichas[c.id]) return;
  const [t, a] = partes(c);
  const q = new URLSearchParams({ t: c.t, a: c.a, q: `${t} ${a.split(/,| & | x /i)[0]}` });
  fichas[c.id] = fetch('/api/ficha?' + q).then(r => r.ok ? r.json() : Promise.reject()).then(m => {
    c.m = m.t ? m : 0;
    local();
    if (cola[pos]?.id !== c.id) return;
    cola[pos].m = c.m;
    rotulo(cola[pos]);
    $('#mini').dataset.id = '';
    estado(andando);
  }).catch(() => {}).finally(() => delete fichas[c.id]);
}
const rotulo = c => $('#ahora').innerHTML = `<b>${esc(nombre(c))}</b><small>${esc(autores(c))}</small>`;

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
let quitadas = []; // lo que se borró de la fila: el relleno automático no lo vuelve a poner
const unicas = (lista, ya = []) => lista.reduce((r, c) => (r.some(x => igual(x, c)) || ya.some(x => igual(x, c)) ? r : [...r, c]), []);

// ───── Reproductor ─────
// Dos reproductores: el que suena (yt) y el de relevo para mezclar
let otro = null, cruce = null;
const crea = (id, listoYa) => new YT.Player(id, { playerVars: { playsinline: 1, controls: 0, cc_load_policy: 0 }, events: {
  onReady: listoYa,
  onApiChange: e => sinSubs(e.target),
  onStateChange: e => {
    if (e.data === 1) sinSubs(e.target);
    if (e.target !== yt) return;
    if (e.data === 0) {
      if (repite) yt.playVideo();
      else if (!A.auto && !azar && pos >= cola.length - 1) estado(false);
      else salta(1);
    }
    if (e.data === 2) finCruce();
    if (e.data === 1 || e.data === 2) estado(e.data === 1);
  },
  onError: e => {
    if (e.target !== yt) return;
    const c = cola[pos];
    if (c && A.video && c.v) { c.v = ''; return yt.loadVideoById(c.id); } // el video no deja reproducirse: vuelve al audio
    salta(1);
  }
} });
const sinSubs = p => ['captions', 'cc'].forEach(m => { p?.setOption?.(m, 'track', {}); p?.unloadModule?.(m); });
window.onYouTubeIframeAPIReady = () => {
  yt = crea('yt', () => { listo = true; yt.setVolume(A.volumen); if (pendiente) yt.loadVideoById(pendiente); else if (previa && cola.length) yt.cueVideoById(videoDe(cola[pos].id), previa.t); });
};
const conMezcla = () => !A.ahorro && (A.fundido > 0 || A.seguido);
function preparaRelevo() {
  if (!otro && listo && conMezcla()) otro = crea('yt2', () => { otro.listo = true; });
}
function finCruce() {
  if (!cruce) return;
  clearInterval(cruce); cruce = null;
  otro.stopVideo(); yt.setVolume(A.volumen);
}
// Hace cuánto sonó (0 = la última); -1 si no está en el historial
const hace = c => D.hist.findIndex(h => igual(h, c));
let desde = 0;
addEventListener('visibilitychange', () => { desde = 0; });
const quedanNuevas = () => cola.filter((c, i) => i !== pos && hace(c) < 0).length;
const sinRepe = () => A.azar === 'variado';
const previas = []; // lo que ya pasó, para que Anterior sí regrese
let anunciada = {};
function siguiente(d) {
  if (d < 0) return elige(d);
  const k = [cola[pos]?.id, cola.length, azar, A.azar].join();
  if (anunciada.k !== k) anunciada = { k, i: elige(d) };
  return anunciada.i;
}
function elige(d) {
  const n = cola.length;
  if (!azar && (!sinRepe() || d < 0)) return (pos + d + n) % n;
  // En orden a partir de la actual
  const otras = cola.map((c, k) => (pos + 1 + k) % n).filter(i => i !== pos);
  if (!otras.length) return pos;
  const alguna = l => l[Math.floor(Math.random() * l.length)];
  if (!sinRepe()) return alguna(otras);
  const nuevas = otras.filter(i => hace(cola[i]) < 0);
  if (nuevas.length) return azar ? alguna(nuevas) : nuevas[0];
  // Si ya sonaron todas, va la que lleva más tiempo sin sonar
  return otras.reduce((a, b) => hace(cola[b]) > hace(cola[a]) ? b : a);
}
function cruzar() {
  if (cruce || enLocal || !otro?.listo || bajadas.some(x => x.id === cola[pos + 1]?.id) || repite || (!azar && pos >= cola.length - 1)) return;
  if (sinRepe() && A.auto && !quedanNuevas()) return void rellena(); // primero trae canciones nuevas
  const i = siguiente(1), viejo = yt, dura = Math.max(A.fundido, 1) * 1000, pedido = Date.now();
  let inicio = 0;
  yt = otro; otro = viejo;
  yt.setVolume(A.fundido ? 0 : A.volumen); yt.loadVideoById({ videoId: videoDe(cola[i].id), startSeconds: arranque(videoDe(cola[i].id)) });
  yt.getIframe().classList.remove('espera'); viejo.getIframe().classList.add('espera');
  toca(cola, i, true);
  cruce = setInterval(() => {
    if (!inicio && (yt.getPlayerState() === 1 || Date.now() - pedido > 6000)) inicio = Date.now();
    if (!inicio) return;
    const k = Math.min(1, (Date.now() - inicio) / dura);
    if (A.fundido) { yt.setVolume(A.volumen * k); viejo.setVolume(A.volumen * (1 - k)); }
    if (k === 1) finCruce();
  }, 200);
}
function toca(lista, i, mezclando) {
  if (!mezclando) finCruce();
  if (cola[pos] && cola[pos].id !== lista[i].id && previas.at(-1)?.id !== lista[i].id) previas.push(cola[pos]);
  if (previas.length > 50) previas.shift();
  const elegida = lista[i];
  cola = lista.filter((x, k) => k === i || (!igual(x, elegida) && lista.findIndex(y => igual(x, y)) === k));
  pos = cola.indexOf(elegida); contada = false;
  const c = cola[pos];
  $('#dock').hidden = false; $('#video').hidden = false; $('#letra').hidden = true;
  rotulo(c);
  ficha(c); ficha(cola[pos + 1]);
  enLocal = bajadas.some(x => x.id === c.id);
  if (enLocal) { finCruce(); pendiente = null; if (listo) yt.pauseVideo(); suena(c.id); }
  else { audioLocal.pause(); if (!mezclando) { if (listo) { yt.setVolume(A.volumen); cargaVideo(c.id); } else pendiente = c.id; } }
  preparaRelevo();
  buscaCortes(c.id);
  if (cola[pos + 1]) buscaClip(cola[pos + 1]).then(() => cola[pos + 1] && buscaCortes(videoDe(cola[pos + 1].id))); // la siguiente ya queda consultada
  D.hist = [c, ...D.hist].slice(0, 500); if (A.recientes) D.rec = [c, ...(D.rec || []).filter(x => x.id !== c.id)].slice(0, A.cuantos); guarda();
  corazon(); estado(true);
  if (A.auto && (pos >= cola.length - 3 || (sinRepe() && quedanNuevas() < 3))) rellena();
}

// Reproducción automática: al llegar a la última, agrega más del mismo artista
let espera_mas = null;
function rellena() {
  if (pidiendo !== cola) espera_mas = trae_mas();
  return espera_mas;
}
const revuelve = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const pide = async u => { const r = await fetch(u); return r.ok ? r.json() : []; };
// Canciones de artistas parecidos, distintas cada vez
async function parecidas(artista) {
  if (!artista) return [];
  const gustos = new Set([...D.hist.map(h => h.a), ...(D.gustos?.artistas || [])].map(x => x.toLowerCase()));
  const l = revuelve(await pide('/api/similares?mas=1&a=' + encodeURIComponent(artista)))
    .sort((x, y) => gustos.has(y.a.toLowerCase()) - gustos.has(x.a.toLowerCase())).slice(0, 6);
  return (await Promise.all(l.map(async x => {
    const [v] = await busca(`${x.a} ${x.t}`);
    return v && { id: v.id, t: x.t, a: x.a };
  }))).filter(Boolean);
}
const maxPorArtista = (l, max) => { const n = {}; return l.filter(c => (n[c.a] = (n[c.a] || 0) + 1) <= max); };

let semilla = null; // la canción que tú elegiste; de ella salen las siguientes
function estacion(c) { quitadas = []; semilla = c; azar = false; toca([c], 0); }
// Si el canal es disquera o de letras, el artista se toma del título
const artistaDe = c => {
  const a = c.a.replace(/\s*-\s*topic$|vevo$|\bofficial\b|\boficial\b/gi, '').trim();
  return /records|music|m[uú]sica|hype|lyrics|letras/i.test(a) ? c.t.split(/\s*[-–—|]\s+/)[0].replace(/[([].*/, '').trim() : a;
};

async function trae_mas() {
  const lista = cola, c = lista.includes(semilla) ? semilla : lista[pos];
  pidiendo = lista;
  try {
    const ya = [...lista, ...D.hist, ...quitadas];
    const mezclaDe = async x => unicas(await pide('/api/mix?f=3&v=' + x.id).catch(() => []), ya);
    let [mix, otras] = await Promise.all([mezclaDe(c), parecidas(artistaDe(c)).catch(() => [])]);
    if (!mix.length && lista[pos] !== c) mix = await mezclaDe(lista[pos]);
    // Dos del mix de tu canción por cada una de un artista parecido
    const pares = Array.from({ length: Math.ceil(mix.length / 2) }, (x, k) => mix.slice(k * 2, k * 2 + 2));
    const turnos = Array.from({ length: Math.max(pares.length, otras.length) }, (x, k) => [...(pares[k] || []), otras[k]].filter(Boolean));
    let nuevas = maxPorArtista(unicas(turnos.flat(), ya), 2);
    // Si casi todo ya lo oíste y quedan pocas, se permiten más del mismo artista y algunas repetidas de antes
    if (nuevas.length < 10) {
      const masMix = unicas(await pide('/api/mix?f=3&v=' + c.id).catch(() => []), [...lista, ...D.hist.slice(0, 30), ...quitadas, ...nuevas]);
      nuevas = [...nuevas, ...maxPorArtista(masMix, 5)].slice(0, 15);
    }
    if (!nuevas.length) nuevas = unicas(await pide('/api/buscar?v=3&q=' + encodeURIComponent(artistaDe(c) || c.t)), ya);
    if (cola === lista) cola.push(...unicas(nuevas, quitadas));
  } catch {} finally { if (pidiendo === lista) pidiendo = false; }
}

// Botón atrás del teléfono: primero cierra lo que esté encima
window.atras = () => {
  const menu = $('#menu').classList, dock = $('#dock').classList;
  if ($('#juego')) location.hash = 'juegos';
  else if ($('#hoja')) $('#hoja').remove();
  else if (menu.contains('abierto')) menu.remove('abierto');
  else if ($('#cola').classList.contains('abierta')) $('#cola [data-q=lista]').click();
  else if (dock.contains('full') && dock.contains('grande')) dock.remove('grande');
  else if (dock.contains('full')) dock.remove('full');
  else return false;
  return true;
};

const PLAY = 'M8 5v14l11-7z', PAUSA_ = '';
let PAUSA = 'M6 5h4v14H6zm8 0h4v14h-4z';
let andando = false;
function estado(sonando) {
  andando = sonando;
  if (sonando && !enLocal) audioLocal.pause();
  if (cola[pos]) {
    const c = cola[pos];
    window.App?.estado(nombre(c), autores(c), sonando);
    // Las portadas de YouTube Music solo las acepta la APK nueva (caratulaYt)
    if (c.m?.f && window.App?.caratula && (c.m.f.includes('dzcdn.net') || window.App.caratulaYt)) window.App.caratula(c.m.f); else window.App?.portada?.(c.id);
    marcas();
  } // notificación de Android
  if (navigator.mediaSession && window.MediaMetadata && cola[pos]) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: nombre(cola[pos]), artist: autores(cola[pos]), artwork: [{ src: cola[pos].m?.f || portada(cola[pos]) }] });
    navigator.mediaSession.playbackState = sonando ? 'playing' : 'paused';
  }
  $('#play path')?.setAttribute('d', sonando ? PAUSA : PLAY);
}
const esFav = () => D.favs.some(f => f.id === cola[pos]?.id);
const marcas = () => window.App?.marcas?.(esFav(), repite); // corazón y repetir de la notificación
const corazon = () => { $('#gusta').textContent = esFav() ? '♥' : '♡'; marcas(); };
const reloj = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let antesT = Date.now(), sinGuardar = 0, aviso = '';
// Partes sin música (intros, créditos), marcadas por la comunidad de SponsorBlock
const cortes = {};
let cambio = 0;
const consultas = {};
function buscaCortes(id) {
  cambio = Date.now();
  if (!A.relleno || cortes[id]) return Promise.resolve();
  return consultas[id] ||= consultaCortes(id).finally(() => delete consultas[id]);
}
async function consultaCortes(id) {
  try {
    const r = await fetch(`https://sponsor.ajay.app/api/skipSegments?videoID=${id}&categories=["music_offtopic","intro","outro"]`);
    cortes[id] = r.ok ? (await r.json()).map(x => x.segment) : [];
  } catch {}
}
// Si la canción trae intro sin música, arranca ya después de ella (sin corte a medias)
// Los cortes los marca gente voluntaria y a veces están mal: solo se aceptan al principio o al final
const arranque = id => (A.relleno && cortes[id]?.find(([a, b]) => a < 8 && b - a <= 45)?.[1]) || 0;
const creible = (a, b, d) => b - a <= 45 && d > 0 && b - a < d * .3 && (a < 8 || b >= d - 6);
// La versión con video de una canción; c.v queda guardado ('' = no tiene)
const videoDe = id => (A.video && cola.find(x => x.id === id)?.v) || id;
async function buscaClip(c) {
  if (!A.video || !c || c.v !== undefined || !c.m?.f?.includes('googleusercontent')) return;
  const q = new URLSearchParams({ q: `${nombre(c)} ${autores(c).split(/,| & | y /)[0]} video oficial`, t: nombre(c) });
  try {
    const r = await Promise.race([fetch('/api/clip?' + q), new Promise((_, mal) => setTimeout(mal, 2500))]);
    c.v = (await r.json()).id || '';
  } catch {}
}
function cargaVideo(id) {
  const sigue = () => cola[pos]?.id === id && !enLocal;
  const pon = v => { if (sigue()) yt.loadVideoById({ videoId: v, startSeconds: arranque(v) }); };
  const conCortes = () => {
    const v = videoDe(id);
    if (!A.relleno || cortes[v]) return pon(v);
    Promise.race([buscaCortes(v), new Promise(r => setTimeout(r, 1500))]).then(() => pon(v));
  };
  const c = cola.find(x => x.id === id);
  yt.pauseVideo(); // que no siga sonando la anterior mientras se consulta
  buscaClip(c).then(() => sigue() && conCortes());
}
function recorta(t, d) {
  const x = A.relleno && Date.now() - cambio > 2000 && cortes[videoDe(cola[pos].id)]?.find(([a, b]) => creible(a, b, d) && t >= a && t < b - 1 && (a >= 8 || t < 1.5)); // una intro ya empezada no se corta
  if (!x) return false;
  if (x[1] < d - 3) P().seekTo(x[1], true);
  else if (repite) P().seekTo(0, true);
  else { cambio = Date.now(); if (!A.auto && !azar && pos >= cola.length - 1) P().pauseVideo(); else salta(1); }
  return true;
}
function recuerda() {
  const s = P()?.getPlayerState?.();
  if (!cola.length || (s !== 1 && s !== 2)) return;
  const i = Math.max(0, pos - 10);
  try { localStorage.setItem('ultima', JSON.stringify({ cola: cola.slice(i, i + 50), pos: pos - i, t: P().getCurrentTime(), d: P().getDuration() })); } catch {}
}
addEventListener('pagehide', () => { recuerda(); local(); subePendiente(); }); // en el navegador
document.addEventListener('visibilitychange', () => { if (document.hidden) { recuerda(); local(); } });
setInterval(() => {
  const ahora = Date.now(), paso = Math.min(60, (ahora - antesT) / 1000); antesT = ahora;
  if (!(listo || enLocal) || !cola.length) return;
  preparaRelevo();
  const s = P().getPlayerState?.();
  if (s === 1) {
    if (!enLocal) sinSubs(yt); // YouTube a veces los vuelve a prender solo
    D.seg ||= {}; D.seg[lunes()] = (D.seg[lunes()] || 0) + paso;
    if ((sinGuardar += paso) >= 30) { sinGuardar = 0; guarda(); }
  }
  desde = s === 1 ? desde || Date.now() : 0; // YouTube muestra título y logo unos segundos
  $('#tapa').style.backgroundImage = !enLocal && s === 1 && yt.getCurrentTime() > 3 && Date.now() - desde > 4000 ? '' : `url(${portada(cola[pos])})`;
  if (s !== 1 && s !== 2) return;
  recuerda();
  const t = P().getCurrentTime?.() || 0, d = P().getDuration?.() || 0;
  $('#barra').max = d || 100; $('#barra').value = t;
  const marca = `${cola[pos].id} ${s} ${Math.round(d)} ${Math.floor(t / 5)}`;
  if (marca !== aviso) { aviso = marca; window.App?.progreso?.(Math.round(t * 1000), Math.round(d * 1000)); }
  if (s === 1 && recorta(t, d)) return;
  if (!contada && t > 30) { contada = true; cuentaEscucha(cola[pos]); }
  if (conMezcla() && d > 30 && d - t <= Math.max(A.fundido, 0.8) + 1.5) cruzar();
  $('#t1').textContent = reloj(t); $('#t2').textContent = reloj(d);
}, 500);
document.addEventListener('input', e => { if (e.target.id === 'barra' && (listo || enLocal)) P().seekTo(+e.target.value, true); });

// Botones de la notificación y de los audífonos
window.mando = x => {
  if (x === 'fav') return $('#gusta').click();
  if (x === 'rep') return $('[data-a=rep]').click();
  if (x.startsWith('seek:')) return (listo || enLocal) && P().seekTo(x.slice(5) / 1000, true);
  if (x === 'sig') return salta(1);
  if (x === 'ant') return salta(-1);
  if (listo || enLocal) x === 'play' ? P().playVideo() : P().pauseVideo();
};
let saltos = 0, ultimo = 0;
// Posición de la canción que sigue (en aleatorio se sortea una sola vez)
let sorteo = {};
function siguiente(d) {
  const n = cola.length;
  if (!azar || d < 0 || n < 2) return (pos + d + n) % n;
  if (sorteo.de !== cola[pos] || !cola.includes(sorteo.a) || sorteo.a === cola[pos]) {
    const otras = cola.filter((c, k) => k !== pos);
    sorteo = { de: cola[pos], a: otras[Math.floor(Math.random() * otras.length)] };
  }
  return cola.indexOf(sorteo.a);
}

async function salta(d) {
  if (!cola.length) return;
  if (d === 1 && A.auto && (sinRepe() ? !quedanNuevas() : !azar && pos >= cola.length - 1)) await rellena();
  const ahora = Date.now(); saltos = ahora - ultimo < 3000 ? saltos + 1 : 0; ultimo = ahora;
  if (saltos > 5) return; // evita un bucle si todo falla
  if (d < 0 && previas.length) {
    const c = previas.pop(), k = cola.findIndex(x => x.id === c.id);
    const lista = k < 0 ? [c, ...cola] : cola;
    cola = []; // así no se vuelve a apuntar en "atras"
    return toca(lista, Math.max(k, 0));
  }
  toca(cola, siguiente(d));
}

// ───── Cuenta de Google (Firebase): favoritos, listas e historial en la nube ─────
if (window.firebase) {
  firebase.initializeApp({ apiKey: 'AIzaSyAcS58AJUF-S3R2duqd8PycGFHWwjZYLng', authDomain: 'maxi-bot-b7dfc.firebaseapp.com', projectId: 'maxi-bot-b7dfc', appId: '1:245481846097:web:32c840fe292fc3dbb34f70' });
  firebase.auth().onAuthStateChanged(async u => {
    usuario = u; doc = null; perfil(u);
    $('#cuenta').textContent = u ? 'Salir' : 'Entrar con Google';
    if (!u) return;
    try {
      const mismo = D.uid === u.uid;
      const r = await pideRespaldo(u, '?desde=' + (mismo ? D.ts || 0 : 0));
      let remoto = r.status === 200 ? JSON.parse(await descomprime(r)) : null;
      const primeraVez = r.status === 404;
      if (primeraVez) { // trae una sola vez lo que estaba en Firestore
        const vieja = (await firebase.firestore().collection('musica').doc(u.uid).get({ source: 'server' })).data();
        remoto = vieja ? JSON.parse(vieja.json) : null;
      } else if (r.status !== 200 && r.status !== 204) throw new Error('respaldo ' + r.status);
      if (usuario !== u) return;
      if (!D.uid) D = junta(remoto, D); // primera vez: junta lo del teléfono con la nube
      else if (!mismo || (remoto && remoto.ts > (D.ts || 0))) D = remoto || { favs: [], listas: [], hist: [] };
      D.uid = u.uid; doc = u; if (D.gustos) $('#alta')?.remove();
      if (remoto) window.aplica?.();
      if (primeraVez) D.subido = 0; else if (D === remoto) D.subido = D.ts;
      local(); subePendiente(); pinta();
    } catch (e) { console.error(e); if (navigator.onLine) alert('No pude sincronizar tu cuenta: ' + (e.code || e.message)); }
  });
}
// El respaldo viaja y se guarda comprimido (ocupa unas 4 veces menos)
const comprime = t => new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
const descomprime = r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
const pideRespaldo = async (u, extra, opciones = {}) =>
  fetch('/api/respaldo' + extra, { ...opciones, headers: { authorization: 'Bearer ' + await u.getIdToken() } });
function junta(a, b) {
  if (!a) return b;
  const porId = (x, y) => [...x, ...y.filter(c => !x.some(d => d.id === c.id))];
  const listas = a.listas.map(l => ({ ...l, c: porId(l.c, b.listas.find(m => m.n === l.n)?.c || []) }));
  const seg = { ...b.seg }; for (const k in a.seg) seg[k] = Math.max(a.seg[k], seg[k] || 0);
  return { rec: porId(a.rec || [], b.rec || []).slice(0, 50), extra: a.extra || b.extra, bajadas: porId(a.bajadas || [], b.bajadas || []), seg, semanas: { ...b.semanas, ...a.semanas }, gustos: a.gustos || b.gustos, favs: porId(a.favs, b.favs), listas: [...listas, ...b.listas.filter(l => !a.listas.some(m => m.n === l.n))], hist: [...b.hist, ...a.hist].slice(0, 200), ts: Date.now() };
}
function sube() {
  window.empaca?.();
  if (!doc) return;
  // La foto de los datos se toma ya: al cerrar sesión, D se vacía enseguida
  const datos = D, u = doc, ts = D.ts || Date.now(), texto = JSON.stringify({ ...D, ts });
  return comprime(texto).then(cuerpo => pideRespaldo(u, '?ts=' + ts, { method: 'PUT', body: cuerpo })).then(r => {
    if (!r.ok) throw new Error('respaldo ' + r.status);
    datos.subido = ts; if (D === datos) local();
  }).catch(e => console.error(e));
}
async function cuenta() {
  if (!window.firebase) return alert('Sin conexión con Google.');
  if (usuario) {
    sube(); // sin internet queda pendiente; no bloquea el cierre
    await firebase.auth().signOut();
    D = { favs: [], listas: [], hist: [] }; local(); window.olvida?.(); return pinta();
  }
  if (window.App?.google) return window.App.google(); // en la app Android
  try { await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()); }
  catch (e) { alert('No se pudo entrar: ' + e.code); }
}

// ───── Vistas ─────
function filas(canciones, quitar) {
  vistas = canciones;
  if (!canciones.length) return '';
  return `<div class="rejilla">` + canciones.map((c, i) => `<div class="fila"><button class="por" data-a="toca" data-i="${i}" aria-label="Reproducir"><img src="${portada(c)}" alt="" loading="lazy" decoding="async"></button>
    <button class="t" data-a="toca" data-i="${i}"><b>${esc(nombre(c))}</b><small>${esc(autores(c))}</small></button>
    <button data-a="fav" data-i="${i}" aria-label="Favorito">${D.favs.some(f => f.id === c.id) ? '♥' : '♡'}</button>
    <button data-a="${quitar ? 'quita' : 'agrega'}" data-i="${i}" aria-label="${quitar ? 'Quitar de la lista' : 'Agregar a una lista'}">${quitar ? '✕' : '＋'}</button></div>`).join('') + '</div>';
}
const masOidas = campo => Object.entries(D.hist.reduce((n, c) => (n[c[campo]] = (n[c[campo]] || 0) + 1, n), Object.create(null)))
  .sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `<div class="fila"><span class="t">${esc(k)}</span>${v}</div>`).join('');

// No se esconde ningún álbum: arriba los que tienen que ver con las canciones encontradas
// o con lo que escribiste; los demás quedan al final
function separaDiscos() {
  const plano = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const pistas = [buscado, ...resultados.slice(0, 5).map(c => `${c.a} ${c.t}`)].map(plano);
  const unicos = [...new Map(discos.map(d => [plano(d.t + d.a), d])).values()];
  const lugar = d => { const n = plano(d.a); return n.length < 3 ? -1 : pistas.findIndex(p => p.includes(n)); };
  const si = unicos.filter(d => lugar(d) >= 0).sort((x, y) => lugar(x) - lugar(y));
  return si.length ? [si, unicos.filter(d => lugar(d) < 0)] : [unicos, []];
}
const riel = (titulo, l) => l.length ? `<h2>${titulo}</h2><div class="riel">${l.map(tarjetaAlbum).join('')}</div>` : '';
function htmlRes() {
  const [arriba, abajo] = separaDiscos();
  const canciones = resultados.length ? resultados : D.hist.filter((c, i, a) => a.findIndex(x => x.id === c.id) === i).slice(0, 10);
  return riel('Álbumes', arriba) + (arriba.length ? '<h2>Canciones</h2>' : '') + filas(canciones) + riel('Otros álbumes', abajo);
}
const pintaRes = () => { const r = $('#res'); if (r) r.innerHTML = htmlRes(); };

function pinta() {
  const p = location.hash.slice(1) || 'inicio';
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + (['listas', 'recap'].includes(p) ? 'favoritos' : p)));
  const vacio = t => `<p>${t}</p>`;
  let h = '';
  if (p === 'inicio') h = inicio();
  else if (p.startsWith('album-')) h = album(p.slice(6));
  else if (p.startsWith('ajustes')) h = ajustes();
  else if (p === 'descargas') h = descargas();
  else if (p === 'tiktok') h = tiktok();
  else if (p === 'misiones') h = misiones();
  else if (p === 'juegos' || p.startsWith('juego-')) h = juegos();
  else if (p === 'top') h = topAura();
  else if (p === 'estadisticas') h = estadisticas();
  else if (p === 'reciente') h = vistaReciente();
  else if (p === 'favoritos') h = vistaFavoritos();
  else if (p === 'listas') h = vistaListas();
  else if (p === 'recap') h = vistaRecap();
  else h = `<h1>Buscar</h1><form data-f="buscar"><input name="v" type="search" placeholder="Canción, artista o álbum" required><button class="pri">Buscar</button></form><div id="sug">${sugeridas}</div><div id="res" style="display:block">${htmlRes()}</div>`;
  if (['favoritos', 'listas', 'recap'].includes(p)) h = `<div class="tabs">${[['favoritos', 'Me gusta'], ['listas', 'Listas'], ['recap', 'Recap']].map(([k, n]) => `<a href="#${k}" class="${k === p ? 'on' : ''}">${n}</a>`).join('')}</div>` + h;
  $('#view').innerHTML = h;
}

// ───── Eventos ─────
let sugeridas = '', turnoSug, turnoBusca = 0, buscado = '', corregida = { q: '', l: [] };
async function sugiere(q) {
  const l = (await trae('/api/sugiere?q=' + encodeURIComponent(q))).filter(x => x !== q.toLowerCase()).slice(0, 5);
  if (q === corregida.q) l.unshift(...corregida.l.filter(x => !l.includes(x)));
  sugeridas = l.length ? '<p>¿Buscabas…? ' + l.map(x => `<button type="button" data-a="sugerida" data-q="${esc(x)}">${esc(x)}</button>`).join(' ') + '</p>' : '';
  if ($('#sug')) $('#sug').innerHTML = sugeridas;
}
document.addEventListener('input', e => {
  if (!e.target.closest?.('form[data-f=buscar]')) return;
  clearTimeout(turnoSug);
  const q = e.target.value.trim();
  if (q.length > 2) turnoSug = setTimeout(sugiere, 400, q);
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, v = f.v.value.trim();
  if (!v) return;
  if (f.dataset.f === 'lista') { D.listas.push({ n: v, c: [] }); guarda(); return pinta(); }
  $('#res').textContent = 'Buscando…';
  clearTimeout(turnoSug);
  const turno = ++turnoBusca;
  buscado = v;
  const pideDiscos = trae('/api/albumes?n=2&q=' + encodeURIComponent(v));
  try {
    const r = await fetch('/api/buscar?v=3&q=' + encodeURIComponent(v)), d = await r.json();
    if (turno !== turnoBusca) return;
    if (!r.ok) throw new Error(d.e);
    // Las canciones salen en cuanto llegan; álbumes y sugerencias se agregan después
    resultados = unicas(d); discos = []; sugeridas = '';
    if ($('#sug')) $('#sug').innerHTML = '';
    if (d.length) pintaRes();
    pideDiscos.then(l => {
      if (turno !== turnoBusca) return;
      discos = l;
      if (d.length || l.length) pintaRes(); else if ($('#res')) $('#res').textContent = 'Sin resultados.';
    });
    // La corrección de escritura solo hace falta si casi no hubo resultados
    corregida = { q: v, l: d.length < 5 ? await trae('/api/corrige?q=' + encodeURIComponent(v)) : [] };
    if (turno === turnoBusca) await sugiere(v);
  } catch (err) { if (turno === turnoBusca && $('#res')) $('#res').textContent = err.message || 'No se pudo buscar.'; }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a, i = +b.dataset.i, c = vistas[i];
  // Canción suelta: se arma una estación a partir de ella. Favoritos, listas y álbumes siguen en su orden
  if (a === 'toca') return ['buscar', 'reciente', 'inicio', ''].includes(location.hash.slice(1)) ? estacion(c) : toca(vistas, i);
  if (a === 'rep') { repite = !repite; b.classList.toggle('on', repite); return marcas(); }
  if (a === 'gusta') {
    const x = cola[pos], k = D.favs.findIndex(f => f.id === x?.id);
    if (!x) return;
    k < 0 ? D.favs.push(x) : D.favs.splice(k, 1);
    guarda(); corazon(); return pinta();
  }
  if (a === 'menu' || a === 'cierra') return $('#menu').classList.toggle('abierto', a === 'menu');
  if (['cuenta', 'gustos', 'tema'].includes(a)) $('#menu').classList.remove('abierto');
  if (a === 'cuenta') return cuenta();
  if (a === 'estante') return A.auto ? estacion(EST[b.dataset.k][i]) : toca(EST[b.dataset.k], i);
  if (a === 'sugerida') {
    const f = $('form[data-f=buscar]');
    f.v.value = b.dataset.q; return f.requestSubmit();
  }
  if (a === 'gustos') return preguntas();
  if (a === 'disco' || a === 'mezcla') {
    if (!EST.alb?.length) return;
    azar = a === 'mezcla';
    return toca(EST.alb, azar ? Math.floor(Math.random() * EST.alb.length) : 0);
  }
  if (a === 'todo') return descargaTodo(EST.alb, b);
  if (a === 'cerrar') return $('#dock').classList.remove('full');
  if (a === 'sig') return salta(1);
  if (a === 'ant') return salta(-1);
  if (a === 'video' && !$('#dock').classList.contains('full')) return $('#dock').classList.add('full');
  if (a === 'pausa' || a === 'video') { if (listo || enLocal) P().getPlayerState() === 1 ? P().pauseVideo() : P().playVideo(); return; }
  if (a === 'tema') { const d = document.documentElement.dataset; d.theme = d.theme === 'light' ? '' : 'light'; try { localStorage.setItem('tema', d.theme); } catch {} return; }
  if (a === 'letra') return alternaLetra();
  if (a === 'abre') abierta = i;
  if (a === 'volver') abierta = null;
  if (a === 'borra') { if (!confirm('¿Borrar esta lista?')) return; D.listas.splice(abierta, 1); abierta = null; }
  if (a === 'fav') { const k = D.favs.findIndex(f => f.id === c.id); k < 0 ? D.favs.push(c) : D.favs.splice(k, 1); }
  if (a === 'quita') D.listas[abierta].c.splice(i, 1);
  if (a === 'agrega') return eligeLista(c);
  guarda(); corazon(); pinta();
});

try { document.documentElement.dataset.theme = localStorage.getItem('tema') || ''; } catch {}
addEventListener('hashchange', () => {
  abierta = null; pinta();
  const v = $('#view'); v.classList.remove('entra'); void v.offsetWidth; v.classList.add('entra');
});
pinta();
if (!D.gustos) preguntas();

// Tocar la barra pequeña abre el reproductor completo
$('#ahora').addEventListener('click', () => $('#dock').classList.add('full'));

// Al abrir, deja lista (en pausa) la última canción
let previa = null;
try { previa = JSON.parse(localStorage.getItem('ultima')); } catch {}
if (previa?.cola?.[previa.pos]) {
  cola = previa.cola; pos = previa.pos; contada = previa.t > 30;
  const c = cola[pos];
  $('#dock').hidden = false;
  rotulo(c);
  ficha(c);
  $('#tapa').style.backgroundImage = `url(${portada(c)})`;
  $('#barra').max = previa.d || 100; $('#barra').value = previa.t;
  $('#t1').textContent = reloj(previa.t); $('#t2').textContent = reloj(previa.d || 0);
  corazon();
}
// Enlace compartido: abre esa canción
const compartida = new URLSearchParams(location.search);
if (/^[\w-]{11}$/.test(compartida.get('c') || '')) {
  estacion({ id: compartida.get('c'), t: (compartida.get('t') || 'Canción compartida').slice(0, 200), a: (compartida.get('a') || '').slice(0, 200) });
  $('#dock').classList.add('full');
  history.replaceState(null, '', location.pathname + location.hash);
}
addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
addEventListener('dragstart', e => e.preventDefault());

const red = () => $('#sinred').hidden = navigator.onLine;
addEventListener('online', red); addEventListener('offline', red); red();
navigator.serviceWorker?.register('sw.js').catch(() => {});
