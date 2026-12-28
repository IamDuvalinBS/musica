// Ajustes del reproductor (se guardan en este teléfono)
const A = { volumen: 100, fundido: 0, seguido: false, auto: true, azar: 'variado', ahorro: false };
try { Object.assign(A, JSON.parse(localStorage.getItem('ajustes'))); } catch {}
document.documentElement.classList.toggle('ahorro', A.ahorro);

function ajustes() {
  const llave = (k, t, d) => `<label class="aj"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" role="switch" data-aj="${k}" ${A[k] ? 'checked' : ''}></label>`;
  const opciones = (k, l) => `<div class="opc">${l.map(([v, t]) => `<label><input type="radio" name="${k}" data-aj="${k}" value="${v}" ${A[k] == v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  return `<h1>Ajustes</h1>
    <h2>Qué tan fuerte suena</h2>${opciones('volumen', [[40, 'Suave'], [70, 'Medio'], [100, 'Fuerte']])}
    <h2>Al terminar una canción</h2>
    ${llave('auto', 'Que no pare la música', 'Cuando se acaba tu fila, sigo con canciones parecidas.')}
    ${llave('seguido', 'Pegar las canciones', 'La siguiente arranca justo antes de que termine la actual.')}
    <label class="aj col"><span><b>Mezcla suave: <output id="seg">${A.fundido}</output> s</b><small>Una baja mientras la otra va entrando. En 0 queda apagada.</small></span><input type="range" min="0" max="12" value="${A.fundido}" data-aj="fundido"></label>
    <h2>Cuando revuelves</h2>${opciones('azar', [['variado', 'Sin repetir tanto'], ['puro', 'Suerte pura']])}
    <h2>Tus datos móviles</h2>
    ${llave('ahorro', 'Gastar menos', 'Portadas chicas, sin recomendaciones ni mezcla. El video lo sigue ajustando YouTube.')}`;
}
document.addEventListener('input', e => {
  const k = e.target.dataset.aj;
  if (!k) return;
  const t = e.target;
  A[k] = t.type === 'checkbox' ? t.checked : k === 'azar' ? t.value : +t.value;
  try { localStorage.setItem('ajustes', JSON.stringify(A)); } catch {}
  if (k === 'fundido') $('#seg').textContent = A.fundido;
  if (k === 'volumen') yt?.setVolume?.(A.volumen);
  document.documentElement.classList.toggle('ahorro', A.ahorro);
});
