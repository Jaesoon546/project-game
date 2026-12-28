/* 꿀꺽탑 규칙. 화면과 무관한 계산만 모았다. 숫자를 바꿀 때는 이 파일만 고치면 된다.
   Tower: 층, 보물, 아이템, 비밀의 방 / Cell: 층 안에서 벌어지는 세포 전투 */
const Tower = (() => {
  // p: 목표 성공 확률(자동 플레이로 난이도를 맞춤), r: 그 층까지의 기본 누적 보상
  const FLOORS = [
    { p: 1, r: 100 }, { p: .95, r: 150 }, { p: .9, r: 250 }, { p: .85, r: 400 }, { p: .8, r: 700 },
    { p: .7, r: 1200 }, { p: .6, r: 3000 }, { p: .5, r: 9000 }, { p: .35, r: 30000 }, { p: .2, r: 100000 },
  ];
  const TOP = FLOORS.length, BAG = 3;
  const RULE = { charm: .12, star: .2, curseP: .75, curseR: 3, shield: .5, angel: .8, secret: .25, curse: .3 };

  // 다음 층에서 기다리는 일. 예언자의 눈으로만 미리 볼 수 있다.
  const EVENTS = {
    calm: { w: 36, name: '고요한 방', text: '특별한 일이 없어요', p: 0, r: 1 },
    trap: { w: 18, name: '함정 방', text: '적이 더 크고 빨라요 (성공 확률 12%p 감소)', p: -.12, r: 1 },
    fog: { w: 14, name: '안개 방', text: '멀리 있는 적이 보이지 않아요', p: 0, r: 1 },
    spirit: { w: 16, name: '수호 정령', text: '세포막 하나를 더 갖고 시작해요', p: 0, r: 1 },
    gold: { w: 16, name: '황금 방', text: '이 층의 보물이 1.5배예요', p: 0, r: 1.5 },
  };
  const ITEMS = {
    charm: { name: '행운의 부적', price: 200, text: '다음 층의 적이 약해져요 (성공 확률 12%p 증가)', use: true },
    eye: { name: '예언자의 눈', price: 120, text: '다음 층의 이벤트를 미리 봐요', use: true },
    shield: { name: '보험', price: 400, text: '실패하면 보물의 50%를 자동으로 돌려받아요' },
    star: { name: '별의 부적', from: ['charm', 'eye'], text: '이벤트를 미리 보고 성공 확률 20%p 증가', use: true },
    angel: { name: '수호천사', from: ['charm', 'shield'], text: '실패하면 보물의 80%를 자동으로 돌려받아요' },
    glass: { name: '모래시계', from: ['eye', 'shield'], text: '쓰러지면 그 층을 한 번 다시 도전해요' },
  };
  const SECRETS = { chest: 28, item: 24, mutate: 20, goblin: 20, stairs: 8 };

  const ABILITIES = {
    magnet: { name: '자석', text: ['주변 먹이를 끌어와요', '끌어오는 범위 증가', '끌어오는 범위 최대'] },
    split: { name: '분열', text: ['작은 분신 1개가 곁을 돌며 먹어요', '분신 2개', '분신 3개'] },
    toxin: { name: '독성', text: ['가까운 적이 점점 작아져요', '독 범위와 세기 증가', '독 범위와 세기 최대'] },
    dash: { name: '돌진', text: ['버튼을 누르면 순간 가속해요', '재사용 시간 감소', '재사용 시간 최소'] },
    regen: { name: '재생', text: ['세포막이 큰 적의 공격을 한 번 막고 14초 뒤 회복돼요', '11초마다 회복', '8초마다 회복'] },
    para: { name: '기생', text: ['가까운 적의 크기를 빨아먹어요', '흡수 속도 증가', '흡수 속도 최대'] },
    hole: { name: '블랙홀', text: ['먹을 수 있는 세포를 끌어당겨요', '끌어당기는 힘 증가', '끌어당기는 힘 최대'] },
    orbit: { name: '위성 세포', from: ['magnet', 'split'], text: ['커다란 분신 5개가 넓게 돌며 먹이를 끌어와요'] },
    plague: { name: '역병 세포', from: ['toxin', 'regen'], text: ['독이 적에게서 적으로 번지고 세포막이 7초마다 회복돼요'] },
    vamp: { name: '흡혈 세포', from: ['dash', 'para'], text: ['돌진 중 무적이 되고 부딪힌 적의 크기를 빼앗아요'] },
    grav: { name: '중력 붕괴', from: ['magnet', 'hole'], text: ['7초마다 주변을 짓눌러 큰 적은 줄이고 작은 적은 끌어와요'] },
  };
  const FUSIONS = Object.keys(ABILITIES).filter(k => ABILITIES[k].from);

  const pick = (o, rnd, w = v => v.w ?? v) => {
    const e = Object.entries(o); let x = rnd() * e.reduce((s, [, v]) => s + w(v), 0);
    for (const [k, v] of e) if ((x -= w(v)) < 0) return k;
    return e[0][0];
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const start = bag => ({ floor: 0, loot: 0, bag: bag.slice(0, BAG), ab: {}, event: 'calm', seen: false, offer: false, cursed: false, secret: false, boost: 0, charmed: false });
  // 층을 통과한 뒤 다음 층을 준비한다
  const prepare = (s, rnd = Math.random) => {
    Object.assign(s, { seen: false, offer: false, cursed: false, secret: false, boost: 0, charmed: false });
    if (s.floor >= TOP) return s;
    s.event = pick(EVENTS, rnd);
    if (s.floor >= 2 && s.floor <= 8) {
      const x = rnd();
      if (x < RULE.secret) s.secret = true; else if (x < RULE.secret + RULE.curse) s.offer = true;
    }
    return s;
  };
  // 다음 층 성공 확률. reveal이 거짓이면 아직 모르는 이벤트를 빼고 계산한다(선택 화면용).
  const chance = (s, reveal = true) => {
    const f = FLOORS[s.floor]; if (!f || f.p === 1) return 1;
    return clamp((f.p + s.boost + (reveal ? EVENTS[s.event].p : 0)) * (s.cursed ? RULE.curseP : 1), .05, .98);
  };
  const gain = (s, reveal = true) => {
    const f = FLOORS[s.floor]; if (!f) return 0;
    return Math.round((f.r - (FLOORS[s.floor - 1]?.r || 0)) * (reveal ? EVENTS[s.event].r : 1) * (s.cursed ? RULE.curseR : 1));
  };
  const win = s => { const got = gain(s); s.loot += got; s.floor++; return got; };
  const lose = s => {
    const lost = s.loot, by = ['angel', 'shield'].find(k => s.bag.includes(k));
    if (by) s.bag.splice(s.bag.indexOf(by), 1);
    s.loot = 0;
    return { lost, by, back: by ? Math.round(lost * RULE[by]) : 0 };
  };

  const canUse = (s, k) => !!ITEMS[k]?.use && (k === 'eye' ? !s.seen : !s.charmed);
  const use = (s, i) => {
    const k = s.bag[i]; if (!canUse(s, k)) return false;
    s.bag.splice(i, 1);
    if (k !== 'charm') s.seen = true;
    if (k !== 'eye') { s.charmed = true; s.boost += RULE[k]; }
    return true;
  };
  const recipes = bag => Object.keys(ITEMS).filter(k => ITEMS[k].from?.every(x => bag.includes(x)));
  const craft = (bag, k) => { if (!recipes(bag).includes(k)) return false; for (const x of ITEMS[k].from) bag.splice(bag.indexOf(x), 1); bag.push(k); return true; };

  // 진화 후보 3개. 조합할 수 있는 진화가 있으면 반드시 들어간다.
  const fusable = ab => FUSIONS.filter(k => !ab[k] && ABILITIES[k].from.every(x => ab[x]));
  const pool = ab => Object.keys(ABILITIES).filter(k => !ABILITIES[k].from && (ab[k] || 0) < 3 && FUSIONS.some(f => ABILITIES[f].from.includes(k) && !ab[f]));
  const choices = (ab, rnd = Math.random) => {
    const out = fusable(ab).slice(0, 2), rest = pool(ab);
    while (out.length < 3 && rest.length) out.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]);
    return out;
  };
  const evolve = (ab, k) => { const f = ABILITIES[k].from; if (f) { for (const x of f) delete ab[x]; ab[k] = 1; } else ab[k] = Math.min(3, (ab[k] || 0) + 1); };

  const enterSecret = (s, rnd = Math.random) => {
    s.secret = false;
    let k = pick(SECRETS, rnd);
    if (k === 'stairs' && s.floor > 6) k = 'chest';
    if (k === 'mutate') { const c = pool(s.ab); if (c.length) { const a = c[Math.floor(rnd() * c.length)]; evolve(s.ab, a); return { k, a }; } k = 'chest'; }
    if (k === 'chest') { const v = Math.round(s.loot * .4); s.loot += v; return { k, v }; }
    if (k === 'goblin') { const v = Math.round(s.loot * .25); s.loot -= v; return { k, v }; }
    if (k === 'stairs') { const v = gain(s, false); s.floor++; s.loot += v; prepare(s, rnd); s.secret = false; return { k, v }; }
    const it = ['charm', 'eye', 'shield'][Math.floor(rnd() * 3)];
    if (s.bag.length >= BAG) { const v = ITEMS[it].price; s.loot += v; return { k, it, v }; }
    s.bag.push(it); return { k, it };
  };

  return { FLOORS, TOP, BAG, RULE, EVENTS, ITEMS, ABILITIES, FUSIONS, start, prepare, chance, gain, win, lose, canUse, use, recipes, craft, fusable, choices, evolve, enterSecret };
})();

