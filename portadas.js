// Portadas animadas: descarga opcional por artista. Se anima la portada original con CSS, en bucle.
// efecto: el movimiento; dura: segundos de cada vuelta (6 a 15)
const PAQUETES = {
  'Peso Pluma': [
    { t: 'Ah y Qué?', toque: '#ff9ac1', efecto: 'latido', dura: 6 },
    { t: 'Efectos Secundarios', toque: '#9db4ff', efecto: 'colores', dura: 10 },
    { t: 'Sembrando', toque: '#e9d27a', efecto: 'polvo', dura: 12 },
    { t: 'Génesis', toque: 'aranas', efecto: 'destello', dura: 9 },
    { t: 'Éxodo', toque: '#ffb26b', efecto: 'brasas', dura: 8 },
    { t: 'Dinastía', toque: 'oro', efecto: 'camara', dura: 15 },
  ],
  'Gabito Ballesteros': [
    { t: 'THE GB', toque: '#fff1b8', efecto: 'polvo', dura: 12 },
    { t: 'Ya No Se Llevan Serenatas', toque: '#ff8fa3', efecto: 'destello', dura: 9 },
    { t: 'De Mis Favoritas En Vivo, Vol. 1', toque: '#cfe0ff', efecto: 'brasas', dura: 8 },
    { t: 'Levemente En Vivo Desde Hermosillo', toque: '#ffd27a', efecto: 'camara', dura: 15 },
  ],
  'Fuerza Regida': [
    { t: 'Del Barrio Hasta Aquí', toque: '#ffe6a8', efecto: 'latido', dura: 6 },
    { t: 'Adicto', toque: '#d6b3ff', efecto: 'colores', dura: 10 },
    { t: 'Otro Pedo, Otro Mundo', toque: '#9fd8ff', efecto: 'polvo', dura: 12 },
    { t: 'Del Barrio Hasta Aquí, Vol. 2', toque: '#ffc1e3', efecto: 'destello', dura: 9 },
    { t: 'Pa Que Hablen', toque: '#bfe8ff', efecto: 'brasas', dura: 8 },
    { t: 'Sigan Hablando', toque: '#ffd0b0', efecto: 'camara', dura: 15 },
    { t: 'Pa Las Baby\'s y Belikeada', toque: '#ff9ad5', efecto: 'latido', dura: 6 },
    { t: 'Pero No Te Enamores', toque: 'emblema', efecto: 'colores', dura: 10 },
    { t: 'Pisteando Con La Regida, Vol. 4', toque: 'cabra', efecto: 'camara', dura: 12 },
    { t: '111XPANTIA', toque: '#c8f6ff', efecto: 'polvo', dura: 12 },
  ],
  'Oscar Maydon': [
    { t: 'GXLE <3', toque: '#ff7b9c', efecto: 'latido', dura: 6 },
    { t: 'Distorsión', toque: '#8ef7ff', efecto: 'colores', dura: 10 },
    { t: 'Rico o Muerto, Vol. 1', toque: '#ffd45e', efecto: 'brasas', dura: 8 },
    { t: 'MÚSICA EN MI JETSKI', toque: '#7fd6ff', efecto: 'destello', dura: 9 },
  ],
};
const CAJA_VIVAS = 'mambo-portadas-vivas';
let vivas = {}, bajandoViva = '';
try { vivas = JSON.parse(localStorage.getItem('vivas')) || {}; } catch {}
const anotaVivas = () => localStorage.setItem('vivas', JSON.stringify(vivas));
const sinAdornos = t => plano(String(t).replace(/[([][^)\]]*[)\]]/g, '')).replace(/volumen/g, 'vol');

// Discos en los que se prefirió ver el video en vez de la portada animada
let conVideo = [];
try { conVideo = JSON.parse(localStorage.getItem('vivas-video')) || []; } catch {}
function cambiaViva(d) {
  conVideo = conVideo.includes(d.t) ? conVideo.filter(t => t !== d.t) : [...conVideo, d.t];
  localStorage.setItem('vivas-video', JSON.stringify(conVideo));
}

