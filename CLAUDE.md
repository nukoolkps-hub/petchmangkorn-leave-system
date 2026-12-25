# Petchmangkorn Leave System

ห้างทองเพชรมังกร — ระบบการลาพนักงาน + โหมด ADMIN

> **ขอบเขต:** ระบบนี้ทำ **เฉพาะการลา** เท่านั้น · แยกมาจากระบบพนักงานของ
> ห้างเพชรทองมุกดา โดยตัดเงินเดือน/ค่าคอมกองกลาง/เบิกเงิน/เงินกู้/
> ความรู้ต่างๆ/ราคาทอง/PDF สลิป-ใบรับรอง/backup/ล้างข้อมูล ออกทั้งหมด
> · **หน้าที่ประจำ** ยกกลับมาภายหลังตามคำสั่ง (ไม่มีเงินค่าแทน — ดู "หน้าที่ประจำ")
> · **"มีคนลาเพิ่ม" 08:30/09:30** และ **แบบทดสอบ (Quiz) + ทำข้อสอบผ่าน QR**
> และ **ราคาทอง (`/config/goldPrice`)** ยกมาจากระบบมุกดาตามคำสั่ง (ดูหัวข้อของแต่ละตัว)
> **อย่าเพิ่มฟีเจอร์เรื่องเงินกลับเข้ามาโดยไม่ได้รับคำสั่ง**
>
> ข้อยกเว้นเดียวที่เกี่ยวกับเงิน: **ค่าหักวันลา** (ดู Business Rules) —
> เป็นแค่ตัวเลขให้เห็น ไม่มีการจ่าย/ตัดยอดจริง

## Tech Stack

- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind CSS 4
- **Backend:** Firebase Cloud Functions (Node.js 22, TypeScript)
- **Database:** Firestore (named database: `petchmangkorn-bot`)
- **Auth:** Firebase Auth (LINE Login + Dev mode)
- **Storage:** Firebase Storage (เฉพาะรูปโปรไฟล์)
- **Linting:** Biome
- **Icons:** `lucide-react` (อันเดียวทั้งระบบ) · **ห้ามใช้ emoji เป็น icon ใน UI** ·
  ยกเว้น content ที่ความหมายเป็น emoji จริงๆ (avatar emoji picker)
- **Dropdown:** **ห้ามใช้ native `<select>`** — ใช้ `ThemedSelect` เสมอ ·
  ตัวเลือกเดือนใช้ `MonthChevronNav` / `ThaiMonthPicker`
- **Routing:** react-router-dom v7 (HashRouter)

## Commands

```bash
npm run dev          # Frontend + Firebase Emulators
npm run build        # Production build → dist/
npm run typecheck    # tsc --noEmit + check-duty-sync (อัลกอริทึมหน้าที่ client ↔ server)
npm run check        # Biome lint + format
npm test             # Vitest (รันครั้งเดียว)
npm run test:watch   # Vitest watch mode
```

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

## Architecture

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

## Key Source Files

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
| `src/components/home/DutyTodayCard.tsx` / `modals/DutyForecastModal.tsx` | การ์ดหน้าที่วันนี้ (พนักงาน) / ปฏิทินหน้าที่ล่วงหน้า+ย้อนหลัง (lazy) |
| `functions/src/dailySummary/sendLateLeaveNotice.ts` + `leaveRules.ts` | "มีคนลาเพิ่ม" 08:30/09:30 |
| `src/components/quiz/` + `functions/src/quiz/` | แบบทดสอบ + ทำข้อสอบผ่าน QR |
| `functions/src/goldPrice/fetchGoldPrice.ts` + `src/firebase/goldPrice.ts` | ราคาทอง/เงิน `/config/goldPrice` |
| `firestore.rules` / `storage.rules` | Security rules |

## Business Rules

| Rule | Value |
|---|---|
| วันสูงสุดต่อใบลา 1 ใบ | 31 วัน |
| ประเภทการลา | ลากิจ (`personal`) · ลาป่วย (`sick`) |
| โควต้าวันลาธรรมดาที่ไม่ถูกหัก | **1 วัน/รอบ** |
| หักวันธรรมดาที่ลาเกินโควต้า | 300 บาท/วัน |
| หักวันอาทิตย์ที่ลา (ร้านเปิด) | 500 บาท/วัน — ไม่ใช้โควต้า |
| โบนัส: ไม่ลาวันธรรมดาเลยทั้งรอบ | +300 บาท |
| Top up: ไม่ลาเลยทั้งรอบ | +700 บาท (รวมเป็น +1,000) |

