// TikTok ligero: solo carga el video que estás viendo
let vistaTT = null, gastoTT = 0, avisoTT = '';

function tiktok() {
  return `<h1>TikTok ligero</h1>
    <form id="ttForm"><input name="v" placeholder="@usuario o link" autocapitalize="off"><button class="pri">Ver</button></form>
    <p><button data-tt="parati" class="pri">${icono(IC.toca)}Para ti</button></p>
    <p id="ttAviso" role="status">${esc(avisoTT)}</p>`;
}
function avisa(t) {
  avisoTT = t;
  const p = document.querySelector('#ttAviso');
  if (p) p.textContent = t;
}
// Lo que ves completo (o casi) enseña a tu "Para ti"
let gustosTT = {}, vistosTT = [];
try { ({ g: gustosTT = {}, v: vistosTT = [] } = JSON.parse(localStorage.getItem('paraTi')) || {}); } catch {}
const anotaTT = () => { try { localStorage.setItem('paraTi', JSON.stringify({ g: gustosTT, v: vistosTT.slice(-300) })); } catch {} };

// Primero pregunta desde el teléfono (tikwm rechaza al Worker); si no se puede, usa el Worker
const listasTT = {}; // solo en memoria: no ocupa almacenamiento
async function pideTT(q) {
  const ya = listasTT[q];
  if (ya && Date.now() - ya.hora < 15 * 60000) return ya.l;
  const l = await buscaTT(q).catch(e => {
    if (/limit/i.test(e.message)) throw new Error('el servicio gratis de videos llegó a su límite de hoy. Prueba más tarde.');
    throw e;
  });
  listasTT[q] = { l, hora: Date.now() };
  return l;
}
async function buscaTT(q) {
  const ruta = /tiktok\.com\//i.test(q) ? '/api/?url=' + encodeURIComponent(q)
    : q ? '/api/user/posts?count=15&unique_id=' + encodeURIComponent('@' + q.replace(/^@/, ''))
    : '/api/feed/list?region=MX&count=15';
  try {
    const j = await (await fetch('https://www.tikwm.com' + ruta)).json();
    if (j.code !== 0) throw new Error(j.msg);
    const lista = Array.isArray(j.data) ? j.data : j.data?.videos || [j.data];
    const l = lista.filter(v => v?.play).map(v => ({ id: String(v.video_id || v.id), t: v.title || '', a: v.author?.unique_id || '', peso: +v.size || 0, url: new URL(v.play, 'https://www.tikwm.com').href }));
    if (l.length) return l;
  } catch (e) { console.warn(e); }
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

// Tendencias mezcladas con creadores que ya viste
async function paraTi() {
  const tendencias = await pideTT('');
  const favoritos = Object.entries(gustosTT).sort((a, b) => b[1] - a[1]).slice(0, 5);
  let suyos = [];
  if (favoritos.length) {
    await new Promise(ok => setTimeout(ok, 1100)); // tikwm: 1 consulta por segundo
    suyos = await pideTT('@' + favoritos[Math.random() * favoritos.length | 0][0]).catch(() => []);
  }
  const mezcla = [];
  for (let i = 0; i < Math.max(tendencias.length, suyos.length); i++) mezcla.push(...[suyos[i], tendencias[i]].filter(Boolean));
  const nuevos = mezcla.filter(x => !vistosTT.includes(x.id));
  return nuevos.length ? nuevos : mezcla;
}

function agrega(lista) {
  const { visor, ojo, ids } = vistaTT;
  for (const x of lista) {
    if (ids.has(x.id)) continue;
    ids.add(x.id);
    const s = document.createElement('section');
    s.peso = x.peso; s.contado = 0; s.url = x.url;
    s.id_ = x.id; s.autor = x.a; s.directo = x.url;
    s.innerHTML = `<video referrerpolicy="no-referrer" playsinline loop preload="none"></video><div><b>@${esc(x.a)}</b><small>${esc(x.t)}</small></div>`;
    const v = s.querySelector('video');
    v.addEventListener('progress', () => mide(s));
    v.addEventListener('timeupdate', () => {
      mide(s);
      if (s.contada || !v.duration || v.currentTime / v.duration < .7) return;
      s.contada = true;
      if (s.autor) gustosTT[s.autor] = (gustosTT[s.autor] || 0) + 1;
      anotaTT();
    });
    // Si el enlace directo falla, lo intenta por el Worker
    v.addEventListener('error', () => {
      if (!v.getAttribute('src') || s.url !== s.directo) return;
      s.url = '/api/tiktok/video?u=' + encodeURIComponent(s.directo);
      v.src = s.url; v.play().catch(() => {});
    });
    visor.append(s); ojo.observe(s);
  }
}
async function masTT() {
  const vista = vistaTT;
  if (vista.pidiendo) return;
  vista.pidiendo = true;
  try {
    const lista = await (vista.q ? pideTT(vista.q) : paraTi());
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
  try { lista = await (q ? pideTT(q) : paraTi()); } catch (e) { return avisa('No se pudo: ' + e.message); }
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
    if (!vistosTT.includes(target.id_)) { vistosTT.push(target.id_); anotaTT(); }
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
  if (e.target.closest('[data-tt=parati]')) return verTT('');
  if (e.target.closest('[data-tt=cerrar]')) cierraTT();
});
addEventListener('hashchange', cierraTT);
