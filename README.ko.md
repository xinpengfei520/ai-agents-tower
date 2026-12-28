# AI Agents Tower

**실시간 AI 에이전트를 아이소메트릭 글래스 타워로 시각화하는 컨트롤 센터 — 의존성 제로 Canvas 2D 단일 파일 UI, 플러그인형 Bridge 커넥터, 즉시 체험 가능한 시뮬레이션 데모 지원.**

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-agents.vance.xin-2FAE83.svg)](https://agents.vance.xin)
[![Platform](https://img.shields.io/badge/Platform-Web%20%2F%20Node%2022%2B-3DDC84.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![Stack](https://img.shields.io/badge/Stack-Canvas%202D%20%2B%20Vanilla%20JS-4D5FE0.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![Zero Deps](https://img.shields.io/badge/Dependencies-Zero-2FAE83.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![GitHub stars](https://img.shields.io/github/stars/xinpengfei520/ai-agents-tower.svg?style=social)](https://github.com/xinpengfei520/ai-agents-tower/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/xinpengfei520/ai-agents-tower.svg?style=social)](https://github.com/xinpengfei520/ai-agents-tower/network/members)
[![GitHub issues](https://img.shields.io/github/issues/xinpengfei520/ai-agents-tower.svg)](https://github.com/xinpengfei520/ai-agents-tower/issues)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/xinpengfei520/ai-agents-tower/pulls)

<p align="center">
  <img src="docs/images/architecture.webp" alt="AI Agents Tower 아키텍처 다이어그램" width="100%" />
</p>

<p align="center">
  <sub>계층형 비주얼 컨트롤 플레인: 단일 파일 Canvas 2D UI, 로컬 Tower Bridge, 플러그인형 커넥터, 실시간 에이전트 서비스.</sub>
</p>

<p align="center">
  <a href="https://agents.vance.xin">
    <img src="https://img.shields.io/badge/Live_Demo-agents.vance.xin-2FAE83?style=for-the-badge" alt="라이브 데모 열기" />
  </a>
</p>

---

## 목차

- [이 프로젝트 소개](#이-프로젝트-소개)
- [라이브 데모](#라이브-데모)
- [기능](#기능)
- [아키텍처](#아키텍처)
- [요구 사항](#요구-사항)
- [설치](#설치)
- [빠른 시작](#빠른-시작)
- [사용 방법](#사용-방법)
- [원클릭 생성 프롬프트](#원클릭-생성-프롬프트)
- [API 레퍼런스](#api-레퍼런스)
- [프로젝트 구조](#프로젝트-구조)
- [호환성 및 알려진 제한](#호환성-및-알려진-제한)
- [FAQ](#faq)
- [로드맵](#로드맵)
- [기여하기](#기여하기)
- [작성자](#작성자)
- [라이선스](#라이선스)
- [감사의 글](#감사의-글)
- [Star History](#star-history)

## 이 프로젝트 소개

[agent-autoloop](https://github.com/KKKKhazix/agent-autoloop), [Hermes Agent](https://github.com/NousResearch/hermes-agent) 및 여러 로컬 CLI 에이전트를 동시에 운영하다 보면 상태, 승인 카드, 토큰 사용량이 터미널과 메신저 전반에 흩어지게 됩니다. **AI Agents Tower**는 또 다른 실행 엔진이 아니라 가볍고 의존성이 없는 **공간형 비주얼 컨트롤 플레인**입니다. 각 에이전트는 기존 서비스에서 계속 실행되고, 로컬 Bridge가 상태를 정규화하고 승인 액션을 전달하여 단일 `index.html` 화면에 실시간으로 보여줍니다.

## 라이브 데모

설치 없이 바로 인터랙티브 시뮬레이션을 체험해 보세요: **[https://agents.vance.xin](https://agents.vance.xin)**

<p align="center">
  <a href="https://agents.vance.xin">
    <img src="docs/images/demo.webp" alt="AI Agents Tower 인터랙티브 시뮬레이션 미리보기" width="100%" />
  </a>
</p>

<p align="center">
  <sub>시뮬레이션 미리보기: 다크/라이트 테마, 상단 상태 필터 연동, 승인 리액션, 층별 스무스 줌, 실시간 Q&A 채팅. 클릭하여 온라인으로 체험하세요.</sub>
</p>

## 기능

- ✅ **의존성 제로 단일 파일 프론트엔드** — `src/` 모듈을 `node build.mjs`로 하나의 독립형 `index.html`로 빌드합니다. 순수 Canvas 2D와 인라인 CSS/JS만 사용하며 `npm install`이 필요 없습니다.
- ✅ **플러그인형 멀티 커넥터 Bridge** — [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop)(에이전트 목록, 실행 상태, 승인 카드, 규칙, 실시간 액션), [Hermes Agent](https://github.com/NousResearch/hermes-agent)(멀티 프로파일 읽기 전용 SQLite 세션/토큰 관측), 로컬 `opentoken` 일일 토큰/예상 비용 집계를 통합합니다.
- ✅ **실시간 / 시뮬레이션 자동 감지** — 로컬 루프백(`127.0.0.1:4174`)에서는 로컬 Bridge에 자동 연결되고, Vercel 같은 정적 호스팅(Bridge 없음)에서는 깜빡임 없이 22개 에이전트 시뮬레이션 데모로 바로 진입합니다.
- ✅ **권한(Capability) 기반 액션 & 시각적 피드백** — 커넥터가 선언한 권한(`answer-card` / `approve` / `resolve-card` / `cancel-run` / `rule-action`)에 따라 UI 버튼이 자동 제어됩니다. 클릭 즉시 반영, 대상 로봇 줌 포커스, 말풍선 표시, 5분 멱등성 캐시, 소스별 감사 로그 기록을 지원합니다.
- ✅ **지휘 센터 UX** — 건물 외부 건축 도면 스타일 층 표지판, 우선순위 정렬 에이전트 목록, 패널과 캔버스가 연동되는 상단 상태 필터, 검색 드롭다운 즉시 이동, 일일 토큰 사용 개요 카드(캐시 포함, API 환산 비용, 최근 동기화 시각), 중/영 전환 및 라이트/다크 테마.
- ✅ **성능 저하(Degraded) 모드 & 엄격한 보안 경계** — 모든 자격 증명은 로컬 루프백 Bridge에만 머무르며 브라우저나 Git에 노출되지 않습니다. Hermes DB는 읽기 전용으로만 열리며, 소스 오프라인 시 마지막 스냅샷을 유지하고 쓰기 작업을 자동 일시 중지합니다.

## 아키텍처

```mermaid
graph TB
    UI["프레젠테이션 계층 (index.html)<br/>Canvas 2D 타워 · 에이전트 목록 · 사용 개요 · 로컬 Q&A"]
    Bridge["컨트롤 계층 Tower Bridge (bridge/server.mjs)<br/>스냅샷 병합 · SSE 스트림 · 액션 라우터 · 감사 로그"]
    C1["autoloop 커넥터<br/>읽기 + 승인 액션"]
    C2["Hermes 커넥터<br/>읽기 전용"]
    C3["OpenToken 커넥터<br/>로컬 사용량(읽기 전용)"]
    S1["agent-autoloop Hub<br/>Feishu / 데스크톱"]
    S2["Hermes Agent<br/>Gateway + state.db"]
    S3["로컬 opentoken CLI<br/>일일 토큰 + 공식 단가"]

    UI <-->|"HTTP / SSE + Actions"| Bridge
    Bridge --> C1
    Bridge --> C2
    Bridge --> C3
    C1 <--> S1
    C2 --> S2
    C3 --> S3
```

브라우저나 Bridge를 종료해도 실행 계층의 에이전트와 기본 알림 채널은 중단 없이 계속 동작합니다. 전체 데이터 계약과 보안 원칙은 [docs/integration.md](docs/integration.md)와 [AGENTS.md](AGENTS.md)를 참고하세요.

## 요구 사항

| 항목 | 요구 사항 |
| --- | --- |
| 로컬 Bridge 런타임 | Node.js **22+** (내장 `node:sqlite` 사용, `npm install` 불필요) |
| 시뮬레이션 / Vercel 데모 | 최신 데스크톱 또는 모바일 브라우저 |
| [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop) (선택) | `~/.agent-autoloop/config.json`의 hub `url` + owner key (또는 환경 변수) |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent) (선택) | 로컬 gateway (`127.0.0.1:56914`) 및 프로파일별 `state.db` |
| OpenToken CLI (선택) | `~/.opentoken/launcher/opentoken` 또는 `~/.local/bin/opentoken` |

## 설치

### 방법 1: Vercel에 시뮬레이션 데모 배포

이 저장소에는 [vercel.json](vercel.json)과 [.vercelignore](.vercelignore)가 포함되어 있습니다:

1. [vercel.com/new](https://vercel.com/new)에서 `xinpengfei520/ai-agents-tower`를 가져옵니다(Import).
2. 기본 설정 그대로 배포합니다(`vercel.json`이 `node build.mjs && mkdir -p dist && cp index.html dist/index.html`을 실행하고 `dist`만 게시합니다).
3. 배포된 URL을 열면 Bridge 없이도 인터랙티브 시뮬레이션 데모가 자동으로 실행됩니다.

### 방법 2: 소스에서 빌드 (로컬 실시간 모드)

```bash
git clone https://github.com/xinpengfei520/ai-agents-tower.git
cd ai-agents-tower
node build.mjs
```

별도의 `npm install` 단계가 필요하지 않습니다.

## 빠른 시작

프론트엔드를 빌드하고 로컬 Tower Bridge(Node 22+)를 시작합니다:

```bash
node build.mjs
node --no-warnings bridge/server.mjs
```

브라우저에서 열기:

- **실시간 모드**: `http://127.0.0.1:4174/`
- **시뮬레이션 모드**: `http://127.0.0.1:4174/?sim=1`
- **헬스 체크**: `http://127.0.0.1:4174/api/tower/health`

`--no-warnings`는 Node 22의 `node:sqlite` 실험 기능 경고를 숨기기 위한 옵션입니다.

Bridge 없이 정적 시뮬레이션만 미리 보려면:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# http://127.0.0.1:4173/ 접속 시 자동으로 시뮬레이션 모드로 전환됩니다
```

## 사용 방법

### 로컬 설정 덮어쓰기 (Git 깨끗하게 유지)

기본 템플릿은 [bridge/config.json](bridge/config.json)과 [bridge/mapping.json](bridge/mapping.json)에 있습니다. 개인 머신의 프로파일·빌딩·층 매핑을 별도로 유지하려면 `.gitignore`에 등록된 로컬 파일을 생성하세요:

- `bridge/config.local.json`
- `bridge/mapping.local.json`

`bridge/core/config.mjs`가 시작 시 로컬 설정을 기본 설정 위에 자동으로 병합합니다.

### 환경 변수

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `TOWER_PORT` | `4174` | Bridge HTTP 포트 |
| `TOWER_HOST` | `127.0.0.1` | 바인드 호스트 (루프백 권장) |
| `TOWER_REFRESH_MS` | `5000` | 커넥터 폴링 및 SSE 갱신 주기 (ms) |
| `TOWER_ALLOWED_ORIGINS` | `""` | 로컬 Bridge 접속을 허용할 HTTPS 오리진 목록 (쉼표 구분, 예: `https://your-domain.com`) |
| `AUTOLOOP_URL` | `~/.agent-autoloop/config.json`에서 로드 | `agent-autoloop` hub URL 덮어쓰기 |
| `AUTOLOOP_OWNER_KEY` | `~/.agent-autoloop/config.json`에서 로드 | `agent-autoloop` owner key 덮어쓰기 |

### 배포된 HTTPS 도메인에서 로컬 Bridge 자동 연결 (상시 실행 및 문제 해결)

Vercel 등에 배포된 정적 페이지는 로드 시와 탭 복귀 시 로컬 `http://127.0.0.1:4174/api/tower/health`를 자동 탐색합니다. 본인 PC에서 Tower Bridge가 실행 중이고 해당 도메인이 허용되어 있으면 즉시 실시간 모드로 전환되며, 다른 방문자에게는 22개 에이전트 시뮬레이션 데모가 표시됩니다.

#### 1. `bridge/config.local.json`에 HTTPS 오리진 허용 추가

```json
{
  "allowedOrigins": ["https://your-domain.com"]
}
```

#### 2. Tower Bridge 백그라운드 상시 실행 (macOS `launchd`)

터미널을 닫거나 재부팅해도 Bridge가 꺼지지 않도록 `~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist`를 등록하세요(`node` 경로와 저장소 경로를 본인 환경에 맞게 수정):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.ai-agents-tower.bridge</string>
  <key>ProgramArguments</key>
  <array>
    <string>/path/to/node</string>
    <string>--no-warnings</string>
    <string>/path/to/ai-agents-tower/bridge/server.mjs</string>
  </array>
  <key>WorkingDirectory</key>
  <string>/path/to/ai-agents-tower</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/Users/YOU/.ai-agents-tower/bridge.log</string>
  <key>StandardErrorPath</key><string>/Users/YOU/.ai-agents-tower/bridge.err.log</string>
</dict>
</plist>
```

서비스 관리 명령어:

```bash
# 시작 및 로그인 시 자동 실행 등록
mkdir -p ~/.ai-agents-tower
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist

# 설정 변경 후 재시작
launchctl kickstart -k gui/$(id -u)/com.ai-agents-tower.bridge

# 중지 및 해제
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist
```

#### 3. 문제 해결: 여전히 시뮬레이션만 보이거나 실시간 데이터가 없을 때

아래 순서대로 점검하세요:

1. **로컬 Bridge 실행 여부 확인**:
   ```bash
   lsof -i :4174
   curl -i -H "Origin: https://your-domain.com" http://127.0.0.1:4174/api/tower/health
   ```
   연결이 거부되면 `node --no-warnings bridge/server.mjs` 또는 위 LaunchAgent를 시작하세요.
2. **CORS 및 Private Network 헤더 확인**: `curl` 응답에 `Access-Control-Allow-Origin: https://your-domain.com`과 `Access-Control-Allow-Private-Network: true`가 모두 포함되어야 합니다. 누락 시 `bridge/config.local.json`의 `allowedOrigins`(끝에 `/` 제외)를 확인하고 Bridge를 재시작하세요.
3. **브라우저 호환성 확인**:
   - **Chrome / Edge / Arc**: HTTPS → `http://127.0.0.1:4174` 연결 지원. 로컬 네트워크 접근 권한 팝업이 뜨면 **허용**을 누르고 새로고침하세요.
   - **Safari**: Mixed Content 정책으로 HTTPS → `http://127.0.0.1` 요청을 차단해 시뮬레이션으로 폴백합니다. Chrome 계열 브라우저를 사용하거나 `http://127.0.0.1:4174/`로 직접 접속하세요.
4. **커넥터 상태 및 로그 확인**: `http://127.0.0.1:4174/api/tower/health`의 `sources[].state`·`detail` 및 `~/.ai-agents-tower/bridge.err.log`를 확인하세요.

### 키보드 단축키

화면에서 `?`를 눌러 전체 단축키를 확인할 수 있습니다: `1`–`6` 층 이동, `0` 전체 타워, `[` / `]` 층 위/아래 이동, `←` / `→` 에이전트 순환, `W` 다음 대기 에이전트, `S` 다음 멈춘 에이전트, `/` 검색, `C` 채팅, `T` 라이트/다크 테마 전환, `Esc` 필터 해제/뒤로 가기.

## 원클릭 생성 프롬프트

AI 코딩 에이전트에 붙여넣어 이 프로젝트와 동일한 스타일의 인터랙티브 타워를 바로 생성하고 싶다면, 최신 개선 사항(건물 외부 층 표지판, 상단 상태 필터 연동, 검색 드롭다운, 우측 상단 사용 개요 카드, Bridge 자동 감지)을 반영해 다듬은 영문·중문 프롬프트를 [docs/prompts.md](docs/prompts.md)에서 복사할 수 있습니다:

- [English Prompt (영문 프롬프트)](docs/prompts.md#english-prompt)
- [中文提示词 (중문 프롬프트)](docs/prompts.md#中文提示词)

## API 레퍼런스

### Bridge HTTP 및 SSE 엔드포인트

| 메서드 및 경로 | 설명 |
| --- | --- |
| `GET /api/tower/snapshot` | 병합된 정규 스냅샷 (buildings, sources, agents, tasks, questions, routines, events, finished, spend, stats) |
| `GET /api/tower/stream` | 갱신된 스냅샷을 푸시하는 SSE 스트림 |
| `GET /api/tower/health` | 소스별 상태, 권한 목록, 성능 저하 여부 요약 |
| `POST /api/tower/actions/answer-card` | 열린 카드에 응답 (`source`, `cardId`, `choice` 또는 `text`, `idempotencyKey`) |
| `POST /api/tower/actions/approve-card` | 추천 옵션으로 카드 승인 (`source`, `cardId`, `idempotencyKey`) |
| `POST /api/tower/actions/resolve-card` | 사유와 함께 카드 종료 (`source`, `cardId`, `reason`, `idempotencyKey`) |
| `POST /api/tower/actions/cancel-run` | 실행 중인 작업 취소 (`source`, `runId`, `idempotencyKey`) |
| `POST /api/tower/actions/rule-action` | 규칙 제어 (`source`, `rule`, `action`: `pause` \| `resume` \| `run`, `idempotencyKey`) |

### 커넥터 권한(Capability) 매트릭스

| 커넥터 | `read` | `answer-card` | `approve` | `resolve-card` | `cancel-run` | `rule-action` | `chat` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `autoloop` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `hermes` | ✓ | — | — | — | — | — | — |
| `opentoken` | ✓ | — | — | — | — | — | — |

새 에이전트 서비스를 추가하려면 `createConnector({ id, config, mapping })`를 내보내는 `bridge/connectors/<type>.mjs`를 작성하고 `bridge/config.json`(또는 `bridge/config.local.json`)에 등록하기만 하면 됩니다. 프론트엔드 수정은 필요하지 않습니다.

## 프로젝트 구조

```text
ai-agents-tower/
├── bridge/
│   ├── server.mjs               # 루프백 HTTP / SSE / 액션 라우터
│   ├── config.json              # 기본 빌딩 및 커넥터 설정
│   ├── mapping.json             # 기본 에이전트/프로파일 → 층 매핑
│   ├── core/                    # 설정 병합, 스냅샷 병합, 감사 로그, 유틸리티
│   └── connectors/              # autoloop, hermes, opentoken 어댑터
├── src/
│   ├── 00-core.js               # CONFIG, 공유 상태, 포매터
│   ├── 05-i18n.js               # 중국어(기본) 및 영어 번역 레이어
│   ├── 10-sim.js                # 시뮬레이션 상태 머신 (실시간 모드에서는 건너뜀)
│   ├── 20-scene.js              # Canvas 2D 아이소메트릭 타워·로봇·층 표지판
│   ├── 30-ui.js                 # 패널, 상태 필터, 검색 드롭다운, 사용 개요, 채팅
│   ├── 40-live.js               # 실시간 스냅샷 연동, 자동 모드 감지, 액션 피드백
│   ├── shell.html               # HTML 셸 템플릿
│   └── style.css                # 글래스모피즘 라이트/다크 및 반응형 스타일
├── docs/
│   ├── integration.md           # 실시간 연동 아키텍처, 계약 및 보안 경계
│   ├── vision.md                # 공간 UX 로드맵 (온보딩, 회의실, 멀티 빌딩)
│   ├── prompts.md               # 원클릭 생성 프롬프트 (영문·중문)
│   └── images/                  # 문서용 이미지
├── AGENTS.md                    # 모든 AI 코딩 에이전트를 위한 단일 진실 공급원(SSOT)
├── CLAUDE.md                    # AGENTS.md를 참조하는 진입 파일
├── build.mjs                    # src/*를 단일 파일 index.html로 빌드
├── index.html                   # 생성된 단일 파일 앱 (직접 수정 금지)
├── vercel.json                  # Vercel 정적 빌드 설정
└── LICENSE                      # MIT 라이선스
```

## 호환성 및 알려진 제한

| 영역 | 상태 |
| --- | --- |
| Node.js 런타임 | Bridge는 **Node 22+** 필요 (`node:sqlite` 사용); 정적 프론트엔드는 런타임 의존성 없음 |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent) | 현재 읽기 전용 관측만 지원; 승인과 메시징은 Hermes 기본 Feishu/WeChat 채널에서 처리 |
| `opentoken` 사용 개요 카드 | 로컬 머신의 실시간 일일 사용량(캐시 포함)과 TokenRank 공식 단가 기반 예상 비용 표시 (오프라인 폴백 포함) |
| 앱 내 채팅 | 현재 스냅샷 기반 로컬 Q&A (`chat` 커넥터 권한은 향후 확장을 위해 예약됨) |
| 멀티 빌딩 캠퍼스 | 설정과 스냅샷은 다중 빌딩을 지원하지만 현재 Canvas 뷰는 단일 타워 렌더링 |
| 자동화 테스트 | 자동 테스트 스위트는 아직 없으며 `node build.mjs`, `node --check`, Playwright로 검증 |

## FAQ

<details>
<summary><b>Vercel에 배포하면 로컬 에이전트 대신 시뮬레이션이 보이는 이유는 무엇인가요?</b></summary>

Vercel은 정적 `index.html`만 호스팅하므로 로컬 PC의 SQLite DB(`~/.hermes/**/state.db`)나 로컬 CLI에 직접 접근할 수 없습니다. 본인 PC에서 배포된 HTTPS URL을 열면 프론트엔드가 `http://127.0.0.1:4174/api/tower/health`를 자동 탐색해 로컬 Bridge가 실행 중이고 오리진이 허용된 경우 실시간 모드로 전환됩니다. 계속 시뮬레이션이 보인다면 [배포된 HTTPS 도메인에서 로컬 Bridge 자동 연결 (상시 실행 및 문제 해결)](#배포된-https-도메인에서-로컬-bridge-자동-연결-상시-실행-및-문제-해결)을 참고해 백그라운드 서비스, `allowedOrigins`, 브라우저 설정을 점검하세요.
</details>

<details>
<summary><b>4174 포트가 이미 사용 중이면 어떻게 변경하나요?</b></summary>

`TOWER_PORT` 환경 변수로 포트를 지정할 수 있습니다:

```bash
TOWER_PORT=4180 node --no-warnings bridge/server.mjs
```
</details>

<details>
<summary><b><code>node:sqlite</code> 실험적 기능 경고가 출력되어도 괜찮나요?</b></summary>

정상적인 Node 22 안내 메시지입니다. `node --no-warnings bridge/server.mjs`로 실행하면 숨길 수 있습니다.
</details>

<details>
<summary><b>실제 액션의 감사 로그는 어디에 저장되나요?</b></summary>

자격 증명과 카드 본문을 제외한 메타데이터가 소스별로 `~/.ai-agents-tower/audit/<source>.jsonl`에 기록됩니다.
</details>

## 로드맵

- [ ] 로컬 머신과 원격 서버를 아우르는 멀티 빌딩 캠퍼스 뷰 ([docs/vision.md](docs/vision.md))
- [ ] 에이전트 온보딩 연출, 회의실 협업 및 동적 층 확장
- [ ] 커넥터 `chat` 권한 활성화로 타워에서 직접 지시 전송
- [ ] 인증된 터널을 통한 모바일 원격 실시간 접속 가이드

## 기여하기

기여를 환영합니다:

1. 이 저장소를 Fork합니다.
2. 브랜치를 생성합니다: `git checkout -b feat/my-feature`.
3. [AGENTS.md](AGENTS.md)의 규칙을 확인하고 `node build.mjs` 및 `node --check .build-check.js`로 검증합니다.
4. [Conventional Commits](https://www.conventionalcommits.org/) 형식으로 커밋하고 테스트 내용을 포함해 Pull Request를 열어주세요.

## 작성자

**Feifei** ([@xinpengfei520](https://github.com/xinpengfei520))

## 라이선스

```text
MIT License — Copyright (c) 2026 Feifei
```

전체 내용은 [LICENSE](LICENSE)를 참고하세요.

## 감사의 글

- [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop) — 실시간 에이전트 목록, 실행 관리, 승인 카드 및 규칙 제어의 기반이 되는 오픈소스 자동화 허브.
- [Hermes Agent](https://github.com/NousResearch/hermes-agent) — 읽기 전용 세션 및 토큰 관측 데이터를 제공하는 멀티 프로파일 에이전트 프레임워크.
- 이슈를 제보하고 테스트와 아이디어를 공유해 주신 모든 분들께 감사드립니다.

---

이 프로젝트가 도움이 되었다면 ⭐를 눌러 응원해 주세요.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=xinpengfei520/ai-agents-tower&type=Date)](https://star-history.com/#xinpengfei520/ai-agents-tower&Date)