ค่าทั้งหมดอยู่ใน `src/constants.ts` → `BUSINESS_RULES`
(`MAX_LEAVE_BONUS` = ผลรวมโบนัสสูงสุด ใช้โชว์ใน UI/คู่มือ)

> ⚠️ **โควต้า = ไม่ถูกหักเงินเท่านั้น ไม่ใช่ "ลาฟรี"** — ลาวันธรรมดาแม้อยู่ใน
> โควต้าก็ทำให้ **เสียโบนัสทั้ง 2 ก้อน** ทันที · วันแรกจึงเป็นวันที่แพงที่สุด
> (เสีย 1,000) ไม่ใช่ถูกที่สุด

### ค่าหักวันลา

**ระบบนี้ยังไม่จ่ายเงินเดือน** — ยอดหักเป็น "ตัวเลขให้เห็นตรงกัน" ระหว่าง
พนักงานกับ ADMIN เท่านั้น ไม่มีการตัดยอด/บันทึกธุรกรรมเงินที่ไหน ·
**อย่าเพิ่มเงินเดือน/ค่าคอม/เบิกเงิน/เงินกู้กลับเข้ามาโดยไม่ได้รับคำสั่ง**

| วัน | คิดยังไง |
|---|---|
| จ-ศ (ร้านเปิด) ภายในโควต้า | ฟรี (แต่เสียโบนัส) |
| จ-ศ (ร้านเปิด) เกินโควต้า | × `OVER_QUOTA_WEEKDAY_DEDUCTION` |
| เสาร์เปิดพิเศษ | นับเป็นวันธรรมดา (ใช้โควต้า/หักเหมือนกัน) |
| อาทิตย์ (ร้านเปิด) | × `SUNDAY_LEAVE_DEDUCTION` ทุกวัน ไม่ใช้โควต้า |
| วันร้านปิดทุกกรณี | ไม่นับ ไม่หัก |

**โบนัส 2 ก้อน** — ตัดสินจาก "ทั้งรอบ" ไม่ใช่รายวัน · ก้อนที่ 2 **ทับบน**
ก้อนที่ 1 ไม่ใช่แทนที่:

1. **ไม่ลาวันธรรมดาเลย** → `NO_WEEKDAY_LEAVE_BONUS` ·
   ลาวันอาทิตย์ไม่ทำให้เสียก้อนนี้ · **แต่ลาวันธรรมดาแม้อยู่ในโควต้าก็เสีย**
2. **ไม่ลาเลยทั้งรอบ** (ทั้งธรรมดาและอาทิตย์) → บวก `PERFECT_ATTENDANCE_TOPUP`
   อีกก้อน · ลาวันร้านปิดไม่ทำให้เสียโบนัส

ผลลัพธ์ที่ตามมาจากสูตรนี้ (ไม่ต้องเขียนเป็นกฎแยก):

| ทั้งรอบ | สุทธิ |
|---|---|
| ไม่ลาเลย | **+1,000** |
| ลาอาทิตย์ 1 วัน | −500 +300 = **−200** |
| ลาอาทิตย์ 2 วัน | −1,000 +300 = **−700** |
| ลาวันธรรมดา 1 วัน (ในโควต้า) | ไม่หัก แต่ไม่ได้โบนัส = **0** |
| ลาวันธรรมดา 2 วัน | **−300** |
| ลาวันธรรมดา 1 + อาทิตย์ 1 | **−500** |

**Single source: `src/utils/leaveUtils.ts`** — ห้ามคูณอัตราเองใน component

- `getCountedLeaveDays(leaves, calendar, period)` → `{ weekdays, sundays }`
  จำนวนวันลาที่นับ **ยังไม่หักโควต้า** (dedupe ใบลาที่ทับวันกันแล้ว) ·
  คิดเงินใช้ผ่าน `getLeaveDeduction` · คิดโบนัสใช้ตัวเลขดิบนี้ตรง ๆ ·
  ⚠️ `LeaveDeduction.weekdayDays` = วันที่ **เกินโควต้า** ไม่ใช่วันลาดิบ —
  UI ที่จะโชว์ "ลาไปกี่วัน" ต้องใช้ `getCountedLeaveDays`
- `getLeaveDeduction(leaves, calendar, period)` → ยอดหักของชุดใบลา
  (ใส่ `period` เสมอเมื่อคิดรายรอบ เพื่อ clamp ใบลาคร่อมรอบ)
