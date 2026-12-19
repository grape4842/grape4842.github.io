# 접근성 테스트 절차 및 기록

## 1. 테스트 환경

| 환경 | 확인 항목 |
|---|---|
| Windows 11 + Chrome/Edge/Firefox | 키보드, 확대, NVDA, 강제 색상 |
| Android + Chrome | TalkBack, 확대, 터치, 카메라 |
| Android + Samsung Internet | TalkBack, 확대, 카메라 권한, 회전 |
| iOS + Safari | VoiceOver, 확대, Dynamic Type, safe area |
| iPadOS + Safari | VoiceOver, 키보드, 넓은 화면 레이아웃 |

실제 테스트한 OS·브라우저 버전과 기기 모델을 결과에 기록한다. 테스트하지 않은 환경을 지원 완료로 표시하지 않는다.

## 2. 수동 테스트 순서

1. 키보드만 사용해 첫 화면부터 방문자 패스·스캐너·관리자 화면을 이동한다.
2. Tab/Shift+Tab 순서, Enter/Space 동작, Escape 동작을 확인한다.
3. 초점 표시가 헤더·하단 내비게이션·모달에 가려지지 않는지 확인한다.
4. 화면낭독기로 페이지 제목, 탐색, 입력 레이블, 표 헤더, 상태 알림을 확인한다.
5. 브라우저 확대 200%, viewport 320 CSS px, 텍스트 크기 175~200%를 적용한다.
6. Light/Dark 및 운영체제 강제 색상 모드를 확인한다.
7. reduced motion을 활성화하고 전환·토스트·스위치 애니메이션을 확인한다.
8. 카메라 권한 허용·거부·취소, QR 성공·중복·오류를 테스트한다.
9. 관리자 검색·필터·수정·삭제·복구·CSV 작업을 키보드와 화면낭독기로 수행한다.
10. 인쇄 미리보기에서 QR과 이름표의 대비·크기·잘림을 확인한다.

## 3. 자동 검사

- 프로젝트에 이미 설정된 테스트 명령을 사용한다.
- 공통 타입 테스트: 루트 `npm test` (packages/shared-types만 실행).
- 웹 앱 타입 검사: `npm run typecheck --workspace apps/web-prototype`.
- 웹 앱 빌드: 루트 `npm run build` (TypeScript 검사 + Vite build).
- 루트 `npm run typecheck`는 웹 앱이 아닌 shared-types 패키지만 검사한다.
- axe-core 등 자동 검사 도구는 보조 수단으로 사용하고 수동 검사를 대체하지 않는다.
- 자동 검사 결과가 0건이어도 키보드·스크린 리더·확대 검증이 완료된 것은 아니다.

## 4. 자동 검사 실행 명령

저장소 루트에서 실행한다.

- `npm test`: 공통 타입 패키지 테스트.
- `npm run typecheck --workspace apps/web-prototype`: 웹 앱 TypeScript 검사.
- `npm run build`: 웹 앱 TypeScript 검사 및 Vite 빌드.

루트 `npm run typecheck`는 공통 타입 패키지만 검사하므로 웹 앱 타입 검사를 대신하지 않는다.

2026-12-19 GitHub Actions run #11 (`50462616976`)에서 공통 타입 테스트, 웹 앱 TypeScript 검사, 프로덕션 빌드가 모두 통과했다. 같은 실행에서 Playwright Chromium + axe-core로 9개 화면 경로 × 2개 뷰포트(320px·1280px) × 2개 테마(라이트·다크), 총 36개 상태를 검사했다. WCAG 2.0 A/AA, 2.1 A/AA, 2.2 AA axe 검사 위반은 0건이었고 수평 페이지 넘침도 0건이었다.

초기 검사에서 발견한 관리자 로고 파일 입력의 모바일 가로 넘침은 `one_ui_admin.css`에서 최소 너비를 제한해 수정한 뒤 재검사로 통과했다. 이는 Chromium 자동 검사 결과이며 실제 화면낭독기·키보드·카메라 및 Safari·Firefox·Edge·Samsung Internet 테스트를 대신하지 않는다. 아래 결과 기록 양식에 자동 검사와 실기기 검증을 별도로 기록한다.

## 5. 결과 기록 양식

| 항목 | 기록 |
|---|---|
| 날짜 / 담당자 | |
| 브랜치 / 커밋 | |
| 화면 / 경로 | |
| OS / 기기 / 브라우저 | |
| 보조기기 및 버전 | |
| 테스트 시나리오 | |
| 결과 | Pass / Fail / Blocked / Not tested |
| 재현 절차 | |
| 심각도 | Critical / High / Medium / Low |
| 관련 이슈 | |
| 수정 커밋 | |
| 재검증 결과 | |

## 6. 결함 우선순위

- Critical: 출석 처리·개인정보·핵심 작업을 사용할 수 없거나 심각한 접근 장벽이 발생.
- High: 주요 기능을 특정 입력 방식 또는 보조기기로 사용할 수 없음.
- Medium: 우회 경로는 있으나 정보 이해·조작 효율에 큰 지장.
- Low: 시각적 일관성·경미한 안내 개선.

AA 실패 항목은 출시 차단으로 처리한다. AAA 미달은 AA 통과 여부와 별도로 개선 항목에 기록한다.
