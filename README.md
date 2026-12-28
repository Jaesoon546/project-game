# project-game

휴대폰 브라우저에서 설치 없이 바로 하는 간단한 게임 모음입니다.

## 만든 게임

| 게임 | 한 줄 소개 | 플레이 | 코드 |
|---|---|---|---|
| **3분 개미** | 가상 주식시장에서 3분 동안 100만 원을 굴리는 트레이딩 게임 | [바로 하기](https://minigame-1593f.web.app) | [games/3min-ant](games/3min-ant) |
| **꿀꺽탑** | 작은 세포를 삼키며 탑을 오르고, 보물을 들고 귀환할지 더 도전할지 고르는 게임 | 아래 방법으로 실행 | [games/gulp-tower](games/gulp-tower) |

## 아이디어

- [3분 개미 기획](ideas/3min-ant.md)
- [꿀꺽탑 기획: 세포 진화 + 보물 탑](ideas/gulp-tower.md)
- [앞으로 해볼 것](ideas/next.md)

## 내 컴퓨터에서 실행하기

저장소를 내려받은 폴더에서 아래 명령을 실행합니다. Python 3가 필요합니다.

```
python -m http.server 8000
```

- 3분 개미: http://localhost:8000/games/3min-ant/public/
- 꿀꺽탑: http://localhost:8000/games/gulp-tower/

이렇게 실행한 3분 개미에서는 공동 순위표가 꺼져 있습니다. 순위표는 Firebase에 배포한 주소에서만 동작합니다.

## 폴더 구성

```
games/     지금 플레이하는 게임
ideas/     기획과 앞으로의 아이디어
archive/   쓰지 않는 이전 버전
```