- `getLeaveBonus(leaves, calendar, period)` → `{ noWeekdayLeave, perfectTopUp,
  total }` โบนัสแยกก้อน — UI ต้องอธิบายว่าได้ก้อนไหน จึงคืนเป็น object
- `hasNoWeekdayLeave` / `hasPerfectAttendance(leaves, calendar, period)` → boolean
- `getMonthlySettlement(leaves, calendar, period)` →
  `{ deduction, bonus, bonusDetail, net }` ยอดสุทธิของรอบ
  (`net > 0` = ได้เงินเพิ่ม · `< 0` = ถูกหัก)
- `getAdditionalDeduction(existing, candidate, calendar)` → ยอดหักที่ใบลา
  **ใบใหม่** จะเพิ่ม คิดเป็นส่วนต่างจากใบเดิม (โควต้าเป็นของทั้งเดือน)
- `getRequestImpact(existing, candidate, calendar)` → `{ deduction, bonusLost,
  total }` ผลกระทบเป็นเงินทั้งหมดของใบใหม่ — **ใช้ตัวนี้ในฟอร์มยื่นลา**
  เพราะใบแรกของเดือนอาจไม่ถูกหักเลยแต่ทำให้เสียโบนัส 1,000
- render ผ่าน `<DeductionSummary />` + `<BonusNote />`
  (`src/components/shared/`) ทุกที่ เพื่อให้ถ้อยคำ/ตัวเลขตรงกัน

แก้อัตราหรือโควต้า → แก้ที่ `BUSINESS_RULES` ที่เดียว แล้วรัน `npm test`
(เทสต์ล็อก "จำนวนวันที่ถูกหัก" ไว้ ไม่ได้ hardcode ตัวเลขบาท)

**UI ที่โชว์ยอดหัก:** การ์ดสรุปหน้าแรก (`HomeTab`) · ฟอร์มยื่นลา
(`RequestTab` + `SubmitLeaveConfirmModal`) · `LeaveSummaryPanel` (รายคน) ·
`PeriodSettlementPanel` (ยอดรวมทั้งรอบ ทุกคน)

**ลาวันอาทิตย์ต้องติ๊กยืนยัน** — `SubmitLeaveConfirmModal` disable ปุ่มส่ง
จนกว่าจะติ๊กรับทราบว่าจะถูกหัก (กันกดผ่านโดยไม่ทันอ่าน)

### รอบจ่ายเงินเดือน (payrollPeriods)

ร้านคิดเงินเดือน **ก่อนสิ้นเดือน** ได้ — วันตัดไม่คงที่ (อยู่ช่วง 25-31)
admin เลือกวันแล้วกด **"ปิดรอบ"** ที่ `/admin → การลา → สรุปลา`

```
รอบ ส.ค. = 28 ก.ค. ──────► 27 ส.ค.   (ปิดรอบวันที่ 27)
รอบ ก.ย. = 28 ส.ค. ──────► 30 ก.ย.   (ยังไม่ปิด = ใช้สิ้นเดือนชั่วคราว)
```

- doc เดียว `/config/payrollPeriods` → `{ cutoffs, snapshots }` มีเฉพาะเดือนที่ปิดแล้ว
  - `cutoffs: { "2026-08": "2026-08-27" }` — วันตัดรอบ
  - `snapshots: { "2026-08": { start, end, closedAt, closedOn, lockedFrom,
    pending, rows, totals } }` — **ยอดที่ล็อกไว้** (`pending: true` = ฉบับร่าง
    ยังไม่ล็อก)

> ⚠️ **ทุกที่ที่นับ "วันลา" ต้องส่ง `period` เข้าไป clamp เสมอ**
> (`getCountedLeaveDays` / `getLeaveDeduction`) — ใบลาคร่อมรอบจะถูกนับเต็มใบ
> ในทั้งสองรอบถ้าลืม · ห้ามใช้ `lv.days` ตรง ๆ เพราะนั่นคือความยาวเต็มใบ
- **วันลาหลังวันตัดยกไปรอบถัดไปอัตโนมัติ** — ไม่ต้องทำอะไรเพิ่ม
- โควต้า/ค่าหัก/โบนัส ผูกกับ **รอบ** ไม่ใช่เดือนปฏิทิน
- เปิดรอบกลับได้ถ้ากดผิดวัน (ปุ่ม "เปิดรอบกลับ")

