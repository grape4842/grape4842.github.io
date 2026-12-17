# QR 출석 플랫폼

고령 방문자와 비개발자 관리자를 위한 QR 출석 자동화 플랫폼 모노레포.

## 현재 상태
- `packages/shared-types` — 공통 타입·유틸, 테스트 69개 통과
- `backend/db/schema.sql` — PostgreSQL 16에서 실행 검증
- `docs/architecture.md` — 구조·데이터 흐름·권한·단계 계획
- `apps/web-prototype` — 방문자 패스·현장 스캐너·관리자 웹을 한 번에 시험하는 웹 프로토타입 (서버 없이 브라우저 저장)

## 웹 프로토타입 실행
```bash
npm install
npm run dev       # http://localhost:5173 을 브라우저로 열기
npm run build     # apps/web-prototype/dist 에 정적 파일 생성
```

## 온라인 시험판 (Vercel)
- 주소: https://ffwpu-qr-check.vercel.app/ (Vercel 팀 nua12, 프로젝트 ffwpu-qr-check)
- 갱신 순서 (`FFWPU_QR_Check`에서):
  1. `npm run build:vercel --workspace apps/web-prototype` → `vercel_dist/`에 앱 + 필요한 공통 파일(root css, 글꼴 woff2, 국기)만 모음 (약 9MB, 커밋하지 않음)
  2. `cd vercel_dist`
  3. `npx vercel link --yes --project ffwpu-qr-check --scope nua12 --global-config C:\Users\Administrator\.vercel_cli`
  4. **`.env.local` 삭제** (link가 토큰을 담아 만든다. 올리면 안 됨)
  5. `npx vercel deploy --prod -y --scope nua12 --global-config C:\Users\Administrator\.vercel_cli`
- `--global-config`: Claude 앱 안에서는 기본 설정 폴더(AppData)에 저장이 안 되어 로그인 정보를 사용자 폴더 `.vercel_cli`에 둔다.
- 무료(Hobby) 요금제는 개인·비상업 용도 조건이 있다. 데이터는 아직 서버 없이 각 브라우저에 저장된다.

## 온라인 시험판 (GitHub Pages)
- 주소: https://grape4842.github.io/FFWPU_QR_Check/app/
- 갱신: `npm run build:pages --workspace apps/web-prototype` → `FFWPU_QR_Check/app/`에 정적 파일 생성 → 커밋 후 master에 push
- 데이터는 서버 없이 각 브라우저에 저장되는 예시 데이터입니다.
- 아이콘 글꼴(Material Symbols Rounded, 채움·굵기 700)은 쓰는 기호만 남겨 `apps/web-prototype/scripts/build_icon_font.py`로 만듭니다.
- 카메라 스캔은 보안상 `localhost` 또는 HTTPS 주소에서만 켜집니다. 휴대폰으로 시험할 때는 Claude에 게시된 링크를 쓰는 편이 간단합니다.
- 기본 틀은 사이트 공통 CSS(`colors.css → font.css → root.css`)입니다. 사이트(`D:\grape4842.github.io`)의 `root/` 폴더에 한 벌만 두고(글꼴은 `font/`), 앱은 복사본 없이 `/root/colors.css`처럼 사이트 주소로 직접 불러옵니다.
  - 배포(GitHub Pages)에서는 `/`가 곧 사이트 루트라 `/root/…`가 그대로 열립니다.
  - 개발·미리보기 서버(`npm run dev`, `npm run preview`)는 `vite.config.ts`의 `site_root_files` 플러그인이 같은 주소를 사이트 루트 파일로 돌려줍니다. 사이트 폴더가 다른 곳에 있으면 `SITE_DIR=경로`.
  - 공통 CSS를 고치면 앱에도 바로 반영됩니다 (다시 복사할 필요 없음).
- 화면(패스·스캐너·관리자·인쇄)은 따로 나눠 내려받고, QR 판독 라이브러리(jsQR)는 BarcodeDetector가 없는 기기에서 카메라를 켤 때만 받습니다.
- 명단·설정은 브라우저(localStorage)에 저장됩니다. 관리자 웹 > 로고·테마 > "데모 데이터 처음 상태로"로 초기화합니다.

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
apps/admin-web에 Next.js(App Router) + Tailwind + TanStack Table로
방문자 명단(샘플 125명, 검색·다중 필터·수정·휴지통 복구)과 CSV 다운로드를 만들고,
공통 로직은 @qr-attendance/shared-types를 사용해 줘. 끝나면 실행 확인 후 멈춰 줘.
```
