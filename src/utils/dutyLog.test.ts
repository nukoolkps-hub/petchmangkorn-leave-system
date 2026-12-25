import { describe, expect, it } from "vitest";
import { buildDutyLog } from "../../functions/src/duty/dutyLog";
import {
  countDutyLog,
  type DutyLogDay,
  type DutyLogEntry,
  dutyLogHistory,
  dutyLogNames,
} from "./dutyLog";

const entry = (over: Partial<DutyLogEntry> = {}): DutyLogEntry => ({
  dutyId: "w",
  dutyName: "ทำความสะอาด",
  kind: "rotation",
  period: "weekly",
  periodStart: "2026-12-01",
  primaryEmpId: "a",
  actualEmpId: "a",
  targetEmpId: null,
  primaryPulledToDuty: false,
  ...over,
});
const day = (date: string, ...entries: DutyLogEntry[]): DutyLogDay => ({
  date,
  entries,
  names: {},
});
const cov = (target: string | null, actual: string | null) =>
  entry({
    dutyId: "cov",
    kind: "coverage",
    primaryEmpId: null,
    targetEmpId: target,
    actualEmpId: actual,
  });

describe("buildDutyLog (ฝั่ง server)", () => {
  const nameOf = (id: string) => (id === "x" ? null : id.toUpperCase());

  it("ตัดรายการที่ไม่มีอะไรเกิดขึ้น และเก็บชื่อทุกคนที่เกี่ยวข้อง", () => {
    const log = buildDutyLog(
      "2026-12-01",
      [
        entry({ actualEmpId: "b" }),
        entry({ dutyId: "empty", primaryEmpId: null, actualEmpId: null }),
        cov(null, null),
        cov("c", "x"),
      ],
      nameOf,
      1,
    );
    expect(log.entries.map((e) => e.dutyId)).toEqual(["w", "cov"]);
    expect(log.names).toEqual({ a: "A", b: "B", c: "C" });
  });

  it("ไม่พา field อื่นของ snapshot (เช่น pool) ลงบันทึก", () => {
    const withPool = { ...entry(), pool: [{ id: "a" }] };
    const log = buildDutyLog("2026-12-01", [withPool], nameOf, 1);
    expect(log.entries[0]).toEqual(entry());
  });

  it("ร้านปิด → ยังมีบันทึกของวันนั้น แต่ไม่มีรายการ", () => {
    expect(buildDutyLog("2026-12-05", [], nameOf, 1)).toMatchObject({
      date: "2026-12-05",
      entries: [],
    });
  });
});

describe("countDutyLog", () => {
  it("แยกวันที่ทำเองกับวันที่ไปแทน · ไม่มีคนทำ = ไม่นับให้ใคร", () => {
    const people = countDutyLog([
      day("2026-12-01", entry()),
      day("2026-12-02", entry({ actualEmpId: "b" })),
      day("2026-12-03", entry({ actualEmpId: null })),
      day("2026-12-04", entry()),
    ]).get("w")?.people;
    expect(people?.get("a")?.primaryDates).toEqual([
      "2026-12-01",
      "2026-12-04",
    ]);
    expect(people?.get("b")?.primaryDates).toEqual([]);
    expect(people?.get("b")?.subDates.get("a")).toEqual(["2026-12-02"]);
    expect(people?.size).toBe(2);
  });

  it("แทนคนลา: 2 คนลาวันเดียวกัน นับแยกตามคนที่ถูกแทน", () => {
    const people = countDutyLog([
      day("2026-12-01", cov("a", "b"), cov("c", "d")),
    ]).get("cov")?.people;
    expect(people?.get("b")?.subDates.get("a")).toEqual(["2026-12-01"]);
    expect(people?.get("d")?.subDates.get("c")).toEqual(["2026-12-01"]);
  });
});

describe("dutyLogHistory", () => {
  it("รอบเดิมคนเดิม = 1 รายการ (ข้ามวันปิดได้) · ขึ้นรอบใหม่ = แยก", () => {
    const { rotation } = dutyLogHistory([
      day("2026-12-04", entry()),
      day("2026-12-05"), // เสาร์ปิด
      day("2026-12-06", entry()),
      day("2026-12-08", entry({ periodStart: "2026-12-08" })),
    ]);
    expect(rotation.map((r) => [r.start, r.end])).toEqual([
      ["2026-12-04", "2026-12-06"],
      ["2026-12-08", "2026-12-08"],
    ]);
  });

  it("คนหลักเปลี่ยนกลางรอบ → แยกรายการ", () => {
    const { rotation } = dutyLogHistory([
      day("2026-12-01", entry()),
      day("2026-12-02", entry({ primaryEmpId: "b", actualEmpId: "b" })),
    ]);
    expect(rotation.map((r) => r.primaryEmpId)).toEqual(["a", "b"]);
  });

  it("คนแทนต่อเนื่อง = ช่วงเดียว · แยกเหตุลากับติดหน้าที่อื่น", () => {
    const { rotation } = dutyLogHistory([
      day("2026-12-01", entry({ actualEmpId: "b" })),
      day("2026-12-02", entry({ actualEmpId: "b" })),
      day("2026-12-03", entry({ actualEmpId: "b", primaryPulledToDuty: true })),
    ]);
    expect(rotation[0].coverage).toEqual([
      {
        start: "2026-12-01",
        end: "2026-12-02",
        substituteEmpId: "b",
        pulledToDuty: false,
      },
      {
        start: "2026-12-03",
        end: "2026-12-03",
        substituteEmpId: "b",
        pulledToDuty: true,
      },
    ]);
  });

  it("เวรแทนคนลา: รวมวันติดกัน ตัดเมื่อเปลี่ยนคนแทน", () => {
    const { coverage } = dutyLogHistory([
      day("2026-12-01", cov("a", "b")),
      day("2026-12-02", cov("a", "b")),
      day("2026-12-03", cov("a", null)),
    ]);
    expect(coverage.map((c) => [c.start, c.end, c.substituteEmpId])).toEqual([
      ["2026-12-01", "2026-12-02", "b"],
      ["2026-12-03", "2026-12-03", null],
    ]);
  });
});

it("dutyLogNames — ชื่อล่าสุดชนะ", () => {
  const names = dutyLogNames([
    { ...day("2026-12-01"), names: { a: "เก่า", b: "บี" } },
    { ...day("2026-12-02"), names: { a: "ใหม่" } },
  ]);
  expect([...names]).toEqual([
    ["a", "ใหม่"],
    ["b", "บี"],
  ]);
});