**Single source: `src/utils/payrollPeriod.ts`**

- `getPeriodRange(yearMonth, cutoffs)` → `{ start, end }` ของรอบนั้น
- `periodKeyForDate(ymd, cutoffs)` → วันนี้ตกรอบไหน (คืน key `YYYY-MM`)
- `periodKeysInRange(start, end, cutoffs)` → ใบลาคร่อมกี่รอบ
- `periodKeysForLeaves(leaves, cutoffs, alwaysInclude)` → ลิสต์รอบให้เลือกดู
  **ห้ามใช้ `lv.start.slice(0,7)` ทำลิสต์เอง** — ใบลาหลังวันตัดตกรอบถัดไป
  รอบที่กำลังสะสมจะหายจากลิสต์

ฟังก์ชันใน `leaveUtils` รับ arg สุดท้ายเป็น `PeriodArg` = `"YYYY-MM"`
(เดือนปฏิทินเต็มเดือน) **หรือ** `LeavePeriod` (ช่วงวันของรอบ) — call site
ที่ยังส่งเดือนอยู่จึงไม่พัง

### ล็อกยอดตอนปิดรอบ (snapshot)

รอบที่ **ยังไม่ปิด** คิดยอดสดจากใบลา + ปฏิทินร้านทุกครั้ง ·
กด **"ปิดรอบ"** แล้วยอด **ยังไม่ล็อกทันที** — วันที่กดยังแก้ใบลา/ปฏิทินร้าน
ได้อยู่ ยอดจึงคิดสดต่อไปจนพ้นวันนั้น (เที่ยงคืน) แล้วค่อยล็อก ·
ล็อกแล้วรอบนั้นโชว์ตัวเลขจาก snapshot **ไม่คิดใหม่** แก้ย้อนหลังก็ไม่ขยับ

```
กดปิดรอบ 27 ส.ค.  →  27 ส.ค. ยังแก้ได้ (pending, โชว์ยอดสด)
                   →  28 ส.ค. 00:00 เป็นต้นไป: ล็อกยอดตามสิ้นวันที่ 27
```

**ใครเป็นคนล็อก:** ฝั่ง client — hook `usePeriodLock` ที่ **`AdminPanel`**
(ไม่ใช่ใน section ใด section หนึ่ง เพราะต้องทำงานทุกครั้งที่ admin เปิดแอป
ไม่ใช่เฉพาะตอนบังเอิญเปิดหน้าสรุปรอบจ่าย) →
`finalizePayrollPeriod` ตอนเปิดแอปครั้งแรกหลังพ้นเวลาล็อก ·
ไม่ได้ทำที่ Cloud Function เพราะ `functions/` มี `rootDir: "src"` import
`src/utils/leaveUtils` ข้ามมาไม่ได้ → ต้อง copy สูตรเงินไปอีกชุด ซึ่งจะ drift

ที่ยอมรับได้เพราะหลังพ้นวันตัดแล้ว **สิ่งเดียวที่ทำให้ยอดรอบขยับคือ admin
ไปแก้ย้อนหลัง** ซึ่งต้องเปิดแอปอยู่แล้ว — พอเปิด useEffect จะล็อกให้ก่อน
(พนักงานยื่นใบลาใหม่ได้เฉพาะวันนี้เป็นต้นไป ซึ่งตกรอบถัดไปแล้ว)

> ⚠️ **`usePeriodLock` ต้องรอ `leaves` + `storeCalendar` โหลดครบก่อนเสมอ** (`enabled`)
> `/config/payrollPeriods` เป็น doc เดียวมักมาถึงก่อน query ใบลา — ถ้าล็อกตอน
> `allLeaves` ยังว่าง จะได้ยอด "ทุกคนไม่ถูกหัก + ได้โบนัสเต็ม" แล้ว `pending`
> พลิกเป็น false ถาวร แก้ได้ทางเดียวคือให้ admin กด "ยึดยอดใหม่"

**Single source: `src/utils/periodSettlement.ts`** (pure · มี unit test)

- `buildSettlement(employees, leaves, calendar, period)` → `{ rows, totals }`
  ยอดของทุกคนในรอบ (คิดทีละคนแล้วรวม — โควต้า/โบนัสเป็นของแต่ละคน)
