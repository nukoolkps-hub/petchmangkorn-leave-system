/* ─── ตัวกวาด Auth user ที่ไม่ใช่พนักงานแล้ว (`sweepOrphanAuthUsers`) ──────
   ลบพนักงานแล้ว session ที่เปิดค้างต้องถูกถอน — แต่ถ้าเลือกผิดคน = ลบบัญชี
   พนักงานจริง/ADMIN ออกจากระบบ → คุมตัวเลือก (pure) ไว้ตรงนี้               */

import { describe, expect, it } from "vitest";
import { pickOrphanUids } from "../../functions/src/auth/orphanUsers";

describe("pickOrphanUids", () => {
  const users = [
    { uid: "U-emp" },
    { uid: "U-admin" },
    { uid: "U-bootstrap", customClaims: { admin: true } },
    { uid: "U-ex-employee" },
    { uid: "U-ex-with-claims", customClaims: { admin: false, foo: 1 } },
  ];

  it("กวาดเฉพาะคนที่ไม่ได้ผูกพนักงานและไม่ใช่ ADMIN", () => {
    expect(pickOrphanUids(users, ["U-emp"], ["U-admin"])).toEqual([
      "U-ex-employee",
      "U-ex-with-claims",
    ]);
  });

  it("พนักงานที่ยังผูก LINE อยู่ไม่โดน แม้ไม่มี ADMIN ตั้งไว้", () => {
    expect(pickOrphanUids([{ uid: "U-emp" }], ["U-emp"], [])).toEqual([]);
  });

  it("ADMIN ไม่โดน — ทั้งจาก allowlist และจาก claim (bootstrap)", () => {
    const out = pickOrphanUids(users, [], ["U-admin"]);
    expect(out).not.toContain("U-admin");
    expect(out).not.toContain("U-bootstrap");
  });

  it("พนักงานถูกลบหมด (start fresh) → เหลือแต่ ADMIN", () => {
    expect(pickOrphanUids(users, [], ["U-admin"])).toEqual([
      "U-emp",
      "U-ex-employee",
      "U-ex-with-claims",
    ]);
  });
});
