---
paths:
  - "functions/src/**"
---

# Cloud Functions

- indent เป็น **tab** · import จาก `src/` ไม่ได้ (`rootDir`)
- งานที่ scheduler ยิงต้องกันส่งซ้ำด้วยการ claim ผ่าน transaction
- `leaveRules.ts` · `guestAnswers.ts` · `orphanUsers.ts` ต้อง pure (เทสต์ฝั่ง `src/` import ข้ามมา)