- `makeSnapshot(yearMonth, period, settlement, { closedOn, pending })` →
  `PeriodSnapshot` · **ต้องส่ง period ที่ `end` = วันตัดที่เลือก** ไม่ใช่ขอบ
  ชั่วคราวสิ้นเดือนที่โชว์อยู่ตอนรอบยังเปิด · `lockedFrom` = `closedOn` + 1 วัน
- `isSnapshotLocked(snapshot)` → ล็อกแล้วหรือยัง (ยังไม่ล็อก = ต้องโชว์ยอดสด)
- `shouldBackfillSnapshot(period, snapshot, todayYmd)` → รอบที่ปิดแล้วแต่
  **ไม่มี snapshot เลย** ถึงเวลาเก็บยอดล็อกหรือยัง (เกิดกับรอบที่ปิดไว้ก่อนมี
  ระบบล็อกยอด · ถ้าไม่ไล่เก็บจะคิดยอดสดตลอดไป)
  · `lockedFrom` = วันถัดจาก **วันที่มาทีหลัง** ระหว่าง `closedOn` กับ
  `period.end` — admin กดปิดรอบล่วงหน้าได้ ต้องไม่ล็อกก่อนรอบจบจริง
- `shouldFinalizeSnapshot(snapshot, todayYmd)` → ถึงเวลาล็อกหรือยัง
- `diffSettlement(snapshot, live)` → คนที่ยอดสด "ตอนนี้" ไม่ตรงกับที่ล็อกไว้
  (มีคนแก้ย้อนหลัง) → UI ขึ้นแถบแดงเตือน + ปุ่ม "ยึดยอดใหม่"

Mutation ทั้งหมด (`closePayrollPeriod` / `finalizePayrollPeriod` /
`reopenPayrollPeriod` / `relockPayrollPeriod` ใน
`src/firebase/payrollPeriods.ts`) ทำผ่าน
`runTransaction` แล้วเขียนทับทั้ง doc — เพราะ `setDoc(merge)` ลบ key ออกจาก
map ไม่ได้ · เก็บย้อนหลังสูงสุด `MAX_SNAPSHOTS` (60) รอบ เกินนั้นตัดรอบเก่าสุดทิ้ง

- **เปิดรอบกลับ** ลบ snapshot ทิ้งด้วย (ยอดที่ล็อกผูกกับวันตัดที่กำลังยกเลิก)
- `finalizePayrollPeriod` เขียนได้เฉพาะรอบที่ยังมีวันตัดอยู่ และ (ไม่มี
  snapshot | snapshot ยัง `pending`) → หลายเครื่องเปิดพร้อมกันก็เขียนครั้งเดียว
  · รอบที่ถูกเปิดกลับไปแล้วไม่ถูกชุบชีวิต
- **`usePeriodLock` ไล่จาก `cutoffs` ไม่ใช่จาก `snapshots`** — ไม่งั้นรอบที่ปิด
  ไว้ก่อนมีระบบนี้ (มีแต่วันตัด) จะไม่มีวันถูกล็อก
- snapshot ที่หน้าตาไม่ครบถูก sanitize ทิ้งทั้งรอบ → ตกกลับไปคิดยอดสด ·
  snapshot รุ่นเก่าที่ไม่มี `closedOn`/`pending` ถือว่าล็อกแล้ว

### ปฏิทินเปิด-ปิดร้าน (storeCalendar)

**ร้านหยุดวันเสาร์เป็นค่าตั้งต้น** · admin override ได้ผ่าน `/config/storeCalendar`:
- `extraOpenSaturdays`: เสาร์ที่ admin เปิดพิเศษ
- `extraClosedWeekdays`: จ-ศ ที่ admin ปิดพิเศษ (อบรม/หยุดยาว)
- `extraClosedSundays`: อาทิตย์ที่ admin ปิดพิเศษ

| วัน | สถานะ default | การลา |
|---|---|---|
| อาทิตย์ | เปิด | นับแยก ไม่กินโควต้าวันธรรมดา |
| อาทิตย์ ∈ `extraClosedSundays` | ปิด | **ไม่นับ** |
| **เสาร์** | **ปิด** | **ไม่นับ** |
| เสาร์ ∈ `extraOpenSaturdays` | เปิด | นับเหมือนวันธรรมดา |
| จ-ศ | เปิด | นับเข้าโควต้า |
| จ-ศ ∈ `extraClosedWeekdays` | ปิด | ไม่นับ |

Single source: `src/utils/storeCalendar.ts` — **แก้ logic วันเปิด-ปิดต้องแก้ที่นี่
ที่เดียว** แล้วอัปเดตเทสต์ใน `storeCalendar.test.ts`

