// Misiones, premium y aura. Todo se guarda en el teléfono; la base solo se toca una vez al día.
const DIA = 86400000, QUINCE = 15 * DIA;
const MISION = { minutos: 90, juegos: 5, minPorJuego: 8 };
let AU = { aura: 0, hasta: 0, inicio: 0, min: {}, top: null, sync: 0, subida: 0 };
try { Object.assign(AU, JSON.parse(localStorage.getItem('aura'))); } catch {}
const apunta = () => { try { localStorage.setItem('aura', JSON.stringify(AU)); } catch {} };
const repinta = p => { if (location.hash === '#' + p) pinta(); };
const premium = () => AU.hasta > Date.now();

// El avance de la misión dura 15 días
function vence() {
  if (AU.inicio && Date.now() - AU.inicio > QUINCE) { AU.inicio = 0; AU.min = {}; apunta(); }
}
function vaMision() {
  vence();
  const m = Object.values(AU.min);
  const min = m.reduce((a, b) => a + b, 0), juegos = m.filter(x => x >= MISION.minPorJuego).length;
  return { min, juegos, ok: min >= MISION.minutos && juegos >= MISION.juegos };
}
// La llama juegos.js mientras juegas
window.sumaJuego = (id, minutos) => {
  if (premium()) return;
  vence();
  AU.inicio ||= Date.now();
  AU.min[id] = (AU.min[id] || 0) + minutos;
  apunta(); repinta('misiones');
};
// La llama menu.js a los 30 s de escuchar una canción
window.sumaCancion = () => {
  if (!premium()) return;
  AU.aura += 2; apunta();
  sincroniza();
};

// Una vez al día: en un solo viaje sube tu aura y baja el top de todos
let intento = 0;
async function sincroniza() {
  const primera = usuario && AU.subidaUid !== usuario.uid; // la primera vez que entras, para salir en el top
  if (!primera && AU.top && Date.now() - AU.sync < DIA) return;
  if (Date.now() - intento < 60000) return;
  intento = Date.now();
  try {
    const sube = usuario;
    const r = await fetch('/api/top' + (sube ? '?aura=' + AU.aura : ''), sube ? { method: 'POST', headers: { authorization: 'Bearer ' + await usuario.getIdToken() } } : {});
    if (!r.ok) throw new Error('top ' + r.status);
    AU.top = await r.json(); AU.sync = Date.now(); if (sube) AU.subidaUid = sube.uid;
    apunta(); repinta('top');
  } catch (e) { console.error(e); }
}

function misiones() {
  const a = vaMision(), activo = premium();
  const barra = (t, van, meta) => `<p>${t}: ${Math.floor(Math.min(van, meta))}/${meta}</p><progress value="${Math.min(van, meta)}" max="${meta}" style="width:100%"></progress>`;
  return '<h1>Misiones</h1><section class="caja">' + (activo
    ? `<h2>Premium activo</h2><p>Te quedan ${Math.ceil((AU.hasta - Date.now()) / 86400000)} días. Cada canción te da 2 de aura.</p>`
    : `<h2>Premium 15 días</h2><p>Juega ${MISION.minutos} minutos en ${MISION.juegos} juegos distintos (mínimo ${MISION.minPorJuego} en cada uno).</p>` +
      barra('Minutos', a.min, MISION.minutos) + barra('Juegos', a.juegos, MISION.juegos) +
      (a.ok ? '<p><button class="pri" data-premium>Reclamar premium</button></p>' : '<p><a class="pri boton" href="#juegos">Jugar ahora</a></p>')) +
    `</section><p>Tu aura: <b>${AU.aura}</b></p><p><a href="#top">Ver top de aura ›</a></p>`;
}
document.addEventListener('click', e => {
  if (!e.target.closest('[data-premium]') || premium() || !vaMision().ok) return;
  AU.hasta = Date.now() + QUINCE; AU.inicio = 0; AU.min = {};
  apunta(); pinta();
});

function topAura() {
  setTimeout(sincroniza);
  // Tu lugar se actualiza al momento en tu teléfono; los demás, una vez al día
  const yo = usuario?.displayName?.slice(0, 30);
  let l = (AU.top || []).filter(x => !x.yo && !(yo && x.nombre === yo));
  if (usuario) l.push({ nombre: usuario.displayName || 'Tú', aura: AU.aura, yo: true });
  l = l.sort((a, b) => b.aura - a.aura).slice(0, 10);
  return '<h1>Top de aura</h1>' + (l.map((x, i) => `<div class="fila"><span class="t"><i class="puesto">${i + 1}</i>${esc(x.nombre)}${x.yo ? ' (tú)' : ''}</span><b>${x.aura}</b></div>`).join('') || '<p>Todavía nadie tiene aura.</p>') +
    `<small>${usuario ? 'El aura de los demás se actualiza una vez al día.' : 'Entra con Google para aparecer en el top.'}</small><p><a href="#misiones">‹ Misiones</a></p>`;
}
