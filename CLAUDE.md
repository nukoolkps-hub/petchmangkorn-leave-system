# Petchmangkorn Leave System

ห้างทองเพชรมังกร — ระบบการลาพนักงาน + โหมด ADMIN · **ใช้งานจริงแล้ว**

> ไฟล์นี้โหลดทุก session — เก็บแค่สิ่งที่ต้องรู้ทุกงาน · รายละเอียดอยู่ใน `docs/reference/` ·
> กฎเฉพาะเรื่องอยู่ใน `.claude/rules/` (โหลดเองเมื่อแตะไฟล์ของเรื่องนั้น)

**ขอบเขต: การลาเท่านั้น** · แยกมาจากระบบมุกดาโดยตัดเรื่องเงินเดือน/กองกลาง/เบิก/กู้/ความรู้ออก ·
ที่ยกกลับมาตามคำสั่ง: หน้าที่ประจำ (ไม่มีเงินค่าแทน) · แจ้ง "มีคนลาเพิ่ม" · แบบทดสอบ + QR · ราคาทอง ·
**อย่าเพิ่มฟีเจอร์เรื่องเงินโดยไม่ได้รับคำสั่ง** (ค่าหักวันลาเป็นแค่ตัวเลขให้เห็น ไม่มีการจ่ายจริง)

## กฎห้ามพลาด

**ยอดและข้อมูล**
1. **ห้ามคูณอัตราหัก/โบนัสเองใน component** — ใช้ `src/utils/leaveUtils.ts` · อัตราอยู่ที่ `BUSINESS_RULES`
2. **นับวันลาต้องส่ง `period` ไป clamp เสมอ** — ห้ามใช้ `lv.days` หรือ `lv.start.slice(0,7)` ตรงๆ
3. **รอบที่ล็อกแล้วอ่านจาก snapshot** ไม่คิดใหม่ · `usePeriodLock` ต้องรอใบลา + ปฏิทินร้านโหลดครบ
4. **ลิสต์ว่างตอนเน็ตหลุด ≠ ไม่มีข้อมูล** — เชื่อเมื่อ server ยืนยัน (`confirmedSnapshot.ts`)
5. **filter/lookup ใบลาใช้ `employeeId`** ไม่ใช่ชื่อ
6. mutation ที่กระทบเวรต้องเรียก `triggerRecomputeDutyAssignments()`
7. **แก้ logic ใน `src/utils/` ต้องเพิ่ม/อัปเดตเทสต์**

**ความลับและสิทธิ์**
8. ห้ามใส่รหัส/กุญแจในโค้ด เทสต์ หรือเอกสาร — ค่าลับอยู่ที่ Firestore `config/secrets`
9. ซ่อนใน UI ไม่พอ ต้องล็อกที่ `firestore.rules` ด้วย · คนสอบผ่าน QR ไม่มี auth ต้องผ่าน callable เท่านั้น

**UI**
10. icon ใช้ `lucide-react` เท่านั้น ห้ามใช้ emoji (ยกเว้น avatar picker) · ห้าม native `<select>` → `ThemedSelect`
11. หน้าโหลดเต็มจอมีชิ้นเดียว (`#boot-splash` ใน `index.html`) ห้ามสร้างเพิ่ม
12. ฟอร์ม ADMIN ที่มีร่างก่อนบันทึก ต้องเรียก `useUnsavedChanges`

**Deploy**
13. deploy job ใหม่ต้องมี `if: github.event_name != 'pull_request'` ไม่งั้น PR จะ deploy ขึ้นจริง

## จะแก้เรื่องไหน อ่านไฟล์ไหน

ทุกไฟล์อยู่ใน `docs/reference/` · **อ่านเฉพาะที่เกี่ยวกับงาน**

