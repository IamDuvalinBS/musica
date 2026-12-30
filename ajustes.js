// Ajustes del reproductor (se guardan en este teléfono)
const A = { volumen: 100, fundido: 0, seguido: false, auto: true, azar: 'variado', wifi: 'auto', datos: 'auto', ahorro: false, relleno: true, anuncios: true };
try { Object.assign(A, JSON.parse(localStorage.getItem('ajustes'))); } catch {}
function calidad() {
  const c = navigator.connection, v = c?.type === 'cellular' ? A.datos : A.wifi;
  A.nivel = v !== 'auto' ? v : c?.saveData || /2g|3g/.test(c?.effectiveType) ? 'baja' : 'normal';
  A.ahorro = A.nivel === 'baja';
  document.documentElement.classList.toggle('ahorro', A.ahorro);
}
calidad();
navigator.connection?.addEventListener?.('change', calidad);

function ajustes() {
  const llave = (k, t, d) => `<label class="aj"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" role="switch" data-aj="${k}" ${A[k] ? 'checked' : ''}></label>`;
  const opciones = (k, l) => `<div class="opc">${l.map(([v, t]) => `<label><span>${t}</span><input type="radio" name="${k}" data-aj="${k}" value="${v}" ${A[k] == v ? 'checked' : ''}></label>`).join('')}</div>`;
  const niveles = [['auto', 'Automática'], ['baja', 'Baja'], ['normal', 'Normal'], ['alta', 'Alta']];
  const bloque = (t, h) => `<section class="caja"><h2>${t}</h2>${h}</section>`;
  const secciones = {
    sonido: ['Sonido y reproducción', 'Volumen, mezcla, aleatorio', () =>
      bloque('Volumen', opciones('volumen', [[40, 'Suave'], [70, 'Medio'], [100, 'Fuerte']])) +
      bloque('Reproducción', llave('relleno', 'Saltar partes sin música', 'Quita intros y finales cuando están marcados.') + llave('auto', 'Que no pare la música', 'Al acabar tu fila sigo con canciones parecidas.') + llave('seguido', 'Pegar las canciones', 'La siguiente arranca justo antes de que termine la actual.') +
        `<label class="aj col"><span><b>Mezcla suave: <output id="seg">${A.fundido}</output> s</b><small>En 0 queda apagada.</small></span><input type="range" min="0" max="12" value="${A.fundido}" data-aj="fundido"></label>`) +
      bloque('Aleatorio', opciones('azar', [['variado', 'No repetir canciones'], ['puro', 'Suerte pura']]))],
    datos: ['Calidad y datos', 'Wifi y datos móviles', () =>
      bloque('Calidad con wifi', '<p>Afecta portadas y extras. La del audio y video la decide YouTube.</p>' + opciones('wifi', niveles)) +
      bloque('Calidad con datos móviles', '<p>Baja quita recomendaciones y mezcla para gastar menos.</p>' + opciones('datos', niveles))],
    estilo: ['Apariencia', 'Botones e icono', () => bloqueEstilo()],
    gustos: ['Mis gustos', 'Artistas, géneros e idioma', () => bloque('Mis gustos', '<p>Con esto armo tus recomendaciones.</p><p><button class="pri" data-a="gustos">Cambiar mis gustos</button></p>')],
    cuenta: ['Copias y anuncios', 'Google Drive y publicidad', () =>
      bloque('Copia en Google Drive', '<p>Guarda favoritos, listas, historial, ajustes y la lista de descargas (sin los audios).</p><p class="estilos"><button data-copia="guardar">Guardar copia</button><button data-copia="traer">Restaurar</button></p><p id="copiaAviso" role="status"></p>') +
      (window.App?.anuncios ? bloque('Anuncios', llave('anuncios', 'Mostrar anuncios', 'Opcional. Ayudan a mantener la app.')) : '')],
  };
  const s = secciones[location.hash.split('-')[1]];
  if (s) return `<p><a href="#ajustes">‹ Ajustes</a></p><h1>${s[0]}</h1>` + s[2]();
  return '<h1>Ajustes</h1>' + Object.entries(secciones).map(([k, [t, d]]) => `<a class="caja seccion" href="#ajustes-${k}"><span><b>${t}</b><small>${d}</small></span><i>›</i></a>`).join('');
}
document.addEventListener('input', e => {
  const k = e.target.dataset.aj;
  if (!k) return;
  const t = e.target;
  A[k] = t.type === 'checkbox' ? t.checked : ['azar', 'wifi', 'datos'].includes(k) ? t.value : +t.value;
  try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
  if (k === 'fundido') $('#seg').textContent = A.fundido;
  if (k === 'volumen') { yt?.setVolume?.(A.volumen); audioLocal.volume = A.volumen / 100; }
  if (k === 'anuncios') window.App?.anuncios?.(A.anuncios);
  calidad(); preparaRelevo();
});
window.App?.anuncios?.(A.anuncios);

