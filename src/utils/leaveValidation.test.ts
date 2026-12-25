import { describe, expect, it } from "vitest";
import { exceedsMaxLeaveDays, getLeaveRangeError } from "./leaveValidation";

describe("getLeaveRangeError", () => {
  it("ช่วงปกติ → ผ่าน (รวม 31 วันพอดี)", () => {
    expect(getLeaveRangeError("2026-06-01", "2026-06-02", [])).toBeNull();
    expect(getLeaveRangeError("2026-07-01", "2026-07-31", [])).toBeNull();
  });
  it("ลาเกิน 15 วันทำการแต่ไม่เกิน 31 วัน → ต้องไม่ถูกบล็อก", () => {
    expect(getLeaveRangeError("2026-06-01", "2026-06-25", [])).toBeNull();
  });
  it("32 วัน → เกินเพดาน", () => {
    expect(exceedsMaxLeaveDays("2026-07-01", "2026-08-01")).toBe(true);
    expect(getLeaveRangeError("2026-07-01", "2026-08-01", [])).toContain("31");
  });
  it("ทับใบเดิมแม้วันเดียว → ไม่ผ่าน · ติดกันแต่ไม่ทับ → ผ่าน", () => {
    const mine = [{ start: "2026-06-03", end: "2026-06-05" }];
    expect(getLeaveRangeError("2026-06-05", "2026-06-08", mine)).toContain(
      "ทับ",
    );
    expect(getLeaveRangeError("2026-06-01", "2026-06-02", mine)).toBeNull();
  });
  it("ร้านปิดทั้งช่วง (เสาร์) → ไม่ผ่าน", () => {
    expect(getLeaveRangeError("2026-06-06", "2026-06-06", [])).toContain(
      "ร้านปิด",
    );
  });
});
