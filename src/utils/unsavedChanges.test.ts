import { describe, expect, it } from "vitest";
import { hasUnsaved, registerUnsaved } from "./unsavedChanges";

describe("unsavedChanges", () => {
  it("ไม่มีของค้าง = ไม่เตือน", () => {
    expect(hasUnsaved("section")).toBe(false);
    expect(hasUnsaved("panel")).toBe(false);
  });

  it("ฟอร์มใน section → เตือนทั้งเปลี่ยนหมวดและเข้ามุมมองพนักงาน", () => {
    const off = registerUnsaved("salary", "section");
    expect(hasUnsaved("section")).toBe(true);
    expect(hasUnsaved("panel")).toBe(true);
    off();
    expect(hasUnsaved("panel")).toBe(false);
  });

  it("ร่างที่รอดตอนเปลี่ยนหมวด → เตือนเฉพาะตอนออกจาก AdminPanel", () => {
    const off = registerUnsaved("employee", "panel");
    expect(hasUnsaved("section")).toBe(false);
    expect(hasUnsaved("panel")).toBe(true);
    off();
  });

  it("หลายฟอร์มค้าง — บันทึกอันเดียวยังต้องเตือนอันที่เหลือ", () => {
    const a = registerUnsaved("a", "section");
    const b = registerUnsaved("b", "section");
    a();
    expect(hasUnsaved("section")).toBe(true);
    b();
    expect(hasUnsaved("section")).toBe(false);
  });
});
