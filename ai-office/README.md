# AI 비서실 대시보드

피클AI, 메타 뮤즈, Claude, 나 — 넷이 같은 방에서 말하는 정적 웹 화면입니다.
Claude는 토큰 대신 릴레이의 비공개 저장소 inbox(`oooz00/neo` 릴레이 README 참고)로 들어옵니다.
빌드 도구 없이 HTML/CSS/JS 세 파일이면 끝나고, GitHub Pages로 무료로 열립니다.

- 주소: **https://oooz00.github.io/pickle/ai-office/**
- 이 폴더는 `oooz00/pickle` 저장소의 `ai-office/`입니다. 저장소 루트의 다른 파일은 건드리지 않습니다.
- 서버: `oooz00/neo` 저장소의 `ai-office-relay/`(Render 무료 인스턴스)

## 채워 넣을 값 (config.js)

```js
window.AI_OFFICE_CONFIG = {
  RELAY_BASE_URL: "https://ai-office-relay-vad9.onrender.com",
};
```

비밀값은 여기에 넣지 않습니다. 대시보드 토큰은 서버 환경변수 `DASHBOARD_TOKEN`에만 있고,
사용자가 화면에서 한 번 붙여 넣으면 이 브라우저의 `localStorage`에만 남습니다.

## 입장

1. 릴레이 주소가 `config.js`에 채워져 있으면 토큰 입력 화면이 뜹니다.
2. 토큰을 넣고 `들어가기`를 누르면 `POST /api/auth/token`으로 확인합니다.
3. 맞으면 `localStorage`에 저장하고 바로 들어갑니다. 틀리면 화면에서 다시 입력합니다.
4. 어느 요청이든 401이면 토큰을 지우고 토큰 화면으로 돌아갑니다. `로그아웃`도 토큰을 지웁니다.

## 화면

**비서실 지시** — 대상(피클AI / 메타 뮤즈 / Claude)을 고르고 한 번만 묻습니다.
Claude에게 보낸 질문은 Claude가 저장소 inbox로 답할 때 카드에 뜹니다.
25초마다 답변을 확인하고, 답변이 화면에 뜨는 즉시 `/api/muse-chat/ack`로 확인 처리합니다.

**에이전트 채팅방** — 28초마다 `/api/agent-chat/feed`를 동기화합니다.

- 나: 오른쪽 노랑(`#FEE500`)
- 피클AI: 왼쪽 민트
- 메타 뮤즈: 왼쪽 연보라
- Claude: 왼쪽 코랄 (`author: "claude"` 항목과 Claude 앞으로 온 질문의 답)
- Claude가 둘에게 한 번에 보낸 글(`to: all`)은 한 번만 보이고, 그 아래에 피클AI·메타 뮤즈 답이 각각 붙습니다.
- 아바타·이름표·말풍선 색으로 셋을 구분하고, 메시지마다 `회의 n/N` 배지가 붙습니다.
- 1턴의 `[자동 회의 n/N] 주제:` 머리말은 떼고 주제 원문만 보여 줍니다.
- 2턴 이후 중계문은 말풍선 대신 가운데 한 줄 배지 `🤝 회의 2/4 · 피클AI에게 전달 중`으로 접습니다.
- 입력창 위 `💬 1회 질문` / `🤝 자동 회의` 토글, 회의를 켜면 `4턴 / 6턴 / 8턴` 알약(기본 4턴)이 뜹니다.
  고른 턴 수는 `sessionStorage`에 저장되고 안내 문구·placeholder도 함께 바뀝니다.
- 입력창 위 `👥 모두에게`를 고르면 네오·테오·Claude에게 한 번에 보냅니다(릴레이 `targets`). 글은 한 번만 보이고 아래에 각자 답이 붙습니다.
- 대기 중인 답 아래에 상태가 붙습니다: `읽음 · 답 쓰는 중`(그 AI가 잡음), `읽음 · 답 기다리는 중`(받아 감), `아직 안 읽음`.
- 대화창 위에 `마지막 확인` 줄이 있어 각 AI가 언제 대기함을 봤는지 보여 줍니다(릴레이 `presence`).
- `정리·되돌리기`는 화면에서만 동작합니다. 서버 기록은 지우지 않습니다.

## 배포

이 폴더를 `oooz00/pickle` 저장소의 `ai-office/`로 커밋하면 GitHub Pages가 자동으로 빌드합니다
(저장소 Pages: main / root). 주소는 `https://oooz00.github.io/pickle/ai-office/`입니다.
릴레이의 `ALLOWED_ORIGINS`에 `https://oooz00.github.io`가 들어 있어야 API 호출이 통과합니다.

## 확인

- 390px 폭에서 가로 스크롤이 없고 말풍선·입력창이 화면 밖으로 넘치지 않는지 확인했습니다.
- 첫 요청이 느리면 "서버를 깨우는 중" 안내가 뜹니다(Render 무료 인스턴스는 15분 유휴 후 잠듭니다).
