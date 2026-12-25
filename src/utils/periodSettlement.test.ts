import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "../constants";
import type { Employee, LeaveEntry, StoreCalendar } from "../types";
import type { LeavePeriod } from "./payrollPeriod";
import {
  buildSettlement,
  diffSettlement,
  isSnapshotLocked,
  makeSnapshot,
  shouldBackfillSnapshot,
  shouldFinalizeSnapshot,
} from "./periodSettlement";

// มิ.ย. 2026: จ.08 → ศ.12 เป็นวันธรรมดาติดกัน 5 วัน · อา.07 / อา.14 เป็นวันอาทิตย์
const JUNE: LeavePeriod = { start: "2026-06-01", end: "2026-06-30" };

function emp(id: string, nickname?: string): Employee {
  return {
    id,
    name: `พนักงาน ${id}`,
    nickname,
    avatar: "",
    avatarType: "text",
    avatarImageUrl: null,
    role: "",
  };
}

function leave(employeeId: string, start: string, end = start): LeaveEntry {
  return {
    id: `${employeeId}-${start}`,
    employeeId,
    employeeName: employeeId,
    type: "personal",
    start,
    end,
    days: 1,
  };
}

const QUOTA = BUSINESS_RULES.WEEKDAY_LEAVE_QUOTA;
const WEEKDAY_RATE = BUSINESS_RULES.OVER_QUOTA_WEEKDAY_DEDUCTION;
const FULL_BONUS =
  BUSINESS_RULES.NO_WEEKDAY_LEAVE_BONUS +
  BUSINESS_RULES.PERFECT_ATTENDANCE_TOPUP;

describe("buildSettlement", () => {
  it("โบนัสให้คนที่ไม่ลาเลย · หักคนที่ลาวันธรรมดา", () => {
    const employees = [emp("a", "เอ"), emp("b", "บี")];
    // เอลาวันธรรมดา 2 วัน (โควต้า 1 → หัก 1 วัน) · บีไม่ลาเลย
    const leaves = [leave("a", "2026-06-08"), leave("a", "2026-06-09")];
    const { rows, totals } = buildSettlement(employees, leaves, null, JUNE);

    const a = rows.find((r) => r.id === "a");
    const b = rows.find((r) => r.id === "b");
    expect(a?.deduction.weekdayDays).toBe(2 - QUOTA);
    expect(a?.bonus).toBe(0);
    expect(a?.net).toBe(-(2 - QUOTA) * WEEKDAY_RATE);
    expect(b?.bonus).toBe(FULL_BONUS);
    expect(b?.net).toBe(FULL_BONUS);

    expect(totals.deducted).toBe((2 - QUOTA) * WEEKDAY_RATE);
    expect(totals.bonus).toBe(FULL_BONUS);
    expect(totals.net).toBe(FULL_BONUS - (2 - QUOTA) * WEEKDAY_RATE);
  });

  it("ใช้ชื่อเล่นก่อน แล้วค่อย fallback ชื่อจริง", () => {
    const { rows } = buildSettlement(
      [emp("a", "เอ"), emp("b")],
      [],
      null,
      JUNE,
    );
    expect(rows.map((r) => r.name).sort()).toEqual(["พนักงาน b", "เอ"]);
  });

  it("เรียงคนที่สุทธิติดลบมากสุดขึ้นก่อน", () => {
    const employees = [emp("clean"), emp("bad")];
    const leaves = [
      leave("bad", "2026-06-08"),
      leave("bad", "2026-06-09"),
      leave("bad", "2026-06-10"),
    ];
    const { rows } = buildSettlement(employees, leaves, null, JUNE);
    expect(rows[0].id).toBe("bad");
    expect(rows[1].id).toBe("clean");
  });

  it("นับเฉพาะวันที่อยู่ในขอบรอบ — ใบลาคร่อมรอบถูก clamp", () => {
    const employees = [emp("a")];
    // ลา 8-12 มิ.ย. แต่รอบจบวันที่ 9 → นับแค่ 8, 9 = 2 วัน (หัก 1 วัน)
    const closed: LeavePeriod = { start: "2026-06-01", end: "2026-06-09" };
    const leaves = [leave("a", "2026-06-08", "2026-06-12")];
    const { rows } = buildSettlement(employees, leaves, null, closed);
    expect(rows[0].deduction.weekdayDays).toBe(2 - QUOTA);
  });
});

