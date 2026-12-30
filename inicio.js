// ───── Memoria de peticiones: lo ya consultado no se vuelve a pedir al Worker ─────
// Horas que vale cada respuesta guardada en el teléfono
const HORAS = { clip: 360, letra: 360, ficha: 360, album: 360, albumes: 24, artistas: 24, similares: 24, populares: 12, mix: 24, buscar: 12, sugiere: 24, corrige: 24 };
if (window.fetch && window.caches) {
  const pideRed = window.fetch.bind(window);
  window.fetch = async (url, opciones) => {
    const horas = typeof url === 'string' && !opciones && url.startsWith('/api/') && HORAS[url.slice(5).split('?')[0]];
    const memoria = horas && await caches.open('api3').catch(() => null);
    if (!memoria) return pideRed(url, opciones);
    const ya = await memoria.match(url);
    if (ya && Date.now() - ya.headers.get('x-hora') < horas * 3600000) return ya;
    let r;
    try { r = await pideRed(url); } catch (e) { if (ya) return ya; throw e; }
    if (!r.ok) return ya || r;
    const t = await r.clone().text();
    if (t !== '[]' && t !== '{}') memoria.put(url, new Response(t, { headers: { 'content-type': 'application/json', 'x-hora': Date.now() } })).catch(() => {});
    return r;
  };
  // Que no crezca sin fin: borra las más viejas
  caches.open('api3').then(async m => {
    const l = await m.keys();
    if (l.length > 800) await Promise.all(l.slice(0, 300).map(k => m.delete(k)));
  }).catch(() => {});
}

// Inicio estilo Spotify + preguntas de gustos
const EST = {}, memo = new Map();
const GENEROS = ['Corridos tumbados', 'Regional mexicano', 'Reggaetón', 'Pop', 'Bachata', 'Banda', 'Rap', 'Rock', 'Cumbia', 'Electrónica', 'Baladas', 'Salsa', 'Trap', 'Trap latino', 'Drill', 'R&B', 'Indie', 'Metal', 'K-pop', 'Dembow', 'Merengue', 'Norteño', 'Sierreño', 'Mariachi', 'Phonk', 'House', 'Jazz', 'Lo-fi'];
const trae = url => memo.get(url) || memo.set(url, fetch(url).then(r => r.ok ? r.json() : Promise.reject()).catch(() => (memo.delete(url), []))).get(url);
const busca = q => trae('/api/buscar?v=3&q=' + encodeURIComponent(q));
// Convierte las canciones de Deezer en videos, 6 a la vez; avisa conforme llegan
// Un álbum ya cargado se abre al instante la próxima vez (se guardan 30, por 15 días)
const albumesListos = () => { try { return JSON.parse(localStorage.getItem('albumesListos')) || {}; } catch { return {}; } };
async function reales(url, avisa) {
  const esAlbum = url.startsWith('/api/album?'), ya = esAlbum && albumesListos()[url];
  if (ya && Date.now() - ya.h < 15 * 86400000) return ya.l;
  const lista = await trae(url), salida = [];
  let n = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (n < lista.length) {
      const k = n++, x = lista[k];
      // Los álbumes de YouTube Music ya traen el video: no hay que buscarlo
      if (x.id) { salida[k] = { id: x.id, t: x.t, a: x.a }; avisa?.(salida.filter(Boolean)); continue; }
      // búsqueda rápida: aquí ya se sabe el artista, no hace falta buscar la versión famosa
      const [v] = await trae('/api/buscar?v=3&solo=1&q=' + encodeURIComponent(`${x.a} ${x.t}`));
      if (v) { salida[k] = { id: v.id, t: x.t, a: x.a }; avisa?.(salida.filter(Boolean)); }
    }
  }));
  const listas = salida.filter(Boolean);
  if (esAlbum && listas.length && listas.length === lista.length) {
    const todos = Object.entries({ ...albumesListos(), [url]: { l: listas, h: Date.now() } }).sort((a, b) => b[1].h - a[1].h).slice(0, 30);
    try { localStorage.setItem('albumesListos', JSON.stringify(Object.fromEntries(todos))); } catch {}
  }
  return listas;
}
const portada = c => c.m?.f ? esc(c.m.f) : `https://i.ytimg.com/vi/${esc(c.id)}/${{ baja: 'default', alta: 'hqdefault' }[A.nivel] || 'mqdefault'}.jpg`;
const sinRepetir = l => l.filter((c, i) => l.findIndex(x => x.id === c.id) === i);
const tarjetas = (k, l) => l.map((c, i) => `<button class="disco-card" data-a="estante" data-k="${k}" data-i="${i}"><img src="${portada(c)}" alt="" loading="lazy"><b>${esc(nombre(c))}</b><small>${esc(autores(c))}</small></button>`).join('');

