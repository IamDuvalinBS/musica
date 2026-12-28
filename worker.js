// /api/buscar?q=...  -> canciones de YouTube, sin key.
// Usa la búsqueda interna de youtube.com (no oficial: si YouTube la cambia, hay que ajustar esto).
const json = (d, status = 200, cache = 0) => Response.json(d, { status, headers: { 'cache-control': `public, max-age=${cache}` } });
const texto = o => o?.simpleText || o?.runs?.map(r => r.text).join('') || '';

// Recorre la respuesta y junta todos los videos, esté donde esté cada uno
function videos(o, salida = []) {
  if (!o || typeof o !== 'object') return salida;
  const v = o.videoRenderer;
  if (v?.videoId && v.lengthText) salida.push({ id: v.videoId, t: texto(v.title), a: texto(v.ownerText).replace(/ - Topic$/, '') }); // sin duración = en vivo
  else for (const hijo of Object.values(o)) videos(hijo, salida);
  return salida;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname !== '/api/buscar') return env.ASSETS.fetch(req);
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100).toLowerCase();
    if (!q) return json({ e: 'Escribe algo para buscar.' }, 400);
    const llave = new Request(`${url.origin}/api/buscar?q=${encodeURIComponent(q)}`);
    const guardado = await caches.default.match(llave);
    if (guardado) return guardado;
    try {
      const r = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'es', gl: 'MX' } }, query: q })
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const lista = videos(await r.json()).slice(0, 15);
      const res = json(lista, 200, lista.length ? 21600 : 0);
      if (lista.length) ctx.waitUntil(caches.default.put(llave, res.clone()));
      return res;
    } catch (err) {
      console.error(err);
      return json({ e: 'YouTube no respondió. Intenta otra vez.' }, 502);
    }
  }
};
