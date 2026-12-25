/* ─── Date helpers ─────────────────────────────────────────────── */
import {
  THAI_MONTH_NAMES,
  THAI_MONTH_SHORT_NAMES,
  THAI_SHORT_WEEKDAY_NAMES,
} from "../constants";

export function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "YYYY-MM-DD" + n วัน → "YYYY-MM-DD" (รองรับ n ติดลบ) */
export function addDaysYmd(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map((s) => parseInt(s, 10));
  return toYMD(new Date(y, m - 1, d + n));
}

/** "วันนี้" ค.ศ. "YYYY-MM-DD" — เรียกตอน use เพื่อไม่ stale ข้ามเที่ยงคืน
 *  (ห้ามเก็บ "วันนี้" เป็นค่าคงที่ระดับ module — เปิดแอปค้างข้ามคืนแล้วเพี้ยน) */
export function todayYmd(): string {
  return toYMD(new Date());
}

/** "YYYY-MM" (ค.ศ.) → "มิถุนายน 2569" (เดือน + พ.ศ.) · "" ถ้า input ผิดรูป */
export function formatYmThai(ym: string): string {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return "";
  const [y, m] = ym.split("-").map((s) => parseInt(s, 10));
  return `${THAI_MONTH_NAMES[m - 1]} ${y + 543}`;
}

/** ระยะเวลาทำงาน: "X ปี Y เดือน" / "Y เดือน" / "X ปี" / "เพิ่งเริ่มงาน"
 *  startWorkMonth: "YYYY-MM" (ค.ศ.) · null/invalid → "" (caller ซ่อนไป)
 *  ใช้ใน EmployeeEditModal label — เก็บสูตรที่เดียว */
export function formatTenure(startWorkMonth?: string | null): string {
  if (!startWorkMonth || !/^\d{4}-\d{2}$/.test(startWorkMonth)) return "";
  const [y, m] = startWorkMonth.split("-").map(Number);
  const now = new Date();
  let years = now.getFullYear() - y;
  let months = now.getMonth() - (m - 1);
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years <= 0 && months <= 0) return "เพิ่งเริ่มงาน";
  if (years <= 0) return `${months} เดือน`;
  if (months <= 0) return `${years} ปี`;
  return `${years} ปี ${months} เดือน`;
}

/** นับวัน "ลาที่นับ" ช่วง s..e — ใช้คำนวณ days field ของใบลา (Firestore
 *  rules ต้องการ days > 0) + แสดง preview ในฟอร์ม
 *  - calendar = undefined → default rule: เสาร์ไม่นับ (ปิดอยู่เป็น default)
 *  - calendar ส่งมา → เสาร์เปิดพิเศษ "นับ" · จ-ศ ปิดพิเศษ "ไม่นับ" ·
 *    อาทิตย์ปิดพิเศษ "ไม่นับ"
 *    (ใช้กฎเดียวกับ isStoreClosed ใน storeCalendar · ไม่ต้องสร้างกฎซ้ำ)      */
export function countWorkdays(
  s: string,
  e: string,
  calendar?: {
    extraOpenSaturdays?: string[];
    extraClosedWeekdays?: string[];
    extraClosedSundays?: string[];
  } | null,
): number {
  if (!s || !e) return 0;
  const S = new Date(`${s}T00:00:00`),
    E = new Date(`${e}T00:00:00`);
  if (E < S) return 0;
  let n = 0;
  const c = new Date(S);
  while (c <= E) {
    const dow = c.getDay();
    const ymd = toYMD(c);
    let isClosed: boolean;
    if (dow === 6) {
      // เสาร์: ปิด default · เปิดได้ถ้า admin mark
      isClosed = !(calendar?.extraOpenSaturdays || []).includes(ymd);
    } else if (dow === 0) {
      // อาทิตย์: เปิด default (ลาก็นับ · หักแยก) · ปิดได้ถ้า admin mark
      isClosed = (calendar?.extraClosedSundays || []).includes(ymd);
    } else {
      // จ-ศ: เปิด default · ปิดได้ถ้า admin mark
      isClosed = (calendar?.extraClosedWeekdays || []).includes(ymd);
    }
    if (!isClosed) n++;
    c.setDate(c.getDate() + 1);
  }
  return n;
}

