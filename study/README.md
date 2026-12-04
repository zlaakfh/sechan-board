# 📚 sechan study — 세찬님 공부방

세찬님의 **9개 분야 자기계발·전문가 공부 전용 웹앱**입니다.
정적 HTML/CSS/JS 한 벌로 GitHub Pages에 올라가고, 진도·오답·메모는 Supabase 한 행(`board_state.id = 'study'`)으로 폰·노트북이 동기화됩니다.

- 배포 주소: **https://zlaakfh.github.io/sechan-study/**
- 잠금: 4자리 PIN **0823** (화면 잠금용, 저장소는 공개)
- 세찬 보드(`id='main'`)와 같은 Supabase 프로젝트를 쓰지만 **데이터는 완전히 분리**되어 있습니다.

## 9개 분야

| # | 분야 | 범위 |
|---|---|---|
| 1 | 🧠 AI 원론 | 수학·신경망·역전파·Attention·최적화·생성모델·파운데이션 모델·월드모델 |
| 2 | 🖼️ 비전 · 3D | 전통 CV·영상 복원·센서 융합·BEV·NeRF·3DGS·Occupancy·SLAM·그래픽스 |
| 3 | 🤖 로봇 공학 | 기구학·동역학·SLAM·계획·MPC·RL·VLA·Sim2Real·Isaac Sim·ROS 2·Jetson |
| 4 | ⚡ 전자 · 전기 | 회로·전자회로·신호·제어·모터(FOC)·전력전자·전원·EMC |
| 5 | ⚙️ 기계 공학 | 정역학·동역학·재료·열유체·기구학·진동·설계·FEA |
| 6 | 🔌 하드웨어 · 임베디드 | MCU·인터럽트·DMA·CAN/I2C/SPI·RTOS·Jetson·PCB |
| 7 | 💻 소프트웨어 · CS | 자료구조·알고리즘·OS·컴퓨터구조·네트워크·동시성·분산·DB |
| 8 | ⌨️ 코딩 실습 | C++·Python·Rust + git·디버깅·CMake·ROS 2·CI |
| 9 | 🏛️ 어른 · 시민 교양 | 법·국회·세금·건보료·연금·부동산·노동·통계 |

## 열린 단원(시범 3개)

1. `ai-attention` — Transformer Self-Attention과 역전파 (슬라이드 11 · 시각화 2 · 문제 10 · 코드 3)
2. `cv-3d-transform` — C++·3D 좌표변환과 카메라 투영 (슬라이드 11 · 시각화 2 · 문제 10 · 코드 3)
3. `civic-law-health` — 법이 되는 과정 + 건강보험료의 구조 (슬라이드 13 · 시각화 2 · 문제 10 · 코드 2)

나머지 단원은 `예정`으로 트리에 표시되고, 단원 화면에서 **[이 단원 개설 요청]** 을 누르면 클피에게 요청 메모가 남습니다.

## 화면 구성

- **좌측**: 9개 분야 트리 + 전체 진도
- **중앙**: 단원 헤더(목표·진도) → 탭 `개념 슬라이드 / 시각화 / 문제집 / 코딩 실습`
- **우측**: `클피`(대화형 메모) · `오답`(자동 저장) · `정보`(진도·참고자료)
- 모바일(390px): 좌측 트리는 ☰ 드로어, 우측 패널은 본문 아래로 이동
- 슬라이드는 ← → 키로 이동, 상단 ⚙️없이 PIN은 🔒 버튼으로 다시 잠급니다.

## 파일 구조

```
index.html
style.css            # 라이트/다크 테마, 3단 레이아웃
config.js            # Supabase 공개 키 + 행 id
app.js               # 라우팅·동기화·슬라이드/문제/코드·내보내기
viz.js               # 인터랙티브 시각화 6종
data/curriculum.js   # 9개 분야 · 그룹 · 단원 트리(약 180단원)
data/units.js        # 열린 단원의 목표·문제·참고자료
content/units/*.md   # 단원 슬라이드 원고(마크다운 + $TeX$ + 코드펜스)
scripts/study.sh     # 클피용 읽기/쓰기 CLI
```

## 클피용 CLI

```sh
./scripts/study.sh get          # data + updated_at
./scripts/study.sh data         # data만
./scripts/study.sh progress     # 단원별 진도
./scripts/study.sh wrong        # 오답노트
./scripts/study.sh memo "설명..."    # 클피 답장 추가
./scripts/study.sh put FILE.json     # data 통째 저장 (읽고 고친 뒤)
```

`put`은 행 전체를 덮어쓰므로 반드시 `get`으로 현재 값을 읽고 필요한 부분만 고쳐서 저장합니다.

## 저장 데이터 구조

```json
{
  "v": 1,
  "progress": { "ai-attention": { "slides": [0,1,2], "best": 8, "total": 10, "attempts": 12, "done": true, "at": "ISO" } },
  "answers": { "ai-attention": { "q1": 0, "q2": 1 } },
  "wrong": [ { "unitId": "ai-attention", "qid": "q2", "q": "...", "chosenText": "...", "answerText": "...", "at": "ISO" } ],
  "notes": { "ai-attention": "실습 메모" },
  "memo": [ { "who": "me|clpi", "text": "...", "at": "ISO" } ],
  "read": { "memo": "ISO" },
  "last": { "unitId": "ai-attention", "tab": "slides" },
  "savedAt": "ISO"
}
```

## 새 단원 추가하기

1. `data/curriculum.js`의 해당 그룹에 단원을 추가하고 `ready: true` 로 표시
2. `data/units.js`에 목표·문제·참고자료·시각화 키 추가
3. `content/units/<id>.md` 작성 — `## 제목`으로 시작하는 슬라이드를 `<!--slide-->` 로 구분, 코드는 ` ```python title="..." ` 펜스
4. `index.html`의 `?v=` 캐시 버전을 올려 배포

## 주의

- 저장소가 공개이므로 PIN은 **화면 잠금**일 뿐입니다.
- 계좌번호·전화번호·상세 주소·생년월일 같은 민감정보는 넣지 않습니다.
- 건강보험료 등 제도 수치는 **2026년 고시 기준**이며, 매년 바뀝니다(단원 내 출처 링크 참고).