describe("makeSnapshot", () => {
  it("ยอดที่ล็อกไม่ขยับตามปฏิทินร้านที่แก้ย้อนหลัง", () => {
    const employees = [emp("a", "เอ")];
    const leaves = [leave("a", "2026-06-08"), leave("a", "2026-06-09")];

    const snapshot = makeSnapshot(
      "2026-06",
      JUNE,
      buildSettlement(employees, leaves, null, JUNE),
      { closedOn: "2026-06-30", pending: false, closedAt: 1_780_000_000_000 },
    );
    expect(snapshot.totals.deducted).toBe((2 - QUOTA) * WEEKDAY_RATE);
    expect(snapshot.start).toBe("2026-06-01");
    expect(snapshot.end).toBe("2026-06-30");
    expect(snapshot.closedAt).toBe(1_780_000_000_000);

    // admin ปิดร้านวันที่ 9 ย้อนหลัง → ยอด "สด" ลดลง แต่ snapshot ต้องเท่าเดิม
    const cal = { extraClosedWeekdays: ["2026-06-09"] } as StoreCalendar;
    const live = buildSettlement(employees, leaves, cal, JUNE);
    expect(live.totals.deducted).toBe(0);
    expect(snapshot.totals.deducted).toBe((2 - QUOTA) * WEEKDAY_RATE);
  });
});

describe("diffSettlement", () => {
  const employees = [emp("a", "เอ"), emp("b", "บี")];
  const leaves = [leave("a", "2026-06-08"), leave("a", "2026-06-09")];
  const snapshot = makeSnapshot(
    "2026-06",
    JUNE,
    buildSettlement(employees, leaves, null, JUNE),
    { closedOn: "2026-06-30", pending: false },
  );

  it("ไม่มีอะไรขยับ → ไม่มี drift", () => {
    const live = buildSettlement(employees, leaves, null, JUNE);
    expect(diffSettlement(snapshot, live)).toEqual([]);
  });

  it("จับได้เมื่อยอดของคนเดิมเปลี่ยนหลังปิดรอบ", () => {
    // ลบใบลาใบที่สองออกหลังปิดรอบ → เอเหลือ 1 วัน (อยู่ในโควต้า ไม่ถูกหัก)
    const live = buildSettlement(employees, [leaves[0]], null, JUNE);
    const drift = diffSettlement(snapshot, live);
    expect(drift).toHaveLength(1);
    expect(drift[0]).toMatchObject({
      id: "a",
      name: "เอ",
      lockedNet: -(2 - QUOTA) * WEEKDAY_RATE,
      liveNet: 0,
    });
  });

  it("จับได้เมื่อมีคนถูกเพิ่มเข้าระบบหลังปิดรอบ", () => {
    const live = buildSettlement(
      [...employees, emp("c", "ซี")],
      leaves,
      null,
      JUNE,
    );
    const drift = diffSettlement(snapshot, live);
    expect(drift).toHaveLength(1);
    expect(drift[0].id).toBe("c");
    expect(drift[0].lockedNet).toBeUndefined();
    expect(drift[0].liveNet).toBe(FULL_BONUS);
  });

  it("จับได้เมื่อมีคนถูกลบออกหลังปิดรอบ", () => {
    const live = buildSettlement([employees[0]], leaves, null, JUNE);
    const drift = diffSettlement(snapshot, live);
    expect(drift).toHaveLength(1);
    expect(drift[0].id).toBe("b");
    expect(drift[0].liveNet).toBeUndefined();
    expect(drift[0].lockedNet).toBe(FULL_BONUS);
  });
});

