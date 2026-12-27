# One UI 디자인 구현 가이드

## 1. 목표와 범위

- 목표: Samsung One UI의 공개 디자인 원칙과 확인 가능한 인터페이스 패턴을 최대한 충실하게 반영한다.
- 적용 범위: 방문자 패스, 현장 스캐너, 관리자 웹, 인쇄 화면.
- 제품: 반응형 웹 프로토타입. 네이티브 Galaxy 앱과 동일한 동작·시스템 UI를 제공한다고 표현하지 않는다.
- 브랜드: 기존 교회 브랜드 색상 `--csw_purple` 및 `#B03A9D`를 보존한다.
- 접근성: WCAG 2.2 AA를 필수 통과 기준으로 하고 AAA를 목표로 한다.

> 주의: Samsung의 공개 One UI 디자인 가이드와 Developer 문서를 기준으로 삼는다. One UI 9.5의 비공개 내부 사양이나 확인되지 않은 픽셀 값을 공식 규격인 것처럼 단정하지 않는다. 화면별 수치와 스타일은 실제 기준 기기에서 확인한 뒤 기록한다.

## 2. 공식 참고 자료

- [Samsung Developer — One UI overview](https://developer.samsung.com/one-ui/index.html)
- [Samsung Developer — Basic layout](https://developer.samsung.com/one-ui/layout/basic.html)
- [Samsung Developer — Visual depth](https://developer.samsung.com/one-ui/structure/visual-depth.html)
- [Samsung Design — One UI (한국어)](https://design.samsung.com/kr/contents/one-ui/)
- [Samsung One UI Design Guidelines (한국어 PDF)](https://www.design.samsung.com/kr/contents/one-ui/download/oneui_design_guide_kor.pdf)

공식 가이드의 핵심 원칙을 웹 서비스에 맞게 적용한다.

1. 작업 집중: 화면마다 핵심 작업을 명확히 하고 불필요한 장식과 단계를 줄인다.
2. 자연스러운 조작: 자주 쓰는 동작은 화면 아래쪽 또는 엄지손가락이 닿기 쉬운 위치에 둔다.
3. 시각적 편안함: 충분한 여백, 명확한 위계, 다크 모드, 사용자 글자 크기를 지원한다.
4. 반응형: 작은 휴대전화부터 태블릿·PC까지 정보 구조와 조작 방식을 적응시킨다.
5. 일관성: 같은 목적의 컴포넌트는 세 화면에서 같은 시각·동작 규칙을 사용한다.

## 3. One UI 레이아웃 적용

모바일에서는 자주 쓰는 화면 이동을 하단 조작 영역에 배치할 수 있다. 기존 탐색 링크의 의미와 현재 페이지 상태는 그대로 유지하고 safe area를 고려한다.

### 3.1 Viewing area와 Interaction area

- 상단 제목·현재 맥락·요약 정보는 읽기 영역으로 구성한다.
- 검색, 필터, QR 제시, 스캔 시작, 저장 등 실제 조작은 읽기 영역 아래의 조작 영역에 배치한다.
- 모바일에서 제목을 과도하게 크게 만들어 본문과 핵심 조작을 첫 화면 아래로 밀어내지 않는다.
- 스캐너는 카메라 프리뷰와 스캔 상태를 우선하고, 조작 버튼은 한 손 조작이 가능한 위치에 둔다.

### 3.2 표면과 깊이

- 페이지 배경, 카드, 메뉴, 모달의 표면 위계를 구분한다.
- 그림자·블러·반투명 효과는 계층을 표현할 때만 제한적으로 사용한다.
- 반투명 표면 뒤 텍스트의 대비가 배경 이미지나 스크롤 콘텐츠에 따라 달라지지 않도록 불투명 대체 표면을 제공한다.
- `backdrop-filter` 미지원 브라우저에서도 읽기와 조작이 가능해야 한다.
- 모달이 열리면 배경을 비활성화하고 초점을 모달 내부에 유지한다.

### 3.3 모서리·여백·밀도

- 둥근 모서리를 일관된 토큰으로 관리한다.
- 모든 요소를 알약형으로 만들지 않는다. 버튼, 탭, 카드, 입력 필드의 역할에 맞춰 모양을 구분한다.
- 기본 여백은 기존 0.25rem 단위 체계를 따른다.
- 터치 대상은 iOS 27 UI Kit 원본 치수(큰 버튼 50, 입력 칸·목록 행 52)를 따른다. WCAG 2.2 2.5.8의 최소 크기만을 디자인 목표로 삼지 않는다.

## 4. 브랜드 색상과 대비

- 브랜드 기준색 `--csw_purple: #B03A9D`를 바꾸거나 임의로 다른 보라색으로 대체하지 않는다.
- 원본 브랜드 색은 브랜드 식별 요소에 유지하되, 본문 텍스트 색으로 무조건 사용하지 않는다.
- 테마 배경·전경 조합은 `@qr-attendance/shared-types`의 `get_accessible_contrast_color()`와 `derive_theme_tokens()` 흐름을 재사용한다.
- 일반 텍스트는 7:1(AAA)을 목표로 하며, 최소 4.5:1(AA)을 반드시 충족한다.
- 큰 텍스트 및 비텍스트 UI 경계는 WCAG 기준에 따라 별도 측정한다.
- 성공·실패·선택 상태를 색만으로 전달하지 않고 텍스트, 아이콘 또는 형태를 함께 사용한다.

## 5. 화면별 적용 원칙

### 방문자 패스

- QR과 본인 확인에 필요한 정보가 가장 먼저 인지되도록 한다.
- QR은 흰색 배경과 검정 모듈을 유지하고 주변 여백(quiet zone)을 침범하지 않는다.
- 화면 밝기나 색상 테마가 QR의 판독 가능성에 영향을 주지 않도록 한다.
- 글자 크기·언어·테마 설정은 기존 동작을 유지한다.
- 가족·복수 패스 등 기존 기능이 있다면 정보 구조만 개선하고 기능 의미를 변경하지 않는다.

### 현장 스캐너

- 카메라 권한, 카메라 준비, 인식 중, 성공, 중복, 실패, 오프라인 상태를 각각 구분한다.
- 결과는 색상뿐 아니라 명확한 텍스트와 보조기기 알림으로 전달한다.
- 카메라 프리뷰가 없어도 수동 입력 등 현재 지원하는 대체 경로가 있다면 보존한다.
- 스캔 결과가 반복 낭독되지 않도록 라이브 리전 갱신 정책을 정의한다.

### 관리자

- 검색·필터·명단·통계·수정·휴지통·복구·CSV·설정 등 기존 업무 흐름을 유지한다.
- 모바일에서는 표를 무조건 축소하지 말고 카드형 재배치 또는 명시적 가로 스크롤을 사용한다.
- 파괴적 동작은 확인 대화상자와 명확한 대상·결과 안내를 제공한다.
- 권한에 따라 표시되는 기능과 실제 허용되는 작업이 일치해야 한다.

## 6. 상표·에셋·구현 경계

- 삼성 로고, Galaxy 앱 아이콘, One UI 전용 이미지·폰트·소스 리소스를 허가 없이 복제하지 않는다.
- 공개 가이드에서 설명하는 레이아웃·상호작용 원칙을 참고해 자체 CSS와 컴포넌트로 구현한다.
- Material Symbols 등 현재 프로젝트가 사용하는 아이콘 자산은 기존 라이선스와 빌드 절차를 유지한다.
- CSS 모양이 비슷하다는 이유만으로 One UI의 네이티브 동작을 완전히 재현했다고 주장하지 않는다.

## 7. 완료 기준

- 세 화면에서 공통 컴포넌트의 토큰과 상태 표현이 일치한다.
- Light/Dark, 확대, 좁은 화면, 키보드, 스크린 리더 사용에서 기능이 유지된다.
- QR 스캔·출석 처리·관리자 데이터 작업에 기능 회귀가 없다.
- 상세 수치와 시각 기준은 `DESIGN_TOKENS.md`, `COMPONENTS.md`, `RESPONSIVE.md`를 따른다.


## 8. 공식 자료에서 확인한 구체 원칙

다음 공식 문서를 구현 기준으로 추가 확인했다.

- [One UI overview](https://developer.samsung.com/one-ui/index.html): 작업 집중, 자연스러운 조작, 시각적 편안함, 반응형의 네 원칙.
- [Basic layout](https://developer.samsung.com/one-ui/layout/basic.html): 상단 viewing area와 하단 interaction area의 구분.
- [Layout and typography](https://developer.samsung.com/one-ui/accessibility/layout-and-typo.html): 텍스트 확대와 터치 영역 고려.
- [Interaction and control](https://developer.samsung.com/one-ui/accessibility/interaction-and-control.html): 자동으로 사라지는 UI 지양, 복잡한 제스처 대안, 명확한 오류 안내, 화면 전환 피드백.
- [Color system](https://developer.samsung.com/one-ui/color/system.html): 큰 표면은 차분하게, 기능 강조는 의미 있는 작은 영역에 사용.
- [Visual depth](https://developer.samsung.com/one-ui/structure/visual-depth.html): blur·dim·shadow는 계층 구분을 위해 절제해 사용.
- [Motion basics](https://developer.samsung.com/one-ui/motion/basic.html): 일관된 움직임, 작업을 방해하지 않는 전환.
- [Large screen layout](https://developer.samsung.com/one-ui/largescreen-and-foldable/large_screen_layout.html): 고정 치수보다 창 크기·방향에 맞춘 적응형 레이아웃.
- [Samsung One UI 디자인 원칙(한국어)](https://design.samsung.com/kr/contents/one-ui/): 자연스러움, 간결함, 일관성, 감각적 경험.
- [Samsung One UI Design Guidelines PDF](https://www.design.samsung.com/kr/contents/one-ui/download/oneui_design_guide_kor.pdf): 여백·키라인 등 공개 가이드 원문.

One UI 공식 문서의 dp 수치나 네이티브 전용 동작은 웹 CSS에 그대로 복사하지 않는다. CSS px/rem, viewport, 사용자 확대, safe area를 고려해 웹에 맞게 재설계한다.
