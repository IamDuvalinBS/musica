// ───── Tarántula del disco Génesis: camina por toda la pantalla ─────
// El cuerpo y las patas se pintan una sola vez, pelo por pelo; en cada cuadro solo se acomodan.
function piezasArana(E) {
  let semilla = 7;
  const azar = (a = 0, b = 1) => a + (b - a) * ((semilla = semilla * 16807 % 2147483647) / 2147483647);
  const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w * E), height: Math.ceil(h * E) });
  const pelo = (x, px, py, ang, largo, color, grueso) => {
    x.strokeStyle = color; x.lineWidth = grueso; x.beginPath(); x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(ang) * largo * .6, py + Math.sin(ang) * largo * .6, px + Math.cos(ang + azar(-.35, .35)) * largo, py + Math.sin(ang + azar(-.35, .35)) * largo);
    x.stroke();
  };
  const tonos = () => ['#77727f', '#4a4552', '#5c4f4a', '#2c2833', '#1c1922', '#a49da6'][azar(0, 6) | 0];
  // Tramo de pata: a lo largo del eje x, de grosor g1 a g2
  const tramo = (largo, g1, g2, punta) => {
    const m = 12, alto = Math.max(g1, g2) + m * 2, c = lienzo(largo + m * 2, alto), x = c.getContext('2d');
    x.scale(E, E); x.translate(m, alto / 2); x.lineCap = 'round';
    for (let i = 0; i < largo * 1.6; i++) { // pelos largos de la orilla, detrás
      const p = azar(), g = (g1 + (g2 - g1) * p) / 2, lado = azar() < .5 ? -1 : 1;
      pelo(x, p * largo, lado * g * azar(.5, 1), lado * azar(.45, 1.25), azar(2.5, 7), tonos(), azar(.3, .6));
    }
    const luz = x.createLinearGradient(0, -g1 / 2, 0, g1 / 2);
    luz.addColorStop(0, '#121016'); luz.addColorStop(.42, '#4a4452'); luz.addColorStop(1, '#0b090e');
    x.fillStyle = luz; x.beginPath();
    x.moveTo(0, -g1 / 2); x.quadraticCurveTo(largo / 2, -Math.max(g1, g2) * .62, largo, -g2 / 2);
    x.arc(largo, 0, g2 / 2, -Math.PI / 2, Math.PI / 2);
    x.quadraticCurveTo(largo / 2, Math.max(g1, g2) * .62, 0, g1 / 2);
    x.arc(0, 0, g1 / 2, Math.PI / 2, -Math.PI / 2); x.fill();
    for (let i = 0; i < largo * 4; i++) { // pelusa encima
      const p = azar(), g = (g1 + (g2 - g1) * p) / 2, v = azar(-1, 1);
      pelo(x, p * largo, v * g, v * .7 + azar(-.2, .2), azar(1.5, 4), azar() < .15 ? tonos() : '#211d27', azar(.25, .5));
    }
    for (let i = 0; i < g2 * 4; i++) // anillo claro en la articulación
      pelo(x, largo - azar(0, 3.5), azar(-g2 / 2, g2 / 2), azar(-.5, .5), azar(1.5, 3.5), '#b59c8c', .5);
    if (punta) for (let i = 0; i < 40; i++) pelo(x, largo, azar(-g2 / 2, g2 / 2), azar(-.8, .8), azar(1, 3), '#9a7f86', .6);
    return { c, ox: m, oy: alto / 2, largo, w: largo + m * 2, h: alto };
  };
  // Cuerpo visto desde arriba, mirando hacia +x
  const cuerpo = () => {
    const w = 120, h = 80, c = lienzo(w, h), x = c.getContext('2d');
    x.scale(E, E); x.translate(w / 2, h / 2); x.lineCap = 'round';
    const bola = (cx, rx, ry, claro, oscuro, pelos, largo) => {
      for (let i = 0; i < pelos; i++) { // contorno peludo
        const a = azar(0, 6.283);
        pelo(x, cx + Math.cos(a) * rx * .9, Math.sin(a) * ry * .9, a + azar(-.4, .4) + (Math.sin(a) > 0 ? .25 : -.25), azar(3, largo), tonos(), azar(.25, .55));
      }
      const g = x.createRadialGradient(cx + 3, -ry * .35, 1, cx, 0, rx * 1.15);
      g.addColorStop(0, claro); g.addColorStop(1, oscuro);
      x.fillStyle = g; x.beginPath(); x.ellipse(cx, 0, rx, ry, 0, 0, 6.283); x.fill();
      for (let i = 0; i < pelos * 2; i++) {
        const a = azar(0, 6.283), r = Math.sqrt(azar()), px = Math.cos(a) * r * rx, py = Math.sin(a) * r * ry;
        pelo(x, cx + px, py, Math.atan2(py, px - rx * .5) + azar(-.3, .3), azar(2, largo * .6), azar() < .22 ? tonos() : '#332c39', azar(.2, .45));
      }
    };
    bola(-23, 24, 18.5, '#3d3540', '#0a080d', 420, 11); // abdomen
    bola(9, 17, 15, '#66606e', '#14111a', 260, 6); // cefalotórax
    x.strokeStyle = '#15121a'; x.lineWidth = .8;
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + .3; x.beginPath(); x.moveTo(6, 0); x.lineTo(6 + Math.cos(a) * 13, Math.sin(a) * 11); x.stroke(); }
    x.fillStyle = '#08060a'; x.beginPath(); x.ellipse(6, 0, 3, 1.6, 0, 0, 6.283); x.fill();
    for (const s of [-1, 1]) { // quelíceros
      x.fillStyle = '#17131b'; x.beginPath(); x.ellipse(28, s * 4.5, 7, 4.2, s * .12, 0, 6.283); x.fill();
      for (let i = 0; i < 70; i++) pelo(x, 26 + azar(-3, 8), s * 4.5 + azar(-3.5, 3.5), azar(-.5, .5), azar(2, 6), tonos(), .4);
    }
    x.fillStyle = '#050407';
    for (const [px, py, r] of [[21, -2, 1.5], [21, 2, 1.5], [20, -4.6, 1], [20, 4.6, 1]]) { x.beginPath(); x.arc(px, py, r, 0, 6.283); x.fill(); }
    x.fillStyle = '#fff9';
    for (const py of [-2.4, 1.6]) { x.beginPath(); x.arc(21.4, py, .45, 0, 6.283); x.fill(); }
    return { c, w, h };
  };
  return {
    cuerpo: cuerpo(),
    pata: [tramo(38, 13, 10.5), tramo(34, 11, 9), tramo(32, 8.5, 5.5, true)],
    palpo: [tramo(15, 8, 6.5), tramo(13, 6.5, 5.5, true)],
  };
}

