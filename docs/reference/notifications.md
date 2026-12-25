# แจ้งเตือน LINE

## สรุปเช้า LINE 07:30

`sendDailySummary` (scheduled) push flex "ใครหยุดวันนี้" เข้ากลุ่มที่ admin ตั้งไว้

- **กลุ่มปลายทางไม่ hardcode** — อ่านจาก `config/notifications.dailySummaryTargets`
  (admin ตั้งใน `/admin → LINE BOT → การแจ้งเตือน`) · ว่าง = ไม่ส่ง
- **toggle** `config/notifications.dailySummaryEnabled` (default = เปิด)
- **เสาร์ปกติข้าม** — ส่งเฉพาะเสาร์ที่อยู่ใน `extraOpenSaturdays`
- **Idempotency:** `dailySummarySent/{ymd}` claim ผ่าน transaction — กัน scheduler ยิงซ้ำ
- **Manual test:** พิมพ์ `ทดสอบแจ้งเตือน` ใน LINE 1:1 chat (admin เท่านั้น)

## "มีคนลาเพิ่ม" (08:30 + 09:30)

`sendLateLeaveNotice` + `sendLateLeaveNotice0930`
(`functions/src/dailySummary/sendLateLeaveNotice.ts`) — สรุปเช้าถ่ายภาพคนหยุด
ณ 07:30 · ใครกดลาหลังจากนั้นไม่โผล่ในกล่องเช้า → 2 รอบนี้แจ้ง **เฉพาะคนที่ตกหล่น**
เข้ากลุ่มเดียวกับสรุปเช้า (`dailySummaryTargets`) · ไม่มีใครตกหล่น = ไม่ส่งเลย

- "ตกหล่น" = ใบลาครอบวันนี้ + `leave.createdAt` (epoch ms) > cutoff · ใบเก่าไม่มี
  `createdAt` **ไม่นับ** (กันสแปมชื่อเดิมทุกวัน)
- **แต่ละรอบนับต่อจากรอบก่อนหน้าที่ประกาศออกไปจริง** — `resolveRoundCutoffMs`
  (09:30 → [08:30, สรุปเช้า] · ไม่มี doc เลย → 07:30) · `roundWasAnnounced`
  ต้องมีอย่างน้อย 1 กลุ่ม `sent === true`
- toggle แยก: `lateLeaveNoticeEnabled` / `lateLeaveNotice0930Enabled` · claim
  `lateLeaveNoticeSent/{ymd}` / `lateLeaveNotice0930Sent/{ymd}` · เสาร์ปกติข้าม
- กฎคัดใบลาอยู่ที่ `leaveRules.ts` (**pure ห้าม import อะไร** — เทสต์ฝั่ง `src/`
  import ข้ามมา) · เทสต์ `src/utils/lateLeaves.test.ts`
- **Manual test:** พิมพ์ `ทดสอบคนลาเพิ่ม` ใน LINE 1:1 (admin)
