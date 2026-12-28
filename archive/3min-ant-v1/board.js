/* 공동 순위표: Firebase REST API를 직접 부른다(SDK 없음).
   config.json({apiKey, projectId})이 없으면 조용히 꺼진다. */
const Board = (() => {
  const KEY = 'ant3min.board', GAME = 'ant'; // 게임마다 games/<이름>/scores를 따로 쓴다
  let me = { name: '', sent: 0, uid: '', rt: '' }, cfg = null, tok = null;
  try { me = Object.assign(me, JSON.parse(localStorage.getItem(KEY))); } catch {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch {} };

  const call = async (url, body, headers = {}) => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    const j = await r.json();
    if (!r.ok) throw Object.assign(new Error(j.error?.message || r.status), { status: r.status });
    return j;
  };
  const docs = () => `projects/${cfg.projectId}/databases/(default)/documents`;
  const fs = (verb, body, headers, at = '') => call(`https://firestore.googleapis.com/v1/${docs()}${at}:${verb}`, body, headers);

  const init = async () => {
    if (window.claude?.use) return false;
    try { const r = await fetch('config.json'); if (r.ok) { const c = await r.json(); if (c.apiKey && c.projectId) cfg = c; } } catch {}
    return !!cfg;
  };

  // 익명 로그인. 기록을 처음 올릴 때만 만들고, 이후에는 갱신 토큰을 쓴다.
  const token = async () => {
    if (tok && tok.exp > Date.now()) return tok.id;
    if (me.rt) {
      try {
        const j = await call(`https://securetoken.googleapis.com/v1/token?key=${cfg.apiKey}`, { grant_type: 'refresh_token', refresh_token: me.rt });
        me.rt = j.refresh_token; me.uid = j.user_id; keep();
        tok = { id: j.id_token, exp: Date.now() + (j.expires_in - 120) * 1000 };
        return tok.id;
      } catch (e) { if (e.status !== 400) throw e; me.sent = 0; }
    }
    const j = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${cfg.apiKey}`, { returnSecureToken: true });
    me.rt = j.refreshToken; me.uid = j.localId; keep();
    tok = { id: j.idToken, exp: Date.now() + (j.expiresIn - 120) * 1000 };
    return tok.id;
  };

  const clean = s => [...String(s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 10).join('').trim();

  // 최고 기록과 닉네임을 올린다. 바뀐 것이 없으면 아무 일도 하지 않는다.
  let busy = Promise.resolve();
  const submit = (eq, name = me.name) => busy = busy.catch(() => {}).then(async () => {
    name = clean(name); eq = Math.round(eq);
    if (!cfg || !name || !eq || (eq <= me.sent && name === me.name)) return;
    const id = await token(), best = Math.max(eq, me.sent);
    await fs('commit', { writes: [{
      update: { name: `${docs()}/games/${GAME}/scores/${me.uid}`, fields: { name: { stringValue: name }, eq: { integerValue: String(best) } } },
      updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
    }] }, { Authorization: 'Bearer ' + id });
    me.sent = best; me.name = name; keep();
  });

  const top = async (n = 50) => {
    const rows = await fs('runQuery', { structuredQuery: { from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: 'eq' }, direction: 'DESCENDING' }], limit: n } }, {}, '/games/' + GAME);
    return rows.filter(r => r.document).map(r => { const f = r.document.fields, uid = r.document.name.split('/').pop(); return { name: clean(f.name?.stringValue || ''), eq: +f.eq?.integerValue || 0, me: uid === me.uid }; });
  };
  // 규칙이 한 번에 100개까지만 읽게 하므로, 100위 밖이면 101이 나온다.
  const rankOf = async eq => {
    const r = await fs('runAggregationQuery', { structuredAggregationQuery: { aggregations: [{ alias: 'n', count: {} }],
      structuredQuery: { from: [{ collectionId: 'scores' }], where: { fieldFilter: { field: { fieldPath: 'eq' }, op: 'GREATER_THAN', value: { integerValue: String(Math.round(eq)) } } }, limit: 100 } } }, {}, '/games/' + GAME);
    return +r[0].result.aggregateFields.n.integerValue + 1;
  };
  // 상위 n명을 실시간으로 받는다. 바뀔 때마다 next(목록, 끊김 여부)를 부르고, 멈추는 함수를 돌려준다.
  const live = (next, fail, n = 50) => {
    let off = null, dead = false;
    import('./live.js').then(m => {
      if (!dead) off = m.watch(cfg, GAME, n, (rows, stale) => next(rows.map(r => ({ name: clean(r.name || ''), eq: +r.eq || 0, me: r.uid === me.uid, uid: r.uid })), stale), fail);
    }).catch(e => { if (!dead) fail(e); });
    return () => { dead = true; off?.(); };
  };
  return { init, live, submit, top, rankOf, clean, get on() { return !!cfg; }, get name() { return me.name; }, get sent() { return me.sent; } };
})();