const CABRA = `<svg viewBox="0 0 200 220">
<defs><radialGradient id="pelo" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#ece6dc"/><stop offset="1" stop-color="#b9ae9f"/></radialGradient>
<linearGradient id="cuerno" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9d3a6"/><stop offset="1" stop-color="#8a6a3f"/></linearGradient></defs>
<path fill="url(#pelo)" d="M45 220q-8-75 30-105h50q40 28 34 105z"/>
<path fill="url(#cuerno)" d="M78 52C68 18 40 6 14 18c26 0 40 16 48 44zM122 52c10-34 38-46 64-34-26 0-40 16-48 44z"/>
<path fill="url(#pelo)" d="M68 70Q34 60 16 82q26 20 56 6zM132 70q34-10 52 12-26 20-56 6z"/>
<path fill="#e8b4ac" d="M62 75q-22-5-35 6 17 9 36 2zM138 75q22-5 35 6-17 9-36 2z"/>
<path fill="url(#pelo)" d="M100 38c32 0 42 24 38 48l-14 52q-8 22-24 22t-24-22L62 86c-4-24 6-48 38-48z"/>
<ellipse cx="100" cy="135" rx="24" ry="20" fill="#e9c1b8"/><path d="M90 130q3 5 6 1M110 130q-3 5-6 1M100 140v7m-10 3q10 6 20 0" fill="none" stroke="#7a4a44" stroke-width="3" stroke-linecap="round"/>
<g fill="#d99a2b"><ellipse cx="76" cy="88" rx="9" ry="7"/><ellipse cx="124" cy="88" rx="9" ry="7"/></g><path d="M69 88h14M117 88h14" stroke="#1d130c" stroke-width="4" stroke-linecap="round"/>
<path fill="url(#pelo)" d="M88 158l12 40 12-40q-12 8-24 0z"/>
<g class="pata"><path fill="url(#pelo)" d="M140 220q-6-48 22-70l20 16q-20 22-14 54z"/><path fill="#3b2c20" d="M160 150l10-16q14-2 18 12l-6 20z"/></g></svg>`;
let hayCabra = false; // cabra.webp: tu propia cabra animada con fondo transparente
const prueba = new Image();
prueba.onload = () => hayCabra = true;
prueba.src = 'cabra.webp';
// El detalle propio de cada disco, encima de la portada
function adorno(d) {
  if (d.toque === 'cabra') return `<div class="escribe"><em>Pisteando Con</em><u>LA REGIDA</u></div><div class="cabra">${hayCabra ? '<img src="cabra.webp" alt="">' : CABRA}</div>`;
  if (d.toque === 'aranas') return '<canvas class="tarantulas"></canvas>';
  if (d.toque === 'emblema') { const f = `background-image:url(&quot;${esc(d.f)}&quot;)`; return `<div class="tapado" style="${f}"></div><div class="emblema" style="${f}"></div>`; }
  // destellos de luz del color del disco; el de oro lleva además un baño dorado
  const oro = d.toque === 'oro';
  return (oro ? '<div class="oro"></div>' : '') + Array.from({ length: oro ? 22 : 9 }, (_, i) =>
    `<span style="left:${(i * 37 + 6) % 94}%;top:${(i * 53 + 11) % 72}%;--c:${oro ? '#ffd76a' : d.toque};--t:${.6 + (i % 4) * .3};--r:${-i * .9}s"></span>`).join('');
}

function bloqueVivas() {
  const filasVivas = Object.entries(PAQUETES).map(([art, l]) => {
    const hay = vivas[art]?.length || 0;
    return `<p><b>${esc(art)}</b><br><small>${hay ? `${hay} de ${l.length} discos descargados` : `${l.length} discos`}</small></p><p class="estilos">${
      bajandoViva === art ? '<button disabled>Descargando…</button>' :
      (hay < l.length ? `<button data-viva="bajar" data-art="${esc(art)}">Descargar</button>` : '') +
      (hay ? `<button data-viva="borrar" data-art="${esc(art)}">Borrar</button>` : '')}</p>`;
  }).join('');
  return `<section class="caja"><h2>Portadas animadas</h2><p>Opcional. Descarga solo los artistas que quieras.</p>${filasVivas}</section>`;
}

