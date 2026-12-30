// Menú lateral, estadísticas semanales y títulos que se deslizan
function lunes() {
  const d = new Date();
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Cuenta una canción en la semana actual (se llama a los 30 s de escucharla)
function cuentaEscucha(c) {
  D.semanas ||= {};
  const s = D.semanas[lunes()] ||= {};
  (s[c.id] ||= { t: c.t, a: c.a.replace(/VEVO$/i, ''), n: 0 }).n++;
  // Las semanas pasadas guardan solo lo más oído, para no llenar la cuenta
  for (const [k, v] of Object.entries(D.semanas))
    if (k !== lunes()) D.semanas[k] = Object.fromEntries(Object.entries(v).sort((a, b) => b[1].n - a[1].n).slice(0, 30));
  guarda();
}
const principal = a => a.split(/,| y \d+ más| & | feat\.? | ft\.? /i)[0].trim();
const RELOJ = '<svg class="reloj" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path class="h" d="M24 24V13"/><path class="m" d="M24 24V7"/></svg>';
function resumen(s) {
  const songs = Object.entries(s).sort((a, b) => b[1].n - a[1].n);
  const por = {};
  songs.forEach(([, c]) => por[principal(c.a)] = (por[principal(c.a)] || 0) + c.n);
  const [artista, veces] = Object.entries(por).sort((a, b) => b[1] - a[1])[0];
  const [id, top] = songs[0];
  const v = n => `${n} ${n === 1 ? 'vez' : 'veces'}`;
  return `<div class="duo">
    <div class="caja"><small>Artista principal</small><strong>${esc(artista)}</strong><i class="foto" data-art="${esc(artista)}">${esc(artista[0] || '')}</i><small>${v(veces)}</small></div>
    <div class="caja"><small>Canción principal</small><strong>${esc(nombre(top))}</strong><img src="${portada({ id })}" alt=""><small>${v(top.n)}</small></div></div>
    <ol class="top">${songs.slice(0, 5).map(([id, c]) => `<li><img src="${portada({ id })}" alt="" loading="lazy"><div><b>${esc(nombre(c))}</b><small>${esc(c.a)}, ${v(c.n)}</small></div></li>`).join('')}</ol>`;
}
// Foto del artista; solo se pide para lo que está visible
async function fotosArtistas() {
  for (const el of document.querySelectorAll('#view .foto:not([style])')) {
    if (!el.offsetParent) continue;
    const l = await artistas(el.dataset.art);
    const f = (l.find(x => plano(x.n) === plano(el.dataset.art)) || l[0])?.f;
    if (f) { el.style.backgroundImage = `url("${encodeURI(f)}")`; el.textContent = ''; }
  }
}
document.addEventListener('toggle', fotosArtistas, true);
function rango(k) {
  const a = new Date(k + 'T12:00'), b = new Date(a); b.setDate(a.getDate() + 6);
  const f = d => d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  return `Del ${f(a)} al ${f(b)}`;
}
const minutos = s => Math.floor(s / 60).toLocaleString('es-MX');
const horas = s => `${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min`;
function estadisticas() {
  const hoy = lunes(), semanas = D.semanas || {}, seg = D.seg || {};
  const todas = [...new Set([hoy, ...Object.keys(semanas), ...Object.keys(seg)])].sort().reverse();
  const total = Object.values(seg).reduce((a, b) => a + b, 0);
  const tiempo = (t, s) => `<div class="estrella total"><div><small>${t}</small><strong>${minutos(s)}</strong><small>${horas(s)}</small></div>${RELOJ}</div>`;
  const una = k => semanas[k] ? resumen(semanas[k]) : '<p>Escucha una canción al menos 30 segundos para ver tu top.</p>';
  setTimeout(fotosArtistas);
  return `<h1>Estadísticas</h1>${tiempo('Minutos totales', total)}
    <h2>${rango(hoy)}</h2>${tiempo('Minutos esta semana', seg[hoy] || 0)}${una(hoy)}
    ${todas.slice(1).map(k => `<details><summary>${rango(k)}</summary><p>${minutos(seg[k] || 0)} minutos</p>${una(k)}</details>`).join('')}`;
}
function perfil(u) {
  const foto = u?.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : esc((u?.displayName || 'M')[0]);
  document.querySelectorAll('.avatar').forEach(e => e.innerHTML = foto);
  $('#nombre').textContent = u?.displayName || 'Invitado';
}
function deslizar() {
  document.querySelectorAll('.disco-card b, .disco-card small, .atajos span, .fila .t b, .top b, #ahora b, h2').forEach(el => {
    if (el.querySelector('.corre') || el.scrollWidth <= el.clientWidth + 2) return;
    const texto = el.innerHTML;
    el.innerHTML = `<i class="corre"><i>${texto}</i><i>${texto}</i></i>`;
    el.firstChild.style.animationDuration = `${Math.max(7, el.firstChild.offsetWidth / 80)}s`;
  });
}
let turno;
const revisa = new MutationObserver(() => { clearTimeout(turno); turno = setTimeout(deslizar, 250); });
['#view', '#ahora'].forEach(s => revisa.observe(document.querySelector(s), { childList: true, subtree: true }));
addEventListener('hashchange', () => document.querySelector('#menu').classList.remove('abierto'));

// ───── Biblioteca ─────
const portadas4 = l => l.length
  ? `<span class="mosaico${l.length < 4 ? ' uno' : ''}">${l.slice(0, l.length < 4 ? 1 : 4).map(c => `<img src="${portada(c)}" alt="">`).join('')}</span>`
  : '<span class="mosaico vacio">♪</span>';
const botonesLista = () => '<p class="acciones"><button class="pri" data-a="disco">▶ Reproducir</button><button data-a="mezcla">🔀 Mezclar</button></p>';
const cabecera = (titulo, l, clase = '') => `<header class="heroe ${clase}">${portadas4(l)}<div><h1>${esc(titulo)}</h1><small>${l.length} ${l.length === 1 ? 'canción' : 'canciones'}</small></div></header>`;

function vistaFavoritos() {
  EST.alb = D.favs;
  return cabecera('Favoritos', D.favs, 'favs') + (D.favs.length ? botonesLista() + filas(D.favs) : '<p>Toca ♡ en una canción para guardarla aquí.</p>');
}
function vistaListas() {
  const l = D.listas[abierta];
  if (l) {
    EST.alb = l.c;
    return '<p><button data-a="volver">‹ Listas</button></p>' + cabecera(l.n, l.c) + (l.c.length ? botonesLista() + filas(l.c, true) : '<p>Agrega canciones con ＋.</p>') +
      '<p><button class="peligro" data-a="borra">Borrar lista</button></p>';
  }
  return `<h1>Listas</h1><form data-f="lista"><input name="v" placeholder="Nombre de la lista" required maxlength="40"><button class="pri">Crear lista</button></form>
    <div class="listas">${D.listas.map((x, i) => `<button class="lista" data-a="abre" data-i="${i}">${portadas4(x.c)}<b>${esc(x.n)}</b><small>${x.c.length} canciones</small></button>`).join('')}</div>`;
}
function vistaRecap() {
  if (!D.hist.length) return '<h1>Recap</h1><p>Escucha algo y vuelve.</p>';
  const cuenta = clave => Object.values(D.hist.reduce((n, c) => { const k = clave(c); (n[k] ||= { c, k, n: 0 }).n++; return n; }, Object.create(null))).sort((a, b) => b.n - a.n);
  const canciones = cuenta(c => nombre(c)), artistasTop = cuenta(c => c.a.replace(/\s*-\s*topic$|vevo$/i, ''));
  const barras = l => l.slice(0, 5).map((x, i) => `<div class="puesto"><em>${i + 1}</em><img src="${portada(x.c)}" alt=""><span><b>${esc(x.k)}</b><i style="width:${x.n / l[0].n * 100}%"></i></span><small>${x.n}</small></div>`).join('');
  const dato = (n, t) => `<div><b>${n}</b><small>${t}</small></div>`;
  const top = canciones[0];
  return `<h1>Recap</h1><div class="datos">${dato(D.hist.length, 'reproducciones')}${dato(canciones.length, 'canciones')}${dato(artistasTop.length, 'artistas')}</div>
    <div class="estrella"><img src="${portada(top.c)}" alt=""><div><small>Tu canción número 1</small><b>${esc(top.k)}</b><small>${esc(autores(top.c))} · ${top.n} veces</small></div></div>
    <h2>Canciones</h2>${barras(canciones)}<h2>Artistas</h2>${barras(artistasTop)}`;
}
// Contenido reciente: apagado de fábrica; la persona decide si se guarda y cuánto
function vistaReciente() {
  const l = A.recientes ? sinRepetir(D.rec || []).slice(0, A.cuantos) : [];
  return `<h1>Contenido reciente</h1>
    <label class="aj"><span><b>Guardar lo que escucho</b><small>Al apagarlo se borra esta lista. El Recap no cambia.</small></span><input type="checkbox" role="switch" data-rec="activo" ${A.recientes ? 'checked' : ''}></label>
    ${A.recientes ? `<p class="estilos">${[10, 25, 50].map(n => `<button data-rec="${n}" class="${A.cuantos === n ? 'on' : ''}">${n}</button>`).join('')}</p>` : ''}
    ${filas(l) || (A.recientes ? '<p>Aún no hay nada.</p>' : '')}`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rec]');
  if (!b) return;
  if (b.dataset.rec === 'activo') { A.recientes = b.checked; if (!A.recientes) D.rec = []; }
  else { A.cuantos = +b.dataset.rec; D.rec = (D.rec || []).slice(0, A.cuantos); }
  try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
  guarda(); pinta();
});
