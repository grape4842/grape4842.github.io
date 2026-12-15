import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Pretendard: 글자 범위별로 나눈 woff2를 앱과 함께 묶어, 화면에 쓰인 글자 묶음만 내려받는다 (외부 CDN 없음)
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./styles.css";
import { App } from "./app";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
