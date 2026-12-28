# 3분 개미

가상 주식시장에서 매수, 매도, 관망을 고르는 트레이딩 게임입니다. 실제 주식 데이터나 실제 돈은 쓰지 않습니다.

플레이: https://minigame-1593f.web.app

- **3분 대결:** 매번 100만 원으로 시작하고, 최고 기록이 공동 순위표에 올라갑니다.
- **내 계좌:** 자산, 보유 주식, 시장 상황이 다음 날로 이어집니다.

기획은 [ideas/3min-ant.md](../../ideas/3min-ant.md)에 있습니다.

## 파일

| 파일 | 역할 |
|---|---|
| `public/index.html` | 화면과 조작 |
| `public/engine.js` | 시장 계산: 가격, 뉴스, 세력, 히든 이벤트 |
| `public/board.js` | 공동 순위표 |
| `public/live.js` | 실시간 연결. `live-src.js`를 Firebase SDK와 묶은 파일이라 직접 고치지 않음 |
| `live-src.js` | `live.js`의 원본. 다시 묶는 명령이 파일 첫 줄에 있음 |
| `firestore.rules` | 순위표 보안 규칙 |
| `firebase.json`, `deploy.mjs` | 배포 설정과 배포 명령 |

평상시 가격 모델을 바꾸려면 `engine.js`의 `PriceModel`만 교체하면 됩니다.

## 배포

Node.js와 Firebase 프로젝트 권한이 있는 계정이 필요합니다.

```
npx firebase-tools@16.0.1 login
node deploy.mjs 프로젝트ID
```

프로젝트 ID를 빼면 위 플레이 주소에 배포됩니다. `public/config.json`은 배포할 때 자동으로 만들어지며 저장소에는 올리지 않습니다.
GitHub에 올린 코드가 플레이 주소에 자동으로 반영되지는 않습니다.

점수는 각자의 휴대폰에서 계산하므로, 작정하고 조작한 점수까지 막지는 못합니다.
