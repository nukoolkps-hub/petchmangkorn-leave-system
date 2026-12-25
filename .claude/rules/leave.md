---
paths:
  - "src/utils/leave*"
  - "src/utils/payrollPeriod*"
  - "src/utils/periodSettlement*"
  - "src/utils/storeCalendar*"
  - "src/hooks/usePeriodLock.ts"
  - "src/firebase/payrollPeriods.ts"
---

# การลา / รอบจ่าย

อ่านก่อนแก้: `docs/reference/leave-and-periods.md`

- `LeaveDeduction.weekdayDays` = วันที่เกินโควต้า ไม่ใช่วันลาดิบ (ใช้ `getCountedLeaveDays`)
- โควต้า/โบนัสผูกกับ **รอบ** ไม่ใช่เดือนปฏิทิน
- `usePeriodLock` ไล่จาก `cutoffs` ไม่ใช่ `snapshots`
