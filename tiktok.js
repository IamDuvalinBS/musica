// TikTok ligero: solo carga el video que estás viendo
let vistaTT = null, gastoTT = 0, avisoTT = '';

function tiktok() {
  return `<h1>TikTok ligero</h1>
    <form id="ttForm"><input name="v" placeholder="@usuario o link (vacío: tendencias)" autocapitalize="off"><button class="pri">Ver</button></form>
    <p id="ttAviso" role="status">${esc(avisoTT)}</p>`;
}
function avisa(t) {
  avisoTT = t;
  const p = document.querySelector('#ttAviso');
  if (p) p.textContent = t;
}
async function pideTT(q) {
  const r = await fetch('/api/tiktok?q=' + encodeURIComponent(q));
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.e || 'error ' + r.status);
  return j;
}

// Megas aproximados: tamaño del video por la parte que ya se descargó
function mide(s) {
  const v = s.querySelector('video');
  if (!v.duration) return;
  let seg = 0;
  for (let i = 0; i < v.buffered.length; i++) seg += v.buffered.end(i) - v.buffered.start(i);
  const van = s.peso * Math.min(1, seg / v.duration);
  if (van <= s.contado) return;
  gastoTT += van - s.contado;
  s.contado = van;
  const m = document.querySelector('#ttMegas');
  if (m) m.textContent = `≈ ${(gastoTT / 1e6).toFixed(1)} MB`;
}
function suelta(s) {
  const v = s.querySelector('video');
  if (!v.getAttribute('src')) return;
  mide(s);
  v.pause(); v.removeAttribute('src'); v.load();
  s.contado = 0;
}

function agrega(lista) {
  const { visor, ojo, ids } = vistaTT;
  for (const x of lista) {
    if (ids.has(x.id)) continue;
    ids.add(x.id);
    const s = document.createElement('section');
    s.peso = x.peso; s.contado = 0; s.url = '/api/tiktok/video?u=' + encodeURIComponent(x.url);
    s.innerHTML = `<video playsinline loop preload="none"></video><div><b>@${esc(x.a)}</b><small>${esc(x.t)}</small></div>`;
    const v = s.querySelector('video');
    v.addEventListener('progress', () => mide(s));
    v.addEventListener('timeupdate', () => mide(s));
    visor.append(s); ojo.observe(s);
  }
}
async function masTT() {
  const vista = vistaTT;
  if (vista.pidiendo) return;
  vista.pidiendo = true;
  try {
    const lista = await pideTT(vista.q);
    if (vistaTT === vista) agrega(lista);
  } catch {}
  vista.pidiendo = false;
}

function cierraTT() {
  if (!vistaTT) return;
  vistaTT.ojo.disconnect();
  vistaTT.visor.querySelectorAll('section').forEach(suelta);
  vistaTT.visor.remove();
  vistaTT = null;
}
async function verTT(q) {
  avisa('Buscando videos…');
  let lista;
  try { lista = await pideTT(q); } catch (e) { return avisa('No se pudo: ' + e.message); }
  avisa('');
  if (location.hash !== '#tiktok') return;
  cierraTT();
  try { P()?.pauseVideo?.(); } catch {}
  const visor = document.createElement('div');
  visor.id = 'ttVisor';
  visor.innerHTML = `<button data-tt="cerrar" aria-label="Cerrar">✕</button><span id="ttMegas">≈ ${(gastoTT / 1e6).toFixed(1)} MB</span>`;
  document.body.append(visor);
  const ojo = new IntersectionObserver(es => es.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return suelta(target);
    const v = target.querySelector('video');
    if (!v.getAttribute('src')) v.src = target.url;
    v.play().catch(() => {});
    if (!target.nextElementSibling) masTT();
  }), { root: visor, threshold: .6 });
  vistaTT = { q, visor, ojo, ids: new Set(), pidiendo: false };
  agrega(lista);
}

document.addEventListener('submit', e => {
  if (e.target.id !== 'ttForm') return;
  e.preventDefault();
  verTT(e.target.v.value.trim());
});
document.addEventListener('click', e => {
  if (e.target.matches('#ttVisor video')) return e.target.paused ? e.target.play() : e.target.pause();
  if (e.target.closest('[data-tt=cerrar]')) cierraTT();
});
addEventListener('hashchange', cierraTT);
