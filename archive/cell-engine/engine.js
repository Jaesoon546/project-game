// 꿀꺽 진화: 게임 규칙 엔진. 화면과 분리되어 있고 상태 g는 순수한 JSON이다.
(function (root) {
const START_R = 20, END = 300, BOSS_AT = 240, TAU = Math.PI * 2;

// 능력: 단계(1~3)별 수치
const AB = {
  magnet: { name: '자석', max: 3, tip: ['주변 먹이를 자동으로 흡수', '끌어오는 범위 확대', '화면 절반의 먹이를 흡수'], range: [0, 3.2, 4.8, 6.5] },
  split:  { name: '분열', max: 3, tip: ['함께 사냥하는 분신 1개', '분신 2개', '분신 3개, 더 커짐'], size: [0, .5, .55, .62] },
  toxic:  { name: '독성', max: 3, tip: ['닿는 적이 점점 작아짐', '독이 더 넓고 강해짐', '큰 적도 빠르게 녹임'], dps: [0, .08, .12, .17], reach: [0, .45, .6, .8] },
  dash:   { name: '돌진', max: 3, tip: ['버튼을 누르면 순간 가속', '재사용 대기 감소', '연속으로 돌진 가능'], cd: [0, 3.2, 2.3, 1.5] },
  regen:  { name: '재생', max: 3, tip: ['4초마다 체력 7 회복', '4초마다 체력 11 회복', '4초마다 체력 16 회복'], heal: [0, 7, 11, 16] },
  leech:  { name: '기생', max: 3, tip: ['가까운 적 1마리의 크기를 흡수', '동시에 2마리 흡수', '동시에 3마리 흡수'], rate: [0, .05, .06, .075] },
  hole:   { name: '블랙홀', max: 3, tip: ['나보다 작은 세포를 끌어당김', '당기는 힘과 범위 증가', '작은 세포가 도망치지 못함'], range: [0, 3, 4, 5], pull: [0, 60, 90, 130] },
};
const FUSE = {
  orbit:   { name: '위성 세포', from: ['magnet', 'split'], tip: '위성 5개가 돌며 먹이를 모으고 큰 적을 깎아냄' },
  plague:  { name: '역병 세포', from: ['toxic', 'regen'], tip: '독이 옆 세포로 번지고, 감염된 적을 먹으면 체력 회복' },
  vampire: { name: '흡혈 세포', from: ['dash', 'leech'], tip: '돌진 중 무적, 큰 적을 뚫고 크기와 체력을 빼앗음' },
  gravity: { name: '중력 붕괴', from: ['magnet', 'hole'], tip: '8초마다 화면 전체의 작은 세포를 한꺼번에 삼킴' },
};
const KIND = {
  drift:   { name: '떠돌이', at: 0 },
  hunter:  { name: '사냥꾼', at: 40, msg: '사냥꾼이 나타났어요. 크면 쫓아옵니다' },
  thorn:   { name: '가시 세포', at: 80, msg: '가시 세포는 먹으면 체력이 깎여요' },
  charger: { name: '돌격 세포', at: 120, msg: '돌격 세포는 멈칫한 뒤 돌진해요' },
  spore:   { name: '포자 세포', at: 170, msg: '포자 세포가 독 포자를 쏩니다' },
  boss:    { name: '최종 포식자', at: BOSS_AT, msg: '최종 포식자 등장! 더 커져서 삼키세요' },
};

const rnd = g => { g.seed = (g.seed + 0x6D2B79F5) | 0; let t = Math.imul(g.seed ^ g.seed >>> 15, 1 | g.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const scale = r => Math.pow(r / START_R, .7);           // 카메라와 속도의 기준 배율
const threshold = n => START_R * 1.2 * Math.pow(1.28, n - 1); // n번째 진화가 열리는 크기
const has = (g, id) => g.fuse.includes(id);

function create(seed) {
  const g = { seed: seed | 0, t: 0, id: 1, over: null, x: 0, y: 0, vx: 0, vy: 0, r: START_R, hp: 100, ab: {}, fuse: [], evo: 0, pick: null,
    dashT: 0, dashCd: 0, dx: 1, dy: 0, safe: 2.5, regenT: 4, gravT: 3, gravOn: 0, combo: 0, comboT: 0, eaten: 0, stage: 0, bossOn: false,
    en: [], food: [], spores: [], clones: [], links: [], ev: [] };
  for (let i = 0; i < 80; i++) addFood(g, true);
  for (let i = 0; i < 16; i++) spawn(g, i < 10);
  return g;
}
function addFood(g, near) {
  const s = scale(g.r), a = rnd(g) * TAU, d = (near ? 60 + Math.sqrt(rnd(g)) * 640 : 460 + rnd(g) * 240) * s;
  g.food.push({ x: g.x + Math.cos(a) * d, y: g.y + Math.sin(a) * d, r: (3 + rnd(g) * 2.5) * s, c: rnd(g) * 3 | 0 });
}
function spawn(g, near) {
  const s = scale(g.r), k = Math.min(1, g.t / BOSS_AT);
  let kind = 'drift';
  const open = ['hunter', 'thorn', 'charger', 'spore'].filter(n => g.t >= KIND[n].at);
  if (open.length && rnd(g) < .35 + k * .4) kind = open[rnd(g) * open.length | 0];
  const big = !near && rnd(g) < .24 + k * .3;
  let q = big ? 1.12 + rnd(g) * (.35 + k * .55) : .38 + rnd(g) * .5;
  const a = rnd(g) * TAU, d = (near ? 230 + rnd(g) * 380 : 490 + rnd(g) * 200) * s;
  g.en.push({ id: g.id++, kind, x: g.x + Math.cos(a) * d, y: g.y + Math.sin(a) * d, vx: 0, vy: 0, r: g.r * q, a: rnd(g) * TAU, w: rnd(g) * 9, cd: 1 + rnd(g) * 3, st: 0, sick: 0, hit: 0 });
}
function grow(g, area) { g.r = Math.sqrt(g.r * g.r + area); }
function hurt(g, n, why) {
  if (g.safe > 0) return;
  g.hp -= n; g.ev.push({ e: 'hurt' });
  if (g.hp <= 0) { g.hp = 0; finish(g, 'hp', why); }
}
function heal(g, n) { g.hp = Math.min(100, g.hp + n); }
function finish(g, how, by) { if (!g.over) { g.over = { how, by }; g.ev.push({ e: how === 'win' ? 'win' : how === 'time' ? 'time' : 'die' }); } }

function eat(g, e, byClone) {
  e.dead = 1;
  g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 1.8; g.eaten++;
  grow(g, e.r * e.r * .115 * (1 + Math.min(g.combo, 10) * .03) * (e.kind === 'boss' ? 3 : 1));
  g.ev.push({ e: 'eat', x: e.x, y: e.y, r: e.r, kind: e.kind, n: g.combo });
  if (e.sick > 0 && has(g, 'plague')) heal(g, 5);
  if (e.kind === 'boss') return finish(g, 'win');
  if (e.kind === 'thorn' && !byClone) hurt(g, 18, 'thorn');
}
const shrink = (e, f) => { e.r *= 1 - (e.kind === 'boss' ? f * .45 : f); };

function choices(g) {
  const out = Object.keys(FUSE).filter(f => !has(g, f) && FUSE[f].from.every(a => g.ab[a])).slice(0, 2);
  const pool = Object.keys(AB).filter(a => (g.ab[a] || 0) < AB[a].max);
  while (out.length < 3 && pool.length) {
    // 이미 가진 능력의 짝은 조금 더 잘 나온다
    const w = pool.map(a => Object.values(FUSE).some(f => f.from.includes(a) && !g.ab[a] && f.from.some(b => b !== a && g.ab[b])) ? 1.8 : 1);
    let x = rnd(g) * w.reduce((p, q) => p + q, 0), i = 0;
    while (i < pool.length - 1 && (x -= w[i]) > 0) i++;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
function choose(g, id) {
  if (!g.pick || !g.pick.includes(id)) return;
  if (FUSE[id]) g.fuse.push(id); else g.ab[id] = (g.ab[id] || 0) + 1;
  g.pick = null; g.safe = Math.max(g.safe, 1.3); heal(g, 15);
  g.ev.push({ e: FUSE[id] ? 'fuse' : 'evolve', id });
}

function step(g, dt, inp) {
  if (g.over || g.pick) return;
  g.t += dt; g.safe = Math.max(0, g.safe - dt); g.dashCd = Math.max(0, g.dashCd - dt); g.dashT = Math.max(0, g.dashT - dt);
  if ((g.comboT -= dt) <= 0) g.combo = 0;
  const s = scale(g.r), L = id => g.ab[id] || 0;
  // 단계
  const order = ['drift', 'hunter', 'thorn', 'charger', 'spore', 'boss'];
  while (g.stage < 5 && g.t >= KIND[order[g.stage + 1]].at) { g.stage++; g.ev.push({ e: 'stage', kind: order[g.stage] }); }
  if (g.t >= BOSS_AT && !g.bossOn) {
    g.bossOn = true; const a = rnd(g) * TAU;
    g.en.push({ id: g.id++, kind: 'boss', x: g.x + Math.cos(a) * 640 * s, y: g.y + Math.sin(a) * 640 * s, vx: 0, vy: 0, r: g.r * 1.6, a: 0, w: 0, cd: 4, st: 0, sick: 0, hit: 0 });
  }
  if (g.t >= END) return finish(g, 'time');

  // 이동
  let m = Math.hypot(inp.x, inp.y), ix = inp.x, iy = inp.y;
  if (m > 1) { ix /= m; iy /= m; m = 1; }
  if (m > .15) { g.dx = ix / m; g.dy = iy / m; }
  if (inp.dash && L('dash') && g.dashCd <= 0) { g.dashT = .3; g.dashCd = AB.dash.cd[L('dash')]; g.ev.push({ e: 'dash' }); }
  if (g.dashT > 0) { g.vx = g.dx * 560 * s; g.vy = g.dy * 560 * s; }
  else { const k = 1 - Math.exp(-9 * dt); g.vx += (ix * 152 * s - g.vx) * k; g.vy += (iy * 152 * s - g.vy) * k; }
  g.x += g.vx * dt; g.y += g.vy * dt;

  // 생성과 정리
  const want = 22 + Math.min(1, g.t / BOSS_AT) * 12;
  for (const e of g.en) if (e.kind !== 'boss' && Math.hypot(e.x - g.x, e.y - g.y) > 860 * s) e.dead = 1;
  g.food = g.food.filter(f => !f.dead && Math.hypot(f.x - g.x, f.y - g.y) < 760 * s);
  while (g.food.length < 80) addFood(g);
  if (g.en.length < want && rnd(g) < dt * 6) spawn(g);

  // 재생, 중력 붕괴
  if (L('regen') && (g.regenT -= dt) <= 0) { g.regenT = 4; if (g.hp < 100) { heal(g, AB.regen.heal[L('regen')]); g.ev.push({ e: 'heal' }); } }
  g.gravOn = Math.max(0, g.gravOn - dt);
  if (has(g, 'gravity') && (g.gravT -= dt) <= 0) { g.gravT = 8; g.gravOn = 1.1; g.ev.push({ e: 'gravity' }); for (const e of g.en) if (e.r >= g.r && Math.hypot(e.x - g.x, e.y - g.y) < 420 * s) shrink(e, .1); }

  // 분신 또는 위성
  const orb = has(g, 'orbit'), n = orb ? 5 : L('split'), cr = g.r * (orb ? .42 : AB.split.size[L('split')]);
  while (g.clones.length < n) g.clones.push({ x: g.x, y: g.y, off: 0 });
  g.clones.forEach((c, i) => {
    c.r = cr;
    if (c.off > 0) { c.off -= dt; c.x = g.x; c.y = g.y; return; }
    const a = g.t * (orb ? 2.6 : 1.1) + i * TAU / n, d = g.r * (orb ? 2.7 : 2.1), k = 1 - Math.exp(-(orb ? 12 : 5) * dt);
    c.x += (g.x + Math.cos(a) * d - c.x) * k; c.y += (g.y + Math.sin(a) * d - c.y) * k;
  });
  const live = g.clones.filter(c => c.off <= 0);

  // 적
  const tl = L('toxic'), hl = L('hole'), speed = 1 + Math.min(1, g.t / BOSS_AT) * .22;
  for (const e of g.en) {
    if (e.dead) continue;
    const ex = g.x - e.x, ey = g.y - e.y, d = Math.hypot(ex, ey) || 1, ux = ex / d, uy = ey / d, gap = d - g.r - e.r, big = e.r >= g.r;
    let v = 48, tx, ty; e.w += dt; e.hit = Math.max(0, e.hit - dt);
    if (rnd(g) < dt * .5) e.a += (rnd(g) - .5) * 2.4;
    tx = Math.cos(e.a); ty = Math.sin(e.a);
    if (e.kind !== 'drift' && gap < 330 * s) {
      if (!big) { if (gap < 130 * s) { tx = -ux; ty = -uy; v = 88; } }
      else if (e.kind === 'hunter') { tx = ux; ty = uy; v = 94; }
      else if (e.kind === 'charger' || e.kind === 'boss') {
        tx = ux; ty = uy; v = e.kind === 'boss' ? 98 : 62;
        if (e.st === 0 && (e.cd -= dt) <= 0) { e.st = 1; e.cd = .75; e.a = Math.atan2(uy, ux); }
      } else if (e.kind === 'spore') {
        v = 40; if (gap < 90 * s) { tx = -ux; ty = -uy; }
      } else { tx = ux; ty = uy; v = 58; }
    } else if (e.kind === 'boss') { tx = ux; ty = uy; v = 190; }
    if (e.kind === 'spore' && gap < 300 * s && (e.cd -= dt) <= 0) { e.cd = 2.8; g.spores.push({ x: e.x + ux * e.r, y: e.y + uy * e.r, vx: ux * 165 * s, vy: uy * 165 * s, r: 6.5 * s, life: 3 }); }
    if (e.st === 1) { v = 0; if ((e.cd -= dt) <= 0) { e.st = 2; e.cd = .5; } }
    else if (e.st === 2) { tx = Math.cos(e.a); ty = Math.sin(e.a); v = 330; if ((e.cd -= dt) <= 0) { e.st = 0; e.cd = 3.4; } }
    v *= s * speed * Math.pow(g.r / e.r, .25);
    const k = 1 - Math.exp(-(e.st === 2 ? 20 : 4) * dt);
    e.vx += (tx * v - e.vx) * k; e.vy += (ty * v - e.vy) * k; e.x += e.vx * dt; e.y += e.vy * dt;
    // 끌어당김
    if (!big && e.kind !== 'boss') {
      if (hl && d < g.r * AB.hole.range[hl] + 40 * s) { e.x += ux * AB.hole.pull[hl] * s * dt; e.y += uy * AB.hole.pull[hl] * s * dt; }
      if (g.gravOn > 0 && d < 440 * s) { e.x += ux * 520 * s * dt; e.y += uy * 520 * s * dt; }
    }
    // 독과 역병
    if (tl && gap < g.r * AB.toxic.reach[tl]) { shrink(e, AB.toxic.dps[tl] * dt); e.sick = Math.max(e.sick, has(g, 'plague') ? 6 : .2); }
    else if (e.sick > 0) { e.sick -= dt; if (has(g, 'plague')) shrink(e, .08 * dt); }
    if (e.sick > 1 && has(g, 'plague') && rnd(g) < dt * 2) for (const o of g.en) if (o.sick <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < e.r + o.r + 45 * s) { o.sick = 5; break; }
    // 분신
    for (const c of live) {
      const cd = Math.hypot(c.x - e.x, c.y - e.y);
      if (cd > (c.r + e.r) * .9 || e.dead) continue;
      if (e.r < c.r) eat(g, e, true);
      else if (orb) { if (e.hit <= 0) { e.hit = .45; const b = e.r; shrink(e, .09); grow(g, (b * b - e.r * e.r) * .08); g.ev.push({ e: 'bite', x: c.x, y: c.y }); } }
      else if (big) { c.off = 7; g.ev.push({ e: 'pop', x: c.x, y: c.y, r: c.r }); }
    }
    if (e.dead) continue;
    // 본체 충돌: 작으면 흡수, 크면 사망
    const nd = Math.hypot(g.x - e.x, g.y - e.y);
    if (nd < (g.r + e.r) * .84) {
      if (e.r < g.r) eat(g, e);
      else if (g.dashT > 0 && has(g, 'vampire')) {
        if (e.hit <= 0) { e.hit = .5; const b = e.r; shrink(e, .22); grow(g, (b * b - e.r * e.r) * .15); heal(g, 10); g.ev.push({ e: 'bite', x: e.x, y: e.y }); }
        g.safe = Math.max(g.safe, .35);
      } else if (g.safe <= 0) finish(g, 'eaten', e.kind);
      if (g.over) return;
    }
  }
  // 기생
  g.links = [];
  if (L('leech')) {
    const lv = L('leech');
    g.en.filter(e => !e.dead).map(e => [Math.hypot(e.x - g.x, e.y - g.y) - e.r - g.r, e]).filter(q => q[0] < g.r * 1.1 + 45 * s).sort((a, b) => a[0] - b[0]).slice(0, lv)
      .forEach(([, e]) => { const b = e.r; shrink(e, AB.leech.rate[lv] * dt); grow(g, (b * b - e.r * e.r) * .14); g.links.push(e.id); });
  }
  for (const e of g.en) if (!e.dead && e.kind !== 'boss' && e.r < g.r * .2) { e.dead = 1; grow(g, e.r * e.r * .1); g.ev.push({ e: 'pop', x: e.x, y: e.y, r: e.r }); }
  g.en = g.en.filter(e => !e.dead);

  // 먹이
  const mr = L('magnet') ? g.r * AB.magnet.range[L('magnet')] + 20 * s : 0;
  for (const f of g.food) {
    const d = Math.hypot(g.x - f.x, g.y - f.y) || 1;
    if (g.gravOn > 0 && d < 440 * s || d < mr) { const q = (g.gravOn > 0 ? 600 : 260) * s * dt / d; f.x += (g.x - f.x) * q; f.y += (g.y - f.y) * q; }
    let hit = d < g.r + f.r;
    for (const c of live) {
      const cd = Math.hypot(c.x - f.x, c.y - f.y);
      if (cd < c.r + f.r) hit = true; else if (orb && cd < c.r * 3.5) { f.x += (c.x - f.x) * 7 * dt; f.y += (c.y - f.y) * 7 * dt; }
    }
    if (hit) { f.dead = 1; grow(g, g.r * g.r * .0034); g.ev.push({ e: 'food', x: f.x, y: f.y, c: f.c }); }
  }
  // 포자
  for (const p of g.spores) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (Math.hypot(p.x - g.x, p.y - g.y) < g.r + p.r) { p.life = 0; hurt(g, 14, 'spore'); }
  }
  g.spores = g.spores.filter(p => p.life > 0);

  if (!g.over && g.r >= threshold(g.evo + 1)) { g.evo++; const c = choices(g); if (c.length) { g.pick = c; g.ev.push({ e: 'pick' }); } }
}

// 자동 조종: 첫 화면 시연과 난이도 시험에 쓴다. skill 0~1
function bot(g, skill = 1) {
  const s = scale(g.r); let x = 0, y = 0, best = 0, bx = 0, by = 0, panic = 0;
  for (const e of g.en) {
    const ex = e.x - g.x, ey = e.y - g.y, d = Math.hypot(ex, ey) || 1, gap = d - g.r - e.r;
    if (e.r >= g.r) {
      const R = (70 + 110 * skill) * s * (e.kind === 'drift' ? .5 : 1) * (e.st ? 1.5 : 1);
      if (gap < R) { const w = Math.pow(1 - Math.max(0, gap) / R, 1.5) * 4; x -= ex / d * w; y -= ey / d * w; panic = Math.max(panic, w); if (e.st) { x += -ey / d * w; y += ex / d * w; } }
    } else if (d < 420 * s && !(e.kind === 'thorn' && g.hp < 50)) { const v = (e.r / g.r) ** 2 * 60 / (gap / s + 40) * (e.kind === 'drift' ? 1.3 : .8); if (v > best) { best = v; bx = ex / d; by = ey / d; } }
  }
  for (const f of g.food) { const d = Math.hypot(f.x - g.x, f.y - g.y) || 1, v = 4 / (d / s + 20); if (v > best) { best = v; bx = (f.x - g.x) / d; by = (f.y - g.y) / d; } }
  for (const p of g.spores) { const ex = p.x - g.x, ey = p.y - g.y, d = Math.hypot(ex, ey); if (d < g.r + 80 * s) { x += -ey / d * skill; y += ex / d * skill; } }
  x += bx; y += by; const m = Math.hypot(x, y) || 1;
  return { x: x / m, y: y / m, dash: panic > 1.6 };
}
root.Cell = { AB, FUSE, KIND, END, BOSS_AT, START_R, scale, threshold, create, step, choose, bot };
})(typeof window === 'undefined' ? globalThis : window);
