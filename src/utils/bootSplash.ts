/* ─── หน้าโหลดตอนเปิดแอป — ตัวคุมว่า "ยังโหลดอยู่ไหม" (logic ล้วน) ─────────
   หน้าโหลดมี**ชิ้นเดียว** ฝังอยู่ใน `index.html` (`#boot-splash`) ขึ้นตั้งแต่
   เฟรมแรกก่อน JS มา แล้วอยู่ที่เดิมจนแอปพร้อม · แต่ละช่วงของ boot (เช็ค login →
   ข้อมูลพนักงาน → chunk ของหน้าแรก) แค่ "ถือ" (`hold`) ไว้แล้วปล่อย — ไม่มีใคร
   วาดหน้าโหลดของตัวเอง ผู้ใช้จึงเห็นการโหลดครั้งเดียว ไม่ใช่ 2-3 จอต่อกัน

   ปล่อยครบแล้วยังรอ `BOOT_HANDOFF_MS` ก่อนหาย: ช่วงถัดไปมักเริ่มถือช้ากว่า
   ช่วงก่อนปล่อยไม่กี่ ms (คนละ commit ของ React) ถ้าหายทันทีจะกระพริบ     */

/** เผื่อเวลาให้ช่วงถัดไปเข้ามาถือต่อ ก่อนถือว่าโหลดเสร็จจริง */
export const BOOT_HANDOFF_MS = 120;
/** เวลาจางหาย — ต้องไม่สั้นกว่า transition ของ `#boot-splash` ใน index.html */
export const BOOT_LEAVE_MS = 520;

/** loading = กำลังโหลด · leaving = เสร็จแล้ว กำลังจางหาย · hidden = เอาออกแล้ว */
export type BootPhase = "loading" | "leaving" | "hidden";

export interface BootSplash {
  /** ถือหน้าโหลดไว้ · คืนฟังก์ชันปล่อย (เรียกซ้ำได้ ไม่นับเกิน) */
  hold: () => () => void;
  /** ไม่มีใครถืออยู่ → เริ่มเอาหน้าโหลดออก (เรียกตอนแอป mount ครั้งแรก) */
  settle: () => void;
  phase: () => BootPhase;
}

export function createBootSplash(
  onPhase: (phase: BootPhase) => void,
): BootSplash {
  let holds = 0;
  let phase: BootPhase = "loading";
  let timer: ReturnType<typeof setTimeout> | undefined;

  const go = (next: BootPhase) => {
    phase = next;
    onPhase(next);
  };

  const settle = () => {
    if (holds > 0 || phase !== "loading") return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      go("leaving");
      timer = setTimeout(() => go("hidden"), BOOT_LEAVE_MS);
    }, BOOT_HANDOFF_MS);
  };

  const hold = () => {
    holds += 1;
    clearTimeout(timer);
    // กลับมาโหลดใหม่ (เช่น เพิ่ง login) หรือช่วงถัดไปมาช้ากว่า handoff
    if (phase !== "loading") go("loading");
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holds -= 1;
      settle();
    };
  };

  return { hold, settle, phase: () => phase };
}
