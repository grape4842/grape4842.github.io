import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./": 어떤 경로에 올려도 동작하도록 상대 경로로 빌드
export default defineConfig({
  base: "./",
  plugins: [react()],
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
