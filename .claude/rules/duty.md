---
paths:
  - "src/utils/duty*"
  - "src/components/admin/Duty*"
  - "functions/src/duty/**"
---

# หน้าที่ประจำ

อ่านก่อนแก้: `docs/reference/duty.md`

- `src/utils/dutyUtils.ts` ↔ `functions/src/duty/dutyUtils.ts` ต้องตรงกัน (`scripts/check-duty-sync.mjs`)
- คนหลักที่ติดหน้าที่ผูกขาด = "มีคนแทน" ไม่ใช่เวรเปลี่ยนมือ
- วันที่ร้านปิดต้องไม่มีหน้าที่ · เพิ่ม field ใน `DutyAssignment` ต้องแมปใน `recompute.ts` ด้วย
