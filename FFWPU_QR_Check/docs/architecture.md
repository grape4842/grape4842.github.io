# 아키텍처 설계 — QR 출석 플랫폼

> 2026-12-22: 예전 React 시제품(`apps/web-prototype`)과 빌드(`app/`)는 지웠습니다. 지금 화면은 `prototype/`, 서버는 `server/`입니다. 아래 내용 중 예전 앱에 관한 부분은 기록용입니다.

요구사항 원문(방문자 앱 · 스캐너 앱 · PC 관리자 웹)을 기준으로 하고, 앞선 검토 보고서의 수정 사항을 반영했다.

## 1. 모노레포 구조

```text
FFWPU_QR_Check/
├─ package.json                 npm workspaces 루트
├─ CLAUDE.md                    코드 작성 규칙 (Claude Code용)
├─ docs/
│  ├─ architecture.md           이 문서
│  └─ reference-ui/             (원본 키트의 HTML 프로토타입 — 화면 흐름 참고용, 코드 복사 금지)
├─ packages/
│  └─ shared-types/             ✅ 1단계 완료: 타입 + 공통 유틸 + 테스트 69개
│     ├─ src/field_schema.ts    동적 항목 타입·정렬·검증·미매칭 값 탐지
│     ├─ src/josa.ts            을/를·이/가·은/는·과/와·으로/로 자동 판별
│     ├─ src/contrast.ts        WCAG 대비 계산 + 7:1 자동 보정(배경 명도 조정)
│     ├─ src/logo_image.ts      가장자리 flood fill 배경 투명화 + 자동 크롭
│     ├─ src/csv.ts             UTF-8 BOM CSV (이스케이프·수식 주입 방지·CRLF)
│     ├─ src/contact.ts         연락처 E.164 정규화·국내 표기·가림, 기기 표시 이름
│     ├─ src/locale.ts          5개 언어·TTS 코드·환영 문구·글자 크기
│     └─ src/models.ts          DB 엔터티 타입
├─ backend/
│  └─ db/schema.sql             ✅ PostgreSQL 16에서 실행·트리거·파기 함수 검증 완료
├─ apps/
│  ├─ web-prototype/            ✅ 웹 프로토타입: 방문자 패스·스캐너·관리자 웹 (Vite + React, 서버 없음)
│  ├─ admin-web/                2단계: Next.js(App Router) + Tailwind + TanStack Table
│  ├─ mobile-visitor/           4단계: android/(Kotlin+Compose) · ios/(Swift+SwiftUI)
│  └─ mobile-scanner/           4단계: android/(ML Kit) · ios/(Vision)
```

네이티브 앱은 TypeScript 패키지를 직접 가져올 수 없으므로, `shared-types`의 **규칙**을 각 플랫폼에 같은 이름으로 옮기고 같은 테스트 케이스(입력→기대값)를 JSON으로 공유한다. (`packages/shared-types/tests/*.test.ts`의 케이스가 기준)

## 2. 데이터 흐름

```text
[관리자 웹] ──항목·테마 저장──▶ [backend API] ──▶ organizations.field_schemas / theme
                                     │
[스캐너 앱] ──GET /org/config──────────┘  (앱 시작·포그라운드 복귀 시 + WebSocket config_updated 이벤트)
     │
     └─ QR 스캔 → POST /check-ins {qr_token, event_id}
                    ├─ attendance_logs INSERT (트리거가 attendance_count 갱신)
                    ├─ 같은 행사 중복이면 is_duplicate=true
                    └─ WebSocket/Push check_in 이벤트 → 방문자 앱 + 스캐너 앱
```

- **환영 화면은 스캐너 앱에도 항상 표시**(이름 + 음성). 방문자 폰이 잠겨 있거나 종이 명찰로 출석해도 안내가 나가도록.
- **오프라인 스캔**: 스캐너 앱은 로컬 큐에 저장 후 재연결 시 일괄 전송. 서버는 `(event_id, visitor_id)` 유니크 인덱스로 중복을 거른다.

