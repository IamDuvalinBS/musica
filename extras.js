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
  if (cola.length && P().getPlayerState?.() === 1) $('#play path').setAttribute('d', PAUSA);
}
function bloqueEstilo() {
  const fila = (k, lista, def) => `<div class="estilos">${lista.map(([v, h]) => `<button data-est="${k}" data-v="${v}" class="${(A[k] || def) === v ? 'on' : ''}">${h}</button>`).join('')}</div>`;
  return `<section class="caja"><h2>Anterior y siguiente</h2>${fila('antsig', Object.entries(ANTSIG).map(([k, [a, s]]) => [k, dibujo(a) + dibujo(s)]), 'barra')}
    <h2>Pausa</h2>${fila('pausa', Object.entries(PAUSAS).map(([k, d]) => [k, dibujo(d)]), 'gruesa')}</section>` +
    (window.App?.icono ? `<section class="caja"><h2>Icono de la app</h2><p>Android puede cerrar la app un momento al cambiarlo.</p>${fila('icono', ICONOS, 'clasico')}</section>` : '');
}

// ───── Karaoke ─────
let renglones = [], cancionLetra = null, renglon = -1, desfase = 0, conLetra = false;
function alternaLetra() {
  conLetra = $('#letra').hidden;
  if (conLetra) cargaLetra(); else { $('#letra').hidden = $('#sync').hidden = true; }
}
async function cargaLetra() {
  const c = cola[pos], el = $('#letra');
  if (!c) return;
  cancionLetra = c.id; renglones = []; renglon = -1; desfase = 0;
  el.hidden = false; el.className = ''; $('#sync').hidden = true; el.textContent = 'Buscando letra…';
  const q = c.t.replace(/[([][^)\]]*[)\]]/g, '') + (c.t.includes(' - ') ? '' : ' ' + c.a);
  try {
    const d = await (await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q.trim()))).json();
    if (cancionLetra !== c.id) return;
    const dura = P().getDuration?.() || 0;
    const mejor = d.filter(x => x.syncedLyrics).sort((x, y) => dura ? Math.abs(x.duration - dura) - Math.abs(y.duration - dura) : 0)[0];
    if (!mejor) { el.textContent = d.find(x => x.plainLyrics)?.plainLyrics || 'No encontré la letra.'; return; }
    renglones = mejor.syncedLyrics.split('\n').map(l => l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/)).filter(Boolean).map(m => ({ t: m[1] * 60 + +m[2], x: m[3] || '♪' }));
    el.className = 'karaoke';
    el.innerHTML = renglones.map((r, i) => `<p data-r="${i}"><span>${esc(r.x)}</span></p>`).join('');
    $('#sync').hidden = false;
  } catch { el.textContent = 'No se pudo cargar la letra.'; }
}
setInterval(() => {
  const c = cola[pos];
  // Aviso de la siguiente
  const i = cola.length > 1 ? siguiente(1) : -1;
  const sig = repite ? c : (!azar && pos >= cola.length - 1 && !sinRepe()) ? null : cola[i];
  const texto = sig ? `A continuación: ${nombre(sig)} · ${sig.a}` : 'No hay más canciones en la fila';
  if ($('#prox').textContent !== texto) $('#prox').textContent = texto;

  if (conLetra && c && c.id !== cancionLetra) cargaLetra();
  const el = $('#letra');
  if (el.hidden || !renglones.length || !$('#dock').classList.contains('full') || document.hidden) return;
  const t = (P().getCurrentTime?.() || 0) + desfase;
  let n = -1;
  while (renglones[n + 1]?.t <= t) n++;
  const ps = el.children;
  if (n !== renglon) {
    renglon = n;
    [...ps].forEach((p, k) => p.className = k === n ? 'on' : k < n ? 'ya' : '');
    if (ps[n]) el.scrollTo({ top: ps[n].offsetTop - ps[0].offsetTop - el.clientHeight / 3, behavior: A.ahorro ? 'auto' : 'smooth' });
  }
  if (ps[n]) {
    const ini = renglones[n].t, fin = Math.min(renglones[n + 1]?.t ?? ini + 4, ini + 7);
    ps[n].firstChild.style.setProperty('--p', Math.min(100, (t - ini) / (fin - ini) * 100) + '%');
  }
}, 120);

document.addEventListener('click', e => {
  const b = e.target.closest('[data-est],[data-des],[data-r]');
  if (!b) return;
  if (b.dataset.des) return void (desfase += +b.dataset.des);
  if (b.matches('p[data-r]')) return void P().seekTo(Math.max(0, renglones[+b.dataset.r].t - desfase), true);
  const k = b.dataset.est;
  if (!k) return;
  A[k] = b.dataset.v;
  try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
  [...b.parentNode.children].forEach(x => x.classList.toggle('on', x === b));
  if (k === 'icono') window.App?.icono(A.icono); else estiloControles();
});
estiloControles();
