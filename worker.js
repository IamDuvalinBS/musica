// /api/buscar?q=...  -> canciones de YouTube, sin key.
// Usa la búsqueda interna de youtube.com (no oficial: si YouTube la cambia, hay que ajustar esto).
const json = (d, status = 200, cache = 0) => Response.json(d, { status, headers: { 'cache-control': `public, max-age=${cache}` } });
const texto = o => o?.simpleText || o?.runs?.map(r => r.text).join('') || '';

// Solo canciones: de 1 a 8 minutos y sin mezclas ni recopilaciones
const esCancion = v => {
  const s = texto(v.lengthText).split(':').reduce((n, x) => n * 60 + +x, 0);
  return s >= 60 && s <= 480 && !/\b(mix|enganchad\w*|playlist|full album|[aá]lbum completo|grandes [eé]xitos|mejores canciones|recopilaci[oó]n|\d+ ?horas?)(?![a-z])/i.test(texto(v.title));
};
const deezer = ruta => fetch('https://api.deezer.com/' + ruta).then(r => r.json()).then(d => d.data || []).catch(() => []);
const cancion = x => ({ t: x.title_short || x.title, a: x.artist.name });

// Recorre la respuesta y junta todos los videos, esté donde esté cada uno
function videos(o, salida = []) {
  if (!o || typeof o !== 'object') return salida;
  const v = o.videoRenderer;
  if (v?.videoId && esCancion(v)) salida.push({ id: v.videoId, t: texto(v.title), a: texto(v.ownerText).replace(/ - Topic$/, ''), f: v.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail?.thumbnails?.[0]?.url }); // sin duración = en vivo
  else for (const hijo of Object.values(o)) videos(hijo, salida);
  return salida;
}

async function porApi(q, params) {
  const r = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'es', gl: 'MX' } }, query: q, params })
  });
  if (!r.ok) throw new Error(`api ${r.status}`);
  return r.json();
}

// Plan B: la página normal de resultados trae los mismos datos dentro del HTML
async function porPagina(q) {
  const r = await fetch(`https://www.youtube.com/results?hl=es&search_query=${encodeURIComponent(q)}`, {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', cookie: 'SOCS=CAI' }
  });
  if (!r.ok) throw new Error(`página ${r.status}`);
  const datos = (await r.text()).match(/ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
  if (!datos) throw new Error('página sin datos');
  return JSON.parse(datos[1]);
}

// Canciones parecidas: la "mezcla" que arma YouTube a partir de un video
function parecidas(o, salida = []) {
  if (!o || typeof o !== 'object') return salida;
  const v = o.playlistPanelVideoRenderer;
  if (v?.videoId && esCancion(v)) salida.push({ id: v.videoId, t: texto(v.title), a: texto(v.shortBylineText).replace(/ - Topic$/, '') });
  else for (const hijo of Object.values(o)) parecidas(hijo, salida);
  return salida;
}

async function mezcla(id) {
  const r = await fetch('https://www.youtube.com/youtubei/v1/next?prettyPrint=false', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'es', gl: 'MX' } }, videoId: id, playlistId: `RD${id}` })
  });
  return r.ok ? parecidas(await r.json()) : [];
}

