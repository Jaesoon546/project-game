/* 3분 개미: 시장 엔진. 화면과 분리되어 있고, 상태 G는 전부 순수 JSON이다.
   가격 모델을 바꾸려면(ARIMA, GARCH 등) PriceModel만 교체하면 된다. */
const Engine = (() => {
  const TPS = 5, LIMIT = 180, WARM = 60, START = 1000000, FEE = 0.0005;

  const POOL = [
    ['개구리전자', '반도체', 48000, .0062, '3배 빠른 차세대 메모리'],
    ['번개배터리', '2차전지', 31000, .0080, '1분 완충 배터리'],
    ['호랑이제약', '바이오', 17500, .0092, '탈모 완치 신약 후보'],
    ['달토끼항공', '우주항공', 22400, .0085, '재사용 로켓 엔진'],
    ['고래해운', '해운', 9200, .0070, '무인 화물선'],
    ['까치엔터', '엔터', 14300, .0084, 'AI 콘서트 플랫폼'],
    ['꿀벌식품', '식품', 6400, .0055, '10년 가는 도시락'],
    ['여우게임즈', '게임', 27500, .0088, '뇌파 조작 게임기'],
    ['거북은행', '금융', 11200, .0050, '1초 해외송금망'],
    ['수달조선', '조선', 36500, .0068, '수소 추진 선박'],
    ['부엉이AI', '인공지능', 62000, .0090, '초저전력 AI 칩'],
    ['두더지건설', '건설', 4300, .0066, '하루 완공 모듈주택'],
  ];

  // 화면에 보이는 뉴스 분류와 설명. 'rumor'는 진위가 가려진 채로 나온다.
  const KIND = {
    rate: ['금리 인하', '시장 전체 상승 확률 증가'],
    war: ['전쟁 발발', '시장 전체 변동성 확대'],
    fraud: ['횡령 사건', '해당 기업 급락'],
    tech: ['신기술 개발', '해당 기업 급등 가능성'],
    earn: ['실적 발표', '예상치에 따라 상승 또는 하락'],
    issue: ['유상증자', '주가 하락 압력'],
    rumor: ['미확인 보도', '급등 후 반전할 수 있음'],
    fake: ['허위 판명', '급등분 반납'],
    real: ['사실 확인', '추가 상승'],
  };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const unit = p => p < 2000 ? 1 : p < 5000 ? 5 : p < 20000 ? 10 : p < 50000 ? 50 : p < 200000 ? 100 : 500;
  const quote = p => { const u = unit(p); return Math.max(u, Math.round(p / u) * u); };

  /* 적정가(fair)는 추세가 있는 랜덤워크, 괴리(dev)는 0으로 되돌아가는 잡음.
     추세 덕분에 이동평균이, 되돌림 덕분에 RSI와 볼린저밴드가 약하게나마 의미를 가진다. */
  const PriceModel = {
    step(s, dt, volMul, drift) {
      s.mu += -s.mu * dt / 12 + .0007 * Math.sqrt(dt) * gauss();
      const vol = s.vol * volMul * Math.sqrt(dt);
      s.fair *= Math.exp((s.mu + drift) * dt + vol * .75 * gauss());
      s.dev += -s.dev * dt / 6 + vol * .7 * gauss();
      return s.fair * Math.exp(s.dev);
    },
  };

  const newAcct = n => ({ cash: START, pos: Array.from({ length: n }, () => ({ q: 0, avg: 0, m: 0 })) });
  const posValue = (p, px) => p.q >= 0 ? p.q * px : p.m + (p.avg - px) * -p.q;
  const equity = (G, a) => a.cash + a.pos.reduce((v, p, i) => v + posValue(p, G.stocks[i].px), 0);

  const BOTS = [['존버왕', 'hold'], ['단타요정', 'momo'], ['뉴스헌터', 'news'], ['물타기장인', 'dip'], ['몰빵러', 'yolo'], ['차트도사', 'cross'], ['쫄보투자자', 'tiny']];

  function create() {
    const stocks = shuffle(POOL.slice()).slice(0, 4).map(([name, sec, base, vol, tech]) => {
      const p = base * rnd(.8, 1.2);
      return { name, sec, vol, tech, mu: 0, fair: p, dev: 0, px: quote(p), open: 0, vbase: rnd(3000, 12000), candles: [], fx: [] };
    });
    // 일곱 가지 이벤트가 한 판에 최소 한 번씩 나온다.
    const bag = shuffle(['rate', 'war', 'fraud', 'tech', 'earn', 'issue', 'rumor']);
    let t = rnd(5, 7);
    const plan = [];
    while (t < LIMIT - 12) {
      if (!bag.length) bag.push(...shuffle(['tech', 'earn', 'rumor', 'fraud', 'rate', 'war', 'issue', 'tech', 'rumor']));
      if (plan.length && bag[bag.length - 1] === plan[plan.length - 1].kind) bag.unshift(bag.pop());
      plan.push({ t, kind: bag.pop() || 'earn' });
      t += rnd(9, 13);
    }
    const G = { tick: 0, stocks, plan, later: [], news: [], market: [], me: newAcct(4), log: [], done: false,
      bots: BOTS.map(([name, style]) => ({ name, style, acct: newAcct(4), pick: Math.floor(Math.random() * 4), seen: 0 })) };
    for (let i = 0; i < WARM * TPS; i++) stepPrices(G, i, -1);
    for (const s of stocks) s.open = s.px;
    return G;
  }

  function stepPrices(G, tick, t) {
    const dt = 1 / TPS;
    let volMul = 1, mktDrift = 0;
    for (const e of G.market) if (t >= e.t0 && t < e.t0 + e.dur) { volMul *= e.vol; mktDrift += e.drift; }
    for (const s of G.stocks) {
      let drift = mktDrift, busy = volMul;
      for (const f of s.fx) if (t >= f.t0 && t < f.t0 + f.dur) {
        drift += f.amt / f.dur * (1.4 - .8 * (t - f.t0) / f.dur);
        busy += .9;
      }
      const old = s.px;
      s.px = quote(PriceModel.step(s, dt, volMul, drift));
      if (tick % TPS === 0) s.candles.push({ o: old, h: Math.max(old, s.px), l: Math.min(old, s.px), c: s.px, v: 0 });
      const c = s.candles[s.candles.length - 1];
      c.h = Math.max(c.h, s.px); c.l = Math.min(c.l, s.px); c.c = s.px;
      c.v += Math.round(s.vbase / TPS * rnd(.4, 1.6) * busy * (1 + Math.abs(s.px / old - 1) * 150));
    }
  }

  function publish(G, n) { G.news.push(Object.assign({ id: G.news.length, t: G.tick / TPS, at: G.stocks[0].candles.length }, n)); }

  function fire(G, kind, t) {
    // 다른 사건이 진행 중인 종목은 피한다.
    const free = G.stocks.map((s, i) => i).filter(i => !G.stocks[i].fx.some(f => f.t0 + f.dur > t - 2) && !G.later.some(l => l.i === i));
    const i = pick(free.length ? free : [0, 1, 2, 3]), s = G.stocks[i], hit = (amt, dur, wait = .6) => s.fx.push({ t0: t + wait, dur, amt });
    if (kind === 'rate') {
      G.market.push({ t0: t + .6, dur: 16, vol: 1, drift: .0045 });
      publish(G, { kind, i: -1, dir: 1, text: pick(['중앙은행, 기준금리 0.5%p 전격 인하', '깜짝 금리 인하, 시중에 돈 풀린다']) });
    } else if (kind === 'war') {
      G.market.push({ t0: t + .6, dur: 18, vol: 2.4, drift: -.001 });
      publish(G, { kind, i: -1, dir: 0, text: pick(['국경 지대 무력 충돌, 전쟁 발발', '전쟁 발발 소식에 시장 대혼란']) });
    } else if (kind === 'fraud') {
      hit(-rnd(.16, .30), 5);
      publish(G, { kind, i, dir: -1, text: pick([`${s.name} 재무팀장, 회삿돈 들고 잠적`, `${s.name} 대규모 횡령 적발`]) });
    } else if (kind === 'tech') {
      const ok = Math.random() < .75;
      hit(ok ? rnd(.13, .27) : -rnd(.03, .07), ok ? 6 : 5);
      publish(G, { kind, i, dir: 1, ok, text: `${s.name}, ${s.tech} 개발 성공` });
    } else if (kind === 'issue') {
      hit(-rnd(.10, .18), 14);
      publish(G, { kind, i, dir: -1, text: `${s.name}, 대규모 유상증자 결정` });
    } else if (kind === 'earn') {
      const exp = Math.round(rnd(8, 60)) * 100;
      publish(G, { kind, i, dir: 0, wait: true, text: `${s.name} 5초 뒤 실적 발표, 예상 ${exp.toLocaleString('ko-KR')}억` });
      G.later.push({ t: t + 5, i, kind: 'earn', exp });
    } else if (kind === 'rumor') {
      const amt = rnd(.11, .20);
      hit(amt, 5);
      publish(G, { kind, i, dir: 0, text: pick([`${s.name}, 글로벌 대기업에 인수된다는 소문`, `"${s.name} 초대형 계약 임박" 익명 제보`]) });
      G.later.push({ t: t + rnd(6.5, 9), i, kind: Math.random() < .7 ? 'fake' : 'real', amt });
    }
  }

  function follow(G, l, t) {
    const s = G.stocks[l.i];
    if (l.kind === 'earn') {
      const sup = (Math.random() < .5 ? -1 : 1) * rnd(.25, 1), got = Math.round(l.exp * (1 + sup * .45) / 10) * 10;
      s.fx.push({ t0: t + .4, dur: 5, amt: sup * .20 });
      publish(G, { kind: 'earn', i: l.i, dir: Math.sign(sup), text: `${s.name} 이익 ${got.toLocaleString('ko-KR')}억, 예상치 ${sup > 0 ? '상회' : '하회'}` });
    } else if (l.kind === 'fake') {
      s.fx.push({ t0: t + .4, dur: 4, amt: -l.amt * 1.2 });
      publish(G, { kind: 'fake', i: l.i, dir: -1, text: `${s.name} "사실무근", 허위 뉴스로 판명` });
    } else {
      s.fx.push({ t0: t + .4, dur: 4, amt: .06 });
      publish(G, { kind: 'real', i: l.i, dir: 1, text: `${s.name} "보도 내용 사실" 공식 확인` });
    }
  }

  // side: 'buy' | 'sell'. 공매도 포지션은 q가 음수이고, m은 묶인 증거금이다.
  function order(G, a, i, side, frac, canShort) {
    const px = G.stocks[i].px, p = a.pos[i];
    const open = Math.floor(a.cash * frac / (px * (1 + FEE)));
    if (side === 'buy' && p.q < 0) {
      const n = Math.max(1, Math.round(-p.q * frac)), m = p.m * n / -p.q, pnl = (p.avg - px) * n - px * n * FEE;
      a.cash += m + pnl; p.m -= m; p.q += n;
      if (!p.q) p.avg = p.m = 0;
      return { type: 'cover', n, px, pnl };
    }
    if (side === 'buy') {
      if (open < 1) return { err: a.cash < px ? '현금이 부족해요' : '비중을 올려야 1주를 살 수 있어요' };
      p.avg = (p.avg * p.q + px * open) / (p.q + open); p.q += open; a.cash -= px * open * (1 + FEE);
      return { type: 'buy', n: open, px };
    }
    if (p.q > 0) {
      const n = Math.max(1, Math.round(p.q * frac)), pnl = (px - p.avg) * n - px * n * FEE;
      a.cash += px * n * (1 - FEE); p.q -= n;
      if (!p.q) p.avg = 0;
      return { type: 'sell', n, px, pnl };
    }
    if (!canShort) return { err: '팔 주식이 없어요' };
    if (open < 1) return { err: '증거금이 부족해요' };
    p.avg = (p.avg * -p.q + px * open) / (-p.q + open); p.q -= open; p.m += px * open; a.cash -= px * open * (1 + FEE);
    return { type: 'short', n: open, px };
  }

  function runBot(G, b, sec) {
    const a = b.acct, trade = (i, side, f) => order(G, a, i, side, f, false), held = a.pos.findIndex(p => p.q > 0);
    const chg = (i, n) => { const c = G.stocks[i].candles; return c[c.length - 1].c / c[c.length - 1 - n].c - 1; };
    const best = f => [0, 1, 2, 3].reduce((x, y) => f(y) > f(x) ? y : x);
    if (b.style === 'hold') { if (sec === 3 || sec === 6) trade((b.pick + sec) % 4, 'buy', sec === 3 ? .5 : 1); }
    else if (b.style === 'tiny') { if (sec % 20 === 5) held < 0 ? trade(b.pick, 'buy', .25) : trade(held, 'sell', 1); }
    else if (b.style === 'yolo') { if (sec % 35 === 4) { if (held >= 0) trade(held, 'sell', 1); trade(Math.floor(Math.random() * 4), 'buy', 1); } }
    else if (b.style === 'momo') {
      if (held >= 0) { if (chg(held, 4) < -.005) trade(held, 'sell', 1); }
      else if (sec % 3 === 0) { const i = best(j => chg(j, 6)); if (chg(i, 6) > .03) trade(i, 'buy', .7); }
    } else if (b.style === 'dip') {
      if (held >= 0) { if (G.stocks[held].px > a.pos[held].avg * 1.03) trade(held, 'sell', 1); else if (sec % 25 === 0) trade(held, 'buy', .5); }
      else if (sec % 4 === 0) { const i = best(j => -chg(j, 10)); if (chg(i, 10) < -.04) trade(i, 'buy', .4); }
    } else if (b.style === 'cross') {
      if (sec % 2) return;
      const up = i => { const c = G.stocks[i].candles; return sma(c, 5, c.length - 1) / sma(c, 20, c.length - 1) - 1; };
      if (held >= 0) { if (up(held) < 0) trade(held, 'sell', 1); } else { const i = best(up); if (up(i) > .012) trade(i, 'buy', .8); }
    } else if (b.style === 'news') {
      const n = G.news[b.seen];
      if (n && G.tick / TPS - n.t >= 2) {
        b.seen++;
        if (n.dir < 0 && n.i >= 0 && a.pos[n.i].q > 0) trade(n.i, 'sell', 1);
        if (n.dir > 0) { const i = n.i < 0 ? b.pick : n.i; if (held >= 0 && held !== i) trade(held, 'sell', 1); trade(i, 'buy', .6); }
      } else if (held >= 0 && sec % 11 === 0) trade(held, 'sell', 1);
    }
  }

  // 0.2초 진행. 이번 틱에 새로 나온 뉴스 배열을 돌려준다.
  function step(G) {
    if (G.done) return [];
    const t = G.tick / TPS, before = G.news.length;
    while (G.plan.length && G.plan[0].t <= t) fire(G, G.plan.shift().kind, t);
    const due = G.later.filter(l => l.t <= t);
    G.later = G.later.filter(l => l.t > t);
    due.forEach(l => follow(G, l, t));
    stepPrices(G, G.tick, t);
    if (G.tick % TPS === TPS - 1) for (const b of G.bots) runBot(G, b, Math.floor(t));
    G.margin = null;
    G.me.pos.forEach((p, i) => { if (p.q < 0 && posValue(p, G.stocks[i].px) <= p.m * .1) G.margin = Object.assign({ i }, order(G, G.me, i, 'buy', 1)); });
    G.tick++;
    if (G.tick >= LIMIT * TPS) G.done = true;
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

  /* 가상 AI 분석가: 화면에 공개된 정보만 쓴다(뉴스 분류와 지표). 숨은 결과는 보지 않으므로 틀릴 수 있다. */
  function analyst(G, i) {
    const s = G.stocks[i], c = s.candles, k = c.length - 1, t = G.tick / TPS;
    const ma = sma(c, 5, k) / sma(c, 20, k) - 1, r = rsi(c, k), b = boll(c, k);
    let score = Math.max(-.12, Math.min(.12, ma * 4)), why = ma > 0 ? '단기 추세가 위쪽' : '단기 추세가 아래쪽';
    if (r > 75) { score -= .06; why = 'RSI 과열 구간'; } else if (r < 25) { score += .06; why = 'RSI 침체 구간'; }
    if (s.px > b.up) { score -= .04; why = '볼린저 상단 돌파, 되돌림 주의'; } else if (s.px < b.lo) { score += .04; why = '볼린저 하단 이탈, 반등 여지'; }
    for (const n of G.news) {
      const age = t - n.t; if (n.i !== i && n.i !== -1) continue;
      const add = (life, v, w) => { if (age < life) { score = v; why = w; } };
      if (n.kind === 'rate') add(15, .2, '금리 인하 효과 진행 중');
      if (n.kind === 'war') add(17, score * .5, '전쟁으로 방향 예측이 어려움');
      if (n.kind === 'fraud') add(5, -.4, '횡령 충격 진행 중');
      if (n.kind === 'tech') add(5.5, .25, '신기술 기대감, 실패 가능성도 있음');
      if (n.kind === 'issue') add(13, -.3, '유상증자 물량 부담');
      if (n.kind === 'earn') add(5, n.wait ? 0 : n.dir * .35, n.wait ? '실적 발표 대기, 결과는 반반' : '실적 결과 반영 중');
      if (n.kind === 'rumor') add(9, age < 4 ? .1 : -.2, age < 4 ? '미확인 보도, 짧게만 접근' : '허위 뉴스일 확률 높음');
      if (n.kind === 'fake') add(4, -.4, '허위 뉴스 급락 중');
      if (n.kind === 'real') add(4, .25, '호재 사실 확인');
    }
    return { up: Math.round(50 + score * 100), why };
  }

  // 레벨: L에서 다음 레벨까지 40 + 10L 경험치
  const need = L => 40 + 10 * L;
  function level(xp) { let L = 1; while (xp >= need(L)) xp -= need(L++); return { L, xp, need: need(L) }; }

  return { TPS, LIMIT, START, FEE, KIND, create, step, order, equity, posValue, standings, sma, boll, rsi, analyst, level };
})();
if (typeof module !== 'undefined') module.exports = Engine;
