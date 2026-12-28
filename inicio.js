// Inicio estilo Spotify + preguntas de gustos
const EST = {}, memo = new Map();
const GENEROS = ['Corridos tumbados', 'Regional mexicano', 'Reggaetón', 'Pop', 'Bachata', 'Banda', 'Rap', 'Rock', 'Cumbia', 'Electrónica', 'Baladas', 'Salsa'];
const trae = url => memo.get(url) || memo.set(url, fetch(url).then(r => r.ok ? r.json() : Promise.reject()).catch(() => (memo.delete(url), []))).get(url);
const busca = q => trae('/api/buscar?q=' + encodeURIComponent(q));
const portada = c => `https://i.ytimg.com/vi/${esc(c.id)}/mqdefault.jpg`;
const sinRepetir = l => l.filter((c, i) => l.findIndex(x => x.id === c.id) === i);
const tarjetas = (k, l) => l.map((c, i) => `<button class="disco-card" data-a="estante" data-k="${k}" data-i="${i}"><img src="${portada(c)}" alt="" loading="lazy"><b>${esc(c.t)}</b><small>${esc(c.a)}</small></button>`).join('');

function inicio() {
  const g = D.gustos || { artistas: [], generos: [] }, h = new Date().getHours();
  const rec = EST.rec = sinRepetir(D.hist).slice(0, 6);
  const top = EST.top = sinRepetir([...D.hist].sort((a, b) => D.hist.filter(x => x.id === b.id).length - D.hist.filter(x => x.id === a.id).length)).slice(0, 10);
  const filasInicio = [
    ...g.artistas.map(a => [`Porque te gusta ${a}`, () => busca(a + ' canciones')]),
    rec[0] && [`Parecido a ${rec[0].t}`, () => trae('/api/mix?v=' + rec[0].id)],
    ['Popular ahora', () => busca(`éxitos ${new Date().getFullYear()} ${g.idioma === 'Inglés' ? 'hits' : 'música popular México'}`)],
    ...g.generos.map(x => [x, () => busca(`${x} éxitos`)])
  ].filter(Boolean);
  filasInicio.forEach(([, pide], n) => pide().then(l => {
    const el = $('#est' + n);
    if (!el) return;
    EST['e' + n] = unicas(l);
    if (!EST['e' + n].length) return el.parentElement.remove();
    el.innerHTML = tarjetas('e' + n, EST['e' + n]);
  }));
  return `<h1>${h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'}</h1>
    <div class="atajos">${rec.map((c, i) => `<button data-a="estante" data-k="rec" data-i="${i}"><img src="${portada(c)}" alt=""><span>${esc(c.t)}</span></button>`).join('')}</div>
    ${top.length > 2 ? `<section><h2>Lo que más escuchas</h2><div class="riel">${tarjetas('top', top)}</div></section>` : ''}
    ${filasInicio.map(([t], n) => `<section><h2>${esc(t)}</h2><div class="riel" id="est${n}"><p>Cargando…</p></div></section>`).join('')}
    <button data-a="gustos">Cambiar mis gustos</button>`;
}

function preguntas() {
  if ($('#alta')) return;
  const g = { artistas: [...(D.gustos?.artistas || [])], generos: [...(D.gustos?.generos || [])], idioma: D.gustos?.idioma || 'Español' };
  const el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'alta' }));
  let paso = 0, halladas = [], reloj;
  const chips = (l, sel, tipo) => `<div class="chips">${l.map(x => `<button data-g="${tipo}" data-v="${esc(x)}" class="${sel.includes(x) ? 'on' : ''}">${esc(x)}</button>`).join('')}</div>`;
  const limpio = t => t.toLowerCase().replace(/[^a-z0-9ñ]/g, '');
  const orbita = () => {
    const l = [...new Set([...halladas, ...g.artistas, 'Junior H', 'Peso Pluma', 'Fuerza Regida', 'Bad Bunny', 'Karol G', 'Taylor Swift', 'Natanael Cano', 'Shakira'])].slice(0, 8);
    return l.map((a, i) => `<button data-g="art" data-v="${esc(a)}" class="${g.artistas.includes(a) ? 'on' : ''}" style="--a:${i * 360 / l.length}deg;--d:-${i * 0.7}s"><span><i>${esc(a[0])}</i><small>${esc(a)}</small></span></button>`).join('');
  };
  // Foto del canal del artista; si no hay, la portada de su canción
  const fotos = () => el.querySelectorAll('.orbita button').forEach(async b => {
    const l = await busca(b.dataset.v);
    const c = l.find(x => x.f && limpio(x.a).includes(limpio(b.dataset.v))) || l[0];
    const i = b.querySelector('i');
    if (c && i) i.style.backgroundImage = `url("${encodeURI(c.f && limpio(c.a).includes(limpio(b.dataset.v)) ? c.f : portada(c))}")`;
  });
  const elegidos = () => chips(g.artistas, g.artistas, 'art');
  const pinto = () => {
    el.innerHTML = `<div>${[
      `<div class="escena"><h1>¿A quién escuchas más?</h1><div class="orbita">${orbita()}</div></div><input id="qa" type="search" placeholder="Buscar artista o canción" aria-label="Buscar artista"><div id="sel">${elegidos()}</div>`,
      `<h1>¿Qué géneros te gustan?</h1><p>Elige hasta 4.</p>${chips(GENEROS, g.generos, 'gen')}`,
      `<h1>¿En qué idioma prefieres tu música?</h1>${chips(['Español', 'Inglés'], [g.idioma], 'idi')}`
    ][paso]}<footer><button data-g="salta">Omitir</button><button class="pri" data-g="sig">${paso < 2 ? 'Siguiente' : 'Empezar a escuchar'}</button></footer></div>`;
    if (!paso) fotos();
  };
  el.addEventListener('input', e => {
    clearTimeout(reloj);
    const q = e.target.value.trim();
    if (q.length < 3) return;
    reloj = setTimeout(async () => {
      const l = await busca(q);
      halladas = [...new Set(l.map(c => c.a.replace(/VEVO$| Official$/i, '').trim()))].slice(0, 6);
      const o = el.querySelector('.orbita');
      if (o) { o.innerHTML = orbita(); fotos(); }
    }, 600);
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    const { g: t, v } = b.dataset;
    if (t === 'art' || t === 'gen') {
      const l = t === 'art' ? g.artistas : g.generos, k = l.indexOf(v);
      if (k >= 0) l.splice(k, 1); else if (t === 'art' || l.length < 4) l.push(v);
      if (t === 'gen') return void b.classList.toggle('on', l.includes(v));
      el.querySelectorAll('.orbita button').forEach(x => x.classList.toggle('on', l.includes(x.dataset.v)));
      $('#sel').innerHTML = elegidos();
      return;
    }
    if (t === 'idi') { g.idioma = v; return pinto(); }
    if (t === 'sig' && paso < 2) { paso++; return pinto(); }
    D.gustos = g; guarda(); el.remove(); pinta();
  });
  pinto();
}
