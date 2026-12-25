# แบบทดสอบ + ราคาทอง

## แบบทดสอบ (Quiz) — `/admin → ฝึกอบรม`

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
| แก้ข้อสอบ (ร่าง → เผยแพร่ → แก้ต่อผ่าน callable) | `QuizSettingsPanel` (รายการ) → `QuizSetEditor` → `QuizQuestionAnswerEditor` + `src/firebase/quizSets.ts` + `src/utils/quizSetEdit.ts` |
| ลบชุด | callable `deleteQuizSet` (ไม่ใช่ชุดที่ใช้สอบ + ไม่มีใบสอบอ้างถึง) |
| รอบสอบ + QR | `src/utils/quizRound.ts` + `src/firebase/quizRound.ts` + `QuizRoundCard` |
| ทำข้อสอบผ่าน QR | callable `quizGuestInfo`/`quizGuestJoin`/`quizGuestSync` + `GuestExamPage` |
| logic เวลา/คะแนน | `src/utils/quizAttempt.ts` (pure · มีเทสต์) |

กฎที่พังเงียบถ้าแก้ผิด (รายละเอียดเต็มดู CLAUDE.md ของระบบมุกดา):
- นาฬิกายึด `startedAt` ไม่ใช่ state · ชุดที่ทำค้างต้องหยิบกลับมาทำต่อ ไม่สร้างใหม่
- `uid` (auth) ≠ `employeeId` · ผู้สอบพิมพ์ชื่อเอง · `resolveExamineeId` ชนกัน = ว่าง
- เกณฑ์ผ่านนับ `quiz.main` เท่านั้น · ตรวจไม่ครบ = `passed: null` (ไม่ใช่ "ไม่ผ่าน")
- ผู้สอบผ่าน QR ไม่มี auth → **ทุกการอ่าน/เขียนผ่าน callable** ไม่เปิด rules ให้คนไม่ login
- ชุดที่เผยแพร่แล้ว client แก้ได้แค่ `title` · แก้เนื้อหาต้องผ่าน callable (ดูด้านล่าง) · เปิดรอบ QR ได้ต่อเมื่อมีชุดเผยแพร่ลง Firestore แล้ว
- ใช้ `QuizRunner` ตัวเดียวทั้ง 2 ทาง (ฉีด `io`)

## รูปแบบการตอบ (`src/utils/quizQuestion.ts`)

| แบบ | field ในโจทย์ | key ในคำตอบ |
|---|---|---|
| พิมพ์ตอบช่องเดียว (เดิม) | ไม่มี | `<qid>` |
| หลายช่องตามป้าย | `fields: [{ id, label }]` | `<qid>` (รวมเป็นข้อความ) + `<qid>|<fieldId>` |
| เลือกตอบ | `kind: "choice"` + `choices` | `<qid>` (เลข + ข้อความ) + `<qid>|choice` (ลำดับ เริ่ม 0) |

- `<qid>` มีข้อความเต็มเสมอ หน้าตรวจ/การนับข้อที่ตอบจึงอ่าน key เดียวเหมือนเดิม
- **ไม่เก็บเฉลย** — `quizSets` เปิดอ่านได้ทุกคนที่ login · ADMIN กดผ่าน/ไม่ผ่านเอง
- `normalizeQuestion` (client) ↔ `toQuestions` (`guestExam.ts`) ต้องอ่าน field ตรงกัน

## แก้ชุดที่เผยแพร่แล้ว (`functions/src/quiz/updatePublishedQuizSet.ts`)

- transaction เดียว: ตรึงโจทย์เดิมลง `attempt.quizSnapshot` ของทุกใบที่อ้างถึงและยังไม่มี → แล้วค่อยเขียนชุดใหม่
- **อ่านโจทย์ของใบสอบผ่าน `quizForAttempt` เสมอ** (snapshot ของใบมาก่อนชุดปัจจุบัน)
- client เขียน `quizSnapshot` ไม่ได้ (rules) · ใบอ้างถึงเกิน 450 ใบ → ให้ทำสำเนาแทน
- `quizGuestJoin` อ่านโจทย์ + สร้างใบใน transaction เดียว กันชนกับการแก้ชุดพร้อมกัน
- ชุดของรอบ QR ที่ยังเปิดอยู่ลบไม่ได้

## ราคาทอง (`/config/goldPrice`)

ยกมาจากระบบมุกดา · ใช้ตรึงราคาตอนเริ่มทำข้อสอบ
- **`fetchGoldPriceScheduled`** (`functions/src/goldPrice/fetchGoldPrice.ts`) ทุก 15 นาที ·
  ทอง: สมาคมค้าทองคำ `/api/GoldPrices/Latest` → ฮั่วเซงเฮง (REF) · เงิน: DoDev
- **ไม่มีแหล่ง "จอราคาร้าน"** (`petchmukda-price-exc` เป็นของห้างมุกดา) → ไม่มี `changeRates`
- เขียนเฉพาะตอนราคา/เวลาต้นทางเปลี่ยน · sanity 10,000–200,000 ฿/บาท ·
  fail ทุกแหล่ง → `lastFetchError` (กล่องแดงใน `GoldPriceHeader` ฝั่ง admin)
- ดึงเอง: callable `fetchGoldPriceNow` (admin) · frontend `useGoldPrice()`
