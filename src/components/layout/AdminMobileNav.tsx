/* ─── เมนู ADMIN บนมือถือ (< 768px · จอใหญ่ใช้ Sidebar) ───────────────
   AdminBottomNav    แถบล่าง: หมวดที่ใช้บ่อย + "เมนู" (แผงเลือกครบทุกหมวด)
   AdminSectionChips บนสุดของหน้า: หัวข้อย่อยของหมวดที่เปิดอยู่ แถวเดียว     */

import { LayoutGrid as IconMenu } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { COLORS } from "../../constants";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_PINNED_GROUPS,
  type AdminNavGroup,
  type AdminSectionId,
  getAdminGroupForSection,
} from "./adminNavConfig";

interface Props {
  section: AdminSectionId;
  /** ผู้เรียกจัดการเตือน "ยังไม่ได้บันทึก" เอง */
  onSectionChange: (next: AdminSectionId) => void;
}

export function AdminBottomNav({ section, onSectionChange }: Props) {
  const [open, setOpen] = useState(false);
  const activeGroup = getAdminGroupForSection(section);
  const pinnedActive = ADMIN_PINNED_GROUPS.includes(activeGroup);

  // เปลี่ยนหน้าจากแถบล่างได้ทั้งที่เลื่อนลงมาลึก → หน้าใหม่ต้องเริ่มจากบนสุด
  const shownSection = useRef(section);
  useEffect(() => {
    if (shownSection.current === section) return;
    shownSection.current = section;
    if (window.matchMedia("(max-width: 767px)").matches)
      window.scrollTo({ top: 0, behavior: "instant" });
  }, [section]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function pick(group: AdminNavGroup) {
    setOpen(false);
    // หมวดเดิม → เลื่อนขึ้นบน ไม่เด้งกลับหัวข้อแรก (กำลังดู "จ่ายเงิน" อยู่)
    if (group.id === activeGroup.id)
      window.scrollTo({ top: 0, behavior: "smooth" });
    else onSectionChange(group.defaultSection);
  }

  const tabClass = (active: boolean) =>
    `relative min-w-0 flex-1 px-0.5 pt-2.5 pb-3 bg-transparent border-none cursor-pointer font-[inherit] flex flex-col items-center gap-1 active:scale-[0.92] transition-transform duration-150 ${active ? "text-maroon" : "text-txt-soft"}`;
  const labelClass = (active: boolean) =>
    `text-xs whitespace-nowrap ${active ? "font-bold" : "font-medium"}`;
  const activeLine = (
    <span className="absolute top-0 w-9 h-0.5 rounded-b bg-maroon" />
  );
  const menuActive = open || !pinnedActive;

  return (
    <>
      {open && (
        <div className="md:hidden fixed inset-0 z-[99] flex items-end justify-center">
          <button
            type="button"
            aria-label="ปิดเมนู"
            onClick={() => setOpen(false)}
            className="absolute inset-0 border-none bg-[rgba(45,26,14,0.5)] cursor-default touch-none animate-[fadeIn_0.15s_ease-out]"
          />
          <div
            role="dialog"
            aria-label="เมนูทั้งหมด"
            className="relative w-full max-w-[430px] bg-cream rounded-t-[18px] px-3.5 pt-3.5 pb-[84px] grid grid-cols-3 gap-2 animate-[slideUp_0.18s_ease-out]"
          >
            {ADMIN_NAV_GROUPS.map((group) => {
              const active = group.id === activeGroup.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => pick(group)}
                  className={`relative min-w-0 px-1 py-3 rounded-[12px] border cursor-pointer font-[inherit] flex flex-col items-center gap-1.5 active:scale-[0.96] transition-transform ${active ? "bg-maroon text-white border-maroon" : "bg-white text-txt border-bdr"}`}
                >
                  <group.Icon
                    size={22}
                    color={active ? COLORS.gold : COLORS.maroon}
                    strokeWidth={2.2}
                  />
                  <span className="text-sm font-bold leading-tight">
                    {group.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="leave-bottom-nav bg-white border-t border-bdr shadow-[0_-4px_20px_rgba(90,30,10,0.10)] z-100">
        {ADMIN_PINNED_GROUPS.map((group) => {
          const active = !open && group.id === activeGroup.id;
          return (
            <button
              key={group.id}
              type="button"
              aria-pressed={active}
              onClick={() => pick(group)}
              className={tabClass(active)}
            >
              {active && activeLine}
              <group.Icon size={22} strokeWidth={active ? 2.5 : 2} />
              <span className={labelClass(active)}>{group.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={tabClass(menuActive)}
        >
          {menuActive && activeLine}
          <IconMenu size={22} strokeWidth={menuActive ? 2.5 : 2} />
          <span className={labelClass(menuActive)}>เมนู</span>
        </button>
      </div>
    </>
  );
}

export function AdminSectionChips({ section, onSectionChange }: Props) {
  const group = getAdminGroupForSection(section);
  const rowRef = useRef<HTMLDivElement>(null);

  // หัวข้อที่เปิดอยู่ต้องเห็นเสมอ แม้แถวจะยาวเกินจอ (เลื่อนเฉพาะแนวนอน)
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector<HTMLElement>(`[data-section="${section}"]`);
    if (row && chip)
      row.scrollLeft =
        chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  }, [section]);

  // หมวดที่มีหัวข้อเดียวไม่มีอะไรให้เลือก
  if (group.items.length < 2) return null;

  return (
    <div
      ref={rowRef}
      className="relative md:hidden -mx-4 -mt-1 mb-3 px-4 py-1 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {group.items.map((item) => {
        const active = item.id === section;
        return (
          <button
            key={item.id}
            type="button"
            data-section={item.id}
            aria-pressed={active}
            onClick={() => !active && onSectionChange(item.id)}
            className={`relative grow shrink-0 px-2.5 py-2 rounded-[10px] border cursor-pointer font-[inherit] text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${active ? "bg-gold-pale text-maroon border-[#C9973A80]" : "bg-white text-txt-mid border-bdr"}`}
          >
            <item.Icon
              size={16}
              color={active ? COLORS.maroon : COLORS.textSoft}
              strokeWidth={active ? 2.4 : 2}
            />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
