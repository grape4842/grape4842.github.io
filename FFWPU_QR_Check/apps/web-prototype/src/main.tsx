import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// 글꼴(Pretendard 포함)은 사이트 공통 font.css가 불러온다 (index.html: colors → font → root)
import "./styles.css";
import "./one_ui_tokens.css";
import "./one_ui_components.css";
import "./one_ui_pass.css";
import "./one_ui_scanner.css";
import "./one_ui_admin.css";
import { App } from "./app";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
