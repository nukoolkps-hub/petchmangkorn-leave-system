/* ─── อ่านบันทึกเวรจริง (/dutyLog/{YYYY-MM-DD}) ─────────────────────
   แท็บ "ย้อนหลัง" + "จำนวนครั้ง" ในปฏิทินหน้าที่ใช้ไฟล์นี้เท่านั้น —
   ห้ามคิดอดีตใหม่จากสูตรหมุนเวียน (รายชื่อ/ลำดับเปลี่ยนแล้วเลขเก่าจะเปลี่ยนตาม)
   · ฝั่งเขียน: functions/src/duty/dutyLog.ts                              */

import { addDaysYmd } from "./dateUtils";
import type { CoverageSegment } from "./dutyUtils";

export interface DutyLogEntry {
  dutyId: string;
  dutyName: string;
  kind: "rotation" | "coverage";
  period: "weekly" | "monthly";
  periodStart: string;
  primaryEmpId: string | null;
  actualEmpId: string | null;
  targetEmpId: string | null;
  primaryPulledToDuty: boolean;
}

export interface DutyLogDay {
  date: string; // YYYY-MM-DD
  entries: DutyLogEntry[];
  names: Record<string, string>;
}

export interface DutyPersonCount {
  /** วันที่เป็นคนหลักและทำเอง */
  primaryDates: string[];
  /** คนที่ถูกแทน → วันที่ไปแทน */
  subDates: Map<string, string[]>;
}

export interface DutyCount {
  dutyId: string;
  dutyName: string; // ชื่อล่าสุดในบันทึก
  period: "weekly" | "monthly";
  people: Map<string, DutyPersonCount>;
}

/** นับจากบันทึก — days ต้องเรียงเก่า→ใหม่ */
export function countDutyLog(days: DutyLogDay[]): Map<string, DutyCount> {
  const out = new Map<string, DutyCount>();
  for (const day of days) {
    for (const e of day.entries) {
      let duty = out.get(e.dutyId);
      if (!duty) {
        duty = {
          dutyId: e.dutyId,
          dutyName: e.dutyName,
          period: e.period,
          people: new Map(),
        };
        out.set(e.dutyId, duty);
      }
      duty.dutyName = e.dutyName;
      duty.period = e.period;
      if (!e.actualEmpId) continue; // ไม่มีใครทำ
      let person = duty.people.get(e.actualEmpId);
      if (!person) {
        person = { primaryDates: [], subDates: new Map() };
        duty.people.set(e.actualEmpId, person);
      }
      const replaced = e.kind === "coverage" ? e.targetEmpId : e.primaryEmpId;
      if (!replaced) continue;
      if (replaced === e.actualEmpId) {
        person.primaryDates.push(day.date);
      } else {
        const dates = person.subDates.get(replaced);
        if (dates) dates.push(day.date);
        else person.subDates.set(replaced, [day.date]);
      }
    }
  }
  return out;
}

export interface DutyHistoryItem {
  dutyId: string;
  dutyName: string;
  period: "weekly" | "monthly";
  start: string; // วันแรกที่มีบันทึกในรอบนั้น
  end: string; // วันสุดท้ายที่มีบันทึกในรอบนั้น
  primaryEmpId: string;
  coverage?: CoverageSegment[];
}

export interface CoverageHistoryItem {
  dutyId: string;
  dutyName: string;
  start: string;
  end: string;
  targetEmpId: string;
  targetName: string | null;
  substituteEmpId: string | null;
  substituteName: string | null;
}

/** จัดบันทึกรายวันเป็นช่วง — คนหลักคนเดิมในรอบเดิม = 1 รายการ · เปลี่ยนตัว
 *  กลางรอบ = แยกรายการ · days ต้องเรียงเก่า→ใหม่ */
export function dutyLogHistory(days: DutyLogDay[]): {
  rotation: DutyHistoryItem[];
  coverage: CoverageHistoryItem[];
} {
  const rotation: DutyHistoryItem[] = [];
  const coverage: CoverageHistoryItem[] = [];
  const openRotation = new Map<
    string,
    { item: DutyHistoryItem; periodStart: string }
  >();
  const openCoverage = new Map<string, CoverageHistoryItem>();

  for (const { date, entries, names } of days) {
    for (const e of entries) {
      if (e.kind === "coverage") {
        if (!e.targetEmpId) continue;
        const key = `${e.dutyId}|${e.targetEmpId}`;
        const cur = openCoverage.get(key);
        if (
          cur &&
          cur.substituteEmpId === e.actualEmpId &&
          addDaysYmd(cur.end, 1) === date
        ) {
          cur.end = date;
          continue;
        }
        const item: CoverageHistoryItem = {
          dutyId: e.dutyId,
          dutyName: e.dutyName,
          start: date,
          end: date,
          targetEmpId: e.targetEmpId,
          targetName: names[e.targetEmpId] ?? null,
          substituteEmpId: e.actualEmpId,
          substituteName: e.actualEmpId ? (names[e.actualEmpId] ?? null) : null,
        };
        coverage.push(item);
        openCoverage.set(key, item);
        continue;
      }

      if (!e.primaryEmpId) continue;
      let cur = openRotation.get(e.dutyId);
      if (
        !cur ||
        cur.periodStart !== e.periodStart ||
        cur.item.primaryEmpId !== e.primaryEmpId
      ) {
        cur = {
          periodStart: e.periodStart,
          item: {
            dutyId: e.dutyId,
            dutyName: e.dutyName,
            period: e.period,
            start: date,
            end: date,
            primaryEmpId: e.primaryEmpId,
          },
        };
        rotation.push(cur.item);
        openRotation.set(e.dutyId, cur);
      }
      cur.item.end = date;
      if (e.actualEmpId === e.primaryEmpId) continue;
      const segs = cur.item.coverage ?? [];
      cur.item.coverage = segs;
      const last = segs[segs.length - 1];
      if (
        last &&
        last.substituteEmpId === e.actualEmpId &&
        !!last.pulledToDuty === e.primaryPulledToDuty &&
        addDaysYmd(last.end, 1) === date
      ) {
        last.end = date;
      } else {
        segs.push({
          start: date,
          end: date,
          substituteEmpId: e.actualEmpId,
          pulledToDuty: e.primaryPulledToDuty,
        });
      }
    }
  }
  return { rotation, coverage };
}

/** ชื่อทุกคนที่เคยอยู่ในบันทึก (ชื่อล่าสุดชนะ) — ใช้กับคนที่ออกจากหน้าที่ไปแล้ว */
export function dutyLogNames(days: DutyLogDay[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const d of days) {
    for (const [id, name] of Object.entries(d.names)) out.set(id, name);
  }
  return out;
}