// ── หน่วงล็อกจนพ้นวันที่กดปิดรอบ (เที่ยงคืน) ──────────────────────
describe("lock timing", () => {
  const settlement = buildSettlement([emp("a", "เอ")], [], null, JUNE);

  it("ตั้ง lockedFrom เป็นวันถัดจากวันที่กดปิดรอบ", () => {
    // รอบจบวันที่ 27 · กดปิดวันที่ 27 → ล็อกวันที่ 28
    const closed = { start: "2026-06-01", end: "2026-06-27" };
    const draft = makeSnapshot("2026-06", closed, settlement, {
      closedOn: "2026-06-27",
      pending: true,
    });
    expect(draft.closedOn).toBe("2026-06-27");
    expect(draft.lockedFrom).toBe("2026-06-28");
    expect(draft.pending).toBe(true);
  });

  it("ข้ามเดือนได้ถูก — ปิดรอบวันสุดท้ายของเดือน", () => {
    const draft = makeSnapshot("2026-06", JUNE, settlement, {
      closedOn: "2026-06-30",
      pending: true,
    });
    expect(draft.lockedFrom).toBe("2026-07-01");
  });

  it("กดปิดรอบล่วงหน้า → รอจนพ้นวันสุดท้ายของรอบ ไม่ใช่วันที่กด", () => {
    // กดวันที่ 20 แต่ตัดรอบวันที่ 30 → วันลา 21-30 ยังอยู่ในรอบนี้
    // ถ้าล็อกวันที่ 21 ยอดพวกนั้นจะตกหาย
    const draft = makeSnapshot("2026-06", JUNE, settlement, {
      closedOn: "2026-06-20",
      pending: true,
    });
    expect(draft.lockedFrom).toBe("2026-07-01");
    expect(shouldFinalizeSnapshot(draft, "2026-06-21")).toBe(false);
    expect(shouldFinalizeSnapshot(draft, "2026-06-30")).toBe(false);
    expect(shouldFinalizeSnapshot(draft, "2026-07-01")).toBe(true);
  });

  it("กดปิดรอบย้อนหลัง → รอจนพ้นวันที่กด", () => {
    // รอบจบไปแล้ววันที่ 27 แต่เพิ่งมากดวันที่ 30 → ยังต้องแก้ได้ทั้งวันที่ 30
    const closed = { start: "2026-06-01", end: "2026-06-27" };
    const draft = makeSnapshot("2026-06", closed, settlement, {
      closedOn: "2026-06-30",
      pending: true,
    });
    expect(draft.lockedFrom).toBe("2026-07-01");
  });

  it("ฉบับร่างยังไม่ถือว่าล็อก", () => {
    const draft = makeSnapshot("2026-06", JUNE, settlement, {
      closedOn: "2026-06-27",
      pending: true,
    });
    expect(isSnapshotLocked(draft)).toBe(false);
    expect(isSnapshotLocked({ ...draft, pending: false })).toBe(true);
    expect(isSnapshotLocked(null)).toBe(false);
  });

  it("ยังไม่ถึงเวลาล็อกในวันที่กดปิดรอบ", () => {
    const closed = { start: "2026-06-01", end: "2026-06-27" };
    const draft = makeSnapshot("2026-06", closed, settlement, {
      closedOn: "2026-06-27",
      pending: true,
    });
    expect(shouldFinalizeSnapshot(draft, "2026-06-27")).toBe(false);
    expect(shouldFinalizeSnapshot(draft, "2026-06-28")).toBe(true);
    // เปิดแอปช้าไปหลายวันก็ยังต้องล็อก
    expect(shouldFinalizeSnapshot(draft, "2026-07-15")).toBe(true);
  });

  it("ล็อกแล้วไม่ล็อกซ้ำ", () => {
    const locked = makeSnapshot("2026-06", JUNE, settlement, {
      closedOn: "2026-06-27",
      pending: false,
    });
    expect(shouldFinalizeSnapshot(locked, "2026-07-15")).toBe(false);
    expect(shouldFinalizeSnapshot(null, "2026-07-15")).toBe(false);
  });
});

