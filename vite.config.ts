import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { bootKeyframesCss } from "./src/utils/bootProgress";

/** เติม keyframes ของแถบโหลดลง index.html — หน้าโหลดต้องวิ่งได้ก่อน JS มา
 *  จึงสร้างตอน build จากสูตรเดียวกับที่มีเทสต์คุม (ไม่ copy ตัวเลขไปวางเอง) */
const bootSplashKeyframes: Plugin = {
  name: "boot-splash-keyframes",
  transformIndexHtml: {
    order: "pre",
    handler: (html) =>
      html.replace("/*BOOT_KEYFRAMES*/", () => bootKeyframesCss("boot-fill")),
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), bootSplashKeyframes],
  resolve: {
    alias: {
      // Firestore Pipelines (ไม่ได้ใช้) ลาก re2js ~150 KB มาด้วย → ตัดออก
      re2js: fileURLToPath(
        new URL("./src/firebase/re2jsStub.ts", import.meta.url),
      ),
    },
  },
  server: {
    port: 5173,
    open: true,
  },
});
