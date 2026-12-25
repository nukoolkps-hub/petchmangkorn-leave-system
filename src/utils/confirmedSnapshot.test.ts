/* ─── เน็ตค้าง ≠ ไม่มีข้อมูลพนักงาน ───────────────────────────────────
   พังเงียบ: SDK ส่งลิสต์ว่างจากแคชตอน offline โดยไม่มี error */

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { skipUnconfirmedEmpty } from "./confirmedSnapshot";

const snap = (docs: string[], fromCache: boolean, changes = docs.length) => ({
  docs,
  empty: docs.length === 0,
  metadata: { fromCache },
  docChanges: () => Array.from({ length: changes }),
});

function setup() {
  const got = vi.fn();
  const push = skipUnconfirmedEmpty<ReturnType<typeof snap>>((s) =>
    got(s.docs),
  );
  return { got, push };
}

describe("skipUnconfirmedEmpty", () => {
  it("**เน็ตค้าง**: ว่างจากแคช → ยังไม่บอกแอปว่าไม่มีข้อมูล", () => {
    const { got, push } = setup();
    push(snap([], true));
    expect(got).not.toHaveBeenCalled();
  });

  it("เน็ตกลับมา → ได้ข้อมูลจริง", () => {
    const { got, push } = setup();
    push(snap([], true));
    push(snap(["a"], false));
    expect(got.mock.calls).toEqual([[["a"]]]);
  });

  it("**ยังไม่ผูกบัญชีจริง**: server ยืนยันว่าว่าง → บอกแอป (แม้เคยข้ามชุดแคชไป)", () => {
    const direct = setup();
    direct.push(snap([], false));
    expect(direct.got.mock.calls).toEqual([[[]]]);

    const afterCache = setup();
    afterCache.push(snap([], true));
    afterCache.push(snap([], false));
    expect(afterCache.got.mock.calls).toEqual([[[]]]);
  });

  it("ได้ข้อมูลแล้ว: เปลี่ยนแค่ metadata ไม่ส่งซ้ำ · ข้อมูลเปลี่ยนจริงส่งเสมอ", () => {
    const { got, push } = setup();
    push(snap(["a"], false));
    push(snap(["a"], true, 0)); // เน็ตหลุดกลางทาง
    push(snap(["a"], false, 0)); // กลับมา
    expect(got).toHaveBeenCalledTimes(1);
    push(snap(["a", "b"], false, 1));
    push(snap([], false, 2)); // ถูกลบ/ถอดการผูกบัญชี
    expect(got).toHaveBeenCalledTimes(3);
    expect(got).toHaveBeenLastCalledWith([]);
  });
});

describe('subscription ที่ "ว่าง" แล้วมีผลเสีย', () => {
  // employees = ตัดสินว่าเข้าแอปได้ไหม · leaves = ยอดเงินตอนล็อกรอบ
  it.each([
    ["src/firebase/employees.ts", 2],
    ["src/firebase/leaves.ts", 1],
  ])("%s ใช้ skipUnconfirmedEmpty คู่กับ includeMetadataChanges", (file, n) => {
    const src = readFileSync(file, "utf8");
    expect(src.match(/onSnapshot\(/g)?.length).toBe(n);
    expect(src.match(/skipUnconfirmedEmpty\(/g)?.length).toBe(n);
    expect(src.match(/\{ includeMetadataChanges: true \}/g)?.length).toBe(n);
  });
});
