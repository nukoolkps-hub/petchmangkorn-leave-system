/* ─── ตัวแทนของ `re2js` (alias ใน vite.config.ts) ────────────────────────
   Firestore SDK ตั้งแต่ 12.15 ลาก re2js (~150 KB) มาด้วย เพื่อใช้กับคำสั่ง
   LIKE/regex ของ Firestore Pipelines ตอนออฟไลน์ ซึ่งแอปนี้ไม่ได้ใช้ —
   ตัดออกไม่ให้มือถือพนักงานต้องโหลด

   ถ้าจะเริ่มใช้ `firebase/firestore/pipelines` ต้องเอา alias นี้ออกก่อน
   (เทสต์คุม: `re2jsStub.test.ts`)                                      */

export const RE2JS = {
  compile(): never {
    throw new Error("re2js ถูกตัดออกจากแอป — ดู src/firebase/re2jsStub.ts");
  },
};