function canales(o, salida = []) {
  if (!o || typeof o !== 'object') return salida;
  const c = o.channelRenderer;
  if (c) salida.push({ n: texto(c.title).replace(/VEVO$| - Topic$| Official$| Oficial$/i, '').trim(), f: (c.thumbnail?.thumbnails?.at(-1)?.url || '').replace(/^\/\//, 'https://').replace(/=s\d+/, '=s96') });
  else for (const hijo of Object.values(o)) canales(hijo, salida);
  return salida;
}

// Nombres casi iguales a lo escrito ("daddy has" -> "daddy hats")
const limpio = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
function distancia(a, b) {
  let fila = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(nueva[j - 1] + 1, fila[j] + 1, fila[j - 1] + (a[i - 1] !== b[j - 1]));
    fila = nueva;
  }
  return fila[b.length];
}
// La corrección que propone el propio YouTube, si la hay
function corregidas(o, salida = []) {
  if (!o || typeof o !== 'object') return salida;
  const c = o.didYouMeanRenderer?.correctedQuery || o.showingResultsForRenderer?.correctedQuery;
  if (c) salida.push(texto(c));
  else for (const hijo of Object.values(o)) corregidas(hijo, salida);
  return salida;
}

// Consigue el enlace del audio de un video: primero como ANDROID y, si no, como WEB
async function audioDe(id, baja) {
  const clientes = [
    { clientName: 'ANDROID_VR', clientVersion: '1.65.10', deviceMake: 'Oculus', deviceModel: 'Quest 3', androidSdkVersion: 32, osName: 'Android', osVersion: '12L', hl: 'es', gl: 'MX' },
    { clientName: 'ANDROID', clientVersion: '19.44.38', androidSdkVersion: 34, hl: 'es', gl: 'MX' },
    { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'es', gl: 'MX' }
  ];
  const fallos = [];
  for (const client of clientes) {
    const r = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ context: { client }, videoId: id, contentCheckOk: true, racyCheckOk: true })
    });
    if (!r.ok) { fallos.push(`${client.clientName}: http ${r.status}`); continue; }
    const j = await r.json();
    const fmt = (j.streamingData?.adaptiveFormats || [])
      .filter(f => f.url && f.mimeType.startsWith('audio/mp4') && (!f.audioTrack || f.audioTrack.audioIsDefault))
      .sort((a, b) => ((b.bitrate || 0) - (a.bitrate || 0)) * (baja ? -1 : 1))[0];
    if (fmt) return fmt.url;
    const p = j.playabilityStatus || {};
    fallos.push(`${client.clientName}: ${p.status || '?'} ${p.reason || 'sin enlace de audio'}`);
  }
  throw new Error('sin audio | ' + fallos.join(' | '));
}

// TikTok por tikwm.com (servicio no oficial y gratis: más o menos 1 consulta por segundo)
const TIKWM = 'https://www.tikwm.com';
const permitido = u => u.protocol === 'https:' && /(^|\.)(tikwm\.com|tiktokcdn(-[a-z]+)?\.com|tiktokv\.com|byteoversea\.com|ibytedtos\.com|muscdn\.com)$/.test(u.hostname);

