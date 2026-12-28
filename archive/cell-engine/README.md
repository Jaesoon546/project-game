# 세포 게임 엔진 (중단됨, 합친 게임으로 이관)
- engine.js: 규칙 엔진. 전역 Cell = {AB, FUSE, KIND, create, step, choose, bot, threshold, scale, ...}. 상태 g는 순수 JSON, 화면 코드 없음.
- 사용: g=Cell.create(seed); Cell.step(g, 1/60, {x,y,dash}); g.pick이 있으면 Cell.choose(g, id); g.ev는 매 프레임 읽고 비우기; g.over면 종료.
- one.js: 빠른 자동 플레이 점검. sim.js: 480판 통계(끝까지 돌려본 적 없음).
- 있음: 능력 7개(3단계), 조합 4개, 적 6종(240초에 보스), 300초 종료.
- 없음: 화면, 조작, 소리, 저장(localStorage 키 없음).
- 알려진 문제: 난이도 미조정. 진화가 쌓이면 성장이 폭주한다(자동 플레이에서 2~3분에 크기 20 → 11,000 이상). 성장 계수(.115, .0034, .14)를 낮추거나 상한이 필요.
