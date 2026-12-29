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
