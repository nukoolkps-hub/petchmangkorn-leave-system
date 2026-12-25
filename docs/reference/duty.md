# หน้าที่ประจำ

## หน้าที่ประจำ (duties)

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
