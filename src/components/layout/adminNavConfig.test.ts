/* ─── เมนู ADMIN — เมนูหลุดกลุ่ม/ซ้ำกลุ่มแล้วหาไม่เจอโดยไม่มี error ─── */

import { describe, expect, it } from "vitest";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_PINNED_GROUPS,
  getAdminGroupForSection,
  restoreAdminSection,
} from "./adminNavConfig";

describe("ADMIN_NAV_GROUPS", () => {
  const items = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

  it("เมนูและกลุ่มไม่ซ้ำกัน", () => {
    const ids = items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    const groups = ADMIN_NAV_GROUPS.map((g) => g.id);
    expect(new Set(groups).size).toBe(groups.length);
  });

  it("กดชื่อกลุ่มแล้วไปเมนูที่อยู่ในกลุ่มนั้นเอง", () => {
    for (const g of ADMIN_NAV_GROUPS) {
      expect(getAdminGroupForSection(g.defaultSection).id).toBe(g.id);
    }
  });

  it("ชื่อกลุ่มไม่ซ้ำกับชื่อเมนูข้างใน", () => {
    for (const g of ADMIN_NAV_GROUPS) {
      expect(g.items.map((i) => i.label)).not.toContain(g.label);
    }
  });

  it("แถบล่างมือถือ: 4 หมวด (+ ปุ่มเมนู = 5)", () => {
    expect(ADMIN_PINNED_GROUPS).toHaveLength(4);
  });

  it("จำหมวดหลังรีเฟรช: ได้ทุกหัวข้อเดิม · ค่าที่ไม่รู้จัก → ปฏิทิน", () => {
    for (const item of ADMIN_NAV_GROUPS.flatMap((g) => g.items))
      expect(restoreAdminSection(item.id)).toBe(item.id);
    expect(restoreAdminSection(null)).toBe("calendar-view");
    expect(restoreAdminSection("หมวดที่ถูกลบ")).toBe("calendar-view");
  });
});
