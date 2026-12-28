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
function resumen(s) {
  const songs = Object.entries(s).sort((a, b) => b[1].n - a[1].n);
  const por = {};
  songs.forEach(([, c]) => por[c.a] = (por[c.a] || 0) + c.n);
  const [artista, veces] = Object.entries(por).sort((a, b) => b[1] - a[1])[0];
  return `<div class="estrella"><small>Tu artista más escuchado</small><strong>${esc(artista)}</strong><small>${veces} ${veces === 1 ? 'reproducción' : 'reproducciones'}</small></div>
    <ol class="top">${songs.slice(0, 5).map(([id, c]) => `<li><img src="${portada({ id })}" alt=""><div><b>${esc(c.t)}</b><small>${esc(c.a)}, ${c.n} ${c.n === 1 ? 'vez' : 'veces'}</small></div></li>`).join('')}</ol>`;
}
function rango(k) {
  const a = new Date(k + 'T12:00'), b = new Date(a); b.setDate(a.getDate() + 6);
  const f = d => d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  return `Del ${f(a)} al ${f(b)}`;
}
const minutos = s => Math.floor(s / 60).toLocaleString('es-MX');
function estadisticas() {
  const hoy = lunes(), semanas = D.semanas || {}, seg = D.seg || {};
  const todas = [...new Set([hoy, ...Object.keys(semanas), ...Object.keys(seg)])].sort().reverse();
  const una = k => `<p>${minutos(seg[k] || 0)} minutos</p>${semanas[k] ? resumen(semanas[k]) : '<p>Escucha una canción al menos 30 segundos para ver tu top.</p>'}`;
  return `<h1>Estadísticas</h1>
    <div class="estrella total"><small>Minutos de reproducción totales</small><strong>${minutos(Object.values(seg).reduce((a, b) => a + b, 0))}</strong></div>
    <h2>${rango(hoy)}</h2>${una(hoy)}
    ${todas.slice(1).map(k => `<details><summary>${rango(k)}</summary>${una(k)}</details>`).join('')}`;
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
