# โครงระบบ + การ login + deploy

## ภาพรวม

```
main.tsx → AuthProvider → AuthGate → App.tsx (LeaveApp)
                                       ├── /home    → HomeTab (หน้าที่วันนี้ + โควต้า + ปฏิทินทีม)
                                       ├── /request → RequestTab (ฟอร์มยื่นลา)
                                       └── /admin   → AdminPanel (admin-only)

main.tsx → /exam/:code → GuestExamPage  (**นอก AuthGate** — สแกน QR ทำข้อสอบโดยไม่ต้อง login)
```

### AdminPanel — section components

`AdminPanel.tsx` เป็น **router บางๆ** — render section ตาม `section` prop
แต่ละ section แยกเป็น component ของตัวเอง (state เป็น local ของแต่ละตัว)

| section | component |
|---|---|
| calendar-view | `TeamCalendar` (ใช้ร่วมกับหน้าแรกของพนักงาน) |
| store-calendar | `StoreCalendarPanel` |
| summary (สรุปลา) | `LeaveSummaryPanel` |
| period-settlement (สรุปรอบจ่าย) | `PeriodSettlementPanel` → `PayrollPeriodBar` + `PeriodSettlementTable` |
| leaves | `LeaveListPanel` |
| roles (พนักงาน) | `EmployeeAdminPanel` → `EmployeeEditModal` |
| duty-schedule (ตารางหน้าที่) | `DutySchedulePanel` → `DutyCard` + `DutyEditModal` (+ `DutyEditFields`) |
| quiz (ฝึกอบรม → แบบทดสอบ) | `QuizPanel` → `QuizRunner` / `QuizReview` + `QuizRoundCard` (QR) |
| quiz-settings (ฝึกอบรม → ตั้งค่าข้อสอบ) | `QuizSettingsPanel` |
| linebot-notifications | `LineBotNotificationsPanel` |
| linebot-commands | `LineBotCommandsPanel` |

**กฎ:** component ไม่ควรเกิน ~300-400 บรรทัด — ถ้าโตเกินให้แยก

`adminMonth` (รอบที่กำลังดู) ถูก lift ไว้ที่ `AdminPanel` แล้วส่งเป็น props ให้
"สรุปลา" · "สรุปรอบจ่าย" · "เพิ่ม-ลบการลา" ใช้ร่วมกัน — เลือกรอบที่หนึ่ง อีกหน้าตามด้วย

**สรุปลา ≠ สรุปรอบจ่าย** — "สรุปลา" ตอบว่า *ใครลาไปกี่วัน* (รายคน + รายปี) ·
"สรุปรอบจ่าย" ตอบว่า *รอบนี้จ่ายเท่าไหร่* (ปิดรอบ · ล็อกยอด · คัดลอกสรุป)

### Data Flow

```
useAppData() → useFirebaseAppData() → Firestore real-time (onSnapshot)
                                       ├── employees      (admin: ทุกคน · employee: เฉพาะตัวเอง)
                                       ├── leaves         (ทุกคน signed-in — ปฏิทินทีม + กันลาทับวัน)
                                       ├── storeCalendar  (`/config/storeCalendar`)
                                       ├── duties         (ทุกคน signed-in · admin เขียน)
                                       └── dutyAssignmentsToday/snapshot (Cloud Function เขียน)

useDutyLog() → dutyLog/{YYYY-MM-DD} (Cloud Function เขียน · subscribe เฉพาะตอนเปิดแท็บย้อนหลัง/จำนวนครั้ง)
```

**Scope ของ subscription:**
- `employees` → employee เห็นเฉพาะของตัวเอง (query by `lineUserId == auth.uid`)
- `leaves` → ทุกคน signed-in อ่านได้ · ใบลาไม่มีฟิลด์อ่อนไหว · leave doc เก็บ
  snapshot `employeeName + employeeNickname` ให้เพื่อนอ่านชื่อได้โดยไม่ต้องเปิด
  `/employees` ทั้งคน · **filter/lookup ใช้ `employeeId` เสมอ ไม่ใช่ชื่อ**
- `updateEmployee` จะ `restampLeaveSnapshot()` ให้อัตโนมัติเมื่อ admin แก้ชื่อ/ชื่อเล่น
  — ไม่งั้นปฏิทินทีมยังโชว์ชื่อเก่า

### Auth Flow

```
กดปุ่ม LINE Login → redirect ไป LINE
  → callback กลับ + code
  → Cloud Function lineAuth แลก code → LINE profile
  → เช็ค ADMIN_LINE_USER_ID → ให้ admin claim (ถ้าตรง)
  → เช็ค employee.lineUserId → สร้าง Firebase custom token
  → signInWithCustomToken → เข้าระบบ
```

## เมนู ADMIN + เตือนก่อนทิ้งข้อมูล