const Cell = (() => {
  const W = 900, H = 1300, R0 = 22, TAU = Math.PI * 2;
  // 층별로 [난이도 d, 자동 플레이 성공률] 표. 원하는 성공 확률에서 난이도를 거꾸로 찾는다.
  const CURVE = [
    null,
    [[0.07, .97], [0.35, .93], [0.45, .88], [0.63, .66], [0.98, .34], [1.4, .06]],
    [[.1, .97], [.3, .93], [.7, .88], [1, .7], [1.6, .31], [2.4, .07]],
    [[.1, .98], [.3, .95], [.5, .9], [.8, .86], [1.3, .73], [2, .33], [3.2, .04]],
    [[.2, .98], [.5, .94], [.6, .91], [.9, .84], [1.2, .72], [1.7, .58], [2.3, .28], [3.1, .19], [4.3, .08], [6, .03]],
    [[.2, .98], [.5, .93], [.9, .85], [1.3, .79], [1.8, .62], [2.6, .37], [3.6, .19], [5.1, .07], [7, .03]],
    [[0.22, .98], [0.56, .94], [0.78, .92], [1.12, .83], [1.68, .77], [2.46, .58], [3.47, .3], [5.15, .14], [7.39, .05]],
    [[0.24, .98], [0.6, .93], [1.32, .87], [1.92, .82], [2.76, .68], [4.08, .36], [6, .22], [8.88, .08], [12, .03]],
    [[0.3, .98], [0.75, .96], [1.65, .89], [2.55, .84], [3.9, .61], [5.85, .4], [8.85, .2], [13.35, .09], [19.5, .03]],
    [[0.33, .98], [0.82, .96], [1.32, .91], [1.98, .82], [3.13, .74], [4.95, .58], [7.59, .41], [11.88, .18], [18.48, .07], [26.4, .03]],
  ];
  const level = (floor, p) => {
    const c = CURVE?.[floor]; if (!c) return .2;
    if (p >= c[0][1]) return c[0][0];
    for (let i = 1; i < c.length; i++) if (p >= c[i][1]) { const [a, pa] = c[i - 1], [b, pb] = c[i]; return a + (b - a) * (pa - p) / (pa - pb || 1); }
    return c[c.length - 1][0];
  };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const make = ({ floor, d, ab = {}, event = 'calm', rnd = Math.random }) => {
    const w = { W, H, goal: 42 + 2.8 * floor, floor, d, ab, event, rnd, t: 0, over: null, ev: [], foods: [], es: [], clones: [], pulse: 3, link: null,
      p: { x: W / 2, y: H / 2, vx: 0, vy: 0, r: R0, m: R0 * R0, inv: 1.5, cd: 0, dash: 0, dx: 0, dy: -1, extra: event === 'spirit' ? 1 : 0, mem: ab.regen || ab.plague ? 1 : 0, memT: 0 } };
    for (let i = 0; i < 60; i++) w.foods.push(food(w));
    const n = floor ? 13 + Math.round(Math.min(d, 6) * 1.5) : 9;
    for (let i = 0; i < n; i++) spawn(w, i < 6);
    if (floor >= 4) for (let i = 0; i < 1 + (floor > 6) + Math.round(Math.min(d, 6)); i++) spawn(w, false, 'spike');
    if (floor === 9) spawn(w, false, 'boss');
    return w;
  };
  const food = w => ({ x: 14 + w.rnd() * (W - 28), y: 14 + w.rnd() * (H - 28), c: Math.floor(w.rnd() * 3) });
  const spawn = (w, prey, kind) => {
    const { p, rnd, d, floor } = w; let x, y, n = 0;
    do { x = 40 + rnd() * (W - 80); y = 40 + rnd() * (H - 80); } while (Math.hypot(x - p.x, y - p.y) < 330 && n++ < 30);
    if (!kind) {
      const big = !prey && floor > 0 && rnd() < clamp(.12 + .28 * d, 0, .72);
      kind = big ? (floor >= 3 && rnd() < .3 ? 'dart' : 'hunter') : 'prey';
    }
    // 시간이 지날수록 큰 적이 나온다
    const r = kind === 'spike' ? 24 : kind === 'boss' ? 88 : kind === 'dart' ? p.r * 1.2 + 4 : kind === 'hunter' ? p.r * (1.18 + rnd() * (.35 + .3 * d) + w.t * .012) : p.r * (.42 + rnd() * .42);
    const a = rnd() * TAU;
    w.es.push({ kind, x, y, r: Math.min(r, 100), m: r * r, a, vx: 0, vy: 0, t: rnd() * 2, s: Math.floor(rnd() * 1e6), sick: 0, born: w.t, aim: 0 });
  };
  const eat = (w, e, k = .5) => { w.p.m += Math.min(e.m, w.p.m * .45) * k; e.dead = true; w.ev.push({ k: 'eat', x: e.x, y: e.y, r: e.r }); };

  const step = (w, dt, inp) => {
    if (w.over) return;
    const { p, ab, d, rnd } = w; w.t += dt;
    p.inv = Math.max(0, p.inv - dt); p.cd = Math.max(0, p.cd - dt);
    // 이동과 돌진
    let l = Math.hypot(inp.x, inp.y); const ix = l > 1 ? inp.x / l : inp.x, iy = l > 1 ? inp.y / l : inp.y;
    if (l > .1) { p.dx = inp.x / l; p.dy = inp.y / l; }
    const sp = 165 * Math.pow(R0 / p.r, .25), k = 1 - Math.exp(-dt * 11);
    if (inp.dash && p.cd <= 0 && (ab.dash || ab.vamp)) { p.dash = ab.vamp ? .3 : .22; p.cd = ab.vamp ? 2.2 : 5 - ab.dash; w.ev.push({ k: 'dash', x: p.x, y: p.y }); }
    if (p.dash > 0) { p.dash -= dt; p.vx = p.dx * 560; p.vy = p.dy * 560; } else { p.vx += (ix * sp - p.vx) * k; p.vy += (iy * sp - p.vy) * k; }
    p.x = clamp(p.x + p.vx * dt, p.r, W - p.r); p.y = clamp(p.y + p.vy * dt, p.r, H - p.r);
    // 세포막 회복
    const heal = ab.plague ? 7 : ab.regen ? [0, 14, 11, 8][ab.regen] : 0;
    if (heal && !p.mem) { p.memT += dt; if (p.memT >= heal) { p.mem = 1; p.memT = 0; w.ev.push({ k: 'heal', x: p.x, y: p.y }); } }
    // 분신
    const cn = ab.orbit ? 5 : ab.split || 0, cr = ab.orbit ? 13 : 9;
    while (w.clones.length < cn) w.clones.push({ x: p.x, y: p.y, r: cr, off: 0 });
    w.clones.forEach((c, i) => { const a = w.t * (ab.orbit ? 2.2 : 2.6) + i * TAU / cn, R = p.r + (ab.orbit ? 48 : 26); c.x = p.x + Math.cos(a) * R; c.y = p.y + Math.sin(a) * R; c.r = cr; c.off = Math.max(0, c.off - dt); });
    // 먹이
    const mag = ab.grav ? 190 : ab.orbit ? 150 : ab.magnet ? 60 + 35 * ab.magnet : 0;
    for (const f of w.foods) {
      const D = dist(f, p);
      if (mag && D < p.r + mag) { const v = 260 * dt / (D || 1); f.x += (p.x - f.x) * v; f.y += (p.y - f.y) * v; }
      if (D < p.r + 4 || w.clones.some(c => c.off <= 0 && dist(c, f) < c.r + 6)) { p.m += 15; w.ev.push({ k: 'food', x: f.x, y: f.y, c: f.c }); Object.assign(f, food(w)); }
    }
    // 중력 붕괴
    if (ab.grav && (w.pulse -= dt) <= 0) {
      w.pulse = 7; w.ev.push({ k: 'pulse', x: p.x, y: p.y });
      for (const e of w.es) if (e.kind !== 'spike' && dist(e, p) < 270) { e.m *= .75; if (e.kind !== 'prey') e.stun = 1; }
    }
    const aura = ab.plague ? p.r + 85 : ab.toxin ? p.r + 30 + 16 * ab.toxin : 0; w.aura = aura;
    const pull = ab.grav ? 230 : ab.hole ? 110 + 35 * ab.hole : 0;
    // 기생: 가장 가까운 적과 연결
    w.link = null;
    if (ab.para || ab.vamp) {
      const L = ab.para || 2; let best = 125 + 25 * L;
      for (const e of w.es) if (e.kind !== 'spike') { const D = dist(e, p) - e.r; if (D < best) { best = D; w.link = e; } }
      if (w.link) { const v = w.link.m * (.04 + .03 * L) * dt; w.link.m -= v; p.m += Math.min(v, 160 * dt) * .6; }
    }
    // 적
    for (const e of w.es) {
      if (e.dead) continue;
      const D = dist(e, p), spike = e.kind === 'spike';
      if (!spike) {
        if (aura && D < aura + e.r * .5) { e.m *= 1 - dt * (ab.plague ? .22 : .06 + .05 * ab.toxin); if (ab.plague) e.sick = 4; }
        if (e.sick > 0) { e.sick -= dt; e.m *= 1 - dt * .08; for (const o of w.es) if (!o.sick && o !== e && o.kind !== 'spike' && dist(o, e) < o.r + e.r + 45) o.sick = 3; }
        e.m = Math.max(e.m, 60); e.r = Math.sqrt(e.m);
      }
      const danger = spike || e.r > p.r * 1.05, food1 = !spike && e.r < p.r * .95;
      e.t -= dt; e.stun = Math.max(0, (e.stun || 0) - dt);
      let v = 34, tx = Math.cos(e.a), ty = Math.sin(e.a);
      if (e.t <= 0) { e.t = 1 + rnd() * 2; e.a = rnd() * TAU; }
      const see = e.kind === 'boss' ? 2000 : 190 + Math.min(300, 80 * d), nx = (p.x - e.x) / (D || 1), ny = (p.y - e.y) / (D || 1);
      if (spike) v = 22;
      else if (e.kind === 'dart') {
        // 멈춰서 겨눈 다음 직선으로 돌진한다
        if (e.go > 0) { e.go -= dt; v = 300 + Math.min(180, 45 * d); tx = e.gx; ty = e.gy; if (e.go <= 0) e.rest = 1.6; }
        else if (e.aim > 0) { e.aim -= dt; v = 0; if (e.aim > .25) { e.gx = nx; e.gy = ny; } if (e.aim <= 0) e.go = .75; }
        else if ((e.rest = (e.rest || 0) - dt) < 0 && danger && D < 280) e.aim = Math.max(.6, .9 - .05 * d);
      }
      else if (danger && D < see + e.r) { v = (62 + Math.min(78, 30 * d)) * (e.kind === 'boss' ? .72 : 1); tx = nx; ty = ny; }
      else if (food1 && D < 130 + p.r) { v = 82; tx = -nx; ty = -ny; }
      if (e.stun) v *= .2;
      if (e.go > 0) { e.vx = tx * v; e.vy = ty * v; } else { const q = 1 - Math.exp(-dt * 4); e.vx += (tx * v - e.vx) * q; e.vy += (ty * v - e.vy) * q; }
      if (pull && food1 && D < p.r + pull) { const f = (ab.grav ? 170 : 70 + 40 * ab.hole) * dt; e.x += nx * f; e.y += ny * f; }
      if (danger && !spike) for (const o of w.es) if (o !== e && o.kind !== 'prey' && !o.dead) { const q = dist(o, e), g = o.r + e.r; if (q < g && q > 0) { e.x += (e.x - o.x) / q * 40 * dt; e.y += (e.y - o.y) / q * 40 * dt; } }
      const er = Math.min(e.r, 60); e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.x < er || e.x > W - er) { e.x = clamp(e.x, er, W - er); e.a = Math.PI - e.a; } if (e.y < er || e.y > H - er) { e.y = clamp(e.y, er, H - er); e.a = -e.a; }
      // 분신이 닿으면: 작은 세포는 먹고, 큰 세포는 깎은 뒤 잠시 사라진다
      for (const c of w.clones) if (c.off <= 0 && !spike && !e.dead && dist(c, e) < c.r + e.r * .8) {
        if (e.r < p.r * (ab.orbit ? .8 : .65)) eat(w, e); else { e.m *= ab.orbit ? .88 : .92; c.off = ab.orbit ? 4 : 5; w.ev.push({ k: 'pop', x: c.x, y: c.y }); }
      }
      if (e.dead) continue;
      if (food1) { if (D < p.r + e.r * .3) eat(w, e); }
      else if (danger && D < p.r * .55 + e.r * (spike ? .95 : .9)) {
        if (p.dash > 0 && ab.vamp && !spike) { if (!(e.bit > w.t)) { e.bit = w.t + .5; const q = e.m * .45; e.m -= q; p.m += Math.min(q, 1400) * .3; w.ev.push({ k: 'bite', x: e.x, y: e.y }); } }
        else if (p.inv <= 0 && e.born + .6 < w.t) {
          if (p.extra || p.mem) { if (p.extra) p.extra = 0; else { p.mem = 0; p.memT = 0; } p.inv = 1.3; e.stun = 1.2; e.vx = -nx * 260; e.vy = -ny * 260; w.ev.push({ k: 'hit', x: p.x, y: p.y }); }
          else { w.over = 'lose'; w.by = e; w.ev.push({ k: 'die', x: p.x, y: p.y }); return; }
        }
      } else if (!danger && D < p.r + e.r && D > 0) { const q = (p.r + e.r - D) * .5; e.x -= nx * q; e.y -= ny * q; }
    }
    w.es = w.es.filter(e => !e.dead);
    const want = (w.floor ? 13 + Math.min(d, 6) * 1.5 : 9) + Math.min(5, w.t / 9), live = w.es.filter(e => e.kind !== 'spike' && e.kind !== 'boss');
    if (live.length < want && (w.sp = (w.sp || 0) - dt) <= 0) { w.sp = .5; spawn(w, live.filter(e => e.r < p.r * .95).length < 5); }
    p.r = Math.sqrt(p.m); w.k = clamp((p.m - R0 * R0) / (w.goal ** 2 - R0 * R0), 0, 1);
    if (w.k >= 1) { w.over = 'win'; w.ev.push({ k: 'win', x: p.x, y: p.y }); }
  };

  // 자동 플레이: 난이도 조정에만 쓴다. 0.2초마다 판단하는 보통 실력의 플레이어를 흉내 낸다.
  const bot = (w, b, dt, skill = 1) => {
    if ((b.t = (b.t || 0) - dt) > 0) return b.i; b.t = .2 / skill;
    const p = w.p, see = w.event === 'fog' ? 170 : 330; let x = 0, y = 0, near = 1e9, best = 0, g = null;
    for (const e of w.es) {
      const D = dist(e, p); if (D > see + e.r) continue;
      const bad = e.kind === 'spike' || e.r > p.r * 1.03;
      if (bad) { const gap = D - e.r - p.r, z = e.kind === 'spike' ? 40 : 125 * skill; near = Math.min(near, gap); if (gap < z) { const f = 3.2 * (1 - gap / z) ** 1.5 || 3.2; x += (p.x - e.x) / D * f; y += (p.y - e.y) / D * f; } }
      else if (e.r < p.r * .93) { const v = e.m * .55 / (D + 40) ** 1.3; if (v > best) { best = v; g = e; } }
    }
    for (const f of w.foods) { const D = dist(f, p); if (D < see) { const v = 15 / (D + 12) ** 1.3 * 1.6; if (v > best) { best = v; g = f; } } }
    if (g) { const D = dist(g, p) || 1; x += (g.x - p.x) / D; y += (g.y - p.y) / D; }
    const m = 90; if (x || y) { if (p.x < m) x += 1 - p.x / m; if (p.x > W - m) x -= 1 - (W - p.x) / m; if (p.y < m) y += 1 - p.y / m; if (p.y > H - m) y -= 1 - (H - p.y) / m; }
    const a = Math.atan2(y, x) + (w.rnd() - .5) * .7;
    return b.i = { x: Math.cos(a), y: Math.sin(a), dash: near < 28 };
  };
  return { W, H, R0, make, step, level, bot };
})();
if (typeof module !== 'undefined') module.exports = { Tower, Cell };