### หน้าที่ประจำ (duties)

port มาจากระบบเพชรทองมุกดา (อัลกอริทึมเดียวกันทุกอย่าง) · ต่างกัน 2 จุด:

1. **ไม่มีตำแหน่ง** (`Employee.role` เป็นข้อความอิสระ) → admin **เลือกคนรายชื่อ**
   - rotation: `memberEmpIds` · ลำดับการสลับ = `displayOrder` ของพนักงาน
     (ลากเรียงที่ "พนักงาน") **ไม่ใช่ลำดับใน array**
   - coverage ("แทนคนลา"): `coverageTargetEmpIds` (คนที่ถ้าลาต้องหาคนแทน) +
     `candidateEmpIds` (คนแทน)
   - พนักงานใหม่ **ไม่ถูกใส่ในหน้าที่อัตโนมัติ** — admin ต้องไปติ๊กเพิ่ม
2. **ไม่มีเรื่องเงิน** — ตัด `coveragePayPerOccurrence` (เงินค่าแทน) +
   `grantsPoolEligibility` (สิทธิ์กองกลาง) ออก · **อย่าเพิ่มกลับโดยไม่ได้รับคำสั่ง**

| ประเภท | ทำงานยังไง |
|---|---|
| หมุนเวียน รายสัปดาห์/เดือน | `pickPrimary` (cache → คนเริ่ม → Latin square → hash) · รายเดือน lock คนออกจากรายสัปดาห์ |
| คนหลักลา | หาคนแทน "เคยแทนน้อยสุดก่อน" (`replayRotationSubHistory` ตั้งแต่ต้นปี) · ข้าม `substituteExcludedEmpIds` |
| แทนคนลา (coverage) | ผูกขาดคนทำเสมอ · คนที่ถูกดึงไปแทน → หน้าที่หมุนเวียนของเขาหาคนแทนต่อ (cascade) |
| `exclusive` (ผูกขาด) | คนทำวันนั้น (หลักหรือแทน) ไม่ถูกจัดหน้าที่อื่น · คนหลักที่ติดผูกขาด = "มีคนแทน" ไม่ใช่เวรเปลี่ยนมือ |
| วันร้านปิด | ไม่มีหน้าที่ (`applicableDuties` อ่าน storeCalendar) · weekly + `skipSundays` ข้ามวันอาทิตย์ |

**ทำไมคำนวณที่ server:** พนักงานอ่าน `employees` ของคนอื่นไม่ได้ → คำนวณ pool เอง
ไม่ได้ · Cloud Function `recomputeDutyAssignments` (Admin SDK) เขียน
`dutyAssignmentsToday/snapshot` = assignment วันนี้ + `dutyPools` (pool ของทุกหน้าที่ ·
safe projection ไม่มี lineUserId) + `coverageForecast` · ปฏิทินหน้าที่คำนวณต่อฝั่ง client
จาก `dutyPools`

- **ทุก CRUD ที่กระทบเวรต้องเรียก `triggerRecomputeDutyAssignments()`** (ใบลา ·
  พนักงาน · ลากเรียง · ปฏิทินร้าน · หน้าที่) — ทำไว้แล้วใน `useFirebaseAppData`
  ถ้าเพิ่ม mutation ใหม่ที่ไม่ผ่านตรงนั้น ต้องเรียกเอง ไม่งั้นการ์ดค้างถึง 00:01
- **อัลกอริทึมมี 2 ชุด** (`src/utils/dutyUtils.ts` ↔ `functions/src/duty/dutyUtils.ts`
  · `functions/` import `src/` ไม่ได้) — แก้ฟังก์ชันแกนต้องแก้ทั้งคู่ ·
  `scripts/check-duty-sync.mjs` เทียบ body (รันใน `npm run typecheck` + CI)
- coverage เทสต์ที่ server engine ตรงๆ (`dutyCoverageExclusive.test.ts`) ·
  เพิ่ม field ใน `DutyAssignment` ต้องแมปใน `recompute.ts` ด้วย
  (`dutySnapshotFields.test.ts` คุม)

### สรุปเช้า LINE 07:30

`sendDailySummary` (scheduled) push flex "ใครหยุดวันนี้" เข้ากลุ่มที่ admin ตั้งไว้

