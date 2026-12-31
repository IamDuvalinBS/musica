// Portadas animadas: descarga opcional por artista. Se anima la portada original con CSS, en bucle.
// efecto: el movimiento; dura: segundos de cada vuelta (6 a 15)
const PAQUETES = {
  'Peso Pluma': [
    { t: 'Ah y Qué?', efecto: 'latido', dura: 6 },
    { t: 'Efectos Secundarios', efecto: 'colores', dura: 10 },
    { t: 'Sembrando', efecto: 'polvo', dura: 12 },
    { t: 'Génesis', efecto: 'destello', dura: 9 },
    { t: 'Éxodo', efecto: 'brasas', dura: 8 },
    { t: 'Dinastía', efecto: 'camara', dura: 15 },
  ],
};
const CAJA_VIVAS = 'mambo-portadas-vivas';
let vivas = {}, bajandoViva = '';
try { vivas = JSON.parse(localStorage.getItem('vivas')) || {}; } catch {}
const anotaVivas = () => localStorage.setItem('vivas', JSON.stringify(vivas));
const sinAdornos = t => plano(String(t).replace(/[([][^)\]]*[)\]]/g, ''));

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
    if (d) return d;
  }
  return null;
}
setInterval(() => {
  const caja = $('#video'), d = discoVivo(cola[pos]);
  let v = $('#viva');
  caja.classList.toggle('conviva', !!d);
  if (!d) return v?.remove();
  if (!v) { v = document.createElement('div'); v.id = 'viva'; v.innerHTML = '<i></i><b></b>'; caja.append(v); }
  const clave = d.f + d.efecto;
  if (v.dataset.clave === clave) return;
  v.dataset.clave = clave;
  v.className = d.efecto;
  v.style.setProperty('--dura', d.dura + 's');
  v.firstChild.style.backgroundImage = `url("${d.f}")`;
}, 500);