async function listaTikTok(q) {
  const ruta = /tiktok\.com\//i.test(q) ? '/api/?url=' + encodeURIComponent(q)
    : q ? '/api/user/posts?count=15&unique_id=' + encodeURIComponent('@' + q.replace(/^@/, ''))
    : '/api/feed/list?region=MX&count=15';
  const r = await fetch(TIKWM + ruta, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error('tikwm ' + r.status);
  const j = await r.json();
  if (j.code !== 0) throw new Error(j.msg || 'tikwm no respondió');
  const lista = Array.isArray(j.data) ? j.data : j.data?.videos || [j.data];
  // "play" es la versión normal (no HD)
  return lista.filter(v => v?.play).map(v => ({ id: String(v.video_id || v.id), t: v.title || '', a: v.author?.unique_id || '', peso: +v.size || 0, url: new URL(v.play, TIKWM).href }));
}

// ───── Respaldo de cada usuario en D1 (la sesión la sigue dando Firebase) ─────
const PROYECTO = 'maxi-bot-b7dfc';
let llaves = null, caducan = 0, tablaLista = false;
const b64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const leeJson = t => JSON.parse(new TextDecoder().decode(b64(t)));

// Devuelve el UID solo si el token de Firebase es auténtico y sigue vigente
async function quienEs(req) {
  try {
    const [c, d, firma] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.');
    const cab = leeJson(c), datos = leeJson(d), ahora = Date.now() / 1000;
    if (cab.alg !== 'RS256' || datos.aud !== PROYECTO || datos.iss !== `https://securetoken.google.com/${PROYECTO}`
      || !(datos.exp > ahora) || !(datos.iat < ahora + 300) || !datos.sub) return null;
    if (!llaves || Date.now() > caducan || !llaves.some(k => k.kid === cab.kid)) {
      const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
      llaves = (await r.json()).keys; caducan = Date.now() + 3600000;
    }
    const jwk = llaves.find(k => k.kid === cab.kid);
    if (!jwk) return null;
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const llave = await crypto.subtle.importKey('jwk', jwk, alg, false, ['verify']);
    return await crypto.subtle.verify(alg, llave, b64(firma), new TextEncoder().encode(`${c}.${d}`)) ? datos.sub : null;
  } catch { return null; }
}

async function respaldo(req, env, url) {
  const uid = await quienEs(req);
  if (!uid) return json({ e: 'sesión no válida' }, 401);
  if (!tablaLista) {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS respaldo (uid TEXT PRIMARY KEY, ts INTEGER NOT NULL, datos BLOB NOT NULL) WITHOUT ROWID').run();
    tablaLista = true;
  }
  if (req.method === 'PUT') {
    const ts = +url.searchParams.get('ts'), datos = await req.arrayBuffer();
    if (!ts || !datos.byteLength || datos.byteLength > 1500000) return json({ e: 'respaldo no válido' }, 400);
    // Nunca pisa un respaldo más nuevo con uno viejo
    await env.DB.prepare('INSERT INTO respaldo (uid, ts, datos) VALUES (?1, ?2, ?3) ON CONFLICT(uid) DO UPDATE SET ts = ?2, datos = ?3 WHERE ?2 > respaldo.ts')
      .bind(uid, ts, datos).run();
    return json({ ok: true });
  }
  const desde = +url.searchParams.get('desde') || 0;
  const fila = await env.DB.prepare('SELECT ts, CASE WHEN ts > ?2 THEN datos END AS datos FROM respaldo WHERE uid = ?1').bind(uid, desde).first();
  if (!fila) return new Response(null, { status: 404 });
  if (!fila.datos) return new Response(null, { status: 204 }); // no hay nada más nuevo
  return new Response(new Uint8Array(fila.datos), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } });
}

// ───── Top de aura: cada teléfono entra aquí una vez al día ─────
let tablaTop = false;
async function topAura(req, env, url) {
  let uid = null;
  if (req.method === 'POST' && !(uid = await quienEs(req))) return json({ e: 'sesión no válida' }, 401);
  if (!tablaTop) {
    await env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS top_aura (uid TEXT PRIMARY KEY, nombre TEXT NOT NULL, aura INTEGER NOT NULL) WITHOUT ROWID'),
      env.DB.prepare('CREATE INDEX IF NOT EXISTS top_aura_orden ON top_aura (aura DESC)'), // así el top lee solo 10 filas
    ]);
    tablaTop = true;
  }
  if (uid) {
    const aura = Math.max(0, Math.min(1e6, Math.floor(+url.searchParams.get('aura')) || 0));
    const datos = leeJson(req.headers.get('authorization').split('.')[1]); // ya verificado por quienEs
    await env.DB.prepare('INSERT INTO top_aura (uid, nombre, aura) VALUES (?1, ?2, ?3) ON CONFLICT(uid) DO UPDATE SET nombre = ?2, aura = MAX(aura, ?3) WHERE ?3 > aura OR nombre <> ?2') // si no cambió nada, no escribe
      .bind(uid, String(datos.name || 'Anónimo').slice(0, 30), aura).run();
  }
  const { results } = await env.DB.prepare('SELECT uid, nombre, aura FROM top_aura ORDER BY aura DESC LIMIT 10').all();
  return json(results.map(x => ({ nombre: x.nombre, aura: x.aura, yo: x.uid === uid })));
}