function inicio() {
  const g = D.gustos || { artistas: [], generos: [] }, h = new Date().getHours();
  const rec = EST.rec = sinRepetir(D.hist).slice(0, 6);
  const veces = D.hist.reduce((n, c) => (n[c.id] = (n[c.id] || 0) + 1, n), {});
  const top = EST.top = sinRepetir([...D.hist].sort((a, b) => veces[b.id] - veces[a.id])).slice(0, 10);
  // Artistas de lo último que sonó; si no hay historial, los que elegiste
  const base = [...new Set([...g.artistas.slice(0, 2), ...rec.map(c => c.a)])].slice(0, 3);
  const mios = async () => (await Promise.all(g.artistas.slice(0, 8).map(async a => (await busca(a)).slice(0, 3)))).flat();
  if (g.artistas.length && !A.ahorro) Promise.all(g.artistas.slice(0, 6).map(a => trae('/api/albumes?q=' + encodeURIComponent(a)).then(l => l.filter(x => plano(x.a) === plano(a)).slice(0, 2)))).then(l => {
    const el = $('#albumes');
    if (el) el.innerHTML = l.flat().map(tarjetaAlbum).join('');
  });
  const filasInicio = [
    g.artistas.length && ['De tus artistas', mios],
    ...g.generos.slice(0, 2).map(x => [x, () => busca(`${x} ${g.idioma || ''}`)]),
    rec[0] && [`Porque escuchaste ${rec[0].t}`, () => trae('/api/mix?f=3&v=' + rec[0].id)],
    ...base.map(a => [`Parecido a ${a}`, () => reales('/api/similares?a=' + encodeURIComponent(a))]),
    ['Popular ahora', () => reales('/api/populares')]
  ].filter(x => x && !A.ahorro);
  filasInicio.forEach(([, pide], n) => pide().then(l => {
    const el = $('#est' + n);
    if (!el) return;
    EST['e' + n] = unicas(l);
    if (!EST['e' + n].length) return el.parentElement.remove();
    el.innerHTML = tarjetas('e' + n, EST['e' + n]);
  }));
  return `<h1>${h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'}</h1>
    <div class="atajos">${rec.map((c, i) => `<button data-a="estante" data-k="rec" data-i="${i}"><img src="${portada(c)}" alt="" decoding="async"><span>${esc(nombre(c))}</span></button>`).join('')}</div>
    ${top.length > 2 ? `<section><h2>Lo que más escuchas</h2><div class="riel">${tarjetas('top', top)}</div></section>` : ''}
    ${g.artistas.length && !A.ahorro ? '<section><h2>Álbumes para ti</h2><div class="riel" id="albumes"></div></section>' : ''}
    ${window.App?.lugarAnuncio && A.anuncios ? '<div id="huecoAnuncio" style="height:50px;margin-top:20px"></div>' : ''}
    ${filasInicio.map(([t], n) => `<section><h2>${esc(t)}</h2><div class="riel" id="est${n}"><p>Cargando…</p></div></section>`).join('')}
    <button data-a="gustos">Cambiar mis gustos</button>`;
}

