/* ─── ตรวจสูตรเงินเทียบกับการนับแบบอิสระ ───────────────────────────────
   คิดซ้ำด้วยวิธีซื่อ ๆ (ไล่ทีละวันของทั้งปี ไม่แตะ helper ของระบบ) แล้วสุ่ม
   ใบลา/ปฏิทิน/วันตัดรอบจำนวนมาก — ตัวเลขต้องตรงกันทุกกรณี              */
import { describe, expect, it } from "vitest";
import type { Employee, LeaveEntry, StoreCalendar } from "../types";
import {
  getCountedLeaveDays,
  getMonthlySettlement,
  getRequestImpact,
} from "./leaveUtils";
import { getPeriodRange, periodKeyForDate } from "./payrollPeriod";
import { buildSettlement } from "./periodSettlement";

let seed = 20261225;
function rnd(n: number): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return Math.floor((seed / 2147483648) * n);
}

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1);
const DAYS = Array.from({ length: 365 }, (_, i) => {
  const d = new Date(T0 + i * DAY);
  return { ymd: d.toISOString().slice(0, 10), dow: d.getUTCDay() };
});
const MONTHS = [...new Set(DAYS.map((d) => d.ymd.slice(0, 7)))];
const pick = (dows: number[], every: number) =>
  DAYS.filter((d) => dows.includes(d.dow) && rnd(every) === 0).map(
    (d) => d.ymd,
  );

function scenario() {
  const calendar: StoreCalendar = {
    extraOpenSaturdays: pick([6], 4),
    extraClosedWeekdays: pick([1, 2, 3, 4, 5], 15),
    extraClosedSundays: pick([0], 5),
  };
  const cutoffs: Record<string, string> = {};
  for (const m of MONTHS) if (rnd(3) > 0) cutoffs[m] = `${m}-${20 + rnd(9)}`;
  // ตั้งใจให้ใบทับวันกันได้
  const leaves = Array.from({ length: rnd(14) }, () => {
    const s = rnd(330);
    return { start: DAYS[s].ymd, end: DAYS[s + rnd(31)].ymd };
  });
  return { calendar, cutoffs, leaves };
}
type S = ReturnType<typeof scenario>;

/** คิดตรงจากกฎบนกระดาษ: 1 วันฟรี · 300 · 500 · +300 · +700 */
function byHand(s: S, leaves: S["leaves"], key: string) {
  let w = 0;
  let sun = 0;
  for (const { ymd, dow } of DAYS) {
    const month = ymd.slice(0, 7);
    const cut = s.cutoffs[month];
    const owner =
      cut && ymd > cut
        ? (MONTHS[MONTHS.indexOf(month) + 1] ?? "2027-01")
        : month;
    if (owner !== key) continue;
    if (!leaves.some((l) => l.start <= ymd && ymd <= l.end)) continue;
    if (dow === 0) {
      if (!s.calendar.extraClosedSundays?.includes(ymd)) sun++;
    } else if (dow === 6) {
      if (s.calendar.extraOpenSaturdays.includes(ymd)) w++;
    } else if (!s.calendar.extraClosedWeekdays.includes(ymd)) w++;
  }
  const deducted = (w > 1 ? (w - 1) * 300 : 0) + sun * 500;
  const bonus = w > 0 ? 0 : sun > 0 ? 300 : 1000;
  return { w, sun, deducted, bonus, net: bonus - deducted };
}

describe("สูตรเงินตรงกับการนับด้วยมือ (สุ่ม)", () => {
  it("วันลา · ค่าหัก · โบนัส · สุทธิ ตรงทุกรอบ", () => {
    for (let i = 0; i < 150; i++) {
      const s = scenario();
      for (const key of MONTHS) {
        const p = getPeriodRange(key, s.cutoffs);
        const h = byHand(s, s.leaves, key);
        const got = getMonthlySettlement(s.leaves, s.calendar, p);
        expect(getCountedLeaveDays(s.leaves, s.calendar, p)).toEqual({
          weekdays: h.w,
          sundays: h.sun,
        });
        expect([got.deduction.total, got.bonus, got.net]).toEqual([
          h.deducted,
          h.bonus,
          h.net,
        ]);
      }
    }
  });

  it("ทุกวันของปีอยู่ในรอบเดียวพอดี ไม่ตกหล่นไม่ซ้ำ", () => {
    for (let i = 0; i < 100; i++) {
      const { cutoffs } = scenario();
      for (const { ymd } of DAYS) {
        const inside = [...MONTHS, "2027-01"].filter((m) => {
          const p = getPeriodRange(m, cutoffs);
          return p.start <= ymd && ymd <= p.end;
        });
        expect(inside).toEqual([periodKeyForDate(ymd, cutoffs)]);
      }
    }
  });

  it("ผลกระทบของใบใหม่ = ส่วนต่างสุทธิจริงหลังยื่น", () => {
    for (let i = 0; i < 150; i++) {
      const s = scenario();
      const at = rnd(300);
      const add = { start: DAYS[at].ymd, end: DAYS[at + rnd(31)].ymd };
      const lost = MONTHS.reduce(
        (sum, k) =>
          sum +
          byHand(s, s.leaves, k).net -
          byHand(s, [...s.leaves, add], k).net,
        0,
      );
      expect(getRequestImpact(s.leaves, add, s.calendar, s.cutoffs).total).toBe(
        lost,
      );
    }
  });

  it("ยอดรวมทั้งร้าน = ผลบวกของแต่ละคน", () => {
    for (let i = 0; i < 40; i++) {
      const s = scenario();
      const ids = ["a", "b", "c"];
      const all = s.leaves.map((l, n) => ({ ...l, employeeId: ids[n % 3] }));
      const { totals } = buildSettlement(
        ids.map((id) => ({ id, name: id })) as Employee[],
        all as LeaveEntry[],
        s.calendar,
        getPeriodRange("2026-06", s.cutoffs),
      );
      const hand = ids.map((id) =>
        byHand(
          s,
          all.filter((l) => l.employeeId === id),
          "2026-06",
        ),
      );
      expect(totals).toEqual({
        deducted: hand.reduce((n, h) => n + h.deducted, 0),
        bonus: hand.reduce((n, h) => n + h.bonus, 0),
        net: hand.reduce((n, h) => n + h.net, 0),
      });
    }
  });
});
