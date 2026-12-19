# 디자인 시스템 (Apple)

One UI와 Material 디자인은 폐기했습니다. Apple HIG와 Liquid Glass 원칙을 웹으로
재해석한 `css/apple.css`가 단일 기준입니다. Apple 공식 앱이 아닙니다.

## 토큰

- 브랜드: `--csw_purple` `#B03A9D` 절대 유지. 주요 버튼·선택·아이콘 배경에만 사용.
  관리자 테마 변경 시 `--qr_theme_base` 하나로 전체가 따라갑니다.
- 배경: 그룹형 배경(옅은 회색/검정), 카드·목록은 불투명 표면.
- 글자: 본문 라벨과 보조 라벨 모두 대비 7:1 이상을 목표로 한 고체 색.
- 모서리: 카드 1rem, 그룹·컨트롤 0.75rem, 탭 바 알약형.
- 재질: Liquid Glass 근사는 헤더·하단 탭·버튼 행·관리자 탭에만.
  `backdrop-filter` 미지원과 투명도 감소 설정에서는 불투명 배경으로 대체.
- 타이포그래피: Large Title 2.125rem/700, Title 1.375rem/700, 본문 1rem.
  글꼴 선택 옵션(KoddiUD 온고딕·Pretendard)은 유지.
- 모션: 0.2~0.25초, `prefers-reduced-motion`에서 제거.

## 아이콘·글꼴 라이선스

SF Symbols 앱은 macOS 전용이고 웹 재배포 권한이 명확하지 않아 내려받아 쓰지
않았습니다. SF Pro도 웹 서버에 올리지 않았습니다. 기존 인라인 SVG 아이콘을
유지하고 크기·정렬만 맞췄습니다.

## 참고

- https://developer.apple.com/design/human-interface-guidelines/
- https://developer.apple.com/design/human-interface-guidelines/materials
- https://developer.apple.com/sf-symbols/
- 첨부 인수인계서 `FFWPU_QR_Check_Apple_Design_System_Full_Handover.docx`

## QA (2026-12-20)

- 인수인계서 링크 81개를 확인했습니다(Apple HIG 본문, MDN, WCAG 등).
  SF Symbols 27 공식 팩(dmg)을 내려받았으나 macOS 전용이고 웹 재배포
  권한이 명확하지 않아 사이트에는 올리지 않았습니다.
- 실제 페이지 11개를 5가지 크기 × 라이트/다크로 점검했습니다.
  가로 넘침 0건, Axe 위반 0건(수정 전 관리자 label-content-name-mismatch
  7건을 보이는 글자로 시작하는 이름으로 수정).
- 헤더 backdrop-filter가 고정 하단 탭의 포함 블록을 만들어 탭이 헤더에
  겹치던 오류, 탭 라벨 두 줄 접힘, 검색 입력·관리자 탭 알약 반경,
  일반 .btn 규격 누락, 그룹 목록 마지막 구분선 겹침을 수정했습니다.
- 선택 컨트롤은 Apple 규격(라디오·체크 22px, 스위치 51×31px)으로
  맞췄습니다. 파일명 controls-one-ui.css는 기존 링크 유지를 위해 그대로입니다.

## 선택 컨트롤 정정 (2026-12-20)

Apple HIG Toggles 문서 기준, 체크박스와 라디오 버튼은 macOS 컴포넌트입니다.
iOS·iPadOS에서는 켜짐·꺼짐을 목록 행의 스위치(51×31px, 손잡이 27px)로,
단일 선택을 목록 오른쪽 체크 표시로, 다중 선택을 원형 체크 표시로 보여 줍니다.
이전의 22px 라디오·체크 상자는 이 기준과 달라 폐기했습니다. 실제 input과
name/value, 키보드·스크린리더 동작은 그대로 두고 보이는 모양만 바꿨습니다.
스위치 켜짐 색은 기본 초록 대신 앱 강조색인 브랜드 컬러를 씁니다.
스캔 방식 2개와 관리자 탭은 세그먼티드 컨트롤, 요일 선택은 알약 토글로 둡니다.

참고: https://developer.apple.com/design/ ,
https://developer.apple.com/design/human-interface-guidelines/components ,
https://developer.apple.com/design/human-interface-guidelines/toggles ,
https://developer.apple.com/design/human-interface-guidelines/buttons ,
https://developer.apple.com/design/human-interface-guidelines/segmented-controls ,
https://developer.apple.com/design/human-interface-guidelines/materials ,
https://developer.apple.com/design/human-interface-guidelines/accessibility

## 색 체계 (2026-12-20)

사이트 공통 `root/colors.css`는 이 서비스에서 불러오지 않습니다. 그 파일의
purple 시리즈(#6600AA 계열)가 메인 컬러와 어울리지 않기 때문입니다.
메인 컬러는 `--csw_purple` `#B03A9D` 하나이며 절대 변경하지 않습니다.

Apple HIG Color의 의미 기반 동적 색상 구조를 그대로 따릅니다.

- 배경: grouped 계층(전체 → 그룹 → 그룹 안 그룹), 라이트·다크 자동 전환
- 글자: label / secondaryLabel / placeholder, 배경 대비 7:1 이상
- 구분선: separator / opaqueSeparator, 채움: fill, 링크: link
- 강조: accent(메인 컬러), 주요 버튼·선택·스위치 켜짐·초점 표시
- 각 값은 메인 컬러에 흰색·검정을 섞은 밝기 단계나 투명도로만 파생합니다.
  관리자 테마 변경 시 `--qr_theme_base` 하나가 바뀌어 전체가 따라갑니다.
- 오류·성공만 의미 전달을 위해 Apple 시스템 red·green 계열 고대비 값을 씁니다.
- 기존 CSS와 root.css가 참조하던 색 변수(--placeholder, --focus_ring,
  --default_purple 등)는 전부 위 의미 토큰으로 연결했습니다.
- 고대비 설정(prefers-contrast: more)에서는 구분선과 보조 글자를 진하게 합니다.

참고: https://developer.apple.com/design/human-interface-guidelines/color

## DESIGN-apple.md 반영 (2026-12-20)

getdesign.md의 Apple DESIGN.md를 참조했습니다. 문서의 Action Blue
자리는 메인 컬러 `--csw_purple` `#B03A9D`가 대신하며, 파랑으로
바꾸지 않습니다. 문서는 마케팅 웹 기준이라 전면 타일·히어로 배치는 앱에
맞지 않아 가져오지 않고 다음만 반영했습니다.

- 모서리: 카드 rounded.lg 18px, 버튼·검색 알약형
- 간격 토큰 4·8·12·17·24·32·48px, 카드 안쪽 여백 24px
- 제목 weight 600, 음수 자간
- 보조 버튼 투명 배경 + 메인 컬러 테두리
- 그림자는 QR 패스에만 문서의 단일 그림자, 크롬(탭 바·버튼 행·
  다이얼로그)에는 그림자 없음, 장식 그라데이션 없음
- 버튼 누름 scale(0.95), 움직임 감소 설정에서는 제거
- 본문 17px·행간 1.47은 글자 크기 옵션과 행간 150% 규칙 때문에 유지
- 전 페이지 파비콘·apple-touch-icon: 천원궁 로고