const ARTISTAS = ['Junior H', 'Peso Pluma', 'Fuerza Regida', 'Bad Bunny', 'Karol G', 'Natanael Cano', 'Shakira', 'Taylor Swift', 'Carín León', 'Grupo Frontera', 'Feid', 'Rauw Alejandro', 'Tito Double P', 'Luis Miguel', 'Christian Nodal', 'Romeo Santos', 'The Weeknd', 'Billie Eilish', 'Santa Fe Klan', 'Ángeles Azules', 'Julión Álvarez', 'Daddy Yankee', 'Myke Towers', 'Dua Lipa', 'Eminem', 'Maná', 'Soda Stereo', 'Juan Gabriel', 'Selena', 'Banda MS', 'Neton Vega', 'Xavi', 'Young Miko', 'Kenia Os'];
const artistas = q => trae('/api/artistas?v=3&q=' + encodeURIComponent(q));
const plano = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

let disco = {};
document.addEventListener('click', e => { const a = e.target.closest('a[data-f]'); if (a) disco = { ...a.dataset }; });
const tarjetaAlbum = x => `<a class="disco-card" href="#album-${x.id}" data-t="${esc(x.t)}" data-f="${esc(x.f)}"><img src="${esc(x.f)}" alt="" loading="lazy"><b>${esc(x.t)}</b><small>Álbum · ${esc(x.a)}</small></a>`;
function album(id) {
  const aqui = () => location.hash === '#album-' + id;
  const info = { ...disco };
  const pon = l => {
    if (!aqui()) return;
    if (info.f) for (const c of l) { // cada canción recuerda su álbum y su portada
      c.al = { id, t: info.t, f: info.f };
      c.m ||= { t: c.t, a: c.a, f: info.f };
    }
    EST.alb = l; $('#res').innerHTML = filas(l);
  };
  EST.alb = [];
  reales('/api/album?id=' + id, pon).then(l => {
    pon(l);
    if (aqui() && !l.length) $('#res').innerHTML = '<p>No pude cargar este álbum.</p>';
  });
  return `<div style="text-align:center">${disco.f ? `<img src="${esc(disco.f)}" alt="" style="width:200px;border-radius:18px">` : ''}<h1>${esc(disco.t || 'Álbum')}</h1><small>Álbum</small>
    <p><button class="pri" data-a="disco">${icono(IC.toca)}Reproducir</button> <button data-a="mezcla">${icono(IC.mezcla)}Mezclar</button> <button data-a="todo">${icono(IC.bajar)}Descargar álbum</button></p></div><div id="res"><p>Cargando…</p></div>`;
}

