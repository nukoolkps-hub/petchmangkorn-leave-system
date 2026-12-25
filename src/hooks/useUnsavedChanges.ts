import { useEffect, useId, useRef } from "react";
import { registerUnsaved, type UnsavedScope } from "../utils/unsavedChanges";

/** เตือน "ยังไม่ได้บันทึก" ก่อนออกจากหน้า ตราบที่ `dirty` */
export function useUnsavedChanges(
  dirty: boolean,
  scope: UnsavedScope = "section",
): void {
  const id = useId();
  useEffect(() => {
    if (dirty) return registerUnsaved(id, scope);
  }, [dirty, id, scope]);
}

/** แบบ "กดแก้ไข → มีร่าง": เตือนเมื่อร่างต่างจากตอนเปิดเท่านั้น (เปิดดูเฉยๆ
 *  ไม่เตือน) · `null` = ไม่ได้แก้อยู่ */
export function useUnsavedDraft(draft: unknown): void {
  const opened = useRef<string | null>(null);
  const now = draft == null ? null : JSON.stringify(draft);
  if (now === null) opened.current = null;
  else if (opened.current === null) opened.current = now;
  useUnsavedChanges(now !== opened.current);
}
