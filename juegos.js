// Juegos de Playgama. Se abren encima de la app y su tiempo suma a la misión.
const CLID = 'p_9d0b90dd-89dd-479a-9e5f-fe88b6024e4e';
const JUEGOS = {
  egg: ['Roba un huevo', 'steal-an-egg-grow-animals'],
  gym: ['Gym Simulator: Escape', 'gym-simulator-online-escape'],
  obby: ['Obby: Digging Power', 'obby-1-digging-power-per-click'],
  tbworld: ['TB World', 'tb-world'],
  pvz: ['Plants vs Zombies Hybrids', 'plants-vs-zombies-hybrids'],
  deadly: ['Deadly Descent', 'https://deadlydescent.net/export'],
  geometry: ['Geometry Vibes 3D', 'geometry-vibes-3d'],
  baby: ['Baby Brainrots', 'baby-brainrots-multiplayer-with-friends'],
  aquapark: ['Build an Aquapark', 'build-an-aquapark'],
  cutmaster: ['Obby Cut Master', 'obby-cut-master'],
  robby: ['Robby Double Jump', 'robby-double-jump-for-brainrots'],
};
const direccion = s => (s.startsWith('https:') ? s : 'https://playgama.com/export/game/' + s) + '?clid=' + CLID;

const MANDO = 'M7 8h10a5 5 0 0 1 4 8c-1 1.500-3 1-4-1H7c-1 2-3 2.500-4 1a5 5 0 0 1 4-8zM8 10v4m-2-2h4m6 0h.01';
const GIRA = 'M4 8h11a2 2 0 0 1 2 2v9M4 8l3-3M4 8l3 3M20 16l-3 3-3-3';
const trazoJuego = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;

function juegos() {
  return '<h1>Juegos</h1><p><a href="#misiones">Ver mi misión ›</a></p>' + Object.entries(JUEGOS).map(([k, [n]]) =>
    `<a class="seccion" href="#juego-${k}">${trazoJuego(MANDO)}<span><b>${n}</b><small>${Math.floor(AU.min[k] || 0)} min en tu misión</small></span><i>›</i></a>`).join('');
}

// Como en la página: el juego ocupa toda la pantalla en horizontal
let acostado = false;
function pintaGiro(si) {
  acostado = si;
  const d = document.querySelector('#juego');
  if (!d) return;
  d.classList.toggle('acostado', si);
  if (!si) d.classList.remove('girado');
  d.querySelector('[data-gira] span').textContent = si ? 'Vertical' : 'Horizontal';
}
async function gira(si) {
  pintaGiro(si);
  if (window.App?.horizontal) return App.horizontal(si); // APK: gira la pantalla del teléfono
  const d = document.querySelector('#juego');
  try {
    if (si) { await d.requestFullscreen(); await screen.orientation.lock('landscape'); }
    else if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    // APK anterior o navegador que no deja girar: se voltea el juego con CSS
    if (si && innerHeight > innerWidth) d?.classList.add('girado');
  }
}
window.salirHorizontal = () => acostado && (gira(false), true); // botón Atrás
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && acostado && !window.App) gira(false); });
document.addEventListener('click', e => { if (e.target.closest('[data-gira]')) gira(!acostado); });

let reloj5 = null, jugando = null, antes = 0, enFondo = false;
function apunta5() {
  const ahora = Date.now(), seg = Math.min(10, (ahora - antes) / 1000); antes = ahora;
  if (jugando && !enFondo && !document.hidden) sumaJuego(jugando, seg / 60);
}
function cierraJuego() {
  if (!jugando) return;
  apunta5(); clearInterval(reloj5); jugando = null;
  if (acostado) gira(false);
  document.body.classList.remove('jugando');
  document.querySelector('#juego')?.remove();
}
function abreJuego() {
  cierraJuego();
  const k = location.hash.slice(7), g = location.hash.startsWith('#juego-') && JUEGOS[k];
  if (!g) return;
  const d = document.createElement('div');
  d.id = 'juego';
  d.innerHTML = `<header><a href="#juegos">‹ Salir</a><b>${g[0]}</b><button data-gira >${trazoJuego(GIRA)}<span>Horizontal</span></button></header>
    <div><p>Cargando juego… la primera vez tarda más.</p><iframe title="${g[0]}" src="${direccion(g[1])}" allow="autoplay; fullscreen; gamepad; clipboard-write" allowfullscreen></iframe></div>`;
  d.querySelector('iframe').onload = () => d.querySelector('p').remove();
  document.body.classList.add('jugando'); // lo de atrás deja de dibujarse para que el juego vaya más fluido
  document.body.append(d);
  jugando = k; antes = Date.now(); reloj5 = setInterval(apunta5, 5000);
}
// La llama el APK: al minimizar la app se cierra el juego (ni suma tiempo ni muestra anuncios a escondidas)
window.fondo = si => {
  enFondo = si;
  if (si && jugando) { cierraJuego(); location.hash = 'juegos'; }
};
addEventListener('hashchange', abreJuego);
addEventListener('load', abreJuego);