// ───── Copia en Google Drive (carpeta oculta de la app, no toca tus otros archivos) ─────
const DRIVE = 'https://www.googleapis.com/auth/drive.appdata', COPIA = 'mambo-copia.json';
const avisaCopia = t => { const p = document.querySelector('#copiaAviso'); if (p) p.textContent = t; };

function pideToken() {
  if (window.App?.drive) return new Promise((ok, mal) => {
    window.driveListo = (token, error) => token ? ok(token) : mal(new Error(error));
    App.drive();
  });
  if (!window.firebase) return Promise.reject(new Error('sin conexión con Google'));
  const p = new firebase.auth.GoogleAuthProvider();
  p.addScope(DRIVE);
  return firebase.auth().signInWithPopup(p).then(r => r.credential.accessToken);
}

async function copiaDrive(accion) {
  avisaCopia('Conectando con Google…');
  const auth = { authorization: 'Bearer ' + await pideToken() };
  const pide = async (url, extra = {}) => {
    const r = await fetch('https://www.googleapis.com/' + url, { ...extra, headers: { ...auth, ...extra.headers } });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error?.message || 'error ' + r.status);
    return r.json();
  };
  const { files } = await pide(`drive/v3/files?spaces=appDataFolder&q=name%3D'${COPIA}'&orderBy=modifiedTime%20desc`);
  let id = files[0]?.id;
  if (accion === 'guardar') {
    id ||= (await pide('drive/v3/files', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: COPIA, parents: ['appDataFolder'] }) })).id;
    await pide(`upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify((empaca(), { D, A })) });
    return avisaCopia('Copia guardada en tu Drive.');
  }
  if (!id) return avisaCopia('Todavía no hay ninguna copia en tu Drive.');
  const copia = await pide(`drive/v3/files/${id}?alt=media`);
  const uid = D.uid;
  D = junta(copia.D, D); // junta la copia con lo que ya tienes, sin borrar nada
  if (uid) D.uid = uid;
  Object.assign(A, copia.A);
  try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
  aplica(); guarda(); estiloControles(); corazon(); pinta();
  avisaCopia('Copia restaurada.');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copia]');
  if (b) copiaDrive(b.dataset.copia).catch(err => avisaCopia('No se pudo: ' + err.message));
});
if (window.App?.premiado) {
  const b = document.querySelector('#apoyar');
  b.hidden = false;
  b.addEventListener('click', () => { document.querySelector('#menu').classList.remove('abierto'); App.premiado(); });
}

// Le dice a la app dónde dibujar el banner (es nativo, va encima de la web)
let lugarPrevio = '';
function avisaLugar() {
  if (!window.App?.lugarAnuncio) return;
  const hueco = document.querySelector('#huecoAnuncio'), dock = document.querySelector('#dock');
  const tapado = document.querySelector('#menu.abierto, #alta, #dock.full, #cola.abierta, #ttVisor');
  const y = hueco && !tapado ? hueco.getBoundingClientRect().top + scrollY : -1;
  const tope = (dock.hidden ? document.querySelector('nav') : dock).getBoundingClientRect().top;
  const marca = `${Math.round(y)} ${Math.round(tope)}`;
  if (marca !== lugarPrevio) { lugarPrevio = marca; App.lugarAnuncio(y, tope); }
}
setInterval(avisaLugar, 200);
document.addEventListener('click', () => setTimeout(avisaLugar));