// ───── Álbumes de YouTube Music: ya traen el video de cada canción ─────
const SOLO_ALBUMES = 'EgWKAQIYAWoKEAkQBRAKEAMQBA%3D%3D';
async function ytm(ruta, cuerpo) {
  const r = await fetch(`https://music.youtube.com/youtubei/v1/${ruta}?prettyPrint=false`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://music.youtube.com' },
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20261201.01.00', hl: 'es', gl: 'MX' } }, ...cuerpo })
  });
  if (!r.ok) throw new Error('ytm ' + r.status);
  return r.json();
}
// Junta todos los bloques con ese nombre, estén donde estén
function junta(o, clave, salida = []) {
  if (!o || typeof o !== 'object') return salida;
  if (o[clave]) salida.push(o[clave]);
  else for (const hijo of Object.values(o)) junta(hijo, clave, salida);
  return salida;
}
const columna = (x, i) => x.flexColumns?.[i]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
const foto = o => (junta(o, 'thumbnails')[0]?.at(-1)?.url || '').replace(/=w\d+-h\d+/, '=w544-h544');
// De "Álbum • Peso Pluma y Junior H • 2024" saca solo los artistas
const quienes = runs => {
  const grupos = runs.map(r => r.text).join('').split(' • ');
  return (grupos.length > 1 && /^([aá]lbum|sencillo|single|ep)$/i.test(grupos[0]) ? grupos[1] : grupos[0] || '').trim();
};

// Canciones de YouTube Music: ya vienen con artistas y portada del álbum
async function cancionesYtm(q) {
  const j = await ytm('search', { query: q, params: 'EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D' });
  return junta(j, 'musicResponsiveListItemRenderer').map(x => {
    const runs = columna(x, 1), grupos = runs.map(r => r.text).join('').split(' • ');
    if (/^(canci[oó]n|song|v[ií]deo)$/i.test(grupos[0])) grupos.shift();
    const todos = (grupos[0] || '').trim(), t = columna(x, 0)[0]?.text, f = foto(x.thumbnail);
    const principal = runs.find(r => r.navigationEndpoint && todos.startsWith(r.text))?.text || todos.split(/, | & | y /)[0];
    return { id: x.playlistItemData?.videoId, t, a: principal, m: f ? { t, a: todos, f } : undefined };
  }).filter(x => x.id && x.t && x.a).slice(0, 15);
}

async function albumesYtm(q) {
  const j = await ytm('search', { query: q, params: SOLO_ALBUMES });
  return junta(j, 'musicResponsiveListItemRenderer').map(x => ({
    id: x.navigationEndpoint?.browseEndpoint?.browseId, t: columna(x, 0)[0]?.text, a: quienes(columna(x, 1)), f: foto(x.thumbnail)
  })).filter(x => x.id?.startsWith('MPRE') && x.t && x.f).slice(0, 12);
}
async function albumYtm(id) {
  const j = await ytm('browse', { browseId: id });
  const cabeza = junta(j, 'musicResponsiveHeaderRenderer')[0];
  const artista = (cabeza?.straplineTextOne?.runs || []).map(r => r.text).join('');
  return junta(j, 'musicResponsiveListItemRenderer').map(x => ({
    id: x.playlistItemData?.videoId, t: columna(x, 0)[0]?.text, a: columna(x, 1).map(r => r.text).join('') || artista
  })).filter(x => x.id && x.t);
}

// Letra oficial de YouTube Music: con tiempos si los tiene, si no solo el texto
async function letraYtm(id) {
  const j = await ytm('next', { videoId: id });
  const pagina = junta(j, 'browseEndpoint').find(b => b.browseId?.startsWith('MPLY'))?.browseId;
  if (!pagina) return {};
  const movil = await ytm('browse', { browseId: pagina, context: { client: { clientName: 'ANDROID_MUSIC', clientVersion: '7.21.50', hl: 'es', gl: 'MX' } } }).catch(() => null);
  const s = (junta(movil, 'timedLyricsData')[0] || []).map(l => ({ t: +l.cueRange?.startTimeMilliseconds / 1000, x: l.lyricLine || '♪' })).filter(l => l.t >= 0);
  if (s.length) return { s };
  const web = await ytm('browse', { browseId: pagina });
  const p = (junta(web, 'musicDescriptionShelfRenderer')[0]?.description?.runs || []).map(r => r.text).join('');
  return p ? { p } : {};
}

