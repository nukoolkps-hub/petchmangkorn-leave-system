# Convention เต็ม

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
