/* ─── ทะเบียน "ฟอร์มที่แก้ค้างอยู่" ────────────────────────────────────
   ฟอร์มแจ้งตัวเองผ่าน `useUnsavedChanges` / `useUnsavedDraft` (src/hooks) →
   App ถามก่อนเปลี่ยนหน้า · browser ถามก่อนปิด/รีเฟรช

   `section` = หายเมื่อเปลี่ยนหมวด ADMIN (state อยู่ในฟอร์มเอง)
   `panel`   = รอดตอนเปลี่ยนหมวด แต่หายเมื่อออกจาก AdminPanel ทั้งหน้า
               (เช่น ร่างแก้พนักงาน เมื่อเข้า "ดูมุมมองพนักงาน")            */

export type UnsavedScope = "section" | "panel";

const entries = new Map<string, UnsavedScope>();

function warnBeforeUnload(e: BeforeUnloadEvent) {
  e.preventDefault();
  e.returnValue = "";
}

/** แจ้งว่ามีของค้าง · คืนฟังก์ชันถอนแจ้ง */
export function registerUnsaved(id: string, scope: UnsavedScope): () => void {
  entries.set(id, scope);
  if (typeof window !== "undefined")
    window.addEventListener("beforeunload", warnBeforeUnload);
  return () => {
    entries.delete(id);
    if (entries.size === 0 && typeof window !== "undefined")
      window.removeEventListener("beforeunload", warnBeforeUnload);
  };
}

/** จะมีข้อมูลหายไหม ถ้าเปลี่ยนหมวด (`section`) / ออกจาก AdminPanel (`panel`) */
export function hasUnsaved(leaving: UnsavedScope): boolean {
  if (leaving === "panel") return entries.size > 0;
  return [...entries.values()].includes("section");
}
