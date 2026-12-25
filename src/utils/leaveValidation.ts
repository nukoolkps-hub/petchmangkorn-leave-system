/* ─── ตรวจช่วงวันก่อนบันทึกใบลา — ใช้ร่วมกันทั้งฟอร์มพนักงานและ ADMIN ──
   ใบทับวันกันทำให้ตัวเลขแยกประเภท (กิจ/ป่วย) ไม่ลงกับยอดรวม จึงต้องกัน
   ตั้งแต่ตอนบันทึกทั้งสองทาง ไม่ใช่แค่ฝั่งพนักงาน                        */
import { BUSINESS_RULES } from "../constants";
import type { StoreCalendar } from "../types";
import { countWorkdays, dateRange, fmtShort } from "./dateUtils";

/** ช่วงที่เลือกยาวเกินเพดานต่อใบไหม (นับตามปฏิทิน รวมวันร้านปิด) */
export function exceedsMaxLeaveDays(start: string, end: string): boolean {
  if (!start || !end || end < start) return false;
  return (
    dateRange(start, end).length > BUSINESS_RULES.MAX_LEAVE_DAYS_PER_REQUEST
  );
}

/** ข้อความผิดพลาดของช่วงวัน · null = บันทึกได้
 *  `employeeLeaves` ต้องเป็นใบของพนักงานคนนั้นคนเดียว */
export function getLeaveRangeError(
  start: string,
  end: string,
  employeeLeaves: { start: string; end: string }[],
  calendar?: StoreCalendar | null,
): string | null {
  if (!start || !end || end < start) return null;
  const conflict = employeeLeaves.find(
    (lv) => lv.start <= end && lv.end >= start,
  );
  if (conflict) {
    const range =
      conflict.start === conflict.end
        ? fmtShort(conflict.start)
        : `${fmtShort(conflict.start)} → ${fmtShort(conflict.end)}`;
    return `วันที่เลือกทับกับใบลาเดิม (${range})`;
  }
  if (countWorkdays(start, end, calendar) === 0)
    return "วันที่เลือกตรงกับวันร้านปิด · ลาวันร้านปิดไม่นับ";
  if (exceedsMaxLeaveDays(start, end))
    return `ลาได้ไม่เกิน ${BUSINESS_RULES.MAX_LEAVE_DAYS_PER_REQUEST} วันต่อใบ — แยกเป็นหลายใบ`;
  return null;
}
