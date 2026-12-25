/* ─── BootLoadingScreen — "ยังโหลดอยู่" ของหน้าโหลดตอนเปิดแอป ─────────────
   **component นี้ไม่ได้วาดหน้าโหลดเอง** — หน้าโหลดจริงมีชิ้นเดียวใน `index.html`
   (`#boot-splash`) · render ตัวนี้ = ถือหน้าโหลดนั้นไว้ (`utils/bootSplash.ts`)
   unmount = ปล่อย → AuthGate → App → chunk หน้าแรก ต่อกันเป็นการโหลดครั้งเดียว
   สิ่งที่ตัวนี้วาดเอง (portal เข้าไปในหน้าโหลด) มีแค่ข้อความตอนค้าง:
   - ค้าง 10s → เช็คว่าต่อเน็ตได้จริงไหม (`utils/bootRecovery.ts`)
     ต่อได้ → โหลดใหม่ให้ 1 ครั้ง · ต่อไม่ได้ → บอกว่าเน็ตไม่เสถียร แล้วเช็คซ้ำ
     เรื่อยๆ เน็ตกลับมาเมื่อไหร่โหลดต่อให้เอง
   - `autoReload={false}` (ระหว่างแลก code จาก LINE callback ฯลฯ) → ไม่โหลดใหม่
     เอง และเริ่มเช็คช้ากว่า — การแลก token ใช้เวลาได้หลายวินาที (cold start ของ
     Cloud Function) โหลดใหม่กลางทางจะทำให้ login ล้มทั้งรอบ */

import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BOOT_CHECK_URLS } from "../../firebase/config";
import {
  BOOT_CHECK_AFTER_MS,
  BOOT_CHECK_EVERY_MS,
  canReach,
  shouldAutoReload,
} from "../../utils/bootRecovery";
import { type BootPhase, createBootSplash } from "../../utils/bootSplash";

interface Props {
  /** false = ห้ามโหลดใหม่เอง (ใช้ตอนกำลังแลก LINE code · default true) */
  autoReload?: boolean;
}

/** โหลดใหม่อัตโนมัติไปแล้วกี่ครั้งติดกัน — ล้างเมื่อแอปบูตสำเร็จ */
const RELOAD_KEY = "boot-auto-reloaded";

function reloadCount(): number {
  try {
    return Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
  } catch {
    // sessionStorage ปิดอยู่ → นับไม่ได้ = กัน loop ไม่ได้ ไม่ reload เองดีกว่า
    return Number.POSITIVE_INFINITY;
  }
}

/** ล้างตัวนับ — เรียกเมื่อแอป "บูตสำเร็จจริง" เท่านั้น (App.tsx)
 *
 *  ห้ามล้างตอน BootLoadingScreen unmount: boot ปกติมี 2 ช่วงต่อกัน
 *  (AuthGate → App) ช่วงแรกจบแล้วล้าง = ช่วงสองที่ค้างจะ reload ได้อีก
 *  ทุกรอบ → เน็ตช้า ๆ วนไม่จบ */
export function clearBootReloadGuard(): void {
  try {
    sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    // sessionStorage ปิดอยู่ (private mode บางเบราว์เซอร์) — ข้ามไป
  }
}

const bootSplash = createBootSplash((phase: BootPhase) => {
  const el = document.getElementById("boot-splash");
  if (el) el.dataset.phase = phase;
});

/** หน้าโหลดตอนเปิดแอปยังอยู่บนจอไหม — ยังอยู่ = งานที่โหลดต่อให้ถือหน้าเดิมไว้
 *  แทนการขึ้นวงกลมหมุนซ้อนเป็นการโหลดรอบที่ 2 */
export function isBootSplashVisible() {
  return bootSplash.phase() !== "hidden";
}

/** วางไว้ที่ root ครั้งเดียว (นอก ErrorBoundary) — แอป mount แล้วไม่มีใครถือ
 *  หน้าโหลด (รวมถึงตอนแอปพังแล้วขึ้นจอ error) ก็เอาออกให้ */
export function BootSplashHost() {
  useEffect(() => {
    // JS มาถึงแล้ว → ปุ่ม "ลองใหม่" สำรองใน HTML หมดหน้าที่ ตัวนี้คุมแทน
    const el = document.getElementById("boot-splash");
    if (el) el.dataset.live = "";
    bootSplash.settle();
  }, []);
  return null;
}

export default function BootLoadingScreen({ autoReload = true }: Props) {
  // null = ยังไม่ช้าผิดปกติ (ไม่แสดงอะไร)
  const [trouble, setTrouble] = useState<"offline" | "slow" | null>(null);

  // layout effect — ถือก่อน browser วาดเฟรมถัดไป จะได้ไม่มีเฟรมที่ไม่มีใครถือ
  useLayoutEffect(() => bootSplash.hold(), []);

  useEffect(() => {
    let stopped = false;
    let wasDown = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const reachable = await canReach(BOOT_CHECK_URLS);
      if (stopped) return;
      const reloads = reloadCount();
      if (
        shouldAutoReload({ allowed: autoReload, reachable, wasDown, reloads })
      ) {
        sessionStorage.setItem(RELOAD_KEY, String(reloads + 1));
        window.location.reload();
        return;
      }
      wasDown ||= !reachable;
      setTrouble(reachable ? "slow" : "offline");
      timer = setTimeout(check, BOOT_CHECK_EVERY_MS);
    };
    timer = setTimeout(check, autoReload ? BOOT_CHECK_AFTER_MS : 20_000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [autoReload]);

  const slot = document.getElementById("boot-splash-extra");
  if (!slot || !trouble) return null;
  return createPortal(
    <div className="flex flex-col items-center gap-3">
      <div className="text-xs text-gold-lt/90 text-center leading-relaxed">
        {trouble === "offline" ? (
          <>
            สัญญาณอินเทอร์เน็ตไม่เสถียร — กำลังลองต่อใหม่ให้
            <br />
            เน็ตกลับมาแล้วแอปจะเข้าต่อเอง
          </>
        ) : (
          "โหลดนานกว่าปกติ — รออีกสักครู่ หรือกดโหลดใหม่"
        )}
      </div>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="px-4 py-2 rounded-[10px] border-none bg-gold text-maroon-dk text-sm font-extrabold font-[inherit] cursor-pointer active:scale-[0.96] transition-transform shadow-[0_4px_12px_rgba(0,0,0,0.2)]"
      >
        โหลดใหม่
      </button>
    </div>,
    slot,
  );
}
