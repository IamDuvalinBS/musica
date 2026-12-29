// Ajustes del reproductor (se guardan en este teléfono)
const A = { volumen: 100, fundido: 0, seguido: false, auto: true, azar: 'variado', wifi: 'auto', datos: 'auto', ahorro: false, relleno: true };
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
  return `<h1>Ajustes</h1>` +
    bloque('Calidad con wifi', '<p>Afecta portadas y extras. La del audio y video la decide YouTube.</p>' + opciones('wifi', niveles)) +
    bloque('Calidad con datos móviles', '<p>Baja quita recomendaciones y mezcla para gastar menos.</p>' + opciones('datos', niveles)) +
    bloque('Volumen', opciones('volumen', [[40, 'Suave'], [70, 'Medio'], [100, 'Fuerte']])) +
    bloque('Reproducción', llave('relleno', 'Saltar partes sin música', 'Quita intros y créditos cuando están marcados.') + llave('auto', 'Que no pare la música', 'Al acabar tu fila sigo con canciones parecidas.') + llave('seguido', 'Pegar las canciones', 'La siguiente arranca justo antes de que termine la actual.') +
      `<label class="aj col"><span><b>Mezcla suave: <output id="seg">${A.fundido}</output> s</b><small>En 0 queda apagada.</small></span><input type="range" min="0" max="12" value="${A.fundido}" data-aj="fundido"></label>`) +
    bloqueEstilo() +
    bloque('Aleatorio', opciones('azar', [['variado', 'No repetir canciones'], ['puro', 'Suerte pura']]));
}
document.addEventListener('input', e => {
  const k = e.target.dataset.aj;
  if (!k) return;
  const t = e.target;
  A[k] = t.type === 'checkbox' ? t.checked : ['azar', 'wifi', 'datos'].includes(k) ? t.value : +t.value;
  try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
  if (k === 'fundido') $('#seg').textContent = A.fundido;
  if (k === 'volumen') { yt?.setVolume?.(A.volumen); audioLocal.volume = A.volumen / 100; }
  calidad(); preparaRelevo();
});
