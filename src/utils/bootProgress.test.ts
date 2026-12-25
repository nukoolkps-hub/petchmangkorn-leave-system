/* ─── Progress หน้าโหลดตอนเปิดแอป ─────────────────────────────────────
   invariant:
   1. เริ่ม 5% · เพิ่มขึ้นเสมอ · ไม่ถึง 100% (ยังโหลดไม่เสร็จ)
   2. เส้นโค้ง 2 phase ต่อกันสนิท ไม่มีจุดกระโดด
   3. กรอบกับโลโก้ข้างในเลื่อนสวนกันเท่ากันทุกจุด — ไม่เท่า = โลโก้ไหล */

import { describe, expect, it } from "vitest";
import {
  BOOT_ANIMATION_MS,
  BOOT_PROGRESS_START,
  bootKeyframesCss,
  bootProgressAt,
} from "./bootProgress";

describe("bootProgressAt", () => {
  it("เริ่มที่ 5% (เวลาติดลบก็ไม่ต่ำกว่านี้)", () => {
    expect(bootProgressAt(0)).toBe(BOOT_PROGRESS_START);
    expect(bootProgressAt(-500)).toBe(BOOT_PROGRESS_START);
  });

  it("เพิ่มขึ้นเสมอ และไม่ถึง 100%", () => {
    let prev = bootProgressAt(0);
    for (let t = 50; t <= BOOT_ANIMATION_MS * 2; t += 50) {
      const p = bootProgressAt(t);
      expect(p).toBeGreaterThanOrEqual(prev);
      expect(p).toBeLessThan(99.0001);
      prev = p;
    }
  });

  it("**ไม่มีจุดกระโดด** — ทุกช่วง 50ms ขยับไม่เกิน 4%", () => {
    for (let t = 0; t <= 20_000; t += 50) {
      expect(bootProgressAt(t + 50) - bootProgressAt(t)).toBeLessThan(4);
    }
  });

  it("phase 1 เร็ว (ถึงครึ่งทางในไม่ถึง 1.5 วิ) · phase 2 คลานถึง ~99%", () => {
    expect(bootProgressAt(1500)).toBeGreaterThan(50);
    expect(bootProgressAt(6000)).toBeGreaterThan(93);
    expect(bootProgressAt(BOOT_ANIMATION_MS)).toBeGreaterThan(98.9);
  });
});

describe("bootKeyframesCss", () => {
  const css = bootKeyframesCss("fill");
  const [outer, inner] = css.split("@keyframes fill-in{");
  const read = (rule: string) =>
    [...rule.matchAll(/([\d.]+)%\{transform:translateX\((-?[\d.]+)%\)\}/g)].map(
      (m) => ({ at: Number(m[1]), x: Number(m[2]) }),
    );

  it("เริ่มที่เปิด 5% จบใกล้ 99%", () => {
    const stops = read(outer);
    expect(stops[0]).toEqual({ at: 0, x: -95 });
    expect(stops[stops.length - 1].at).toBe(100);
    expect(stops[stops.length - 1].x).toBeGreaterThan(-1.2);
  });

  it("เปิดเพิ่มขึ้นเรื่อยๆ ไม่ถอยหลัง", () => {
    const xs = read(outer).map((s) => s.x);
    expect(xs.length).toBeGreaterThan(20);
    for (let i = 1; i < xs.length; i += 1) {
      expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1]);
    }
  });

  it("**โลโก้ข้างในเลื่อนสวนกรอบเท่ากันทุกจุด**", () => {
    const a = read(outer);
    const b = read(inner);
    expect(b.map((s) => s.at)).toEqual(a.map((s) => s.at));
    expect(b.map((s) => s.x)).toEqual(a.map((s) => -s.x));
  });
});
