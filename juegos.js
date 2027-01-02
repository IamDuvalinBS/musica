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

function juegos() {
  return '<h1>Juegos</h1><p><a href="#misiones">Ver mi misión ›</a></p>' + Object.entries(JUEGOS).map(([k, [n]]) =>
    `<a class="lista" href="#juego-${k}" style="display:flex;color:inherit;text-decoration:none"><span class="mosaico">🎮</span><span><b>${n}</b><small>${Math.floor(AU.min[k] || 0)} min en tu misión</small></span></a>`).join('');
}

let reloj5 = null, jugando = null, antes = 0, enFondo = false;
function apunta5() {
  const ahora = Date.now(), seg = Math.min(10, (ahora - antes) / 1000); antes = ahora;
  if (jugando && !enFondo && !document.hidden) sumaJuego(jugando, seg / 60);
}
function cierraJuego() {
  if (!jugando) return;
  apunta5(); clearInterval(reloj5); jugando = null;
  document.querySelector('#juego')?.remove();
}
function abreJuego() {
  cierraJuego();
  const k = location.hash.slice(7), g = location.hash.startsWith('#juego-') && JUEGOS[k];
  if (!g) return;
  const d = document.createElement('div');
  d.id = 'juego';
  d.style.cssText = 'position:fixed;inset:0;z-index:50;background:var(--bg);display:flex;flex-direction:column';
  d.innerHTML = `<p style="margin:0;padding:10px 16px;display:flex;gap:16px"><a href="#juegos">‹ Salir</a><b>${g[0]}</b></p>
    <iframe title="${g[0]}" src="${direccion(g[1])}" allow="autoplay; fullscreen; gamepad; clipboard-write" allowfullscreen style="flex:1;border:0;width:100%"></iframe>`;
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