export function dateRange(s: string, e: string): string[] {
  const out: string[] = [],
    S = new Date(`${s}T00:00:00`),
    E = new Date(`${e}T00:00:00`),
    c = new Date(S);
  while (c <= E) {
    out.push(toYMD(c));
    c.setDate(c.getDate() + 1);
  }
  return out;
}

export function fmtDate(d: string): string {
  if (!d) return "-";
  return new Date(`${d}T00:00:00`).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function fmtShort(d: string): string {
  if (!d) return "เลือกวันที่";
  return new Date(`${d}T00:00:00`).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const WEEKDAYS_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

/* "2026-06-12" → "วันศุกร์ ที่ 12 มิถุนายน 2569" */
export function fmtDateWithWeekday(d: string): string {
  if (!d) return "-";
  const dt = new Date(`${d}T00:00:00`);
  return `วัน${WEEKDAYS_TH[dt.getDay()]} ที่ ${fmtDate(d)}`;
}

/* "2026-06-13" → "ส. 13 มิ.ย. 2569" — สั้นพร้อมวันในสัปดาห์ */
export function fmtShortWithWeekday(d: string): string {
  if (!d) return "-";
  const dt = new Date(`${d}T00:00:00`);
  return `${THAI_SHORT_WEEKDAY_NAMES[dt.getDay()]}. ${fmtShort(d)}`;
}

/* "YYYY-MM" ของวันนี้ — ใช้เป็น key ของเดือนที่กำลังดู */
export function currentYearMonth(): string {
  return todayYmd().slice(0, 7);
}

export function isPast(e: string): boolean {
  return e < todayYmd();
}

/* ms epoch → "11 มิ.ย. 2569 · 23:58 น." — ใช้กับ timestamp (เช่น goldPrice) */
export function fmtThaiDateTime(ms: number): string {
  if (!ms) return "—";
  const d = new Date(ms);
  const month = THAI_MONTH_NAMES[d.getMonth()];
  const yearBE = d.getFullYear() + 543;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${month} ${yearBE} · ${hh}:${mm} น.`;
}

export function isFuture(s: string): boolean {
  return s > todayYmd();
}

/** ลิสต์วันที่ (YYYY-MM-DD) → ข้อความสั้นจัดกลุ่มตามเดือน
 *  `["2026-09-03","2026-09-08","2026-10-02"]` → `"3, 8 ก.ย. · 2 ต.ค."`
 *
 *  ใช้กางดู "ไปแทนวันไหนบ้าง" ในปฏิทินหน้าที่ — ต้องสั้นพอจะอยู่ในบรรทัดเดียว
 *  บนมือถือ จึงไม่ใส่ปี (ทั้งลิสต์อยู่ในปีเดียวกันอยู่แล้ว) และพูดชื่อเดือน
 *  ครั้งเดียวต่อกลุ่ม · เรียงตามที่ส่งมา (ต้นทางเรียงเก่า→ใหม่ให้แล้ว)      */
export function formatDayListThai(dates: string[]): string {
  const groups: { month: number; days: number[] }[] = [];
  for (const d of dates) {
    if (!d) continue;
    const month = Number(d.slice(5, 7)) - 1;
    const day = Number(d.slice(8, 10));
    if (!Number.isInteger(month) || !Number.isInteger(day)) continue;
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.days.push(day);
    else groups.push({ month, days: [day] });
  }
  return groups
    .map((g) => `${g.days.join(", ")} ${THAI_MONTH_SHORT_NAMES[g.month] ?? ""}`)
    .join(" · ")
    .trim();
}
