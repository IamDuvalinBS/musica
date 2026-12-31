// Letra karaoke, siguiente canción, icono y estilo de controles
const ANTSIG = {
  barra: ['M6 6h2v12H6zm3.5 6 8.5 6V6z', 'M6 18l8.5-6L6 6zM16 6v12h2V6z'],
  doble: ['M11 6v12l-8.5-6zm.5 6 8.5 6V6z', 'M13 6v12l8.5-6zM12.500 12 4 6v12z'],
  simple: ['M17 5v14L6 12z', 'M7 5v14l11-7z'],
};
const PAUSAS = { gruesa: 'M6 5h4v14H6zm8 0h4v14h-4z', media: 'M7 5h3v14H7zm7 0h3v14h-3z', fina: 'M8 5h2v14H8zm6 0h2v14h-2z' };
const ICONOS = [['clasico', 'Clásico'], ['noche', 'Noche'], ['nota', 'Nota']];
const dibujo = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;

function estiloControles() {
  const [a, s] = ANTSIG[A.antsig] || ANTSIG.barra;
  PAUSA = PAUSAS[A.pausa] || PAUSAS.gruesa;
  $('[data-a=ant] path').setAttribute('d', a);
  $('[data-a=sig] path').setAttribute('d', s);
  if (cola.length && P()?.getPlayerState?.() === 1) $('#play path').setAttribute('d', PAUSA);
}
function bloqueEstilo() {
  const fila = (k, lista, def) => `<div class="estilos">${lista.map(([v, h]) => `<button data-est="${k}" data-v="${v}" class="${(A[k] || def) === v ? 'on' : ''}">${h}</button>`).join('')}</div>`;
  return `<section class="caja"><h2>Anterior y siguiente</h2>${fila('antsig', Object.entries(ANTSIG).map(([k, [a, s]]) => [k, dibujo(a) + dibujo(s)]), 'barra')}
    <h2>Pausa</h2>${fila('pausa', Object.entries(PAUSAS).map(([k, d]) => [k, dibujo(d)]), 'gruesa')}</section>` +
    (window.App?.icono ? `<section class="caja"><h2>Icono de la app</h2><p>Android puede cerrar la app un momento al cambiarlo.</p>${fila('icono', ICONOS, 'clasico')}</section>` : '');
}