// ── รอบที่ปิดไว้ตั้งแต่ก่อนมีระบบล็อกยอด (มีแต่วันตัด ไม่มี snapshot) ──
describe("shouldBackfillSnapshot", () => {
  const settlement = buildSettlement([emp("a", "เอ")], [], null, JUNE);
  const closed = { start: "2026-06-01", end: "2026-06-27" };

  it("ยังไม่พ้นวันสุดท้ายของรอบ → ยังไม่เก็บ", () => {
    expect(shouldBackfillSnapshot(closed, undefined, "2026-06-26")).toBe(false);
    expect(shouldBackfillSnapshot(closed, undefined, "2026-06-27")).toBe(false);
  });

  it("พ้นวันสุดท้ายของรอบแล้ว → เก็บยอดล็อกให้", () => {
    expect(shouldBackfillSnapshot(closed, undefined, "2026-06-28")).toBe(true);
    // เปิดแอปช้าไปหลายเดือนก็ยังต้องเก็บ
    expect(shouldBackfillSnapshot(closed, undefined, "2026-09-04")).toBe(true);
  });

  it("มี snapshot อยู่แล้ว → ไม่ใช่หน้าที่ของตัวนี้", () => {
    const draft = makeSnapshot("2026-06", closed, settlement, {
      closedOn: "2026-06-27",
      pending: true,
    });
    expect(shouldBackfillSnapshot(closed, draft, "2026-09-04")).toBe(false);
    expect(
      shouldBackfillSnapshot(
        closed,
        { ...draft, pending: false },
        "2026-09-04",
      ),
    ).toBe(false);
  });

  it("รอบที่ปิดด้วยวันตัด = สิ้นเดือน ก็ล็อกได้เมื่อขึ้นเดือนใหม่", () => {
    // เคสจริง: ปิด ส.ค. 2026 ด้วยวันตัดสิ้นเดือน แล้วเปิดแอปวันที่ 4 ก.ย.
    const august = { start: "2026-08-01", end: "2026-08-31" };
    expect(shouldBackfillSnapshot(august, undefined, "2026-08-31")).toBe(false);
    expect(shouldBackfillSnapshot(august, undefined, "2026-09-01")).toBe(true);
    expect(shouldBackfillSnapshot(august, undefined, "2026-09-04")).toBe(true);
  });
});

describe("diffSettlement — สุทธิบังเอิญเท่ากัน", () => {
  it("ธรรมดา 5 วัน กับ อาทิตย์ 3 วัน สุทธิ −1,200 เท่ากัน แต่ต้องเตือน", () => {
    const june = { start: "2026-06-01", end: "2026-06-30" };
    const emp = [{ id: "e1", name: "ก" }] as Employee[];
    const lv = (start: string, end: string) =>
      ({ employeeId: "e1", start, end }) as LeaveEntry;
    const before = buildSettlement(
      emp,
      [lv("2026-06-01", "2026-06-05")],
      null,
      june,
    );
    const after = buildSettlement(
      emp,
      ["2026-06-07", "2026-06-14", "2026-06-21"].map((d) => lv(d, d)),
      null,
      june,
    );
    expect(before.rows[0].net).toBe(after.rows[0].net);
    const snap = makeSnapshot("2026-06", june, before, {
      closedOn: june.end,
      pending: false,
    });
    expect(diffSettlement(snap, after)).toHaveLength(1);
    expect(diffSettlement(snap, before)).toEqual([]);
  });
});