// Radio de YouTube Music: unas 50 canciones parecidas, con su portada
async function radioYtm(id) {
  const j = await ytm('next', { videoId: id, playlistId: 'RDAMVM' + id, isAudioOnly: true });
  return junta(j, 'playlistPanelVideoRenderer').map(x => {
    const runs = x.longBylineText?.runs || [], todos = runs.map(r => r.text).join('').split(' • ')[0].trim();
    const t = texto(x.title), f = foto(x.thumbnail);
    return { id: x.videoId, t, a: runs[0]?.text || todos, m: f && todos ? { t, a: todos, f } : undefined };
  }).filter(x => x.id && x.id !== id && x.t && x.a).slice(0, 30);
}

// El video musical de una canción (la búsqueda de canciones solo trae el audio con portada)
async function clipYtm(q, titulo) {
  const j = await ytm('search', { query: q, params: 'EgWKAQIQAWoKEAkQChAFEAMQBA%3D%3D' });
  const plano = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const l = junta(j, 'musicResponsiveListItemRenderer').map(x => ({ id: x.playlistItemData?.videoId, t: columna(x, 0)[0]?.text || '' }))
    .filter(x => x.id && plano(x.t).includes(plano(titulo))).slice(0, 5);
  return l.find(x => /oficial|official/i.test(x.t))?.id || l[0]?.id || '';
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    // El APK más nuevo del repo, siempre con el nombre darkstar.apk
    if (url.pathname === '/darkstar.apk') {
      for (const n of ['darkstar.apk', 'DarkStarMusic.apk']) {
        const r = await fetch(`https://github.com/${env.REPO_APK}/releases/latest/download/${n}`);
        if (r.ok) return new Response(r.body, { headers: {
          'content-type': 'application/vnd.android.package-archive',
          'content-disposition': 'attachment; filename="darkstar.apk"', 'cache-control': 'no-store' } });
      }
      return new Response('La descarga no está disponible por ahora. Intenta más tarde.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    // Enlace de una canción: WhatsApp y otros leen estos datos para mostrar portada y nombre
    const cancion = url.searchParams.get('c') || '';
    if (url.pathname === '/' && /^[\w-]{11}$/.test(cancion)) {
      const dato = k => (url.searchParams.get(k) || '').slice(0, 200);
      const metas = {
        'og:site_name': 'DarkStar Music', 'og:title': dato('t') || 'Canción', 'og:description': `${dato('a')} · Escúchala en DarkStar Music`,
        'og:image': `https://i.ytimg.com/vi/${cancion}/hqdefault.jpg`, 'og:url': url.href, 'og:type': 'music.song',
      };
      const limpio = v => v.replace(/[&<>"]/g, x => `&#${x.charCodeAt(0)};`);
      return new HTMLRewriter().on('head', { element: e => {
        for (const [k, v] of Object.entries(metas)) e.append(`<meta property="${k}" content="${limpio(v)}">`, { html: true });
      } }).transform(await env.ASSETS.fetch(new Request(url.origin + '/')));
    }
    if (url.pathname === '/api/respaldo') return respaldo(req, env, url).catch(e => (console.error(e), json({ e: 'no se pudo respaldar' }, 500)));
    if (url.pathname === '/api/top') return topAura(req, env, url).catch(e => (console.error(e), json({ e: 'no se pudo cargar' }, 500)));
    if (url.pathname === '/api/tiktok') {
      try {
        const q = (url.searchParams.get('q') || '').trim().slice(0, 300);
        // La misma lista sirve a todos durante 30 min, sin volver a gastar cupo de tikwm
        const llave = new Request(url.origin + '/api/tiktok?q=' + encodeURIComponent(q));
        const guardada = await caches.default.match(llave);
        if (guardada) return guardada;
        const l = await listaTikTok(q);
        if (l.length) ctx.waitUntil(caches.default.put(llave, json(l, 200, 1800).clone()));
        return l.length ? json(l) : json({ e: 'No encontré videos.' }, 404);
      } catch (e) { return json({ e: e.message }, 502); }
    }
    if (url.pathname === '/api/tiktok/video') {
      try {
        const u = new URL(url.searchParams.get('u'));
        if (!permitido(u)) return json({ e: 'enlace no permitido' }, 400);
        const rango = req.headers.get('range');
        const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0', ...(rango && { range: rango }) } });
        if (!r.ok) return json({ e: 'video ' + r.status }, 502);
        const h = new Headers({ 'content-type': 'video/mp4', 'cache-control': 'private, max-age=600' });
        for (const k of ['content-length', 'content-range', 'accept-ranges'])
          if (r.headers.has(k)) h.set(k, r.headers.get(k));
        return new Response(r.body, { status: r.status, headers: h });
      } catch (e) { return json({ e: e.message }, 502); }
    }
    // La portada pasa por aquí para poder dibujarla en la tarjeta de compartir
    if (url.pathname === '/api/portada') {
      try {
        const u = new URL(url.searchParams.get('u'));
        if (u.protocol !== 'https:' || !/(^|\.)(ytimg\.com|googleusercontent\.com|dzcdn\.net)$/.test(u.hostname)) return json({ e: 'enlace no permitido' }, 400);
        const r = await fetch(u);
        const tipo = r.headers.get('content-type') || '';
        if (!r.ok || !/^image\/(jpeg|png|webp)/.test(tipo)) return json({ e: 'sin portada' }, 502);
        return new Response(r.body, { headers: { 'content-type': tipo, 'cache-control': 'public, max-age=86400' } });
      } catch { return json({ e: 'sin portada' }, 502); }
    }
    if (url.pathname === '/api/offline') {
      const id = url.searchParams.get('v') || '';
      if (!/^[\w-]{11}$/.test(id)) return json({ e: 'id inválido' }, 400);
      try {
        const rango = req.headers.get('range');
        const resp = await fetch(await audioDe(id, url.searchParams.get('q') === 'baja'), {
          headers: { range: rango || 'bytes=0-', 'user-agent': 'com.google.android.youtube/19.44.38 (Linux; U; Android 14) gzip' }
        });
        if (!resp.ok) return json({ e: 'cdn ' + resp.status }, 502);
        const h = new Headers({ 'content-type': 'audio/mp4', 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=600' });
        for (const k of rango ? ['content-length', 'content-range'] : ['content-length'])
          if (resp.headers.has(k)) h.set(k, resp.headers.get(k));
        return new Response(resp.body, { status: rango ? resp.status : 200, headers: h });
      } catch (e) { return json({ e: e.message }, 502); }
    }
    if (url.pathname === '/api/mix') {
      const id = url.searchParams.get('v') || '';
      if (!/^[\w-]{11}$/.test(id)) return json([], 400);
      const radio = await radioYtm(id).catch(e => (console.error(e), []));
      if (radio.length >= 5) return json(radio, 200, 21600);
      return json(await mezcla(id).catch(() => []));
    }
    if (url.pathname === '/api/sugiere') {
      const q = (url.searchParams.get('q') || '').trim().slice(0, 60);
      const l = q ? await fetch('https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=es&gl=MX&oe=utf-8&q=' + encodeURIComponent(q))
        .then(r => r.json()).then(d => d[1]).catch(() => []) : [];
      return json(l, 200, l.length ? 86400 : 0);
    }
    if (url.pathname === '/api/corrige') {
      const q = (url.searchParams.get('q') || '').trim().slice(0, 60), base = limpio(q);
      if (base.length < 5) return json([]);
      const [yt, chan, dz] = await Promise.all([
        porApi(q).catch(() => null),
        porApi(q, 'EgIQAg==').catch(() => null),
        deezer('search/artist?limit=10&q=' + encodeURIComponent(q))
      ]);
      const cerca = [...canales(chan).map(c => c.n), ...dz.map(a => a.name)]
        .filter(n => { const d = distancia(base, limpio(n)); return d > 0 && d <= 2; });
      const l = [...new Set([...corregidas(yt), ...cerca].map(x => x.toLowerCase()))].filter(x => x !== q.toLowerCase()).slice(0, 3);
      return json(l, 200, l.length ? 86400 : 0);
    }
    if (url.pathname === '/api/artistas') {
      const n = (url.searchParams.get('q') || '').trim().slice(0, 60);
      if (!n) return json([], 400);
      // Fotos reales de artista (API pública de Deezer); si falla, canales de YouTube
      let l = await fetch('https://api.deezer.com/search/artist?limit=12&q=' + encodeURIComponent(n))
        .then(r => r.json()).then(d => d.data.map(a => ({ n: a.name, f: a.picture_medium }))).catch(() => []);
      if (!l.length) l = canales(await porApi(n, 'EgIQAg==').catch(() => null)).slice(0, 12);
      return json(l, 200, l.length ? 86400 : 0);
    }
    // Título limpio, todos los artistas y portada del álbum original
    if (url.pathname === '/api/ficha') {
      const p = k => (url.searchParams.get(k) || '').slice(0, 150);
      const plano = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
      const titulo = plano(p('t')), todo = plano(p('t') + p('a'));
      const sirve = x => {
        const n = plano(x.title_short || x.title), ar = plano(x.artist.name);
        return n && ar && titulo.includes(n) && todo.includes(ar);
      };
      const limpia = p('t').replace(/[([{][^)\]}]*[)\]}]/g, ' ').replace(/[-–—|]/g, ' ');
      let x;
      for (const q of [p('q'), limpia]) {
        if (!q || x) continue;
        x = (await deezer('search?limit=25&q=' + encodeURIComponent(q))).filter(sirve)
          .sort((a, b) => (b.title_short || b.title).length - (a.title_short || a.title).length || b.rank - a.rank)[0];
      }
      if (!x) return json({}, 200, 3600);
      const d = await fetch('https://api.deezer.com/track/' + x.id).then(r => r.json()).catch(() => ({}));
      return json({ t: x.title_short || x.title, a: (d.contributors || [x.artist]).map(c => c.name).join(', '), f: x.album?.cover_big }, 200, 86400);
    }
    if (url.pathname === '/api/letra') {
      const id = url.searchParams.get('v') || '';
      if (!/^[\w-]{11}$/.test(id)) return json({}, 400);
      const l = await letraYtm(id).catch(e => (console.error(e), {}));
      return json(l, 200, l.s || l.p ? 86400 : 0);
    }
    if (url.pathname === '/api/clip') {
      const p = k => (url.searchParams.get(k) || '').slice(0, 150);
      const id = await clipYtm(p('q'), p('t')).catch(e => (console.error(e), ''));
      return json({ id }, 200, id ? 86400 : 0);
    }
    if (url.pathname === '/api/albumes') {
      const q = (url.searchParams.get('q') || '').slice(0, 60);
      const yt = await albumesYtm(q).catch(e => (console.error(e), []));
      if (yt.length) return json(yt, 200, 86400);
      const d = await deezer('search/album?limit=12&q=' + encodeURIComponent(q));
      return json(d.map(x => ({ id: x.id, t: x.title, a: x.artist.name, f: x.cover_big })), 200, d.length ? 86400 : 0);
    }
    if (url.pathname === '/api/album') {
      const clave = url.searchParams.get('id') || '';
      if (/^MPRE[\w-]+$/.test(clave)) {
        const yt = await albumYtm(clave).catch(e => (console.error(e), []));
        return json(yt, 200, yt.length ? 86400 : 0);
      }
      const id = +clave || 0;
      const l = (await deezer(`album/${id}/tracks?limit=50`)).map(cancion);
      return json(l, 200, l.length ? 86400 : 0);
    }
    if (url.pathname === '/api/populares') {
      const l = (await deezer('chart/0/tracks?limit=10')).map(cancion);
      return json(l, 200, l.length ? 21600 : 0);
    }
    if (url.pathname === '/api/similares') {
      const n = (url.searchParams.get('a') || '').trim().slice(0, 60);
      const [artista] = n ? await deezer('search/artist?limit=1&q=' + encodeURIComponent(n)) : [];
      if (!artista) return json([]);
      const parecidos = await deezer(`artist/${artista.id}/related?limit=${url.searchParams.has('mas') ? 10 : 5}`);
      const tops = await Promise.all(parecidos.map(p => deezer(`artist/${p.id}/top?limit=${url.searchParams.has('mas') ? 5 : 2}`)));
      const l = tops.flat().map(cancion);
      return json(l, 200, l.length ? 86400 : 0);
    }
    if (url.pathname !== '/api/buscar') return env.ASSETS.fetch(req);
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100).toLowerCase();
    if (!q) return json({ e: 'Escribe algo para buscar.' }, 400);
    const llave = new Request(`${url.origin}/api/buscar?v=4&q=${encodeURIComponent(q)}`);
    // solo=1: búsqueda rápida para las canciones de un álbum (sin la segunda búsqueda)
    const solo = url.searchParams.has('solo');
    const propia = solo ? new Request(llave.url + '&solo=1') : llave;
    const guardado = await caches.default.match(llave) || (solo && await caches.default.match(propia));
    if (guardado) return guardado;
    try {
      // Primero YouTube Music; YouTube solo si hay pocos resultados (cosas poco famosas)
      // Las dos salen a la vez: así, si YouTube Music falla o tarda, no se suma la espera
      const yMusica = cancionesYtm(q).catch(e => (console.error(e), []));
      const yNormal = (async () => {
        const fallos = [];
        for (const plan of [porApi, porPagina]) { // si el primero falla, prueba el segundo
          try {
            const l = videos(await plan(q)).slice(0, 15);
            if (l.length) return { l, fallos };
            fallos.push('sin resultados');
          } catch (e) { fallos.push(e.message); }
        }
        return { l: [], fallos };
      })();
      ctx.waitUntil(yNormal);
      const musica = await Promise.race([yMusica, new Promise(ok => setTimeout(ok, 2500, []))]);
      if (musica.length >= 5) {
        const res = json(musica, 200, 21600);
        ctx.waitUntil(caches.default.put(propia, res.clone()));
        return res;
      }
      const plano = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
      const famosa = solo || musica.length ? Promise.resolve([]) : deezer('search?limit=25&q=' + encodeURIComponent(q)).then(async l => {
        const x = l.filter(x => plano(x.title_short || x.title) === plano(q)).sort((a, b) => b.rank - a.rank)[0];
        return x ? videos(await porApi(`${x.artist.name} ${x.title_short || x.title}`)).slice(0, 3) : [];
      }).catch(() => []);
      const { l: lista0, fallos } = await yNormal;
      let lista = lista0;
      if (!lista.length && !musica.length && !fallos.includes('sin resultados')) throw new Error(fallos.join(' / '));
      // La versión "famosa" no debe retrasar la búsqueda: si tarda, se responde sin ella
      const extra = await Promise.race([famosa, new Promise(ok => setTimeout(ok, 700, null))]);
      lista = [...new Map([...musica, ...extra || [], ...lista.filter(v => !musica.some(x => x.id === v.id))].map(v => [v.id, v])).values()].slice(0, 15);
      const res = json(lista, 200, lista.length ? (extra ? 21600 : 600) : 0);
      if (lista.length) ctx.waitUntil(caches.default.put(propia, res.clone()));
      return res;
    } catch (err) {
      console.error(err);
      return json({ e: `YouTube no respondió (${err.message}).` }, 502);
    }
  }
};