function preguntas() {
  if ($('#alta')) return;
  const g = { artistas: [...(D.gustos?.artistas || [])], generos: [...(D.gustos?.generos || [])], idioma: D.gustos?.idioma || 'Español' };
  const el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'alta' }));
  if (navigator.deviceMemory <= 2) el.className = 'ligero'; // gama baja: sin movimiento
  let paso = 0, tanda = 0, espera;
  const circulo = (a, extra = '') => `<button data-g="art" data-v="${esc(a)}" class="${g.artistas.includes(a) ? 'on' : ''}" ${extra}><i>${esc(a[0])}</i><small>${esc(a)}</small></button>`;
  const rueda = () => {
    const l = Array.from({ length: 16 }, (_, i) => ARTISTAS[(tanda * 16 + i) % ARTISTAS.length]);
    return [l.slice(0, 6), l.slice(6)].map((v, n) => v.map((a, i) => circulo(a, `style="--a:${i * 360 / v.length}deg" data-r="${n}"`)).join('')).join('');
  };
  const elegidos = () => g.artistas.map(a => `<button data-g="art" data-v="${esc(a)}" class="on">${esc(a)} ✕</button>`).join('');
  const foto = (b, f) => { if (f) b.querySelector('i').style.backgroundImage = `url("${encodeURI(f)}")`; };
  // De 4 en 4, para no saturar teléfonos lentos
  async function fotos() {
    const l = [...el.querySelectorAll('.rueda button')];
    for (let i = 0; i < l.length && l[i].isConnected; i += 4) {
      await Promise.all(l.slice(i, i + 4).map(async b => {
        const r = await artistas(b.dataset.v);
        foto(b, (r.find(x => plano(x.n) === plano(b.dataset.v)) || r[0])?.f);
      }));
    }
  }
  const pinto = () => {
    el.innerHTML = `<div class="paso">${[
      `<input id="qa" type="search" placeholder="Busca cualquier artista" aria-label="Buscar artista">
       <div class="hallados" hidden></div>
       <div class="escena"><h1>¿A quién escuchas?</h1><div class="rueda">${rueda()}</div></div>
       <button data-g="mas" class="liga">Ver otros artistas</button><div class="chips" id="sel">${elegidos()}</div>`,
      `<h1>¿Qué géneros te prenden?</h1><p>Elige hasta 4.</p><div class="generos">${GENEROS.map((x, i) => `<button data-g="gen" data-v="${x}" class="${g.generos.includes(x) ? 'on' : ''}" style="--h:${i * 30};--i:${i}">${x}</button>`).join('')}</div>`,
      `<h1>¿En qué idioma?</h1><div class="idiomas">${['Español', 'Inglés'].map((x, i) => `<button data-g="idi" data-v="${x}" class="${g.idioma === x ? 'on' : ''}" style="--i:${i}"><span class="barras"><b></b><b></b><b></b><b></b></span>${x}</button>`).join('')}</div>`
    ][paso]}<footer><button data-g="salta">Omitir</button><button class="pri" data-g="sig">${paso < 2 ? 'Siguiente' : 'Empezar a escuchar'}</button></footer></div>`;
    if (!paso) fotos();
  };
  el.addEventListener('input', e => {
    clearTimeout(espera);
    const q = e.target.value.trim(), caja = el.querySelector('.hallados');
    caja.hidden = !q; el.querySelector('.escena').hidden = !!q;
    if (q.length < 2) return void (caja.innerHTML = '');
    caja.innerHTML = '<p>Buscando…</p>';
    espera = setTimeout(async () => {
      const l = await artistas(q);
      if (e.target.value.trim() !== q) return;
      caja.innerHTML = l.map(x => circulo(x.n)).join('') || '<p>No encontré ese artista.</p>';
      caja.querySelectorAll('button').forEach((b, i) => foto(b, l[i].f));
    }, 500);
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    const { g: t, v } = b.dataset;
    if (t === 'art' || t === 'gen') {
      const l = t === 'art' ? g.artistas : g.generos, k = l.indexOf(v);
      if (k >= 0) l.splice(k, 1); else if (t === 'art' || l.length < 4) l.push(v);
      if (t === 'gen') {
        const on = l.includes(v), caja = b.parentElement, era = b.classList.contains('on');
        b.classList.toggle('on', on);
        if (!on || era || el.className === 'ligero' || caja.classList.contains('zoom')) return;
        caja.style.transformOrigin = `${b.offsetLeft + b.offsetWidth / 2}px ${b.offsetTop + b.offsetHeight / 2}px`;
        caja.classList.add('zoom');
        // efecto Mandela: en pleno zoom los demás cambian de lugar
        setTimeout(() => caja.querySelectorAll('button:not(.on)').forEach(x => x.style.order = Math.random() * 20 - 10 | 0), 450);
        setTimeout(() => caja.classList.remove('zoom'), 800);
        return;
      }
      el.querySelectorAll('.rueda button, .hallados button').forEach(x => x.classList.toggle('on', l.includes(x.dataset.v)));
      return void ($('#sel').innerHTML = elegidos());
    }
    if (t === 'mas') { tanda++; el.querySelector('.rueda').innerHTML = rueda(); return fotos(); }
    if (t === 'idi') { g.idioma = v; return el.querySelectorAll('.idiomas button').forEach(x => x.classList.toggle('on', x === b)); }
    if (t === 'sig' && paso < 2) { paso++; return pinto(); }
    D.gustos = g; guarda(); el.remove(); pinta();
  });
  pinto();
}