- **มือถือ (< 768px):** `src/components/layout/AdminMobileNav.tsx` — `AdminBottomNav` (แถบล่าง: 4 หมวด
  ปักหมุด + ปุ่ม "เมนู" ที่เปิดครบทุกหมวด) + `AdminSectionChips` (หัวข้อย่อยบนสุดของหน้า) ·
  จอใหญ่ใช้ `Sidebar` · หมวดปักหมุดแก้ที่ `PINNED_IDS` ใน `adminNavConfig.ts`
- **จำหมวดหลังรีเฟรช:** `sessionStorage["adminSection"]` (ต่อแท็บ) อ่านผ่าน `restoreAdminSection`
  — หมวดที่ไม่รู้จักตกกลับไปปฏิทิน
- **เตือนก่อนทิ้งข้อมูล:** ฟอร์มเรียก `useUnsavedChanges(dirty)` → เปลี่ยนหมวดแล้ว `App.tsx` ถามด้วย
  `UnsavedLeaveModal` · ปิด/รีเฟรชแท็บ เบราว์เซอร์ถามเอง ·
  scope `"panel"` = ร่างที่รอดตอนสลับหมวด (พนักงาน) เตือนเฉพาะปิด/รีเฟรช
- ปุ่ม "กลับ" ในหน้าที่มีร่างต้องถามด้วย แต่ทางปิด **หลังบันทึกสำเร็จ** ห้ามผ่านด่านถาม
  (`QuizSetEditor` แยก `onBack` / `onClose`)

## การบูต · LINE Login · deploy

Deploy เกิดอัตโนมัติเมื่อ push เข้า `main` (`.github/workflows/deploy.yml`) —
ไม่ต้องรัน `firebase deploy` ด้วยมือ
· **PR → `main` รันเฉพาะ job `test`** (ตรวจก่อน merge ไม่ deploy) — deploy job
ทุกตัวมี `if: github.event_name != 'pull_request'` · เพิ่ม deploy job ใหม่ต้องใส่ด้วย

**LINE Login:** ระหว่างแลก `code` ห้าม reload หน้า — `code`/`state` ใช้ได้
ครั้งเดียว · `BootLoadingScreen` รับ `autoReload={false}` ตอนนั้น (ดู `main.tsx`)
· `AuthContext` ล้าง `code`/`state` ออกจาก URL **ก่อน**แลก · state ที่ client
เก็บใน localStorage เป็นแค่ชั้นเสริม "ไม่เจอ ≠ ไม่ตรง" (`src/utils/loginState.ts`)
— ตัวตัดสินจริงคือ `lineAuth`

**ลบพนักงาน = ถอนสิทธิ์เข้าระบบด้วย** (`functions/src/auth/revokeEmployeeAccess.ts`
· ทันที + กวาดทุกคืน 04:30 · ADMIN ไม่โดน)

**ลิสต์ว่างจาก Firestore ตอนเน็ตหลุด ≠ ไม่มีข้อมูล** — `employees` / `leaves` /
`storeCalendar` เชื่อ "ว่าง" เมื่อ server ยืนยันแล้วเท่านั้น (`src/utils/confirmedSnapshot.ts`)

**หน้าโหลดตอนเปิดแอป มีชิ้นเดียวทั้งระบบ** — ฝังใน `index.html` (`#boot-splash`)
ขึ้นก่อน JS มา · โลโก้ PETCHMANGKORN คือแถบโหลด (เส้นจาง → เส้นทอง) ·
`<BootLoadingScreen />` ไม่ได้วาดเอง แค่ "ถือ" หน้านั้นไว้จน unmount
(`src/utils/bootSplash.ts`) · อย่าสร้างหน้าโหลดเต็มจออันที่ 2 ·
ค้าง 10 วิ → เช็คเน็ตก่อนค่อย reload (`bootRecovery.ts`) ·
ล้างตัวนับ reload ที่ `App.tsx` หลังบูตสำเร็จเท่านั้น (กัน reload วน)

**Testing:** Vitest · test ไฟล์อยู่ข้าง source (`*.test.ts`) · โฟกัส pure logic
ใน `src/utils/` (นับวันลา · โควต้า · ปฏิทินร้าน · format · วันที่) ·
CI job `test` (typecheck + `npm test`) gate ทุก deploy job — เทสต์ fail = ไม่ deploy

## Deployment

Auto deploy ผ่าน GitHub Actions เมื่อ push เข้า `main`:
Hosting · Functions · Firestore Rules · Storage Rules

ค่า project id / config อ่านจาก **GitHub Variables + Secrets** (ไม่ hardcode) —
ดูรายการทั้งหมดใน `README.md` → "ขั้นตอนติดตั้ง"

**LINE config:** Firestore `config/secrets` document
(`LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `LINE_LOGIN_CHANNEL_ID`,
`LINE_LOGIN_CHANNEL_SECRET`, `ADMIN_LINE_USER_ID`)