// ───── Karaoke ─────
// Desplazamiento propio: arranca y frena suave, sin tirones
let animaLetra = 0;
function desliza(el, hasta) {
  cancelAnimationFrame(animaLetra);
  const de = el.scrollTop, fin = Math.max(0, Math.min(hasta, el.scrollHeight - el.clientHeight));
  if (A.ahorro) return void (el.scrollTop = fin);
  const ini = performance.now();
  const paso = t => {
    const x = Math.min(1, Math.max(0, (t - ini) / 750)), k = x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
    el.scrollTop = de + (fin - de) * k;
    if (x < 1) animaLetra = requestAnimationFrame(paso);
  };
  animaLetra = requestAnimationFrame(paso);
}
let renglones = [], cancionLetra = null, renglon = -1, desfase = 0, conLetra = false;
async function cargaLetra() {
  const c = cola[pos], el = $('#letra');
  if (!c) return;
  cancionLetra = c.id; renglones = []; renglon = -1; desfase = A.adelanto ?? 0.3;
  el.hidden = false; el.scrollTop = 0; el.className = ''; $('#sync').classList.add('sin'); el.textContent = 'Buscando letra…';
  try {
    const oficial = await fetch('/api/letra?v=' + c.id).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    if (cancionLetra !== c.id) return;
    const conVideo = !enLocal && videoDe(c.id) !== c.id; // los tiempos oficiales son de la versión de audio
    if (oficial.s && !conVideo) return karaoke(oficial.s);
    // Sin letra oficial con tiempos: se busca en LRCLIB, pero solo vale si dura lo mismo
    for (let n = 0; n < 12 && !(P()?.getDuration?.() > 0 && (enLocal || P().getVideoData?.().video_id === videoDe(c.id))); n++) await new Promise(r => setTimeout(r, 250));
    const dura = P()?.getDuration?.() || 0;
    const q = `${nombre(c)} ${autores(c).split(/,| & | y /)[0]}`;
    const d = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q)).then(r => r.json()).catch(() => []);
    if (cancionLetra !== c.id) return;
    // Si el video trae intro o final sin música, la canción real dura menos que el video
    const sobra = (cortes[videoDe(c.id)] || []).filter(([a, b]) => creible(a, b, dura)).reduce((n, [a, b]) => n + b - a, 0);
    const lejos = x => Math.min(Math.abs(x.duration - dura), Math.abs(x.duration - (dura - sobra)));
    const mejor = d.filter(x => x.syncedLyrics).sort((x, y) => lejos(x) - lejos(y))[0];
    if (mejor && (!dura || lejos(mejor) <= 4)) {
      const corrige = sobra && Math.abs(mejor.duration - (dura - sobra)) < Math.abs(mejor.duration - dura);
      const inicio = corrige ? arranque(videoDe(c.id)) : 0; // la letra empieza donde empieza la música
      return karaoke(mejor.syncedLyrics.split('\n').map(l => l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/)).filter(Boolean).map(m => ({ t: m[1] * 60 + +m[2] + inicio, x: m[3] || '♪' })));
    }
    el.textContent = oficial.p || oficial.s?.map(l => l.x).join('\n') || d.find(x => x.plainLyrics)?.plainLyrics || 'No encontré la letra.';
  } catch { el.textContent = 'No se pudo cargar la letra.'; }
  function karaoke(l) {
    renglones = l;
    el.className = 'karaoke'; el.scrollTop = 0;
    el.innerHTML = renglones.map((r, i) => `<p data-r="${i}"><span>${esc(r.x)}</span></p>`).join('');
    $('#sync').classList.remove('sin');
  }
}
setInterval(() => {
  const c = cola[pos];
  pintaCola();
  const on = A.letra !== false, full = $('#dock').classList.contains('full');
  $('#sync').classList.toggle('apagada', !on);
  if (!on) $('#letra').hidden = true;
  else if (full && c && (c.id !== cancionLetra || $('#letra').hidden)) cargaLetra();
  if (c && $('#mini').dataset.id !== c.id) { $('#mini').dataset.id = c.id; $('#mini').src = portada(c); }
  if (c) $('#dock').style.setProperty('--arte', `url("${portada(c)}")`);
  $('#video').classList.toggle('album', !!c?.m?.f);
  const el = $('#letra');
  if (el.hidden || !renglones.length || !$('#dock').classList.contains('full') || document.hidden) return;
  const t = (P()?.getCurrentTime?.() || 0) + desfase;
  let n = -1;
  while (renglones[n + 1]?.t <= t) n++;
  const ps = el.children;
  el.dataset.marca = A.marca;
  if (n !== renglon) {
    renglon = n;
    [...ps].forEach((p, k) => p.className = k === n ? 'on' : k < n ? 'ya' : '');
    if (ps[n]) desliza(el, ps[n].offsetTop - ps[0].offsetTop - el.clientHeight / 3);
  }
  if (ps[n]) {
    const ini = renglones[n].t, fin = Math.min(renglones[n + 1]?.t ?? ini + 4, ini + 7);
    const f = Math.max(0, Math.min(1, (t - ini) / ((fin - ini) * 0.85)));
    ps[n].style.setProperty('--p', f * 100 + '%');
    ps[n].style.setProperty('--f', f);
  }
}, 120);

document.addEventListener('click', e => {
  const b = e.target.closest('[data-est],[data-des],[data-r]');
  if (!b) return;
  if (b.dataset.des) {
    A.adelanto = desfase += +b.dataset.des;
    try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
    return;
  }
  if (b.matches('p[data-r]')) return void P().seekTo(Math.max(0, renglones[+b.dataset.r].t - desfase), true);
  const k = b.dataset.est;
  if (!k) return;
  A[k] = b.dataset.v;
  try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
  [...b.parentNode.children].forEach(x => x.classList.toggle('on', x === b));
  if (k === 'icono') window.App?.icono(A.icono); else estiloControles();
});
estiloControles();

