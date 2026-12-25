---
paths:
  - "src/components/quiz/**"
  - "src/components/admin/Quiz*"
  - "src/utils/quiz*"
  - "src/content/quiz/**"
  - "src/firebase/quiz*"
  - "functions/src/quiz/**"
---

# แบบทดสอบ

อ่านก่อนแก้: `docs/reference/quiz.md`

- ห้ามเปลี่ยนหรือใช้ `question.id` ซ้ำในชุดเดียวกัน — เป็น key ของคำตอบ
- เวลาคิดจาก `startedAt` เสมอ · ชุดที่ทำค้างต้องกลับมาทำต่อ ไม่สร้างใหม่
- อ่านโจทย์ของใบสอบผ่าน `quizForAttempt` · ใช้ราคาทองที่ตรึงไว้ ห้ามโชว์ราคาสด
- `uid` (auth) ≠ `employeeId` (doc id)
- ตรวจไม่ครบ = `passed: null` ไม่ใช่ "ไม่ผ่าน"
- คนสอบผ่าน QR ไม่มี auth — ห้ามเปิด `firestore.rules` ให้
