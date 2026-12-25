import { describe, expect, it, vi } from "vitest";
import { BOOT_MAX_RELOADS, canReach, shouldAutoReload } from "./bootRecovery";

const base = { allowed: true, reachable: true, wasDown: false, reloads: 0 };

describe("shouldAutoReload", () => {
  it("ค้างทั้งที่ต่อเน็ตได้ → โหลดใหม่ให้ 1 ครั้ง ไม่วน", () => {
    expect(shouldAutoReload(base)).toBe(true);
    expect(shouldAutoReload({ ...base, reloads: 1 })).toBe(false);
  });

  it("**เน็ตยังไม่มา → ห้ามโหลดใหม่** (จะได้หน้าขาวแทน)", () => {
    expect(shouldAutoReload({ ...base, reachable: false })).toBe(false);
  });

  it("เน็ตกลับมาหลังหลุด → โหลดใหม่ได้อีก แต่ไม่เกินเพดาน", () => {
    const back = { ...base, wasDown: true };
    expect(shouldAutoReload({ ...back, reloads: 1 })).toBe(true);
    expect(shouldAutoReload({ ...back, reloads: BOOT_MAX_RELOADS })).toBe(
      false,
    );
  });

  it("**กำลังแลก code จาก LINE → ห้ามโหลดใหม่ทุกกรณี**", () => {
    expect(shouldAutoReload({ ...base, allowed: false })).toBe(false);
    expect(shouldAutoReload({ ...base, allowed: false, wasDown: true })).toBe(
      false,
    );
  });
});

describe("canReach", () => {
  const ok = () => Promise.resolve({} as Response);

  it("ต้องต่อได้ครบทุกที่", async () => {
    expect(await canReach(["a", "b"], ok)).toBe(true);
    const oneDown = (u: unknown) =>
      u === "b" ? Promise.reject(new TypeError("offline")) : ok();
    expect(await canReach(["a", "b"], oneDown as typeof fetch)).toBe(false);
  });

  it("**ค้างไม่ตอบ (ไม่มี error) → นับว่าต่อไม่ได้**", async () => {
    vi.useFakeTimers();
    const hang = () => new Promise<Response>(() => {});
    const p = canReach(["a"], hang, 4000);
    await vi.advanceTimersByTimeAsync(4000);
    expect(await p).toBe(false);
    vi.useRealTimers();
  });
});