| จะแก้ | อ่าน | โค้ดหลัก |
|---|---|---|
| วันลา / ค่าหัก / โบนัส / รอบจ่าย / ปฏิทินร้าน | `leave-and-periods.md` | `src/utils/leaveUtils.ts` · `payrollPeriod.ts` · `periodSettlement.ts` · `storeCalendar.ts` |
| หน้าที่ประจำ / คนแทน | `duty.md` | `src/utils/dutyUtils.ts` ↔ `functions/src/duty/` |
| สรุปเช้า / แจ้งคนลาเพิ่ม | `notifications.md` | `functions/src/dailySummary/` |
| แบบทดสอบ / QR / ราคาทอง | `quiz.md` | `src/components/quiz/` · `functions/src/quiz/` · `functions/src/goldPrice/` |
| route / login / ข้อมูล / เมนู ADMIN / deploy | `architecture.md` | `src/App.tsx` · `src/contexts/AuthContext.tsx` · `src/data/` |
| หน้าตา / convention เต็ม | `conventions.md` | `src/components/shared/` |
| หาไฟล์ | `source-files.md` | |

## Commands

```bash
npm run dev          # Frontend + Firebase Emulators
npm run build        # Production build → dist/
npm run typecheck    # tsc + เช็คว่าสูตรหน้าที่ client/server ตรงกัน
npm run check        # Biome lint + format (แก้ไฟล์ให้เลย)
npm test             # Vitest (เฉพาะไฟล์: npx vitest run <path>)
npm run build --prefix functions
```

## เช็กลิสต์ก่อน push

- [ ] `npm run typecheck` + `npm test` + `npm run check` ผ่าน
- [ ] แก้ `functions/` → build ด้วย (คนละ biome config · functions ใช้ tab)
- [ ] แก้กฎที่กระทบพนักงาน → อัปเดตคู่มือ `src/components/modals/ManualModal.tsx`
- [ ] กฎหรือโครงเปลี่ยน → อัปเดต `docs/reference/` ของเรื่องนั้น

## Tech Stack

- React 19 + TypeScript + Vite 8 + Tailwind 4 · react-router-dom v7 (HashRouter)
- Firebase Functions (Node 22 · `asia-southeast1`) · Firestore named database **`petchmangkorn-bot`** (ไม่ใช่ default)
- LINE Login → Firebase custom token (+ Dev mode บน emulator) · Biome · Vitest (เทสต์อยู่ข้าง source)

## Conventions

- UI ไทย · code อังกฤษ · component ไม่ควรเกิน ~300-400 บรรทัด · `AdminPanel` เป็นแค่ router
- **วันที่ใน UI = พ.ศ. + เดือนไทย** ผ่าน `src/utils/dateUtils.ts` · data เก็บ `YYYY-MM-DD` ค.ศ.
- Maroon `#7B1C1C` · Gold `#C9973A` · Cream `#FDF8F0` · บนพื้น maroon ใช้ `text-white` · ฟอนต์ Prompt
- mobile-first (430px) · sidebar ตั้งแต่ 768px · component หนักให้ lazy-load

## ตัวเลขที่ใช้บ่อย

| กฎ | ค่า |
|---|---|
| โควต้าไม่ถูกหัก | 1 วันธรรมดา/รอบ (แต่เสียโบนัส) · เกินหัก 300 บาท/วัน |
| วันอาทิตย์ (ร้านเปิด) | หัก 500 บาท/วัน ไม่ใช้โควต้า · **เสาร์ร้านปิด ไม่นับ** |
| โบนัส | ไม่ลาวันธรรมดา +300 · ไม่ลาเลย +700 เพิ่ม (รวม 1,000) |
| วันสูงสุดต่อใบลา | 31 วัน |

## Deploy

**push/merge เข้า `main` = ขึ้นใช้งานจริงอัตโนมัติ** (Hosting + Functions + Rules) · PR รันแค่ตรวจ ·
ไม่ต้องรัน `firebase deploy` · **ผู้พัฒนาไม่มี local clone** อย่าบอกให้รันคำสั่งบนเครื่องตัวเอง
