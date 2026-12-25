/* ─── Progress ของหน้าโหลดตอนเปิดแอป — logic ล้วน ──────────────────────
   ไม่มี progress จริง (Firebase ไม่บอกว่าไปถึงไหน) → เป็นเส้นโค้งที่ค่อยๆ
   เข้าใกล้ 99% · วาดด้วย **CSS keyframes ล้วน** (compositor thread) ไม่ใช่
   setState ทีละ tick เพราะ
   1. หน้าโหลดขึ้นก่อน JS มาถึง — ต้องวิ่งได้เองตั้งแต่เฟรมแรก
   2. ตอน boot main thread ทำงานหนัก (parse chunk หลัก + init Firebase) timer
      ถูกเลื่อน = แถบหยุดแล้วกระโดด
   keyframes ถูกแทนลง `index.html` ตอน build/dev โดย plugin ใน `vite.config.ts` */

/** % ตอนเริ่ม — กัน flash ที่ 0% และให้เห็นทันทีว่า "เริ่มแล้ว" */
export const BOOT_PROGRESS_START = 5;

/** phase 1: 5% → 95% เร็ว (time constant ≈ 1.3 วิ · เท่าของเดิมที่ +6%/80ms) */
const FAST_TAU_MS = 1290;
/** phase 2: คลานจาก 94% → 99% ช้าๆ (กัน "ค้างที่ 95%") */
const SLOW_TAU_MS = 7960;
/** จุดต่อของ 2 phase = เวลาที่ phase 1 ถึง 94% (เส้นโค้งต่อกันสนิท) */
const PHASE_SWITCH_MS = FAST_TAU_MS * Math.log(90);

/** ความยาว animation ของ bar — หลังจากนี้ค้างไว้ที่ ~99% */
export const BOOT_ANIMATION_MS = 60_000;

/** % ณ เวลาที่ผ่านไป (ms) · เพิ่มขึ้นเสมอ · ไม่เกิน 99 */
export function bootProgressAt(elapsedMs: number): number {
  const t = Math.max(0, elapsedMs);
  if (t <= PHASE_SWITCH_MS) {
    return 95 - (95 - BOOT_PROGRESS_START) * Math.exp(-t / FAST_TAU_MS);
  }
  return 99 - 5 * Math.exp(-(t - PHASE_SWITCH_MS) / SLOW_TAU_MS);
}

/** keyframes ที่ค่อยๆ เปิดโลโก้สีทองจากซ้ายไปขวา — ได้ 2 ชุด:
 *  `<name>` เลื่อนกรอบ (overflow hidden) เข้ามา · `<name>-in` เลื่อนโลโก้ข้างใน
 *  สวนกลับเท่ากันพอดี → โลโก้อยู่นิ่ง มีแต่ขอบที่เปิดเพิ่ม · ใช้ transform ล้วน
 *  (`clip-path`/`width` ไม่ลื่นบน Safari ตอน JS ยุ่ง)
 *  ช่วงแรกที่โค้งชันวางจุดถี่                                             */
export function bootKeyframesCss(name: string): string {
  const times: number[] = [];
  for (let t = 0; t < 6000; t += 200) times.push(t);
  for (let t = 6000; t < 20_000; t += 1000) times.push(t);
  for (let t = 20_000; t <= BOOT_ANIMATION_MS; t += 5000) times.push(t);
  const rule = (ruleName: string, sign: 1 | -1) => {
    const stops = times.map((t) => {
      const at = ((t / BOOT_ANIMATION_MS) * 100).toFixed(3);
      const x = (sign * (100 - bootProgressAt(t))).toFixed(2);
      return `${at}%{transform:translateX(${x}%)}`;
    });
    return `@keyframes ${ruleName}{${stops.join("")}}`;
  };
  return rule(name, -1) + rule(`${name}-in`, 1);
}
