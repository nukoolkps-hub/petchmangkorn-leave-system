import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import LeaveApp from "./App";
import LoginScreen from "./components/auth/LoginScreen";
import BootLoadingScreen, {
  BootSplashHost,
} from "./components/shared/BootLoadingScreen";
import ErrorBoundary from "./components/shared/ErrorBoundary";
import { AuthProvider, useAuth } from "./contexts/AuthContext";

/* ─── Auto-reload เมื่อ chunk hash เก่าค้างใน cache ──────────
   หลัง deploy ใหม่ index.html เก่าจะอ้างไฟล์ chunk ที่หายไปแล้ว
   จับ vite:preloadError แล้ว reload เพื่อโหลด HTML ใหม่ · เพิ่ง reload ไปไม่ถึง
   1 นาทีแล้วยังโหลดไม่ได้ = ไม่ใช่ไฟล์เก่า → ปล่อยให้ขึ้นหน้า error แทน
   (ห้ามล้าง flag ตอน "load" — ยิงก่อนหน้า lazy จะโหลด ทำให้ reload วนไม่จบ) */
const RELOAD_KEY = "vite-preload-reloaded";
const RELOAD_GAP_MS = 60_000;
window.addEventListener("vite:preloadError", (event) => {
  const last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
  if (Date.now() - last < RELOAD_GAP_MS) return;
  event.preventDefault();
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
});

/* ─── หน้าทำข้อสอบผ่าน QR — **อยู่นอก AuthGate โดยตั้งใจ** ──────────
   พนักงานสแกน QR จากมือถือตัวเองแล้วทำข้อสอบได้โดยไม่ต้อง login · lazy
   เพื่อไม่ให้หน้าข้อสอบ (+ QuizRunner) ถูกดึงเข้า chunk หลักของทั้งแอป */
const GuestExamPage = React.lazy(
  () => import("./components/quiz/GuestExamPage"),
);

/* ─── Auth Gate — show login or app based on auth state ──── */
function AuthGate() {
  const { user, loading, error, handlingLineCallback } = useAuth();

  if (loading) {
    // ระหว่างแลก code ของ LINE ห้าม auto-reload — code/state ใช้ได้ครั้งเดียว
    // reload กลางคันแล้วรอบถัดไปจะเข้าไม่ได้ ต้องกดล็อกอินใหม่
    return <BootLoadingScreen autoReload={!handlingLineCallback} />;
  }

  if (!user) {
    return <LoginScreen loading={false} error={error} />;
  }

  return <LeaveApp />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <HashRouter>
        <AuthProvider>
          <Routes>
            {/* ไม่ต้อง login — ต้องอยู่เหนือ AuthGate ในลำดับ route */}
            <Route
              path="/exam"
              element={
                <Suspense fallback={<BootLoadingScreen autoReload={false} />}>
                  <GuestExamPage />
                </Suspense>
              }
            />
            <Route
              path="/exam/:code"
              element={
                <Suspense fallback={<BootLoadingScreen autoReload={false} />}>
                  <GuestExamPage />
                </Suspense>
              }
            />
            <Route path="*" element={<AuthGate />} />
          </Routes>
        </AuthProvider>
      </HashRouter>
    </ErrorBoundary>
    {/* ต้องอยู่หลังแอป — ให้ช่วงแรกของ boot ถือหน้าโหลดก่อน */}
    <BootSplashHost />
  </React.StrictMode>,
);