- **กลุ่มปลายทางไม่ hardcode** — อ่านจาก `config/notifications.dailySummaryTargets`
  (admin ตั้งใน `/admin → LINE BOT → การแจ้งเตือน`) · ว่าง = ไม่ส่ง
- **toggle** `config/notifications.dailySummaryEnabled` (default = เปิด)
- **เสาร์ปกติข้าม** — ส่งเฉพาะเสาร์ที่อยู่ใน `extraOpenSaturdays`
- **Idempotency:** `dailySummarySent/{ymd}` claim ผ่าน transaction — กัน scheduler ยิงซ้ำ
- **Manual test:** พิมพ์ `ทดสอบแจ้งเตือน` ใน LINE 1:1 chat (admin เท่านั้น)

### "มีคนลาเพิ่ม" (08:30 + 09:30)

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

### แบบทดสอบ (Quiz) — `/admin → ฝึกอบรม`

port มาจากระบบมุกดา (โครงเดียวกัน) · ต่างกัน: **ยังไม่มี AI ช่วยตรวจ** (จะทำทีหลัง)

- **ตรึงราคาทอง (`priceSnapshot`) ตอนกดเริ่มเสมอ** — กติกาคือ "ทุกข้ออ้างอิงราคา ณ
  วันที่ทำข้อสอบ" · ไม่ตรึง = ตรวจวันถัดไปเฉลยคิดจากราคาใหม่ คำตอบถูกกลายเป็นผิด ·
  ปุ่มเริ่ม disable จนกว่า `updatedAt > 0` (`DEFAULT_GOLD_PRICE` = placeholder 50,000)
  · ผ่าน QR server อ่าน `/config/goldPrice` เองตอน join (ไม่มีราคา = เริ่มไม่ได้)
- ราคาที่ตรึงไว้โชว์บนแถบ sticky ของหน้าทำข้อสอบ + หัวหน้าตรวจ · **ห้ามโชว์ราคาสด** ตรงนั้น
- `GoldPriceHeader` (ราคาสด + ปุ่มดึงใหม่ของ admin) อยู่บนสุดของหน้าแบบทดสอบ

| ชั้น | ไฟล์ |
|---|---|
| ชุดตั้งต้น (fallback) | `src/content/quiz/basicExam.ts` — **`question.id` = key คำตอบ ห้ามเปลี่ยน** |
| ทะเบียนชุด | `src/content/quiz/index.ts` (`resolveQuizSet` / `resolveActiveQuiz`) |
| แก้ข้อสอบ (ร่าง → เผยแพร่ → ล็อก) | `QuizSettingsPanel` + `src/firebase/quizSets.ts` + `src/utils/quizSetEdit.ts` |
| ลบชุด | callable `deleteQuizSet` (ไม่ใช่ชุดที่ใช้สอบ + ไม่มีใบสอบอ้างถึง) |
| รอบสอบ + QR | `src/utils/quizRound.ts` + `src/firebase/quizRound.ts` + `QuizRoundCard` |
| ทำข้อสอบผ่าน QR | callable `quizGuestInfo`/`quizGuestJoin`/`quizGuestSync` + `GuestExamPage` |
| logic เวลา/คะแนน | `src/utils/quizAttempt.ts` (pure · มีเทสต์) |

กฎที่พังเงียบถ้าแก้ผิด (รายละเอียดเต็มดู CLAUDE.md ของระบบมุกดา):
- นาฬิกายึด `startedAt` ไม่ใช่ state · ชุดที่ทำค้างต้องหยิบกลับมาทำต่อ ไม่สร้างใหม่
- `uid` (auth) ≠ `employeeId` · ผู้สอบพิมพ์ชื่อเอง · `resolveExamineeId` ชนกัน = ว่าง
- เกณฑ์ผ่านนับ `quiz.main` เท่านั้น · ตรวจไม่ครบ = `passed: null` (ไม่ใช่ "ไม่ผ่าน")
- ผู้สอบผ่าน QR ไม่มี auth → **ทุกการอ่าน/เขียนผ่าน callable** ไม่เปิด rules ให้คนไม่ login
- ชุดที่เผยแพร่แล้ว rules ยอมแก้แค่ `title` · เปิดรอบ QR ได้ต่อเมื่อมีชุดเผยแพร่ลง Firestore แล้ว
- ใช้ `QuizRunner` ตัวเดียวทั้ง 2 ทาง (ฉีด `io`)

### ราคาทอง (`/config/goldPrice`)