function tarantulas(marca) {
  document.querySelector('#arana')?.remove();
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.id = 'arana'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
  const E = Math.min(2, devicePixelRatio || 1), P2 = piezasArana(E);
  const quieta = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Cada pata: de dónde sale del cuerpo y dónde descansa su punta (x al frente, y a un lado)
  const BASE = [[18, 9, 90, 44], [11, 13, 42, 90], [2, 13, -28, 90], [-5, 10, -92, 54]];
  const patas = [];
  for (const lado of [-1, 1]) BASE.forEach(([hx, hy, fx, fy], i) => patas.push({ h: [hx, hy * lado], f: [fx, fy * lado], lado, grupo: (i + (lado > 0)) % 2, pie: null, paso: 1, de: null, a: null }));
  const yo = { x: 0, y: 0, ang: 1.6, vel: 0, meta: null, espera: 0, turno: 0 };
  let antes = 0, escala = 1;
  const mundo = ([px, py]) => [yo.x + (px * Math.cos(yo.ang) - py * Math.sin(yo.ang)) * escala, yo.y + (px * Math.sin(yo.ang) + py * Math.cos(yo.ang)) * escala];
  function empieza() { // sale de la portada
    const r = document.querySelector('#video').getBoundingClientRect();
    yo.x = r.width ? r.left + r.width / 2 : innerWidth / 2; yo.y = r.height ? r.top + r.height * .6 : innerHeight * .3;
    patas.forEach(p => { p.pie = mundo(p.f); p.paso = 1; });
  }
  const otraMeta = () => yo.meta = [innerWidth * (-.05 + Math.random() * 1.1), innerHeight * (.05 + Math.random() * .9)];

  function mueve(dt) {
    if (yo.espera > 0) { yo.espera -= dt; yo.vel *= .8; }
    else {
      if (!yo.meta) otraMeta();
      const dx = yo.meta[0] - yo.x, dy = yo.meta[1] - yo.y;
      let giro = Math.atan2(dy, dx) - yo.ang;
      giro = Math.atan2(Math.sin(giro), Math.cos(giro));
      yo.ang += Math.max(-1.4 * dt, Math.min(1.4 * dt, giro));
      yo.vel += ((Math.abs(giro) > 1.2 ? 12 : 48) - yo.vel) * Math.min(1, dt * 3);
      if (Math.hypot(dx, dy) < 40) { otraMeta(); if (Math.random() < .6) yo.espera = 1 + Math.random() * 2.5; }
    }
    yo.x += Math.cos(yo.ang) * yo.vel * dt; yo.y += Math.sin(yo.ang) * yo.vel * dt;
    // Camina de cuatro en cuatro patas: un grupo se levanta mientras el otro sostiene
    const enAire = patas.some(p => p.paso < 1);
    if (!enAire) {
      const lejos = g => Math.max(...patas.filter(p => p.grupo === g).map(p => { const m = mundo(p.f); return Math.hypot(m[0] - p.pie[0], m[1] - p.pie[1]); }));
      let g = 1 - yo.turno;
      if (lejos(g) < 9 * escala) g = yo.turno;
      if (lejos(g) >= 9 * escala) {
        yo.turno = g;
        for (const p of patas.filter(p => p.grupo === g)) {
          const m = mundo(p.f);
          p.de = p.pie; p.a = [m[0] + Math.cos(yo.ang) * yo.vel * .22, m[1] + Math.sin(yo.ang) * yo.vel * .22]; p.paso = 0;
        }
      }
    }
    for (const p of patas) if (p.paso < 1) {
      p.paso = Math.min(1, p.paso + dt / .19);
      const k = p.paso * p.paso * (3 - 2 * p.paso);
      p.pie = [p.de[0] + (p.a[0] - p.de[0]) * k, p.de[1] + (p.a[1] - p.de[1]) * k];
    }
  }

  const pon = (s, a, b) => {
    x.save(); x.translate(a[0], a[1]); x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    x.scale(Math.hypot(b[0] - a[0], b[1] - a[1]) / s.largo, escala);
    x.drawImage(s.c, -s.ox, -s.oy, s.w, s.h); x.restore();
  };
  // Articulaciones de una pata: la rodilla se abre hacia afuera
  function codos(p) {
    const h = mundo(p.h), alza = p.paso < 1 ? Math.sin(p.paso * Math.PI) : 0;
    const t = [p.pie[0], p.pie[1] - alza * 7 * escala];
    const dx = t[0] - h[0], dy = t[1] - h[1], d = Math.hypot(dx, dy) || 1;
    const fuera = [-Math.sin(yo.ang) * p.lado, Math.cos(yo.ang) * p.lado];
    let nx = -dy / d, ny = dx / d;
    if (nx * fuera[0] + ny * fuera[1] < 0) { nx = -nx; ny = -ny; }
    const doble = Math.max(5 * escala, (106 * escala - d) * .6) * (1 + alza * .35);
    return [h, [h[0] + dx * .38 + nx * doble, h[1] + dy * .38 + ny * doble], [h[0] + dx * .72 + nx * doble * .7, h[1] + dy * .72 + ny * doble * .7], t, alza];
  }

  function dibuja(t) {
    x.setTransform(E, 0, 0, E, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    const l = patas.map(codos);
    // sombra: es lo que hace que parezca que va sobre la pantalla
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#0000004d'; x.fillStyle = '#00000059';
    x.shadowColor = '#000a'; x.shadowBlur = 8 * E;
    x.lineWidth = 7 * escala; x.beginPath();
    for (const [h, r, a, p, alza] of l) { const d = (7 + alza * 9) * escala; x.moveTo(h[0] + 5, h[1] + 9); x.lineTo(r[0] + d * .8, r[1] + d * 1.3); x.lineTo(a[0] + d * .6, a[1] + d); x.lineTo(p[0] + 2 + alza * 8, p[1] + 3 + alza * 12); }
    x.stroke();
    const atras = mundo([-23, 0]);
    x.beginPath(); x.ellipse(atras[0] + 7, atras[1] + 12, 25 * escala, 19 * escala, yo.ang, 0, 6.283); x.fill();
    x.shadowBlur = 0;
    for (const [h, r, a, p] of l) { pon(P2.pata[2], a, p); pon(P2.pata[1], r, a); pon(P2.pata[0], h, r); }
    for (const s of [-1, 1]) { // palpos: tantean cuando está parada
      const mov = yo.espera > 0 ? Math.sin(t / 130 + s) * 4 : Math.sin(t / 220 * s) * 2;
      const a = mundo([22, 7 * s]), b = mundo([36 + mov * .5, 15 * s]), d = mundo([47 + mov, 10 * s + mov * s * .4]);
      pon(P2.palpo[1], b, d); pon(P2.palpo[0], a, b);
    }
    x.save(); x.translate(yo.x, yo.y); x.rotate(yo.ang); x.scale(escala, escala);
    x.drawImage(P2.cuerpo.c, -P2.cuerpo.w / 2, -P2.cuerpo.h / 2, P2.cuerpo.w, P2.cuerpo.h); x.restore();
  }

  function cuadro(t) {
    if (!marca.isConnected) return c.remove(); // cambió el disco o quitaste la animación
    const visible = document.querySelector('#dock').classList.contains('full') && !document.documentElement.classList.contains('ahorro');
    c.hidden = !visible;
    if (!visible || document.hidden) { antes = 0; return void setTimeout(() => requestAnimationFrame(cuadro), 300); }
    if (c.width !== Math.round(innerWidth * E) || c.height !== Math.round(innerHeight * E)) { c.width = Math.round(innerWidth * E); c.height = Math.round(innerHeight * E); }
    escala = Math.min(1.15, innerWidth / 390);
    if (!antes) { empieza(); antes = t; }
    const dt = Math.min(.05, (t - antes) / 1000); antes = t;
    if (!quieta) mueve(dt);
    dibuja(t);
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
}
