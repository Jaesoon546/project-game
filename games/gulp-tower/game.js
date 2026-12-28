/* 꿀꺽탑 전투 화면: 캔버스 그리기와 조작 */
const Stage = (() => {
  const { INK, SUN, RED, BRICK, BRICK2, FLOOR } = Art, TAU = Math.PI * 2, C = Cell;
  const cv = document.getElementById('cv'), screen = cv.getContext('2d', { alpha: false });
  let g = screen, eco = false, fogG = null;
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let w = null, on = false, last = 0, acc = 0, cam = { x: 0, y: 0, z: 1 }, fx = [], shake = 0, stick = null, keys = {}, dash = false, cb = null, coins = 0, vw = 0, vh = 0, dpr = 1, brick = null, hold = 0, ended = false;

  const size = () => { const b = cv.getBoundingClientRect(); vw = b.width; vh = b.height; dpr = Math.min(eco ? 1.25 : 1.6, devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr; if (w) draw(); };
  const ro = new ResizeObserver(size); ro.observe(cv);

  const wall = () => {
    if (brick) return brick; const c = document.createElement('canvas'); c.width = 96; c.height = 64; const q = c.getContext('2d');
    q.fillStyle = BRICK2; q.fillRect(0, 0, 96, 64); q.fillStyle = BRICK;
    for (let j = 0; j < 2; j++) for (let i = -1; i < 2; i++) { q.beginPath(); q.roundRect(i * 48 + (j ? 24 : 0) + 2, j * 32 + 2, 44, 28, 4); q.fill(); if (i === 1 && !j) { q.roundRect(-46 + 48, 2, 44, 28, 4); } }
    q.beginPath(); q.roundRect(74, 34, 44, 28, 4); q.fill();
    return brick = g.createPattern(c, 'repeat');
  };
  const blob = (x, y, r, t, s, amp = .035) => {
    g.beginPath(); const n = r > 60 ? 44 : 18, q = calm.matches ? 0 : amp;
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, R = r * (1 + q * Math.sin(a * 3 + t * 3 + s) + q * .7 * Math.sin(a * 5 - t * 2 + s)); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); }
    g.closePath();
  };
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const eyes = (x, y, r, dx, dy, angry) => {
    for (const k of [-1, 1]) {
      dot(x + k * r * .34, y - r * .12, r * .2, '#fff'); dot(x + k * r * .34 + dx * r * .08, y - r * .12 + dy * r * .08, r * .11, INK);
      if (angry) { g.strokeStyle = INK; g.lineWidth = Math.max(1.5, r * .1); g.beginPath(); g.moveTo(x + k * r * .62, y - r * .52); g.lineTo(x + k * r * .16, y - r * .3); g.stroke(); }
    }
  };
  const PREY = ['#c4f4d9', '#fff1b8', '#ffd0dc', '#cfe6ff'];

  /* 발열 줄이기: 모양이 복잡한 것은 한 번만 그려 두고(스프라이트) 매 프레임에는 찍기만 한다. */
  const cache = new Map(), PAD = 1.5;
  const sprite = (key, R, paint) => {
    let c = cache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(R * PAD * 2); const real = g; g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); paint(R); g = real;
    cache.set(key, c); return c;
  };
  const stamp = (c, x, y, r) => { const q = r * PAD; g.drawImage(c, x - q, y - q, q * 2, q * 2); };
  const face = (r, col, bad, boss) => {
    if (bad) { g.fillStyle = col; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.moveTo(Math.cos(a - .16) * r * .95, Math.sin(a - .16) * r * .95); g.lineTo(Math.cos(a) * r * 1.16, Math.sin(a) * r * 1.16); g.lineTo(Math.cos(a + .16) * r * .95, Math.sin(a + .16) * r * .95); g.fill(); } }
    blob(0, 0, r, .6, 2); g.fillStyle = col; g.fill(); g.lineWidth = r * .08; g.strokeStyle = bad ? INK : 'rgba(23,50,58,.55)'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-r * .4, -r * .52, r * .26, r * .13, -.6, 0, TAU); g.fill();
    for (const k of [-1, 1]) { dot(k * r * .34, -r * .12, r * .2, '#fff'); if (bad) { g.strokeStyle = INK; g.lineWidth = r * .1; g.beginPath(); g.moveTo(k * r * .62, -r * .52); g.lineTo(k * r * .16, -r * .3); g.stroke(); } }
    if (bad) { g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = r * .04; g.beginPath(); const m = r * .42; g.moveTo(-m, r * .24); for (let i = 1; i <= 6; i++) g.lineTo(-m + i * m / 3, r * (i % 2 ? .46 : .24)); g.closePath(); g.fill(); g.stroke(); }
    else { g.strokeStyle = INK; g.lineWidth = r * .08; g.beginPath(); g.arc(0, r * .36, r * .12, 0, TAU); g.stroke(); }
    if (boss) { g.fillStyle = '#ffb81f'; g.strokeStyle = INK; g.lineWidth = r * .035; g.beginPath(); g.moveTo(-r * .45, -r * .8); g.lineTo(-r * .52, -r * 1.3); g.lineTo(-r * .2, -r * 1.05); g.lineTo(0, -r * 1.42); g.lineTo(r * .2, -r * 1.05); g.lineTo(r * .52, -r * 1.3); g.lineTo(r * .45, -r * .8); g.closePath(); g.fill(); g.stroke(); }
  };
  const spike = r => { g.fillStyle = '#2b2440'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, R = i % 2 ? r * .78 : r * 1.25; g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.closePath(); g.fill(); dot(0, 0, r * .62, '#5a4a86'); dot(-r * .2, -r * .2, r * .14, '#b9a8e8'); };

  const drawEnemy = (e, p) => {
    const t = w.t, r = e.r;
    if (e.kind === 'spike') { g.save(); g.translate(e.x, e.y); g.rotate(t * .5); stamp(sprite('spike', 60, spike), 0, 0, r); g.restore(); return; }
    const L = Math.hypot(p.x - e.x, p.y - e.y) || 1, dx = (p.x - e.x) / L, dy = (p.y - e.y) / L, bad = r > p.r * 1.05, eat = r < p.r * .95, boss = e.kind === 'boss';
    if (e.aim > 0) { g.strokeStyle = 'rgba(255,82,56,.45)'; g.lineWidth = r * 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x + (e.gx || dx) * 230, e.y + (e.gy || dy) * 230); g.stroke(); g.lineCap = 'butt'; }
    const col = e.sick > 0 ? '#a7cf3b' : boss ? '#5b2a86' : bad ? (e.kind === 'dart' ? '#ff2f7d' : RED) : eat ? PREY[e.s % 4] : '#c9b8d8';
    const big = r * cam.z * dpr > 34, R = big ? 90 : 34, c = sprite(col + bad + boss + big, R, q => face(q, col, bad, boss));
    g.save(); g.translate(e.x, e.y);
    if (e.go > 0) { const a = Math.atan2(e.vy, e.vx); g.rotate(a); g.scale(1.25, .82); g.rotate(-a); }
    else if (!calm.matches) { const q = .035 * Math.sin(t * 4 + e.s); g.scale(1 + q, 1 - q); }
    stamp(c, 0, 0, r); const s = bad ? 1 : -1;
    g.fillStyle = INK; g.beginPath(); for (const k of [-1, 1]) { const x = k * r * .34 + s * dx * r * .08, y = -r * .12 + s * dy * r * .08; g.moveTo(x + r * .11, y); g.arc(x, y, r * .11, 0, TAU); } g.fill();
    g.restore();
  };

  // 물방 바닥과 벽은 층마다 한 장으로 그려 둔다
  const EDGE = 90; let room = null, roomOf = -1;
  const backdrop = () => {
    if (roomOf === w.floor) return room; roomOf = w.floor;
    room ||= document.createElement('canvas'); room.width = C.W + EDGE * 2; room.height = C.H + EDGE * 2;
    const real = g, pat = wall(); g = room.getContext('2d', { alpha: false }); g.translate(EDGE, EDGE); g.fillStyle = pat; g.fillRect(-EDGE, -EDGE, room.width, room.height);
    g.fillStyle = '#f0b27a'; g.beginPath(); g.roundRect(-16, -16, C.W + 32, C.H + 32, 52); g.fill();
    g.save(); g.beginPath(); g.roundRect(0, 0, C.W, C.H, 40); g.fillStyle = FLOOR[w.floor]; g.fill(); g.clip();
    for (let i = 0; i < 16; i++) { const x = (i * 263) % C.W, y = (i * 419 + 90) % C.H, r = 34 + (i * 47) % 90; dot(x, y, r, i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'); }
    g.restore(); g = real; return room;
  };

  const drawHero = p => {
    const r = p.r, t = w.t; g.save(); g.translate(p.x, p.y);
    if (p.inv > 0 && !calm.matches) g.globalAlpha = .65 + .35 * Math.sin(t * 22);
    if (p.dash > 0) { const a = Math.atan2(p.dy, p.dx); g.rotate(a); g.scale(1.3, .8); g.rotate(-a); }
    blob(0, 0, r, t, 1, .03); g.fillStyle = SUN; g.fill(); g.lineWidth = Math.max(2.5, r * .08); g.strokeStyle = INK; g.stroke();
    // 몸속의 보물
    for (let i = 0; i < coins; i++) { const a = i * 2.4 + t * .5, q = r * (.3 + .32 * ((i * 37) % 10) / 10); dot(Math.cos(a) * q, Math.sin(a) * q * .6 + r * .34, r * .13, '#ff9d0a'); }
    g.strokeStyle = '#fff'; g.lineWidth = r * .11; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r * .76, 3.5, 4.1); g.stroke(); g.lineCap = 'butt';
    eyes(0, 0, r, p.dx, p.dy); g.fillStyle = '#b0213a'; g.beginPath(); g.arc(0, r * .1, r * .17, 0, Math.PI); g.fill();
    g.translate(0, -r * .84); g.rotate(-.13); g.lineWidth = Math.max(1.5, r * .05); g.strokeStyle = INK; g.fillStyle = '#8a4b22'; g.beginPath(); g.ellipse(0, 0, r * .74, r * .16, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#a9622f'; g.beginPath(); g.ellipse(0, -r * .04, r * .42, r * .48, 0, Math.PI, TAU); g.fill(); g.stroke(); g.fillStyle = RED; g.fillRect(-r * .42, -r * .17, r * .84, r * .13);
    g.restore();
    for (let i = 0; i < p.mem + p.extra; i++) { g.strokeStyle = i || !p.mem ? '#fff' : '#ff9db4'; g.lineWidth = 3.5; g.beginPath(); g.arc(p.x, p.y, r + 7 + i * 6, 0, TAU); g.stroke(); }
  };

  const draw = () => {
    const p = w.p, z = cam.z * dpr; g.setTransform(1, 0, 0, 1, 0, 0);
    const sx = shake > 0 && !calm.matches ? (Math.random() - .5) * shake * 14 : 0, sy = shake > 0 && !calm.matches ? (Math.random() - .5) * shake * 14 : 0;
    g.setTransform(z, 0, 0, z, cv.width / 2 - cam.x * z + sx * dpr, cv.height / 2 - cam.y * z + sy * dpr);
    const L = cam.x - vw / 2 / cam.z, T = cam.y - vh / 2 / cam.z, VW = vw / cam.z, VH = vh / cam.z;
    if (L < -EDGE || T < -EDGE || L + VW > C.W + EDGE || T + VH > C.H + EDGE) { g.fillStyle = wall(); g.fillRect(L - 20, T - 20, VW + 40, VH + 40); }
    g.drawImage(backdrop(), -EDGE, -EDGE);
    const FC = ['#ffe89a', '#ffffff', '#ffc27a'];
    for (const f of w.foods) if (f.x > L - 9 && f.x < L + VW + 9 && f.y > T - 9 && f.y < T + VH + 9) stamp(sprite('food' + f.c, 16, r => { dot(0, 0, r, FC[f.c]); dot(-r * .28, -r * .28, r * .3, '#fff'); }), f.x, f.y, 5.2);
    if (w.aura) { g.fillStyle = 'rgba(166,214,46,.25)'; blob(p.x, p.y, w.aura, w.t, 3, .03); g.fill(); g.strokeStyle = 'rgba(190,235,70,.8)'; g.lineWidth = 2; g.stroke(); }
    if (w.link) { const e = w.link; g.strokeStyle = '#b0413e'; g.lineWidth = 5; g.setLineDash([10, 7]); g.lineDashOffset = w.t * 60; g.beginPath(); g.moveTo(e.x, e.y); g.quadraticCurveTo((e.x + p.x) / 2 + 24 * Math.sin(w.t * 4), (e.y + p.y) / 2 + 24, p.x, p.y); g.stroke(); g.setLineDash([]); }
    for (const e of w.es) if (e.x + e.r * 1.5 > L && e.x - e.r * 1.5 < L + VW && e.y + e.r * 1.5 > T && e.y - e.r * 1.5 < T + VH || e.aim > 0) drawEnemy(e, p);
    for (const c of w.clones) if (c.off <= 0) { blob(c.x, c.y, c.r, w.t, 2); g.fillStyle = SUN; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); dot(c.x - 3, c.y - 1, 1.8, INK); dot(c.x + 3, c.y - 1, 1.8, INK); }
    if (w.over !== 'lose') drawHero(p);
    for (const f of fx) {
      const k = f.t / f.d;
      if (f.k === 'ring') { g.strokeStyle = f.c; g.globalAlpha = 1 - k; g.lineWidth = 6 * (1 - k) + 1; g.beginPath(); g.arc(f.x, f.y, f.r0 + (f.r - f.r0) * k, 0, TAU); g.stroke(); }
      else { g.globalAlpha = 1 - k; dot(f.x + f.vx * f.t, f.y + f.vy * f.t, f.r * (1 - k * .6), f.c); }
      g.globalAlpha = 1;
    }
    // 화면 고정 요소
    g.setTransform(dpr, 0, 0, dpr, 0, 0); const px = (p.x - cam.x) * cam.z + vw / 2, py = (p.y - cam.y) * cam.z + vh / 2;
    if (w.event === 'fog') { const R = 190 * cam.z, k = R / 100; if (!fogG) { fogG = g.createRadialGradient(0, 0, 55, 0, 0, 115); fogG.addColorStop(0, 'rgba(205,220,225,0)'); fogG.addColorStop(1, 'rgba(196,212,218,.985)'); } g.save(); g.translate(px, py); g.scale(k, k); g.fillStyle = fogG; g.fillRect(-px / k, -py / k, vw / k, vh / k); g.restore(); }
    else for (const e of w.es) if (e.kind !== 'spike' && e.r > p.r * 1.05) {
      const ex = (e.x - cam.x) * cam.z + vw / 2, ey = (e.y - cam.y) * cam.z + vh / 2, m = e.r * cam.z;
      if (ex > -m && ex < vw + m && ey > -m && ey < vh + m || Math.hypot(e.x - p.x, e.y - p.y) > 480) continue;
      const x = Math.max(16, Math.min(vw - 16, ex)), y = Math.max(16, Math.min(vh - 16, ey)); g.save(); g.translate(x, y); g.rotate(Math.atan2(ey - y, ex - x)); g.fillStyle = RED; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -10); g.lineTo(-7, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
    }
    if (stick) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.beginPath(); g.arc(stick.x, stick.y, 46, 0, TAU); g.stroke(); dot(stick.x + stick.dx * 46, stick.y + stick.dy * 46, 20, 'rgba(255,255,255,.8)'); }
  };

  const burst = (x, y, n, c, v = 120, r = 5) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (.4 + Math.random()); fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r, c, t: 0, d: .5 }); } };
  const ring = (x, y, r, c, r0 = 0, d = .5) => fx.push({ k: 'ring', x, y, r, r0, c, t: 0, d });
  const react = () => {
    for (const e of w.ev) {
      if (e.k === 'eat') burst(e.x, e.y, 9, '#fff', 110); else if (e.k === 'food') burst(e.x, e.y, 2, '#fff', 50, 3);
      else if (e.k === 'pulse') { ring(e.x, e.y, 270, '#fff', 270 * .1); shake = .25; } else if (e.k === 'hit') { ring(e.x, e.y, 120, '#ff9db4', 20); burst(e.x, e.y, 14, '#ff9db4', 200); shake = .4; }
      else if (e.k === 'bite') { burst(e.x, e.y, 12, '#b0213a', 180); } else if (e.k === 'heal') ring(e.x, e.y, w.p.r + 8, '#ff9db4', 90); else if (e.k === 'dash') burst(e.x, e.y, 8, SUN, 90, 6);
      else if (e.k === 'die') { burst(e.x, e.y, 34, SUN, 260, 8); burst(e.x, e.y, 14, '#ff9d0a', 200, 6); shake = .7; } else if (e.k === 'win') { ring(e.x, e.y, 420, SUN, 20, .8); burst(e.x, e.y, 30, '#fff', 260); }
      cb.fx(e.k);
    }
    w.ev.length = 0;
  };
  const input = () => {
    let x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
    if (stick) { x = stick.dx; y = stick.dy; } const i = { x, y, dash }; dash = false; return i;
  };
  const look = dt => {
    const p = w.p, z = Math.max(vw / 440, vh / 900) * Math.min(1.25, Math.pow(30 / p.r, .45)), k = dt ? 1 - Math.exp(-dt * 7) : 1; cam.z += (Math.min(z, 1.9) - cam.z) * k;
    const hx = vw / 2 / cam.z, hy = vh / 2 / cam.z, m = 46, cl = (v, h, S) => h * 2 > S + m * 2 ? S / 2 : Math.max(h - m, Math.min(S + m - h, v));
    cam.x += (cl(p.x, hx, C.W) - cam.x) * k; cam.y += (cl(p.y, hy, C.H) - cam.y) * k;
  };
  const advance = dt => {
    if (hold > 0) hold -= dt;
    else { acc += dt; const i = input(); while (acc >= 1 / 60) { C.step(w, 1 / 60, i); i.dash = false; acc -= 1 / 60; } }
    if (w.over) w.t += dt;
    react(); shake = Math.max(0, shake - dt); for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < f.d);
    look(dt); draw(); cb.tick(w);
    if (w.over && !ended) { ended = true; stick = null; setTimeout(() => { on = false; cb.end(w.over, w); }, w.over === 'win' ? 750 : 1000); }
  };
  // 고주사율 화면에서도 초당 60번(절전은 30번)까지만 그린다
  const frame = t => { if (!on) return; requestAnimationFrame(frame); if (t - last < (eco ? 30 : 14.5)) return; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; advance(dt); };
  const go = () => { if (on || !w) return; on = true; last = performance.now(); requestAnimationFrame(frame); };

  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); const b = cv.getBoundingClientRect();
    if (stick) { dash = true; return; }
    stick = { id: e.pointerId, x: e.clientX - b.left, y: e.clientY - b.top, dx: 0, dy: 0 }; try { cv.setPointerCapture(e.pointerId); } catch {}
  });
  cv.addEventListener('pointermove', e => {
    if (!stick || e.pointerId !== stick.id) return; const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    let dx = x - stick.x, dy = y - stick.y, l = Math.hypot(dx, dy);
    if (l > 64) { stick.x += dx * (1 - 64 / l); stick.y += dy * (1 - 64 / l); dx *= 64 / l; dy *= 64 / l; l = 64; }
    const q = Math.min(1, l / 40); stick.dx = l ? dx / l * q : 0; stick.dy = l ? dy / l * q : 0;
  });
  const up = e => { if (stick && e.pointerId === stick.id) stick = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (!on) return; if (e.key === ' ') { dash = true; e.preventDefault(); } if (e.key.startsWith('Arrow')) e.preventDefault(); keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = 1; });
  addEventListener('keyup', e => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = 0; });
  addEventListener('blur', () => { keys = {}; stick = null; });

  return {
    setEco(v) { eco = v; if (w && cv.clientWidth) size(); },
    begin(opt, handlers) { w = C.make(opt); cb = handlers; coins = opt.coins || 0; fx = []; acc = 0; shake = 0; stick = null; keys = {}; dash = false; ended = false; hold = 1.1; size(); look(0); draw(); go(); },
    pause() { on = false; stick = null; keys = {}; }, resume: go, dash() { dash = true; }, get running() { return on; }, get world() { return w; }, advance,
  };
})();