ยกมาจากระบบมุกดา · ใช้ตรึงราคาตอนเริ่มทำข้อสอบ
- **`fetchGoldPriceScheduled`** (`functions/src/goldPrice/fetchGoldPrice.ts`) ทุก 15 นาที ·
  ทอง: สมาคมค้าทองคำ `/api/GoldPrices/Latest` → ฮั่วเซงเฮง (REF) · เงิน: DoDev
- **ไม่มีแหล่ง "จอราคาร้าน"** (`petchmukda-price-exc` เป็นของห้างมุกดา) → ไม่มี `changeRates`
- เขียนเฉพาะตอนราคา/เวลาต้นทางเปลี่ยน · sanity 10,000–200,000 ฿/บาท ·
  fail ทุกแหล่ง → `lastFetchError` (กล่องแดงใน `GoldPriceHeader` ฝั่ง admin)
- ดึงเอง: callable `fetchGoldPriceNow` (admin) · frontend `useGoldPrice()`

## Conventions

- ภาษาไทยใน UI, ภาษาอังกฤษใน code
- **วันที่ใน UI ต้องเป็นไทยเสมอ** — พ.ศ. (= ค.ศ. + 543) + เดือนไทย ·
  ห้ามใช้ `toLocaleDateString("th-TH", { year: "numeric" })` ตรงๆ (มันคืน ค.ศ.) ·
  ใช้ helper จาก `src/utils/dateUtils.ts` (`fmtDate`, `fmtShort`, `fmtDateWithWeekday`)
  หรือ `THAI_MONTH_NAMES` จาก `src/constants.ts` ·
  data layer (Firestore, state) ใช้ `YYYY-MM-DD` ค.ศ. — แปลงเฉพาะตอน render
- **Color contrast บน maroon bg → `text-white`** (ไม่ใช่ `text-gold-lt`)
- ⚠️ **ห้ามเขียน `*/` ในคอมเมนต์ CSS** (เช่น `transition-*/`) — มันปิดคอมเมนต์
  กลางคัน ทำให้ rule ถัดไปกลายเป็น parse error แล้วหายจาก CSS ที่ build
  โดยไม่มี error ตอน build · เคยทำให้ปุ่มทั้งระบบมี tap delay ~300ms กลับมา
  · เช็คด้วย `npm run build && grep <selector> dist/assets/*.css`
- **Typography:** font หลักคือ **Prompt** (set ใน `index.css`) · default inherit
  ทั่วระบบ · button/input/select ที่ browser override ให้ใส่ `font-[inherit]` ·
  identifier ที่ admin พิมพ์ (LINE user/group id) ใช้ `font-[Prompt,monospace]`
- Color theme: Maroon (#7B1C1C) + Gold (#C9973A) + Cream (#FDF8F0)
- Mobile-first layout (max 430px) + Desktop sidebar (>= 768px)
- **`AdminPanel` + `ManualModal` เป็น lazy chunk** (`React.lazy` ใน `App.tsx`)
  — พนักงานไม่ต้องโหลด section ของ admin ทั้ง 8 ก่อนหน้าแรกขึ้น ·
  ถ้าเพิ่ม component หนักที่ "ไม่ได้ใช้ตอนเปิดแอป" ให้ทำแบบเดียวกัน
- Named Firestore database: `petchmangkorn-bot` (ไม่ใช่ default) —
  ชื่อนี้ปรากฏใน 4 ที่: `firebase.json` · `src/firebase/config.ts` ·
  `functions/src/helpers/config.ts` · `storage.rules` (ต้องตรงกันทั้งหมด)
- Cloud Functions region: `asia-southeast1`
- Emulator detect จาก hostname (`localhost` / `127.0.0.1`)
- **เมื่อแก้ logic ใน `src/utils/` ต้องเพิ่ม/อัปเดตเทสต์** แล้วรัน
  `npm run typecheck && npm test` ให้ผ่านก่อน push

## Deployment

Auto deploy ผ่าน GitHub Actions เมื่อ push เข้า `main`:
Hosting · Functions · Firestore Rules · Storage Rules

ค่า project id / config อ่านจาก **GitHub Variables + Secrets** (ไม่ hardcode) —
ดูรายการทั้งหมดใน `README.md` → "ขั้นตอนติดตั้ง"

**LINE config:** Firestore `config/secrets` document
(`LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `LINE_LOGIN_CHANNEL_ID`,
`LINE_LOGIN_CHANNEL_SECRET`, `ADMIN_LINE_USER_ID`)
