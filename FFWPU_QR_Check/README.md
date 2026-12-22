# QR 출석 플랫폼

고령 방문자와 비개발자 관리자를 위한 QR 출석 자동화 플랫폼 모노레포.

## 현재 상태
- `prototype/` — 지금 쓰는 웹 시제품(식구님 QR·스캐너·관리자). 빌드 없이 바로 열리는 HTML/CSS/JS
- `server/` — Cloudflare Worker + D1 서버 (`npm run typecheck`, `npm test`)
- `packages/shared-types` — 공통 타입·유틸과 테스트
- `backend/db/schema.sql` — PostgreSQL 16에서 실행 검증
- `docs/architecture.md` — 구조·데이터 흐름·권한·단계 계획
- 예전 React 시제품(`apps/web-prototype`)과 그 빌드(`app/`)는 2026-12-22에 지웠습니다.
  예전 주소 https://grape4842.github.io/FFWPU_QR_Check/app/ 는 지금 시제품으로 넘겨 줍니다.

## 온라인 시험판 (GitHub Pages)
- 주소: https://grape4842.github.io/FFWPU_QR_Check/prototype/
- 갱신: `prototype/` 파일을 고쳐 master에 push하면 그대로 게시됩니다(빌드 없음).
- 로컬 확인: 저장소 루트에서 `python3 -m http.server 8765` 후 http://127.0.0.1:8765/FFWPU_QR_Check/prototype/
- 기본 틀은 사이트 공통 CSS(`colors.css → font.css → root.css`)입니다. 사이트의 `root/` 폴더에 한 벌만 두고 `../../root/…`로 불러옵니다.

## 공통 유틸 테스트
```bash
npm install
npm test          # 공통 유틸 테스트
npm run typecheck # 타입 검사
```

DB 스키마 적용:
```bash
psql -d qr_attendance -f backend/db/schema.sql
```

## Claude Code로 이어서 작업하기
이 폴더에서 `claude`를 실행한 뒤:

```text
CLAUDE.md와 docs/architecture.md를 읽고 2단계를 진행해 줘.
prototype/와 server/를 기준으로 이어서 작업해 줘.
```
