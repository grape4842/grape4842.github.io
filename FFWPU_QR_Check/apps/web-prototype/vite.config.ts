import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * 사이트 공통 파일(colors.css → font.css → root.css)은 사이트의 /root/ 폴더, 글꼴은 /font/ 폴더 한 곳에만 둔다.
 * 앱은 복사본 없이 "/root/colors.css"처럼 사이트 루트 주소로 부른다.
 * - 배포(GitHub Pages, grape4842.github.io): "/"가 곧 사이트 루트라 그대로 열린다.
 * - 개발·미리보기 서버: 아래 플러그인이 같은 주소를 사이트 루트 폴더의 파일로 돌려준다.
 */
const SITE_DIR = process.env.SITE_DIR ?? resolve(fileURLToPath(new URL(".", import.meta.url)), "..", "..", "..");
const SITE_FILE = /^\/root\/(colors|font|root|map)\.css$|^\/font\/|^\/icon\/country_flags\/[A-Z]{2}\.(gif|png|jpg|svg)$/;
const MIME: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

function serve_site_root(): Connect.NextHandleFunction {
  return (req, res, next) => {
    const path = decodeURIComponent((req.url ?? "").split("?")[0] ?? "");
    if (!SITE_FILE.test(path)) return next();
    const file = resolve(SITE_DIR, `.${path}`);
    // 사이트 폴더 밖으로 나가는 주소(../)는 막는다
    if (!file.startsWith(SITE_DIR + sep) || !existsSync(file) || !statSync(file).isFile()) return next();
    res.setHeader("Content-Type", MIME[extname(file).toLowerCase()] ?? "application/octet-stream");
    createReadStream(file).pipe(res);
  };
}

function site_root_files(): Plugin {
  return {
    name: "site_root_files",
    configureServer(server) {
      server.middlewares.use(serve_site_root());
    },
    configurePreviewServer(server) {
      server.middlewares.use(serve_site_root());
    },
  };
}

// base "./": 어떤 경로에 올려도 동작하도록 상대 경로로 빌드 (사이트 공통 파일만 "/"로 시작하는 주소)
export default defineConfig({
  base: "./",
  plugins: [react(), site_root_files()],
  build: {
    // 지원 대상(최근 2년 Safari·Chrome·Firefox·Edge·Samsung Internet)에 맞춘 문법
    target: ["es2022", "safari16", "chrome111", "firefox114", "edge111"],
    chunkSizeWarningLimit: 300,
    rollupOptions: {
      output: {
        // 자주 안 바뀌는 라이브러리를 따로 묶어 캐시를 오래 쓴다
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/scheduler")) return "react";
          if (id.includes("node_modules/qrcode")) return "qrcode";
          if (id.includes("node_modules/jsqr")) return "jsqr";
        },
      },
    },
  },
});