## 3. 권한

| 기능 | 방문자 앱 | 스캐너(scanner) | 매니저(manager) | 소유자(owner) |
|---|---|---|---|---|
| 내 QR 보기·언어·글자 크기 | ✅ | | | |
| 프로필 수정·삭제 | ❌ (요구사항) | | ✅ | ✅ |
| 스캔·현장 등록 | | ✅ | ✅ | ✅ |
| 휴지통 복구 | | | ✅ | ✅ |
| CSV 다운로드 | | | ✅ (감사 로그) | ✅ |
| 항목·브랜딩·관리자 계정 | | | | ✅ |
| QR 재발급·기기 연결 해제 | | | ✅ | ✅ |

## 4. 요구사항 대비 보강 사항

| 요구사항 | 보강 |
|---|---|
| 1인 1기기 귀속 | `visitor_devices` 테이블로 분리. `organizations.max_passes_per_device`가 1이면 원래 요구사항과 동일, 2 이상이면 가족 공용 폰 허용 |
| 읽기 전용 방문자 앱 | 폰 교체·분실 대응으로 관리자 웹에 **QR 재발급 / 기기 연결 해제** 추가 |
| 7:1 자동 보정 | 글자색 선택 + **배경 명도 보정**. `accessible_bg_hex` 컬럼 추가 |
| 30일 휴지통 | `purge_deleted_visitors()`로 **영구 파기**까지 정의, 출석 이력도 함께 파기 |
| 참석 행사명 | 프로필 항목과 별개로 `attendance_events`(오늘 열린 행사) 추가 → 행사별 출석 통계 |
| 개인정보 | 일반·민감정보·법정대리인 **동의를 분리 저장**(`consents`), 수정·삭제·CSV 반출 **감사 로그** |
| 다국어 | 관리자 정의 항목명도 `label_i18n`으로 번역 가능(없으면 한국어 표시) |
| 호칭 | `terminology`로 "방문자/기관" → 교회 호칭으로 변경 가능 |
| 연락처·기기 정보 | `visitors.contact_phone`(+보호자 연락처·관계 메모), `visitor_devices.device_model`·`device_name`·`os_version`·`app_version`·`last_seen_at`. 연락처는 E.164로 저장하고 관리자 화면에서만 표시(목록은 가림 처리). QR·스캔 화면·출석 스냅샷·기본 CSV에는 넣지 않음 |

## 5. 구현 단계

1. ✅ 모노레포 골격, DB 스키마, `shared-types` 공통 유틸 + 테스트
1-1. ✅ 웹 프로토타입(`apps/web-prototype`)으로 세 화면의 UI·흐름 확정. `src/store/store.ts`의 action 함수가 나중에 API 호출로 바뀌는 자리
2. 관리자 웹: 로그인 골격, 방문자 명단(샘플 125명, 검색·다중 필터·수정·휴지통), CSV 다운로드
3. 관리자 웹: 로고 업로더(Web Worker에서 `process_logo`), 테마 피커(보정 결과 미리보기), 항목 빌더(드래그 정렬·입력 방식 전환), A4 QR 명찰 인쇄
4. backend(NestJS) API·WebSocket, 동의·감사 로그
5. 스캐너 앱, 방문자 앱 (Android → iOS)

## 6. 7:1 보정 결과 예시

| 선택 색 | 적용 배경 | 글자 | 대비 |
|---|---|---|---|
| #1d4ed8 | #1c4bd1 | #fff | 7.05:1 |
| #047857 | #03654a | #fff | 7.08:1 |
| #e11d48 | #af1638 | #fff | 7.01:1 |
| #7c3aed | #6a1fea | #fff | 7.00:1 |
| #facc15 | #facc15 (그대로) | #000 | 13.71:1 |
