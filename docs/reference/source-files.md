# ไฟล์หลัก


| Path | Description |
|---|---|
| `src/App.tsx` | Orchestrator — routes, hooks, modals |
| `src/components/admin/AdminPanel.tsx` | Admin router — render section components |
| `src/components/admin/EmployeeAdminPanel.tsx` + `EmployeeEditModal.tsx` | จัดการพนักงาน: list (ลากเรียง) + ฟอร์มแก้ไข |
| `src/components/admin/LeaveSummaryPanel.tsx` / `LeaveListPanel.tsx` | สรุปลา / รายการลา |
| `src/components/admin/PeriodSettlementPanel.tsx` | section "สรุปรอบจ่าย" — แถบรอบ + ตารางสรุปเงิน |
| `src/hooks/usePeriodLock.ts` | ล็อกยอดรอบที่ถึงเวลา — เรียกที่ `AdminPanel` (ต้องส่ง `enabled` = ใบลา + ปฏิทินร้านโหลดครบ) |
| `src/components/admin/PayrollPeriodBar.tsx` | แถบรอบจ่าย + ปุ่มปิด/เปิดรอบ |
| `src/components/admin/PeriodSettlementTable.tsx` | ตารางสรุปเงินทั้งรอบ (ทุกคน) + ปุ่มคัดลอก |
| `src/utils/payrollPeriod.ts` | **Single source** ของขอบเขตรอบจ่าย (มี unit test) |
| `src/utils/periodSettlement.ts` | **Single source** ของสรุปเงินทั้งรอบ + snapshot ล็อกยอด (มี unit test) |
| `src/components/admin/StoreCalendarPanel.tsx` | วันเปิด-ปิดร้าน (cascade ลบใบลาในวันที่ปิด) |
| `src/components/home/TeamCalendar.tsx` | ปฏิทินทีม — ใช้ทั้งหน้าแรกพนักงานและ admin |
| `src/types/index.ts` | Domain types ทั้งหมด |
| `src/constants.ts` | Colors, business rules, validation patterns |
| `src/data/useFirebaseAppData.ts` | Firestore subscriptions + CRUD · `restampLeaveSnapshot()` |
| `src/firebase/hooks/useFirestore.ts` | Subscription hooks per collection (scope: admin vs employee) |
| `src/hooks/useLeaveForm.ts` | ฟอร์มยื่นลา + validation + กันยื่นทับวัน |
| `src/utils/leaveUtils.ts` | นับวันลา, ค่าหัก, โบนัส 2 ก้อน (มี unit test) |
| `src/utils/storeCalendar.ts` | **Single source** ว่าวันไหนร้านเปิด-ปิด (มี unit test) |
| `src/components/shared/calendarTheme.ts` | Single source ของ theme ปฏิทินทั้งระบบ |
| `src/components/shared/ThemedSelect.tsx` | dropdown ใช้แทน native `<select>` ทุกที่ |
| `functions/src/index.ts` | Cloud Functions barrel exports |
| `functions/src/auth/` | LINE Login → Firebase custom token + admin claim |
| `functions/src/line/` | LINE webhook + commands |
| `functions/src/dailySummary/` | สรุปเช้า 07:30 "ใครหยุดวันนี้" |
| `src/utils/dutyUtils.ts` + `functions/src/duty/dutyUtils.ts` | อัลกอริทึมหน้าที่ (2 ชุด · `scripts/check-duty-sync.mjs` คุม · มี unit test) |
| `functions/src/duty/recompute.ts` | คำนวณ "หน้าที่วันนี้" → `dutyAssignmentsToday/snapshot` (callable + 00:01 ทุกวัน) |
| `src/components/admin/DutySchedulePanel.tsx` | ตารางหน้าที่ (admin) · `DutyEditModal` = ฟอร์ม |
| `functions/src/duty/dutyLog.ts` ↔ `src/utils/dutyLog.ts` / `src/firebase/dutyLog.ts` | บันทึกเวรจริงรายวัน `dutyLog/{วันที่}` — เขียน / นับ+จัดช่วง / subscribe |
| `src/components/modals/DutyCountsView.tsx` | แท็บ "จำนวนครั้ง" ในปฏิทินหน้าที่ |
| `src/components/home/DutyTodayCard.tsx` / `modals/DutyForecastModal.tsx` | การ์ดหน้าที่วันนี้ (พนักงาน) / ปฏิทินหน้าที่ล่วงหน้า+ย้อนหลัง (lazy) |
| `functions/src/dailySummary/sendLateLeaveNotice.ts` + `leaveRules.ts` | "มีคนลาเพิ่ม" 08:30/09:30 |
| `src/components/quiz/` + `functions/src/quiz/` | แบบทดสอบ + ทำข้อสอบผ่าน QR |
| `functions/src/goldPrice/fetchGoldPrice.ts` + `src/firebase/goldPrice.ts` | ราคาทอง/เงิน `/config/goldPrice` |
| `firestore.rules` / `storage.rules` | Security rules |
| `src/components/layout/AdminMobileNav.tsx` | เมนู ADMIN บนมือถือ (แถบล่าง + หัวข้อย่อย) |
| `src/hooks/useUnsavedChanges.ts` + `src/utils/unsavedChanges.ts` | ทะเบียน "มีของแก้ค้าง" → เตือนก่อนออก |
| `src/utils/quizQuestion.ts` | รูปแบบข้อ (พิมพ์ / หลายช่อง / เลือกตอบ) + การประกอบคำตอบ |
| `functions/src/quiz/updatePublishedQuizSet.ts` | แก้ชุดที่เผยแพร่แล้ว + ตรึงโจทย์ลงใบเก่า |
| `src/firebase/re2jsStub.ts` | ตัวแทนไลบรารีที่ไม่ได้ใช้ (alias ใน `vite.config.ts`) |
