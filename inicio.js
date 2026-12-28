// Inicio estilo Spotify + preguntas de gustos
const EST = {}, memo = new Map();
const GENEROS = ['Corridos tumbados', 'Regional mexicano', 'Reggaetón', 'Pop', 'Bachata', 'Banda', 'Rap', 'Rock', 'Cumbia', 'Electrónica', 'Baladas', 'Salsa'];
const trae = url => memo.get(url) || memo.set(url, fetch(url).then(r => r.ok ? r.json() : Promise.reject()).catch(() => (memo.delete(url), []))).get(url);
const busca = q => trae('/api/buscar?v=2&q=' + encodeURIComponent(q));
// Convierte las canciones de Deezer en videos para reproducir, de 4 en 4
async function reales(url) {
  const lista = await trae(url), salida = [];
  for (let i = 0; i < lista.length; i += 4) {
    salida.push(...await Promise.all(lista.slice(i, i + 4).map(async x => {
      const [v] = await busca(`${x.a} ${x.t}`);
      return v && { id: v.id, t: x.t, a: x.a };
    })));
  }
  return salida.filter(Boolean);
}
const portada = c => `https://i.ytimg.com/vi/${esc(c.id)}/${{ baja: 'default', alta: 'hqdefault' }[A.nivel] || 'mqdefault'}.jpg`;
const sinRepetir = l => l.filter((c, i) => l.findIndex(x => x.id === c.id) === i);
const tarjetas = (k, l) => l.map((c, i) => `<button class="disco-card" data-a="estante" data-k="${k}" data-i="${i}"><img src="${portada(c)}" alt="" loading="lazy"><b>${esc(c.t)}</b><small>${esc(c.a)}</small></button>`).join('');

function inicio() {
  const g = D.gustos || { artistas: [], generos: [] }, h = new Date().getHours();
  const rec = EST.rec = sinRepetir(D.hist).slice(0, 6);
  const veces = D.hist.reduce((n, c) => (n[c.id] = (n[c.id] || 0) + 1, n), {});
  const top = EST.top = sinRepetir([...D.hist].sort((a, b) => veces[b.id] - veces[a.id])).slice(0, 10);
  // Artistas de lo último que sonó; si no hay historial, los que elegiste
  const base = [...new Set([...rec.map(c => c.a), ...g.artistas])].slice(0, 3);
  const filasInicio = [
    rec[0] && [`Porque escuchaste ${rec[0].t}`, () => trae('/api/mix?f=2&v=' + rec[0].id)],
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
    <div class="atajos">${rec.map((c, i) => `<button data-a="estante" data-k="rec" data-i="${i}"><img src="${portada(c)}" alt="" decoding="async"><span>${esc(c.t)}</span></button>`).join('')}</div>
    ${top.length > 2 ? `<section><h2>Lo que más escuchas</h2><div class="riel">${tarjetas('top', top)}</div></section>` : ''}
    ${filasInicio.map(([t], n) => `<section><h2>${esc(t)}</h2><div class="riel" id="est${n}"><p>Cargando…</p></div></section>`).join('')}
    <button data-a="gustos">Cambiar mis gustos</button>`;
}

const ARTISTAS = ['Junior H', 'Peso Pluma', 'Fuerza Regida', 'Bad Bunny', 'Karol G', 'Natanael Cano', 'Shakira', 'Taylor Swift', 'Carín León', 'Grupo Frontera', 'Feid', 'Rauw Alejandro', 'Tito Double P', 'Luis Miguel', 'Christian Nodal', 'Romeo Santos', 'The Weeknd', 'Billie Eilish', 'Santa Fe Klan', 'Ángeles Azules', 'Julión Álvarez', 'Daddy Yankee', 'Myke Towers', 'Dua Lipa', 'Eminem', 'Maná', 'Soda Stereo', 'Juan Gabriel', 'Selena', 'Banda MS', 'Neton Vega', 'Xavi', 'Young Miko', 'Kenia Os'];
const artistas = q => trae('/api/artistas?v=3&q=' + encodeURIComponent(q));
const plano = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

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
      if (t === 'gen') return void b.classList.toggle('on', l.includes(v));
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
