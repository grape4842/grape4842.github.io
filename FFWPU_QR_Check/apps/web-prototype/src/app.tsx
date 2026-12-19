/** 앱 뼈대: 상단 이동 메뉴 + 경로별 화면 */

import { lazy, Suspense, useEffect, useMemo } from "react";
import { DEFAULT_THEME_HEX, derive_theme_tokens, get_accessible_contrast_color } from "@qr-attendance/shared-types";
import { Announcer } from "./components/announcer";
import { focus_main_heading } from "./components/use_page_title";
import { href, navigate, use_route } from "./lib/router";
import { get_prefs, use_apply_prefs } from "./store/prefs";
import { get_active_theme, use_app_state } from "./store/store";
import { HomePage } from "./pages/home_page";
import { SettingsLayer } from "./components/settings_layer";
import { DisplaySettings } from "./components/display_settings";
// 화면별로 나눠 내려받는다: 방문자 패스만 쓰는 휴대폰은 관리자·스캐너 코드를 받지 않는다
const PassPage = lazy(() => import("./pages/pass/pass_page").then((m) => ({ default: m.PassPage })));
const ScannerPage = lazy(() => import("./pages/scanner/scanner_page").then((m) => ({ default: m.ScannerPage })));
const AdminPage = lazy(() => import("./pages/admin/admin_page").then((m) => ({ default: m.AdminPage })));
const PrintTagsPage = lazy(() => import("./pages/admin/print_tags_page").then((m) => ({ default: m.PrintTagsPage })));

/** 화면 코드를 받는 동안 보이는 안내 (보조기기에는 role=status로 한 번 알림) */
function PageLoading() {
  return (
    <p role="status" className="muted page_loading">
      화면을 불러오는 중입니다…
    </p>
  );
}

const NAV_ITEMS = [
  { path: "/", section: "", label: "처음" },
  { path: "/pass", section: "pass", label: "방문자 패스" },
  { path: "/scanner", section: "scanner", label: "현장 스캐너" },
  { path: "/admin/visitors", section: "admin", label: "관리자 웹" },
];


export function App() {
  const route = use_route();
  const section = route[0] ?? "";
  // 브랜드 원본(--csw_purple)은 보존하고, 주요 조작 색은 WCAG AAA 대비(7:1)에 맞춰 보정한다.
  // 계절·행사 테마는 별도의 패스 그림 띠 색상으로 유지한다 (theme_band.tsx).
  const theme_hex = DEFAULT_THEME_HEX;
  const tokens = useMemo(() => derive_theme_tokens(theme_hex), [theme_hex]);
  const accessible_theme = useMemo(() => get_accessible_contrast_color(theme_hex), [theme_hex]);
  use_apply_prefs({
    theme_bg: accessible_theme.background_hex,
    theme_fg: accessible_theme.foreground_hex,
    accent_light: tokens.accent_text_light,
    accent_dark: tokens.accent_text_dark,
    focus_light: tokens.focus_ring_light,
    focus_dark: tokens.focus_ring_dark,
  });

  // 앱을 열면 바로 패스(QR): 첫 화면으로 들어왔고, 이 기기에 패스가 있을 때만
  useEffect(() => {
    const prefs = get_prefs();
    if (prefs.auto_open_pass && prefs.selected_pass_token && !window.location.hash.replace(/^#/, "")) navigate("/pass");
  }, []);

  // 경로가 바뀌면 h1로 포커스 이동 (첫 진입 제외)
  const route_key = route.join("/");
  useEffect(() => {
    if (route_key) focus_main_heading();
  }, [route_key]);

  // 방문자 패스 외에는 문서 언어 한국어
  useEffect(() => {
    if (section !== "pass") document.documentElement.lang = "ko";
  }, [section]);

  if (section === "print") {
    return (
      <>
        <Suspense fallback={<PageLoading />}>
          <PrintTagsPage />
        </Suspense>
        <Announcer />
      </>
    );
  }

  return (
    <>
      <a className="skip_link" href="#main" onClick={(e) => {
        e.preventDefault();
        document.getElementById("main")?.focus();
      }}>
        본문 바로가기
      </a>
      <header className="app_header no_print" lang="ko">
        <div className="app_header_inner">
          <p className="app_title">QR 출석 · 웹 프로토타입</p>
          <nav className="app_nav" aria-label="화면 이동">
            <ul>
              {NAV_ITEMS.map((item) => (
                <li key={item.path}>
                  <a
                    className="btn btn_small"
                    href={href(item.path)}
                    aria-current={section === item.section ? "page" : undefined}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          {section !== "pass" ? (
            <SettingsLayer label="설정">
              <DisplaySettings locale="ko" />
            </SettingsLayer>
          ) : null}
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<PageLoading />}>
        {section === "pass" ? (
          <PassPage />
        ) : section === "scanner" ? (
          <ScannerPage />
        ) : section === "admin" ? (
          <AdminPage tab={route[1] ?? "visitors"} />
        ) : (
          <HomePage />
        )}
        </Suspense>
      </main>
      <Announcer />
    </>
  );
}

