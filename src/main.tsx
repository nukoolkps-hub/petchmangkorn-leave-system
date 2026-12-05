import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import LeaveApp from "./App";
import LoginScreen from "./components/auth/LoginScreen";
import BootLoadingScreen from "./components/shared/BootLoadingScreen";
import ErrorBoundary from "./components/shared/ErrorBoundary";
import { AuthProvider, useAuth } from "./contexts/AuthContext";

/* ─── Auto-reload เมื่อ chunk hash เก่าค้างใน cache ──────────
   หลัง deploy ใหม่ index.html เก่าจะอ้างไฟล์ chunk ที่หายไปแล้ว
   จับ vite:preloadError แล้ว reload ครั้งเดียวเพื่อโหลด HTML ใหม่
   (sessionStorage กัน loop ถ้า reload แล้วยัง error)              */
window.addEventListener("vite:preloadError", (event) => {
  const RELOAD_KEY = "vite-preload-reloaded";
  if (sessionStorage.getItem(RELOAD_KEY)) return;
  event.preventDefault();
  sessionStorage.setItem(RELOAD_KEY, "1");
  window.location.reload();
});
window.addEventListener("load", () => {
  // ถ้าโหลดสำเร็จ ล้าง flag เพื่อให้ครั้งหน้า reload ได้อีก
  sessionStorage.removeItem("vite-preload-reloaded");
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
    return (
      <BootLoadingScreen
        message={
          handlingLineCallback ? "กำลังยืนยันตัวตนกับ LINE..." : "กำลังเข้าสู่ระบบ..."
        }
        autoReload={!handlingLineCallback}
      />
    );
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
  </React.StrictMode>,
);
