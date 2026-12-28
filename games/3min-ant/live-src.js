// 순위표 실시간 연결. 고친 뒤 다시 묶기: npx esbuild live-src.js --bundle --minify --format=esm --outfile=public/live.js  (firebase 패키지 필요)
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
let db;
export function watch(cfg, game, n, next, fail) {
  db ||= getFirestore(initializeApp(cfg));
  return onSnapshot(query(collection(db, 'games', game, 'scores'), orderBy('eq', 'desc'), limit(n)), s => {
    if (s.metadata.fromCache && s.empty) return; // 서버 응답 전의 빈 화면은 건너뛴다
    next(s.docs.map(d => ({ uid: d.id, name: d.get('name'), eq: d.get('eq') })), s.metadata.fromCache);
  }, fail);
}
