/* ─── หน้าโหลดตอนเปิดแอป — โหลดครั้งเดียว ──────────────────────────────
   พังเงียบ: ช่วงของ boot ต่อกันไม่สนิท → หน้าโหลดหายแล้วขึ้นใหม่ (เห็น 2 รอบ)
   หรือไม่มีใครปล่อย/สั่งออก → ค้างที่หน้าโหลดทั้งที่แอปพร้อมแล้ว */

import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOOT_HANDOFF_MS, BOOT_LEAVE_MS, createBootSplash } from "./bootSplash";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function setup() {
  const phases: string[] = [];
  return { splash: createBootSplash((p) => phases.push(p)), phases };
}

describe("createBootSplash", () => {
  it("เปิดแอปมา = กำลังโหลด (หน้าโหลดอยู่ใน HTML แล้ว ไม่ต้องสั่ง)", () => {
    const { splash, phases } = setup();
    expect(splash.phase()).toBe("loading");
    expect(phases).toEqual([]);
  });

  it("**3 ช่วงต่อกัน = หายครั้งเดียว** ไม่มีการกลับมาโหลดใหม่ระหว่างทาง", () => {
    const { splash, phases } = setup();
    const auth = splash.hold();
    splash.settle();
    vi.advanceTimersByTime(1500);
    // AuthGate → App: ตัวเก่าปล่อยก่อน ตัวใหม่ถือทีหลังใน commit เดียวกัน
    auth();
    const data = splash.hold();
    vi.advanceTimersByTime(900);
    // App → chunk ของหน้าแรก: คนละ commit ห่างกันเล็กน้อย
    data();
    vi.advanceTimersByTime(BOOT_HANDOFF_MS - 1);
    const chunk = splash.hold();
    vi.advanceTimersByTime(400);
    expect(phases).toEqual([]);
    chunk();
    vi.advanceTimersByTime(BOOT_HANDOFF_MS);
    expect(phases).toEqual(["leaving"]);
    vi.advanceTimersByTime(BOOT_LEAVE_MS);
    expect(phases).toEqual(["leaving", "hidden"]);
  });

  it("ไม่มีใครถือเลย (เช่น จอ error) → settle เอาหน้าโหลดออก ไม่ค้าง", () => {
    const { splash } = setup();
    splash.settle();
    vi.advanceTimersByTime(BOOT_HANDOFF_MS + BOOT_LEAVE_MS);
    expect(splash.phase()).toBe("hidden");
  });

  it("StrictMode ถือ → ปล่อย → ถือ ทันที = ยังโหลดอยู่", () => {
    const { splash, phases } = setup();
    splash.hold()();
    splash.hold();
    vi.advanceTimersByTime(10_000);
    expect(phases).toEqual([]);
  });

  it("ปล่อยซ้ำไม่นับเกิน — ตัวอื่นที่ยังถืออยู่ต้องไม่หลุด", () => {
    const { splash, phases } = setup();
    const a = splash.hold();
    splash.hold();
    a();
    a();
    vi.advanceTimersByTime(10_000);
    expect(phases).toEqual([]);
  });

  it("โหลดรอบใหม่หลังหายไปแล้ว (login ใหม่) → ขึ้นอีกครั้ง แล้วหายได้ปกติ", () => {
    const { splash, phases } = setup();
    splash.settle();
    vi.advanceTimersByTime(5000);
    const again = splash.hold();
    expect(splash.phase()).toBe("loading");
    again();
    vi.advanceTimersByTime(5000);
    expect(phases).toEqual([
      "leaving",
      "hidden",
      "loading",
      "leaving",
      "hidden",
    ]);
  });
});

describe("index.html ↔ โค้ดที่คุมหน้าโหลด", () => {
  const html = readFileSync("index.html", "utf8");

  it("มีหน้าโหลดอยู่ใน HTML ตั้งแต่แรก + จุดที่ React เติมปุ่มลองใหม่", () => {
    expect(html).toContain('id="boot-splash"');
    expect(html).toContain('id="boot-splash-extra"');
    // plugin ใน vite.config.ts แทนที่ตัวนี้ด้วย keyframes จริง
    expect(html).toContain("/*BOOT_KEYFRAMES*/");
  });

  it("transition ใน CSS จบก่อนที่โค้ดจะซ่อนหน้าโหลด", () => {
    const m = html.match(/transition: opacity (\d+)ms ease (\d+)ms/);
    expect(Number(m?.[1]) + Number(m?.[2])).toBeLessThanOrEqual(BOOT_LEAVE_MS);
  });
});