// ───── Fila: "A continuación" ─────
const trazo = d => `<svg class="tz" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
let abierto = false, firma = '';
function pintaCola() {
  const i = cola.length > 1 ? siguiente(1) : -1;
  const resto = cola.map((c, k) => k).filter(k => k > pos && k !== i);
  const lista = i < 0 || i === pos ? (abierto ? resto : []) : abierto ? [i, ...resto] : [i];
  const ya = cola[pos], gusta = $('#gusta').textContent;
  const nueva = abierto + (ya?.id || '') + lista.concat(pos).map(k => cola[k]?.m?.f || '').join() + gusta + lista.map(k => k + cola[k].id).join();
  if (nueva === firma) return;
  firma = nueva;
  $('#cola').classList.toggle('abierta', abierto);
  const actual = abierto && ya ? `<div class="actual"><img src="${esc(portada(ya))}" alt=""><span><b>${esc(nombre(ya))}</b><small>${esc(autores(ya))}</small></span><button data-q="fav" aria-label="Favorito">${gusta}</button></div>` : '';
  $('#cola').innerHTML = actual + `<div class="cab"><b>${abierto ? 'Cola de reproducción' : 'A continuación...'}</b><button data-q="lista" aria-label="Ver toda la fila">${trazo(abierto ? 'M6 15l6-6 6 6' : 'M4 6h16M4 12h16M4 18h10')}</button></div>` +
    (lista.map(k => { const c = cola[k]; return `<div class="item"><button class="t" data-q="toca" data-id="${esc(c.id)}"><img src="${esc(portada(c))}" alt="" loading="lazy"><span><b>${esc(nombre(c))}</b><small>${esc(autores(c))}</small></span></button><button data-q="fuera" data-id="${esc(c.id)}" aria-label="Quitar de la fila">${trazo('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13')}</button></div>`; }).join('') || '<p>No hay más canciones.</p>');
}

// ───── Aprende de lo que saltas, sin castigar un mal día ─────
// Una canción solo deja de salir si la saltas en 3 días distintos (en un mes). Escucharla borra la cuenta.
let notas = {};
try { notas = JSON.parse(localStorage.getItem('saltos2')) || {}; localStorage.removeItem('saltos'); } catch {}
const hoy = () => Math.floor(Date.now() / 864e5);
const cansa = id => (notas[id]?.d.filter(d => hoy() - d < 30).length || 0) >= 3;
function aprende(c, n) {
  if (!c) return;
  if (n < 0) delete notas[c.id];
  else {
    const x = notas[c.id] ||= { a: c.a, d: [] };
    if (!x.d.includes(hoy())) x.d = [...x.d, hoy()].slice(-3);
  }
  try { localStorage.setItem('saltos2', JSON.stringify(notas)); } catch {}
}
// El artista nunca se bloquea: si ya cansan 3 canciones suyas, solo sale al final
function segunGustos(l) {
  const n = {};
  for (const [id, x] of Object.entries(notas)) if (cansa(id)) n[x.a] = (n[x.a] || 0) + 1;
  return l.filter(c => !cansa(c.id)).sort((x, y) => (n[x.a] >= 3) - (n[y.a] >= 3));
}

$('#mini').addEventListener('click', () => $('#dock').classList.remove('grande'));
document.addEventListener('click', e => {
  const b = e.target.closest('[data-q]');
  if (!b) return;
  const q = b.dataset.q, k = cola.findIndex(c => c.id === b.dataset.id);
  if (q === 'grande') $('#dock').classList.toggle('grande');
  if (q === 'ver' || q === 'quitar') {
    A.letra = q === 'ver';
    try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
    if (!A.letra) { $('#dock').classList.remove('grande'); $('#letra').hidden = true; }
  }
  if (q === 'lista') abierto = !abierto;
  if (q === 'fav') $('#gusta').click();
  if (q === 'toca' && k >= 0) toca(cola, k);
  if (q === 'fuera' && k >= 0 && k !== pos) { quitadas.push(...cola.splice(k, 1)); if (k < pos) pos--; }
  pintaCola();
});

// ───── Respaldo de ajustes, algoritmo y lista de descargas (va dentro de tu cuenta) ─────
const misAjustes = () => { const { nivel, ahorro, ...resto } = A; return resto; };
function empaca() {
  D.extra = { aj: misAjustes(), saltos: notas, tt: { g: gustosTT, v: vistosTT.slice(-300) } };
  const ya = D.bajadas || [];
  D.bajadas = [...ya, ...bajadas.filter(c => !ya.some(x => x.id === c.id))];
}
function aplica() {
  const x = D.extra;
  if (!x) return;
  Object.assign(A, x.aj);
  notas = x.saltos || {};
  gustosTT = x.tt?.g || {}; vistosTT = x.tt?.v || [];
  try {
    localStorage.setItem('ajustes', JSON.stringify(A));
    localStorage.setItem('saltos2', JSON.stringify(notas));
  } catch {}
  anotaTT(); calidad(); estiloControles();
}
// Al cerrar sesión, lo aprendido no se pasa a la siguiente cuenta
function olvida() {
  notas = {}; gustosTT = {}; vistosTT = [];
  try { localStorage.removeItem('saltos2'); } catch {}
  anotaTT();
}
// Si cambió algo de esto, se sube (guarda() espera unos segundos)
const huella = () => JSON.stringify([misAjustes(), notas, gustosTT]);
let huellaPrevia = huella();
setInterval(() => {
  const h = huella();
  if (h !== huellaPrevia) { huellaPrevia = h; guarda(); }
}, 10000);

// Si la app abrió directo en Ajustes, se vuelve a pintar ya con todo cargado
if (location.hash.startsWith('#ajustes')) pinta();