async function bajaDisco(art, d) {
  const lista = await (await fetch('/api/albumes?q=' + encodeURIComponent(`${art} ${d.t}`))).json();
  const x = lista.find(a => sinAdornos(a.t) === sinAdornos(d.t) && plano(a.a).includes(plano(art)));
  if (!x) return null;
  const canciones = await (await fetch('/api/album?id=' + encodeURIComponent(x.id))).json();
  if (!canciones.length) return null;
  const img = await fetch(x.f, { mode: 'no-cors' });
  await (await caches.open(CAJA_VIVAS)).put(x.f, img);
  return { ...d, f: x.f, c: canciones.map(c => sinAdornos(c.t)) };
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-viva]');
  if (!b || bajandoViva) return;
  const art = b.dataset.art;
  if (b.dataset.viva === 'borrar') {
    const caja = await caches.open(CAJA_VIVAS);
    for (const d of vivas[art] || []) await caja.delete(d.f);
    delete vivas[art]; anotaVivas(); return pinta();
  }
  bajandoViva = art; pinta();
  const bien = [], mal = [];
  for (const d of PAQUETES[art]) {
    const r = await bajaDisco(art, d).catch(() => null);
    r ? bien.push(r) : mal.push(d.t);
  }
  bajandoViva = '';
  if (bien.length) { vivas[art] = bien; anotaVivas(); }
  pinta();
  if (mal.length) alert('No pude descargar: ' + mal.join(', '));
});

// Si la canción que suena es de un disco descargado, devuelve ese disco
function discoVivo(c) {
  if (!c) return null;
  const quien = plano(`${c.a} ${autores(c)}`), titulo = sinAdornos(nombre(c));
  for (const [art, discos] of Object.entries(vivas)) {
    if (!quien.includes(plano(art))) continue;
    // primero el disco desde el que la abriste; si no, el que tenga esa canción
    const d = discos.find(x => c.al?.t && sinAdornos(c.al.t) === sinAdornos(x.t)) || discos.find(x => x.c.includes(titulo));
    if (d) return { ...d, ...PAQUETES[art]?.find(x => x.t === d.t) };
  }
  return null;
}
setInterval(() => {
  const caja = $('#video'), d = discoVivo(cola[pos]);
  const ver = d && !conVideo.includes(d.t);
  let v = $('#viva');
  // botón a la vista para cambiar entre la portada animada y el video
  let m = $('#modo');
  if (!m) { m = document.createElement('button'); m.id = 'modo'; m.onclick = () => { const x = discoVivo(cola[pos]); if (x) cambiaViva(x); }; $('#dock').append(m); }
  m.hidden = !d;
  const rotuloModo = ver ? 'Ver video' : 'Ver animación';
  if (m.textContent !== rotuloModo) m.textContent = rotuloModo;
  caja.classList.toggle('conviva', !!ver);
  if (!ver) return v?.remove();
  if (!v) { v = document.createElement('div'); v.id = 'viva'; caja.append(v); }
  const clave = d.f + d.efecto + d.toque;
  if (v.dataset.clave === clave) return;
  v.dataset.clave = clave;
  v.className = d.efecto + (['emblema', 'cabra'].includes(d.toque) ? ' quieta' : '') + ' ' + d.toque;
  v.style.setProperty('--dura', d.dura + 's');
  v.innerHTML = `<i></i><b></b>${adorno(d)}`;
  v.firstChild.style.backgroundImage = `url("${d.f}")`;
  const lienzo = v.querySelector('.tarantulas');
  if (lienzo) tarantulas(lienzo);
}, 500);
