// Ajustes del reproductor (se guardan en este teléfono)
const A = { volumen: 100, fundido: 0, seguido: false, auto: true, azar: 'variado', wifi: 'auto', datos: 'auto', ahorro: false, relleno: true, anuncios: true, recientes: false, cuantos: 50, marca: 'normal', video: true };
try { Object.assign(A, JSON.parse(localStorage.getItem('ajustes'))); } catch {}
function calidad() {
  const c = navigator.connection, v = c?.type === 'cellular' ? A.datos : A.wifi;
  A.nivel = v !== 'auto' ? v : c?.saveData || /2g|3g/.test(c?.effectiveType) ? 'baja' : 'normal';
  A.ahorro = A.nivel === 'baja';
  document.documentElement.classList.toggle('ahorro', A.ahorro);
}
calidad();
navigator.connection?.addEventListener?.('change', calidad);

const DIBUJOS = {
  sonido: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11',
  datos: 'M2.500 9a14 14 0 0 1 19 0M6 12.500a9 9 0 0 1 12 0M9.500 16a4 4 0 0 1 5 0M12 19.500h.01',
  estilo: 'M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2.200s0-2.300 1.500-2.300h2.500c2 0 3.500-1.500 3.500-4C21 7 17 3 12 3zM7.500 11h.01M10 7.500h.01M14.500 7.500h.01',
  gustos: 'M12 3l2.500 6.500L21 12l-6.500 2.500L12 21l-2.500-6.500L3 12l6.500-2.500z',
  terminos: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  cuenta: 'M7 18h10a4 4 0 0 0 .500-8 6 6 0 0 0-11.500 1A3.500 3.500 0 0 0 7 18zM12 11v4m-2-2 2 2 2-2',
};
function ajustes() {
  const llave = (k, t, d) => `<label class="aj"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" role="switch" data-aj="${k}" ${A[k] ? 'checked' : ''}></label>`;
  const opciones = (k, l) => `<div class="opc">${l.map(([v, t]) => `<label><span>${t}</span><input type="radio" name="${k}" data-aj="${k}" value="${v}" ${A[k] == v ? 'checked' : ''}></label>`).join('')}</div>`;
  const niveles = [['auto', 'Automática'], ['baja', 'Baja'], ['normal', 'Normal'], ['alta', 'Alta']];
  const bloque = (t, h) => `<section class="caja"><h2>${t}</h2>${h}</section>`;
  const secciones = {
    sonido: ['Sonido y reproducción', 'Volumen, mezcla, aleatorio', () =>
      bloque('Volumen', opciones('volumen', [[40, 'Suave'], [70, 'Medio'], [100, 'Fuerte']])) +
      bloque('Reproducción', llave('video', 'Video oficial', 'Muestra el video musical cuando existe.') + llave('relleno', 'Saltar partes sin música', 'Quita intros y finales cuando están marcados.') + llave('auto', 'Que no pare la música', 'Al acabar tu fila sigo con canciones parecidas.') + llave('seguido', 'Pegar las canciones', 'La siguiente arranca justo antes de que termine la actual.') +
        `<label class="aj col"><span><b>Mezcla suave: <output id="seg">${A.fundido}</output> s</b><small>En 0 queda apagada.</small></span><input type="range" min="0" max="12" value="${A.fundido}" data-aj="fundido"></label>`) +
      bloque('Aleatorio', opciones('azar', [['variado', 'No repetir canciones'], ['puro', 'Suerte pura']]))],
    datos: ['Calidad y datos', 'Wifi y datos móviles', () =>
      bloque('Calidad con wifi', '<p>Afecta portadas y extras. La del audio y video la decide YouTube.</p>' + opciones('wifi', niveles)) +
      bloque('Calidad con datos móviles', '<p>Baja quita recomendaciones y mezcla para gastar menos.</p>' + opciones('datos', niveles))],
    estilo: ['Apariencia', 'Tema, botones e icono', () => bloque('Tema', '<p><button class="pri" data-a="tema">Cambiar claro u oscuro</button></p>') +
      bloque('Cómo se marca la letra', opciones('marca', [['normal', 'Normal (solo se ilumina)'], ['burbuja', 'Burbuja lupa'], ['coche', 'Cochecito'], ['neon', 'Neón'], ['marcador', 'Marcatextos']])) + (window.bloqueEstilo?.() || '') + (window.bloqueVivas?.() || '')],
    gustos: ['Mis gustos', 'Artistas, géneros e idioma', () => bloque('Mis gustos', '<p>Con esto armo tus recomendaciones.</p><p><button class="pri" data-a="gustos">Cambiar mis gustos</button></p>')],
    cuenta: ['Copias y anuncios', 'Google Drive y publicidad', () =>
      bloque('Copia en Google Drive', '<p>Guarda favoritos, listas, historial, ajustes y la lista de descargas (sin los audios).</p><p class="estilos"><button data-copia="guardar">Guardar copia</button><button data-copia="traer">Restaurar</button></p><p id="copiaAviso" role="status"></p>') +
      (window.App?.anuncios ? bloque('Anuncios', llave('anuncios', 'Mostrar anuncios', 'Opcional. Ayudan a mantener la app.') +
        '<p><button class="pri" data-apoyar>Apoyar viendo un anuncio</button></p>') : '')],
    terminos: ['Términos y condiciones', 'Condiciones de uso y YouTube', () =>
      bloque('Uso de la app', '<p>Al usar DarkStar Music aceptas estos términos. La app es para uso personal. No la uses para actividades ilegales ni para copiar o distribuir contenido sin permiso de sus autores.</p>') +
      bloque('Contenido de terceros', '<p>Las canciones, videos, portadas y marcas pertenecen a sus respectivos dueños. La disponibilidad del contenido puede cambiar sin aviso.</p>') +
      bloque('Tus datos', '<p>Como invitado, tus favoritos, listas e historial se guardan en este teléfono. Si entras con Google, también se respaldan en nuestro servidor para sincronizarlos con tu cuenta. Tus misiones y tu aura se guardan en este teléfono. Si entraste con Google y tienes aura, cada 15 días guardamos tu nombre y tu aura para el top, donde otros pueden verlos. La copia en Google Drive es opcional.</p><p><a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Política de privacidad de Google</a></p>') +
      bloque('Cambios y responsabilidad', '<p>La app se ofrece tal como está, sin garantía de que funcione siempre. Estos términos pueden actualizarse. Última actualización: 1 de enero de 2027.</p>') +
      bloque('Juegos', '<p>Los juegos los ofrece Playgama, muestran anuncios y pueden recopilar datos según sus propias <a href="https://playgama.com/termsofuse" target="_blank" rel="noopener">condiciones</a>.</p>') +
      bloque('YouTube', '<p>DarkStar Music utiliza YouTube para buscar y reproducir contenido. Al usarla también aplican los <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">Términos de Servicio de YouTube</a>.</p><p>DarkStar Music es una app independiente: no está afiliada, patrocinada ni respaldada por YouTube ni por Google.</p>')],
  };
  const s = secciones[location.hash.split('-')[1]];
  if (s) return `<p><a href="#ajustes">‹ Ajustes</a></p><h1>${s[0]}</h1>` + s[2]();
  return '<h1>Ajustes</h1>' + Object.entries(secciones).map(([k, [t, d]]) => `<a class="seccion" href="#ajustes-${k}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${DIBUJOS[k]}"/></svg><span><b>${t}</b><small>${d}</small></span><i>›</i></a>`).join('');
}
document.addEventListener('input', e => {
  const k = e.target.dataset.aj;
  if (!k) return;
  const t = e.target;
  A[k] = t.type === 'checkbox' ? t.checked : t.value !== '' && !isNaN(+t.value) ? +t.value : t.value;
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
document.addEventListener('click', e => { if (e.target.closest('[data-apoyar]')) window.App?.premiado?.(); });

// Le dice a la app dónde dibujar el banner (es nativo, va encima de la web)
let lugarPrevio = '';
function avisaLugar() {
  if (!window.App?.lugarAnuncio) return;
  const hueco = document.querySelector('#huecoAnuncio'), dock = document.querySelector('#dock');
  const tapado = document.querySelector('#menu.abierto, #alta, #dock.full, #cola.abierta, #ttVisor, #hoja, #juego');
  const y = hueco && !tapado ? hueco.getBoundingClientRect().top + scrollY : -1;
  const tope = (dock.hidden ? document.querySelector('nav') : dock).getBoundingClientRect().top;
  const marca = `${Math.round(y)} ${Math.round(tope)}`;
  if (marca !== lugarPrevio) { lugarPrevio = marca; App.lugarAnuncio(y, tope); }
}
setInterval(avisaLugar, 200);
document.addEventListener('click', () => setTimeout(avisaLugar));
A.marca ||= 'normal'; // arregla el valor que quedó mal guardado
