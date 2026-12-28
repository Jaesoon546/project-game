/* 3분 개미: 시장 엔진. 화면과 분리되어 있고, 상태 G는 전부 순수 JSON이다.
   평상시 가격 모델을 바꾸려면(ARIMA, GARCH 등) PriceModel만 교체하면 된다.
   세력·뉴스·히든 이벤트는 모두 fx(가격 효과)로 PriceModel 위에 얹힌다. */
const Engine = (() => {
  const TPS = 5, LIMIT = 180, WARM = 60, START = 1000000, FEE = 0.0005;

  const POOL = [
    ['개구리전자', '반도체', 48000, '3배 빠른 차세대 메모리'], ['번개배터리', '2차전지', 31000, '1분 완충 배터리'],
    ['호랑이제약', '바이오', 17500, '탈모 완치 신약'], ['달토끼항공', '우주항공', 22400, '재사용 로켓 엔진'],
    ['고래해운', '해운', 9200, '무인 화물선'], ['까치엔터', '엔터', 14300, 'AI 콘서트 플랫폼'],
    ['꿀벌식품', '식품', 6400, '10년 가는 도시락'], ['여우게임즈', '게임', 27500, '뇌파 조작 게임기'],
    ['거북은행', '금융', 11200, '1초 해외송금망'], ['수달조선', '조선', 36500, '수소 추진 선박'],
    ['부엉이AI', '인공지능', 62000, '초저전력 AI 칩'], ['두더지건설', '건설', 4300, '하루 완공 모듈주택'],
    ['펭귄냉동', '물류', 8700, '무전력 냉동창고'], ['고슴도치보안', '보안', 19800, '해킹 불가능한 자물쇠'],
    ['나무늘보침대', '생활', 7600, '숙면 유도 침대'], ['사자자동차', '자동차', 54000, '완전 자율주행차'],
  ];
  const GROUP = { 기술: ['반도체', '우주항공', '게임', '인공지능', '보안'], 제조: ['2차전지', '조선', '건설', '자동차', '물류', '해운'], 생활: ['바이오', '엔터', '식품', '금융', '생활'] };

  // L10: 한 번에 사면 주가를 10% 움직이는 금액(원). 유동성의 척도다.
  const SIZE = [
    { name: '소형주', L10: 3e8, cap: 2e10, vol: .0072, amp: .85 },
    { name: '중형주', L10: 3e10, cap: 2e12, vol: .0058, amp: .75 },
    { name: '대형주', L10: 3e12, cap: 2e14, vol: .0043, amp: .5 },
  ];
  const GRADES = [[0, '개미', '시장에 거의 영향이 없음'], [1e7, '슈퍼개미', '소형주가 조금 움직임'], [1e8, '큰손', '거래량이 달라짐'], [1e9, '고래', '가격이 크게 움직임'], [1e10, '세력', '다른 투자자가 따라 삼'], [1e11, '기관급 투자자', '시장 전체가 반응'], [1e12, '금융재벌', '기업 인수 가능']];
  const grade = eq => { let g = 0; GRADES.forEach((x, i) => { if (eq >= x[0]) g = i; }); return g; };

  const SRC = { dart: ['공식 공시', 1], press: ['주요 언론', .85], report: ['증권사 리포트', .7], board: ['익명 커뮤니티', .4], chat: ['지인 찌라시', .2] };

  // [분류 이름, 설명, 방향(1 호재, -1 악재, 0 모름)]
  const KIND = {
    rate: ['금리 인하', '시장 전체 상승 확률 증가', 1], war: ['전쟁 발발', '시장 전체 변동성 확대', 0],
    fraud: ['횡령 사건', '해당 기업 급락', -1], issue: ['유상증자', '주가 하락 압력, 부채는 감소', -1],
    earn: ['실적 발표', '예상치에 따라 상승 또는 하락', 0], tech: ['신기술 임박', '사실이면 급등, 허위면 반전', 1],
    merge: ['인수합병설', '사실이어도 협상이 깨질 수 있음', 1], record: ['최대 실적', '이미 올랐다면 선반영일 수 있음', 1],
    ceo: ['긴급 회견', '호재일 수도 악재일 수도 있음', 0], fire: ['공장 화재', '피해 규모에 따라 반등 가능', -1],
    gov: ['정부 지원', '해당 산업에 속한 기업만 수혜', 1], bad: ['악재 의혹', '사실이면 급락, 허위면 반등', -1],
    good: ['결과 확인', '추가 상승 압력', 1], fail: ['결과 확인', '하락 압력', -1], ipo: ['신규 상장', '새 종목이 거래됩니다', 0],
  };
  // 히든 이벤트. 무작위가 아니라 시장 안에 쌓인 조건으로 터진다(블랙스완만 예외).
  const HIDDEN = {
    deadcat: ['데드캣 바운스', '급락 뒤 일시적 반등일 수 있음', 0, '고점 대비 40% 이상 급락'],
    squeeze: ['숏스퀴즈', '공매도 강제 매수로 급등', 1, '공매도가 몰린 종목에 호재'],
    monday: ['블랙 먼데이', '시장 전체 폭락', -1, '공포지수 90 이상'],
    swan: ['블랙스완', '기존 시장 흐름 붕괴', 0, '아주 낮은 확률로 언제든'],
    ten: ['텐배거', '장기적으로 크게 성장할 가능성', 1, '낮은 부채에 진짜 호재가 거듭될 때'],
    whale: ['고래의 등장', '대형 주문으로 급격한 변화', 0, '유동성이 낮은 종목에 대형 주문'],
    fakenews: ['가짜뉴스', '급등분 반납', -1, '과열된 종목에 허위 루머'],
    crisis: ['금융위기', '부채가 많은 기업의 연쇄 위기', -1, '여러 기업에 부채가 쌓였을 때'],
    meme: ['밈주식 열풍', '기업 가치와 무관한 급등락', 0, '커뮤니티 관심도 100'],
    halt: ['거래정지', '잠시 매매할 수 없음', 0, '짧은 시간에 지나친 급등락'],
    delist: ['상장폐지', '투자금 대부분 손실', -1, '감당 못 할 부채와 악재'],
    fight: ['적대적 인수합병', '경영권 분쟁으로 주가 요동', 1, '한 기업의 지분 20% 이상 확보'],
  };
  const label = k => KIND[k] || HIDDEN[k];

  // 세력 시나리오: [이름, 최소초, 최대초, 최소 변화, 최대 변화, 변동성 배수, 거래량 배수]
  const PHASE = {
    acc: ['매집', 12, 20, -.01, .02, .55, 2.2], shake: ['개미 털기', 4, 6, -.13, -.08, 1.2, 2],
    rise: ['상승', 9, 14, .15, .28, 1.1, 4], heat: ['과열', 8, 11, .05, .12, 1.5, 3.6],
    dist: ['분산', 9, 13, -.02, .03, 1.1, 3.6], crash: ['폭락', 7, 10, -.48, -.26, 1.3, 3],
    fail: ['매집 실패', 6, 9, -.15, -.08, 1, 1.6],
  };

  const rnd = (a, b) => a + Math.random() * (b - a), hit = p => Math.random() < p;
  const pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const unit = p => p < 2000 ? 1 : p < 5000 ? 5 : p < 20000 ? 10 : p < 50000 ? 50 : p < 200000 ? 100 : p < 500000 ? 500 : 1000;
  const quote = p => { const u = unit(p); return Math.max(u, Math.round(p / u) * u); };

  /* 적정가(fair)는 추세가 있는 랜덤워크, 괴리(dev)는 0으로 되돌아가는 잡음.
     추세 덕분에 이동평균이, 되돌림 덕분에 RSI와 볼린저밴드가 약하게나마 의미를 가진다. */
  const PriceModel = {
    step(s, dt, volMul, drift) {
      s.mu += -s.mu * dt / 12 + .0006 * Math.sqrt(dt) * gauss();
      const vol = s.vol * volMul * Math.sqrt(dt);
      s.fair *= Math.exp((s.mu + drift) * dt + vol * .75 * gauss());
      s.dev += -s.dev * dt / 6 + vol * .7 * gauss();
      return s.fair * Math.exp(s.dev);
    },
  };

  const newAcct = n => ({ cash: START, pos: Array.from({ length: n }, () => ({ q: 0, avg: 0, m: 0 })) });
  const posValue = (p, px) => p.q >= 0 ? p.q * px : p.m + (p.avg - px) * -p.q;
  const equity = (G, a) => a.cash + a.pos.reduce((v, p, i) => v + posValue(p, G.stocks[i].px), 0) + (a.subs || []).reduce((v, s) => v + s.val, 0);

  const BOTS = [['존버왕', 'hold'], ['단타요정', 'momo'], ['뉴스헌터', 'news'], ['물타기장인', 'dip'], ['몰빵러', 'yolo'], ['차트도사', 'cross'], ['쫄보투자자', 'tiny']];

  function company(G, size, used) {
    const [name, sec, base, tech] = pick(POOL.filter(c => !used.includes(c[0]))), z = SIZE[size], p = base * rnd(.8, 1.2);
    const s = { name, sec, tech, size, vol: z.vol * rnd(.9, 1.15), mu: 0, fair: p, dev: 0, px: quote(p), open: 0, list: p, peak: p, shares: Math.round(z.cap / p), L10: z.L10 * rnd(.7, 1.5),
      debt: rnd(.2, .7), short: rnd(.03, .15), hype: rnd(10, 35), grow: 0, ten: 0, halt: 0, haltAt: -99, dead: '', cat: 0, fought: 0, op: null, candles: [], fx: [] };
    for (let i = 0; i < WARM * TPS; i++) priceStep(G, s, i);
    s.open = s.peak = s.list = s.px;
    return s;
  }

  // mode 'duel': 100만 원으로 3분 대결. mode 'life': 자산과 시장이 다음 날로 이어진다.
  function create(mode = 'duel') {
    const G = { v: 2, mode, day: 1, tick: 0, stocks: [], later: [], news: [], events: [], log: [], ops: [], nextNews: rnd(4, 6), lastNews: '', lastEv: -99, fear: rnd(20, 35), me: newAcct(4), start: START, best: START, done: false, bots: [] };
    G.me.subs = [];
    const used = [];
    for (const z of shuffle([0, 0, 1, 2])) { const s = company(G, z, used); used.push(s.name); G.stocks.push(s); }
    if (mode === 'duel') G.bots = BOTS.map(([name, style]) => ({ name, style, acct: newAcct(4), pick: Math.floor(Math.random() * 4), seen: 0 }));
    planOps(G);
    return G;
  }

  // 다음 거래일. 보유 주식, 부채, 공매도, 세력의 진행 상황이 그대로 이어진다.
  function nextDay(G) {
    const names = G.stocks.map(s => s.name);
    G.stocks.forEach((s, i) => {
      if (s.dead) { const n = company(G, s.size, names); names.push(n.name); G.stocks[i] = n; G.me.pos[i] = { q: 0, avg: 0, m: 0 }; }
      else { s.candles = s.candles.slice(-WARM); s.fx = []; s.halt = 0; s.haltAt = -99; s.open = s.px; s.debt = clamp(s.debt + rnd(-.05, .06), .05, .99); s.cat = 0; }
    });
    const income = Math.round(G.me.subs.reduce((v, x) => v + x.val * .01, 0));
    G.me.cash += income;
    Object.assign(G, { day: G.day + 1, tick: 0, later: [], news: [], events: [], log: [], ops: [], nextNews: rnd(4, 6), lastEv: -99, fear: 25 + (G.fear - 25) * .6, done: false, income });
    G.start = equity(G, G.me);
    planOps(G);
    return G;
  }

  function planOps(G) {
    const can = shuffle([0, 1, 2, 3].filter(i => G.stocks[i].size < 2 && !G.stocks[i].op));
    G.opPlan = can.slice(0, hit(.55) ? 2 : 1).map((i, k) => ({ i, t: k ? rnd(55, 90) : rnd(3, 30) }));
  }

  /* ---------- 세력 ---------- */
  function setPhase(G, i, ph) {
    const s = G.stocks[i], P = PHASE[ph], op = s.op, soft = ph === 'crash' && hit(.2);
    op.ph = ph; op.dur = op.left = rnd(P[1], P[2]); op.amt = rnd(P[3], P[4]) * (soft ? .35 : 1) * (s.size ? .8 : 1);
    op.news = ph === 'heat' ? [op.left - 1.5, op.left - 6] : [];
    G.ops.push({ i, ph, t: G.tick / TPS });
  }
  function opTick(G, i, dt) {
    const s = G.stocks[i], op = s.op;
    if ((op.left -= dt) > 0) {
      if (op.news.length && op.left <= op.news[0]) { op.news.shift(); soft(G, i, pick(['tech', 'merge', 'record']), pick(['board', 'chat', 'report'])); }
      return;
    }
    const go = ph => setPhase(G, i, ph);
    if (op.ph === 'acc') go(hit(.25) ? 'fail' : hit(.7) ? 'shake' : 'rise');
    else if (op.ph === 'shake') go('rise');
    else if (op.ph === 'rise') { if (!op.ext && hit(.3)) { op.ext = 1; go('rise'); op.amt *= .55; } else go('heat'); }
    else if (op.ph === 'heat') go('dist');
    else if (op.ph === 'dist') { if (!op.re && hit(.2)) { op.re = 1; go('heat'); } else go('crash'); }
    else s.op = null;
  }

  /* ---------- 가격 ---------- */
  const push = (s, amt, dur, o = {}) => s.fx.push(Object.assign({ w: .5, d: dur, e: 0, a: amt * SIZE[s.size].amp, vm: 1, q: 1.8 }, o));
  function priceStep(G, s, tick) {
    const dt = 1 / TPS, old = s.px, frozen = s.dead || s.halt > 0;
    let vm = 1, drift = s.ten ? .0016 : 0, turn = 1;
    if (frozen) s.halt = Math.max(0, s.halt - dt);
    else {
      for (const f of s.fx) {
        if (f.w > 0) { f.w -= dt; continue; }
        drift += f.a / f.d * (1.4 - .8 * f.e / f.d); vm *= f.vm; turn += f.q; f.e += dt;
      }
      s.fx = s.fx.filter(f => f.e < f.d - 1e-9);
      if (s.op) { const P = PHASE[s.op.ph]; drift += s.op.amt / s.op.dur; vm *= P[5]; turn *= P[6]; }
      s.px = quote(PriceModel.step(s, dt, vm, drift));
    }
    if (tick % TPS === 0) s.candles.push({ o: old, h: old, l: old, c: old, v: 0 });
    mark(s);
    if (!frozen) s.candles[s.candles.length - 1].v += Math.round(s.L10 * .02 / s.px / TPS * rnd(.4, 1.6) * turn * (1 + Math.abs(s.px / old - 1) * 100));
  }
  function mark(s) { const c = s.candles[s.candles.length - 1]; c.h = Math.max(c.h, s.px); c.l = Math.min(c.l, s.px); c.c = s.px; }
  const past = (s, n) => { const c = s.candles; return s.px / c[Math.max(0, c.length - 1 - n)].c - 1; };

  /* ---------- 뉴스 ---------- */
  function say(G, n) {
    const x = Object.assign({ id: G.news.length, t: G.tick / TPS, at: G.stocks[0].candles.length, i: -1, dir: label(n.kind)[2] }, n);
    G.news.push(x);
    if (HIDDEN[n.kind]) { x.ev = 1; G.lastEv = x.t; G.events.push({ kind: n.kind, i: x.i, t: x.t }); }
    return x;
  }
  const later = (G, wait, f) => G.later.push(Object.assign({ t: G.tick / TPS + wait }, f));

  // 진위가 갈리는 뉴스: 출처 신뢰도만큼의 확률로 사실이다.
  function soft(G, i, kind, src) {
    const s = G.stocks[i], ok = hit(SRC[src][1]);
    const text = { tech: `${s.name}, ${s.tech} 개발 성공 임박`, merge: `${s.name}, 대기업과 인수합병 추진`, record: `${s.name}, 역대 최대 실적 달성`, bad: `${s.name}, 분식회계 의혹 제기` }[kind];
    say(G, { kind, i, src, text, truth: ok });
    s.hype = Math.min(100, s.hype + (src === 'board' || src === 'chat' ? 16 : 8));
    const hot = past(s, 40) > .17;
    if (!ok) {
      const a = kind === 'bad' ? -rnd(.06, .11) : rnd(.07, .13); push(s, a, 2.6);
      later(G, rnd(6, 9), { do: 'false', i, a, hot, src });
    } else if (kind === 'record') { push(s, hot ? -rnd(.06, .12) : rnd(.07, .15), 6); s.debt -= .08; s.grow += .7; later(G, 7, { do: 'record', i, hot }); }
    else if (kind === 'bad') { push(s, -rnd(.14, .24), 6); s.debt += .12; G.fear += 5; later(G, 7, { do: 'true', i, kind }); }
    else if (kind === 'merge') { push(s, rnd(.08, .14), 5); later(G, rnd(7, 10), { do: hit(.3) ? 'broken' : 'true', i, kind }); }
    else { push(s, hit(.88) ? rnd(.12, .22) : -.04, 6); s.grow += 1; s.debt -= .04; later(G, 7, { do: 'true', i, kind }); }
    if (ok && kind !== 'bad' && !(kind === 'record' && hot)) squeeze(G, i);
  }

  function hard(G, kind) {
    const free = [0, 1, 2, 3].filter(i => live(G.stocks[i]) && !G.later.some(l => l.i === i) && G.stocks[i].fx.length < 2);
    const i = pick(free.length ? free : [0, 1, 2, 3].filter(i => live(G.stocks[i]))), s = G.stocks[i];
    if (s === undefined) return;
    if (kind === 'rate') { say(G, { kind, src: 'dart', text: pick(['중앙은행, 기준금리 0.5%p 전격 인하', '깜짝 금리 인하, 시중에 돈 풀린다']) }); G.fear -= 12; G.stocks.forEach(x => { push(x, .07, 16); x.debt -= .03; }); }
    else if (kind === 'war') { say(G, { kind, src: 'press', text: pick(['국경 지대 무력 충돌, 전쟁 발발', '전쟁 발발 소식에 시장 대혼란']) }); G.fear += 16; G.stocks.forEach(x => push(x, -.04, 16, { vm: 2.2 })); }
    else if (kind === 'fraud') { say(G, { kind, i, src: 'dart', text: pick([`${s.name} 재무팀장, 회삿돈 들고 잠적`, `${s.name} 대규모 횡령 적발`]) }); push(s, -rnd(.16, .30), 5); s.debt += .16; s.short += .08; G.fear += 6; }
    else if (kind === 'issue') { say(G, { kind, i, src: 'dart', text: `${s.name}, 대규모 유상증자 결정` }); push(s, -rnd(.10, .18), 13); s.debt -= .2; }
    else if (kind === 'earn') { const e = Math.round(rnd(8, 60)) * 100; say(G, { kind, i, src: 'dart', wait: 1, text: `${s.name} 5초 뒤 실적 발표, 예상 ${e.toLocaleString('ko-KR')}억` }); later(G, 5, { do: 'earn', i, e }); }
    else if (kind === 'ceo') { say(G, { kind, i, src: 'press', wait: 1, text: `${s.name} CEO, 5초 뒤 긴급 기자회견` }); later(G, 5, { do: 'ceo', i }); }
    else if (kind === 'fire') { say(G, { kind, i, src: 'press', text: `${s.name} 공장에 큰불, 피해 조사 중` }); push(s, -rnd(.08, .13), 4); later(G, rnd(7, 9), { do: 'fire', i }); }
    else if (kind === 'gov') {
      const g = pick(Object.keys(GROUP).filter(k => G.stocks.some(x => live(x) && GROUP[k].includes(x.sec)))) || '기술';
      say(G, { kind, src: 'dart', text: `정부, ${g} 산업에 10조 원 지원 발표`, group: g });
      G.stocks.forEach((x, j) => { if (GROUP[g].includes(x.sec)) { push(x, rnd(.10, .18), 8); x.grow += .6; x.debt -= .05; squeeze(G, j); } else push(x, -.02, 6); });
    }
  }

  function follow(G, l) {
    const s = G.stocks[l.i]; if (!live(s)) return;
    if (l.do === 'earn') {
      const u = (hit(.5) ? -1 : 1) * rnd(.25, 1), got = Math.round(l.e * (1 + u * .45) / 10) * 10;
      push(s, u * .20, 5); s.debt -= u * .1; if (u > 0) { s.grow += .8; squeeze(G, l.i); }
      say(G, { kind: 'earn', i: l.i, src: 'dart', dir: Math.sign(u), text: `${s.name} 이익 ${got.toLocaleString('ko-KR')}억, 예상치 ${u > 0 ? '상회' : '하회'}` });
    } else if (l.do === 'ceo') {
      const up = hit(.5); push(s, (up ? 1 : -1) * rnd(.10, .20), 5); if (!up) s.debt += .06; else squeeze(G, l.i);
      say(G, { kind: up ? 'good' : 'fail', i: l.i, src: 'press', text: `${s.name} CEO "${up ? pick(['자사주 전량 소각', '초대형 계약 체결']) : pick(['책임지고 사퇴', '핵심 사업 철수'])}"` });
    } else if (l.do === 'fire') {
      const small = hit(.6); push(s, small ? rnd(.10, .15) : -rnd(.08, .15), 5); if (!small) s.debt += .1;
      say(G, { kind: small ? 'good' : 'fail', i: l.i, src: 'dart', text: `${s.name} 화재, ${small ? '피해 경미해 정상 가동' : '핵심 설비 전소'}` });
    } else if (l.do === 'false') {
      push(s, -l.a * 1.35, 3, { w: .3 });
      const fake = l.a > 0 && l.hot && s.hype > 55; // 과열 상태에서 퍼진 허위 루머만 히든 이벤트로 친다
      say(G, { kind: fake ? 'fakenews' : l.a > 0 ? 'fail' : 'good', i: l.i, src: 'dart', text: `${s.name} "사실무근", ${fake ? '가짜뉴스로 판명' : '보도 부인'}` });
    } else if (l.do === 'broken') { push(s, -rnd(.13, .2), 5); say(G, { kind: 'fail', i: l.i, src: 'dart', text: `${s.name}, 인수합병 협상 결렬` }); }
    else if (l.do === 'record') say(G, { kind: l.hot ? 'fail' : 'good', i: l.i, src: 'report', text: `${s.name} 실적, ${l.hot ? '주가에 이미 선반영' : '시장 기대 웃돌아'}` });
    else if (l.do === 'true') { if (l.kind !== 'bad') push(s, .04, 4); say(G, { kind: l.kind === 'bad' ? 'fail' : 'good', i: l.i, src: 'dart', text: `${s.name}, ${l.kind === 'bad' ? '회계 부정 사실로 확인' : '보도 내용 사실로 확인'}` }); }
    else if (l.do === 'drop') push(s, l.a, l.d, { vm: 1.5 });
    else if (l.do === 'judge') { if (hit(.45) || s.debt > .97) delist(G, l.i); else { s.debt -= .25; s.halt = 0; push(s, .15, 5, { vm: 1.6 }); say(G, { kind: 'good', i: l.i, src: 'dart', text: `${s.name}, 상장 유지 결정` }); } }
    else if (l.do === 'defend') { s.debt -= .15; push(s, -rnd(.12, .2), 8); say(G, { kind: 'fail', i: l.i, src: 'dart', text: `${s.name}, 경영권 방어용 신주 발행` }); }
  }

  /* ---------- 히든 이벤트 ---------- */
  const live = s => s && !s.dead;
  function squeeze(G, i) {
    const s = G.stocks[i]; if (s.short < .3) return;
    push(s, rnd(.22, .38), 5, { w: 1.5, vm: 1.4, q: 6 }); s.short = .04;
    say(G, { kind: 'squeeze', i, text: `${s.name}, 공매도 세력 강제 매수 시작` });
  }
  function halt(G, i, sec, text) { const s = G.stocks[i]; s.halt = sec; s.haltAt = G.tick / TPS; say(G, { kind: 'halt', i, text }); }
  function delist(G, i) {
    const s = G.stocks[i]; s.dead = '상폐'; s.op = null; s.fx = []; s.fair = s.px = quote(s.px * .05); s.dev = 0; mark(s);
    say(G, { kind: 'delist', i, text: `${s.name} 상장폐지, 주가 95% 하락` }); G.fear += 10;
    for (const a of [G.me, ...G.bots.map(b => b.acct)]) { const p = a.pos[i]; if (a === G.me && p.q) G.closed = { pnl: (s.px - p.avg) * p.q, i }; a.cash += posValue(p, s.px); a.pos[i] = { q: 0, avg: 0, m: 0 }; }
  }

  // 1초마다: 조건을 쌓고, 넘치면 터뜨린다.
  function pulse(G) {
    const t = G.tick / TPS, on = G.stocks.filter(live); if (!on.length) return;
    let avg = 0;
    for (const s of on) {
      const r = past(s, 1); avg += r / on.length;
      s.peak = Math.max(s.peak * .9985, s.px);
      s.hype = clamp(s.hype + Math.min(2.5, Math.abs(r) * 45) - .5, 0, 100);
      s.short = clamp(s.short + (r < 0 ? -r * .5 : -r * .24) + (.1 - s.short) * .012, 0, .6);
      s.debt = clamp(s.debt + (r < 0 ? -r * .06 : -r * .03), .03, 1);
    }
    G.fear = clamp(G.fear - avg * 260 + (28 - G.fear) * .018, 0, 100);
    if (t < 8 || t > LIMIT - 8) return;

    // 급등락 거래정지, 상장폐지 심사는 다른 이벤트를 기다리지 않는다.
    G.stocks.forEach((s, i) => {
      if (!live(s) || s.halt) return;
      if (Math.abs(past(s, 8)) > .42 && t - s.haltAt > 60) halt(G, i, 6, `${s.name}, 이상 급등락으로 매매 정지`);
      else if ((s.debt > .93 || s.px < s.list * .08) && t - s.haltAt > 60 && t < LIMIT - 20) { halt(G, i, 7, `${s.name}, 상장폐지 심사 돌입`); later(G, 6.4, { do: 'judge', i }); }
      if (!s.ten && s.grow >= 3.2 && s.debt < .4) { s.ten = 1; push(s, .12, 8); say(G, { kind: 'ten', i, text: `${s.name}, 조용히 체질이 바뀌고 있다` }); }
    });
    if (t - G.lastEv < 14) return;

    if (G.fear >= 90) { say(G, { kind: 'monday', text: '공포가 공포를 부른다, 전 종목 투매' }); on.forEach(s => { push(s, -rnd(.22, .36), 10, { vm: 1.6, q: 5 }); }); G.fear = 55; return; }
    if (hit(.00012)) { say(G, { kind: 'swan', text: '아무도 예상 못 한 사태, 시장 질서 붕괴' }); on.forEach(s => { s.op = null; s.fx = []; push(s, hit(.75) ? -rnd(.2, .5) : rnd(.1, .3), 9, { vm: 2.6, q: 6 }); }); G.fear += 25; return; }
    const debt = on.filter(s => s.debt > .72);
    if (debt.length >= 2 && !G.events.some(e => e.kind === 'crisis')) { say(G, { kind: 'crisis', text: `부채 폭탄 터졌다, ${debt.map(s => s.name).join(', ')} 위기` }); on.forEach(s => push(s, debt.includes(s) ? -rnd(.25, .4) : -.07, 9, { vm: 1.4, q: 4 })); debt.forEach(s => s.debt += .1); G.fear += 20; return; }
    for (let i = 0; i < 4; i++) {
      const s = G.stocks[i]; if (!live(s) || s.halt) continue;
      if (s.px < s.peak * .6 && !s.cat) { s.cat = 1; if (hit(.75)) { const up = rnd(.13, .22), last = hit(.7); push(s, up, 5, { q: 3 }); if (last) later(G, 6.5, { do: 'drop', i, a: -up * 1.3, d: 6 }); say(G, { kind: 'deadcat', i, text: `${s.name}, 폭락 뒤 갑작스러운 반등` }); return; } }
      if (s.hype >= 99.5) { const up = rnd(.28, .45); push(s, up, 8, { vm: 2, q: 7 }); later(G, 9, { do: 'drop', i, a: -up * rnd(.7, 1.2), d: 9 }); s.hype = 25; say(G, { kind: 'meme', i, text: `"${s.name} 가즈아" 커뮤니티 도배` }); return; }
      if (s.size === 0 && !s.op && !s.fx.length && hit(.0022)) { const a = (hit(.6) ? 1 : -1) * rnd(.09, .16); push(s, a, 2, { q: 14 }); say(G, { kind: 'whale', i, dir: Math.sign(a), text: `${s.name}, 정체불명의 대량 ${a > 0 ? '매수' : '매도'} 포착` }); return; }
      if (past(s, 40) > .22 && !G.later.some(l => l.i === i) && hit(.02)) { soft(G, i, pick(['tech', 'merge']), pick(['board', 'chat'])); return; }
    }
  }

  /* ---------- 주문과 가격 충격 ---------- */
  // 충격은 등급과 상관없이 주문 금액과 유동성으로만 정해진다.
  const impact = (s, won) => Math.min(.3, .1 * Math.pow(won / s.L10, .7));
  function shock(G, i, imp, n) { // 절반은 남고 절반은 서서히 되돌아온다
    const s = G.stocks[i]; s.fair *= Math.exp(imp / 2); s.dev += imp / 2; s.px = quote(s.fair * Math.exp(s.dev)); mark(s); s.candles[s.candles.length - 1].v += n;
    const a = Math.abs(imp), g = grade(equity(G, G.me));
    if (g >= 4 && a > .015) { push(s, imp * .6, 4, { w: 1 }); later(G, 7, { do: 'drop', i, a: -imp * .5, d: 6 }); } // 추종 매매와 되돌림
    if (g >= 5 && a > .015) G.stocks.forEach((x, j) => { if (j !== i && live(x)) push(x, imp * .2, 5); });
    if (a > .04 && s.size < 2 && G.tick / TPS - G.lastEv > 9) say(G, { kind: 'whale', i, dir: Math.sign(imp), mine: 1, text: `${s.name}에 대량 ${imp > 0 ? '매수' : '매도'}, 시장이 술렁인다` });
    if (s.op) { // 세력도 내 주문을 본다
      s.op.me = (s.op.me || 0) + imp;
      if (s.op.me > .07 && (s.op.ph === 'acc' || s.op.ph === 'rise')) { s.op.me = 0; setPhase(G, i, 'dist'); }
      else if (s.op.me < -.07 && (s.op.ph === 'acc' || s.op.ph === 'shake')) { s.op.me = 0; setPhase(G, i, 'fail'); }
    }
  }
  const own = (G, i) => Math.max(0, G.me.pos[i].q) / G.stocks[i].shares;

  // side: 'buy' | 'sell'. 공매도 포지션은 q가 음수이고, m은 묶인 증거금이다.
  function order(G, a, i, side, frac, canShort) {
    const s = G.stocks[i], p = a.pos[i], me = a === G.me, sg = side === 'buy' ? 1 : -1;
    if (s.dead) return { err: s.dead === '상폐' ? '상장폐지된 종목이에요' : '이미 인수한 기업이에요' };
    if (s.halt > 0) return { err: '거래정지 중이에요' };
    const closing = side === 'buy' ? p.q < 0 : p.q > 0;
    if (!closing && side === 'sell' && !canShort) return { err: '팔 주식이 없어요' };
    let n = closing ? Math.max(1, Math.round(Math.abs(p.q) * frac)) : 0;
    const imp = me ? impact(s, closing ? n * s.px : a.cash * frac) : 0, px = s.px * (1 + sg * imp / 2);
    if (!closing) {
      n = Math.floor(a.cash * frac / (px * (1 + FEE)));
      const room = Math.floor(s.shares * (side === 'buy' ? .8 : .2)) - Math.abs(p.q);
      if (n < 1) return { err: side === 'sell' ? '증거금이 부족해요' : a.cash < px ? '현금이 부족해요' : '비중을 올려야 1주를 살 수 있어요' };
      if (room < 1) return { err: '시장에 남은 물량이 없어요' };
      n = Math.min(n, room);
    }
    const fee = px * n * FEE; let out;
    if (side === 'buy' && closing) {
      const m = p.m * n / -p.q, pnl = (p.avg - px) * n - fee;
      a.cash += m + pnl; p.m -= m; p.q += n; if (!p.q) p.avg = p.m = 0; out = { type: 'cover', pnl };
    } else if (side === 'buy') { p.avg = (p.avg * p.q + px * n) / (p.q + n); p.q += n; a.cash -= px * n + fee; out = { type: 'buy' }; }
    else if (closing) { a.cash += px * n - fee; const pnl = (px - p.avg) * n - fee; p.q -= n; if (!p.q) p.avg = 0; out = { type: 'sell', pnl }; }
    else { p.avg = (p.avg * -p.q + px * n) / (-p.q + n); p.q -= n; p.m += px * n; a.cash -= px * n + fee; out = { type: 'short' }; }
    if (me) {
      if (imp > .0005) shock(G, i, sg * impact(s, n * s.px), n);
      if (own(G, i) >= .2 && !s.fought) {
        s.fought = 1; push(s, rnd(.2, .32), 8, { vm: 1.5, q: 5 }); if (hit(.4)) later(G, 11, { do: 'defend', i });
        say(G, { kind: 'fight', i, text: `${s.name} 지분 ${Math.round(own(G, i) * 100)}% 확보, 경영권 분쟁 시작` });
      }
    }
    return Object.assign(out, { n, px, imp });
  }

  const canTake = (G, i) => live(G.stocks[i]) && !G.stocks[i].halt && own(G, i) >= .5 && grade(equity(G, G.me)) >= 6;
  function takeover(G, i) { // 자회사는 자산에 포함되고 매일 가치의 1%를 벌어 온다
    if (!canTake(G, i)) return false;
    const s = G.stocks[i], p = G.me.pos[i], val = Math.round(posValue(p, s.px));
    G.me.subs.push({ name: s.name, val }); G.me.pos[i] = { q: 0, avg: 0, m: 0 }; s.dead = '인수'; s.op = null; s.fx = [];
    say(G, { kind: 'good', i, text: `${s.name} 인수 완료, 내 자회사로 편입` });
    return true;
  }

  function runBot(G, b, sec) {
    const a = b.acct, trade = (i, side, f) => order(G, a, i, side, f, false), held = a.pos.findIndex(p => p.q > 0);
    const chg = (i, n) => live(G.stocks[i]) ? past(G.stocks[i], n) : 0;
    const best = f => [0, 1, 2, 3].reduce((x, y) => f(y) > f(x) ? y : x);
    if (b.style === 'hold') { if (sec === 3 || sec === 6) trade((b.pick + sec) % 4, 'buy', sec === 3 ? .5 : 1); }
    else if (b.style === 'tiny') { if (sec % 20 === 5) held < 0 ? trade(b.pick, 'buy', .25) : trade(held, 'sell', 1); }
    else if (b.style === 'yolo') { if (sec % 35 === 4) { if (held >= 0) trade(held, 'sell', 1); trade(Math.floor(Math.random() * 4), 'buy', 1); } }
    else if (b.style === 'momo') {
      if (held >= 0) { if (chg(held, 4) < -.006) trade(held, 'sell', 1); }
      else if (sec % 3 === 0) { const i = best(j => chg(j, 6)); if (chg(i, 6) > .035) trade(i, 'buy', .6); }
    } else if (b.style === 'dip') {
      if (held >= 0) { if (G.stocks[held].px > a.pos[held].avg * 1.03) trade(held, 'sell', 1); else if (sec % 25 === 0) trade(held, 'buy', .5); }
      else if (sec % 4 === 0) { const i = best(j => -chg(j, 10)); if (chg(i, 10) < -.04) trade(i, 'buy', .4); }
    } else if (b.style === 'cross') {
      if (sec % 2) return;
      const up = i => { const c = G.stocks[i].candles; return live(G.stocks[i]) ? sma(c, 5, c.length - 1) / sma(c, 20, c.length - 1) - 1 : -1; };
      if (held >= 0) { if (up(held) < 0) trade(held, 'sell', 1); } else { const i = best(up); if (up(i) > .012) trade(i, 'buy', .7); }
    } else if (b.style === 'news') {
      const n = G.news[b.seen];
      if (n && G.tick / TPS - n.t >= 2) {
        b.seen++;
        if (n.dir < 0 && n.i >= 0 && a.pos[n.i].q > 0) trade(n.i, 'sell', 1);
        if (n.dir > 0) { const i = n.i < 0 ? b.pick : n.i; if (held >= 0 && held !== i) trade(held, 'sell', 1); trade(i, 'buy', .6); }
      } else if (held >= 0 && sec % 11 === 0) trade(held, 'sell', 1);
    }
  }

  const DECK = ['rate', 'war', 'fraud', 'issue', 'earn', 'earn', 'ceo', 'fire', 'gov', 'tech', 'tech', 'merge', 'record', 'bad', 'tech', 'merge', 'bad'];
  // 0.2초 진행. 이번 틱에 새로 나온 뉴스 배열을 돌려준다.
  function step(G) {
    if (G.done) return [];
    const t = G.tick / TPS, before = G.news.length;
    G.closed = null; G.margin = null;
    const due = G.later.filter(l => l.t <= t); G.later = G.later.filter(l => l.t > t); due.forEach(l => follow(G, l));
    G.opPlan = G.opPlan.filter(o => { if (o.t > t) return true; if (live(G.stocks[o.i]) && !G.stocks[o.i].op) { G.stocks[o.i].op = {}; setPhase(G, o.i, 'acc'); } return false; });
    if (t >= G.nextNews && t < LIMIT - 10) {
      if (t - (G.news.length ? G.news[G.news.length - 1].t : -9) < 2.5) G.nextNews = t + 1.5;
      else {
        G.nextNews = t + rnd(11, 16); let k; do k = pick(DECK); while (k === G.lastNews); G.lastNews = k;
        if (['tech', 'merge', 'record', 'bad'].includes(k)) { const f = [0, 1, 2, 3].filter(i => live(G.stocks[i]) && !G.later.some(l => l.i === i)); if (f.length) soft(G, pick(f), k, pick(['dart', 'press', 'press', 'report', 'report', 'board', 'board', 'chat', 'chat'])); }
        else hard(G, k);
      }
    }
    G.stocks.forEach((s, i) => { if (s.op && live(s) && !s.halt) opTick(G, i, 1 / TPS); });
    for (const s of G.stocks) priceStep(G, s, G.tick);
    if (G.tick % TPS === TPS - 1) { pulse(G); for (const b of G.bots) runBot(G, b, Math.floor(t)); }
    G.me.pos.forEach((p, i) => { const s = G.stocks[i]; if (p.q < 0 && !s.halt && posValue(p, s.px) <= p.m * .1) G.margin = Object.assign({ i }, order(G, G.me, i, 'buy', 1)); });
    G.tick++;
    if (G.tick >= LIMIT * TPS) { G.done = true; G.best = Math.max(G.best, equity(G, G.me)); }
    return G.news.slice(before);
  }

  function standings(G) {
    const r = G.bots.map(b => ({ name: b.name, eq: equity(G, b.acct) }));
    r.unshift({ name: '나', me: true, eq: equity(G, G.me) });
    return r.sort((a, b) => b.eq - a.eq);
  }

  function sma(c, n, k) { if (k < n - 1) return null; let v = 0; for (let j = k - n + 1; j <= k; j++) v += c[j].c; return v / n; }
  function boll(c, k, n = 20) { const m = sma(c, n, k); if (m === null) return null; let v = 0; for (let j = k - n + 1; j <= k; j++) v += (c[j].c - m) ** 2; const d = 2 * Math.sqrt(v / n); return { m, up: m + d, lo: m - d }; }
  function rsi(c, k, n = 14) { if (k < n) return null; let u = 0, d = 0; for (let j = k - n + 1; j <= k; j++) { const x = c[j].c - c[j - 1].c; x > 0 ? u += x : d -= x; } return u + d ? 100 * u / (u + d) : 50; }

  /* 가상 AI 분석가: 화면에 공개된 정보만 쓴다. 세력 단계나 뉴스의 실제 진위는 보지 않으므로 틀릴 수 있다. */
  function analyst(G, i) {
    const s = G.stocks[i], c = s.candles, k = c.length - 1, t = G.tick / TPS;
    if (s.dead) return { up: 50, why: '거래할 수 없는 종목' };
    if (s.halt > 0) return { up: 50, why: '거래정지 중, 재개 후 변동 주의' };
    const ma = sma(c, 5, k) / sma(c, 20, k) - 1, r = rsi(c, k), b = boll(c, k);
    let vN = 0, vO = 0; for (let j = k - 5; j < k; j++) vN += c[j].v; for (let j = k - 25; j < k - 5; j++) vO += c[j].v / 4;
    const busy = vN / (vO || 1), flat = Math.abs(past(s, 10)) < .025, high = s.px > (sma(c, 40, k) || s.px) * 1.12;
    let score = clamp(ma * 4, -.12, .12), why = ma > 0 ? '단기 추세가 위쪽' : '단기 추세가 아래쪽';
    if (r > 78) { score -= .06; why = 'RSI 과열 구간'; } else if (r < 22) { score += .05; why = 'RSI 침체 구간'; }
    if (s.px > b.up) { score -= .04; why = '볼린저 상단 돌파, 되돌림 주의'; } else if (s.px < b.lo) { score += .03; why = '볼린저 하단 이탈, 반등 여지'; }
    if (busy > 1.6 && flat) { score = high ? -.18 : .1; why = high ? '고점 횡보에 거래량 증가, 분산 의심' : '횡보 중 거래량 증가, 매집 의심'; }
    if (s.short > .28) { why = '공매도 과다, 호재 시 급등 가능'; score += .05; }
    if (s.debt > .85) { why = '부채 과다, 상장폐지 위험'; score -= .1; }
    for (const n of G.news) {
      if (n.i !== i && n.i !== -1) continue;
      const age = t - n.t, lim = { rate: 15, war: 15, issue: 12, gov: 7, monday: 9 }[n.kind] || 5; if (age > lim) continue;
      if (n.wait) { score = 0; why = '발표 대기, 결과는 반반'; continue; }
      if (n.kind === 'gov' && !GROUP[n.group].includes(s.sec)) { score = -.05; why = '지원 대상 산업이 아님'; continue; }
      const cred = n.src ? SRC[n.src][1] : .8; score = n.dir * (cred - .3) * .55; why = n.src ? `${label(n.kind)[0]}, ${SRC[n.src][0]} 신뢰도 ${cred * 100}%` : label(n.kind)[1];
    }
    return { up: Math.round(50 + clamp(score, -.42, .42) * 100), why };
  }

  // 레벨: L에서 다음 레벨까지 40 + 10L 경험치
  const need = L => 40 + 10 * L;
  function level(xp) { let L = 1; while (xp >= need(L)) xp -= need(L++); return { L, xp, need: need(L) }; }

  return { TPS, LIMIT, START, FEE, KIND, HIDDEN, SRC, SIZE, GRADES, PHASE, label, grade, create, nextDay, step, order, impact, own, canTake, takeover, equity, posValue, standings, sma, boll, rsi, analyst, level };
})();
if (typeof module !== 'undefined') module.exports = Engine;
