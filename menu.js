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
function estadisticas() {
  const fecha = k => new Date(k + 'T12:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  const ahora = D.semanas?.[lunes()];
  const antes = Object.keys(D.semanas || {}).filter(k => k !== lunes()).sort().reverse();
  return `<h1>Estadísticas</h1><h2>Esta semana</h2>${ahora ? resumen(ahora) : '<p>Escucha una canción al menos 30 segundos para empezar.</p>'}
    ${antes.length ? '<h2>Semanas pasadas</h2>' + antes.map(k => `<details><summary>Semana del ${fecha(k)}</summary>${resumen(D.semanas[k])}</details>`).join('') : ''}`;
}
function perfil(u) {
  const foto = u?.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : esc((u?.displayName || 'M')[0]);
  document.querySelectorAll('.avatar').forEach(e => e.innerHTML = foto);
  $('#nombre').textContent = u?.displayName || 'Invitado';
}
function deslizar() {
  document.querySelectorAll('.disco-card b, .disco-card small, .atajos span, .fila .t b, .top b, #ahora b, h2').forEach(el => {
    if (el.querySelector('.corre') || el.scrollWidth <= el.clientWidth + 2) return;
    el.innerHTML = `<span class="corre">${el.innerHTML}</span>`;
    const x = el.firstChild.offsetWidth - el.clientWidth;
    el.firstChild.style.cssText = `--x:-${x}px;animation-duration:${Math.max(6, x / 18)}s`;
  });
}
let turno;
const revisa = new MutationObserver(() => { clearTimeout(turno); turno = setTimeout(deslizar, 250); });
['#view', '#ahora'].forEach(s => revisa.observe(document.querySelector(s), { childList: true, subtree: true }));
addEventListener('hashchange', () => document.querySelector('#menu').classList.remove('abierto'));
