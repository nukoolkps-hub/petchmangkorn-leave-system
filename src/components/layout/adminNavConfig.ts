/* ─── Admin Navigation Config ─────────────────────────────────────
   แยกออกมาจาก AdminPanel เพื่อให้ Sidebar ใช้ render nav บน Desktop ได้   */

import {
  Bell as IconBell,
  CalendarClock as IconCalendarClock,
  CalendarDays as IconCalendarEvent,
  CalendarOff as IconCalendarOff,
  CalendarRange as IconCalendarRange,
  BarChart3 as IconChartBar,
  ClipboardCheck as IconClipboardCheck,
  ClipboardList as IconClipboardList,
  GraduationCap as IconGraduationCap,
  MessageCircle as IconMessageCircle,
  Settings as IconSettings,
  Terminal as IconTerminal,
  Users as IconUsers,
  Wallet as IconWallet,
} from "lucide-react";

export type AdminSectionId =
  | "summary"
  | "period-settlement"
  | "leaves"
  | "roles"
  | "calendar-view"
  | "store-calendar"
  | "linebot-notifications"
  | "linebot-commands"
  | "duty-schedule"
  | "quiz"
  | "quiz-settings";

export type AdminGroupId =
  | "leave"
  | "settings"
  | "calendar"
  | "duty"
  | "training"
  | "linebot";

type AdminNavIcon = typeof IconChartBar;

export interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  Icon: AdminNavIcon;
}

export interface AdminNavGroup {
  id: AdminGroupId;
  label: string;
  defaultSection: AdminSectionId;
  Icon: AdminNavIcon;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "calendar",
    label: "ปฏิทิน",
    defaultSection: "calendar-view",
    Icon: IconCalendarRange,
    items: [
      { id: "calendar-view", label: "ปฏิทินการลา", Icon: IconCalendarEvent },
      {
        id: "store-calendar",
        label: "วันเปิด-ปิดร้าน",
        Icon: IconCalendarOff,
      },
    ],
  },
  {
    id: "leave",
    label: "การลา",
    defaultSection: "summary",
    Icon: IconCalendarEvent,
    items: [
      { id: "summary", label: "สรุปลา", Icon: IconChartBar },
      { id: "period-settlement", label: "สรุปรอบจ่าย", Icon: IconWallet },
      { id: "leaves", label: "เพิ่ม - ลบ การลา", Icon: IconClipboardList },
    ],
  },
  {
    id: "duty",
    label: "หน้าที่",
    defaultSection: "duty-schedule",
    Icon: IconCalendarClock,
    items: [
      { id: "duty-schedule", label: "ตารางหน้าที่", Icon: IconCalendarClock },
    ],
  },
  {
    id: "training",
    label: "ฝึกอบรม",
    defaultSection: "quiz",
    Icon: IconGraduationCap,
    items: [
      { id: "quiz", label: "แบบทดสอบ", Icon: IconClipboardCheck },
      { id: "quiz-settings", label: "ตั้งค่าข้อสอบ", Icon: IconSettings },
    ],
  },
  {
    id: "linebot",
    label: "LINE BOT",
    defaultSection: "linebot-notifications",
    Icon: IconMessageCircle,
    items: [
      { id: "linebot-notifications", label: "การแจ้งเตือน", Icon: IconBell },
      { id: "linebot-commands", label: "คำสั่ง", Icon: IconTerminal },
    ],
  },
  {
    id: "settings",
    label: "ตั้งค่า",
    defaultSection: "roles",
    Icon: IconSettings,
    items: [{ id: "roles", label: "พนักงาน", Icon: IconUsers }],
  },
];

/** หมวดบนแถบล่างของมือถือ (ที่เหลืออยู่ในปุ่ม "เมนู") */
const PINNED_IDS: AdminGroupId[] = ["calendar", "leave", "duty", "training"];
export const ADMIN_PINNED_GROUPS = ADMIN_NAV_GROUPS.filter((g) =>
  PINNED_IDS.includes(g.id),
);

export function getAdminGroupForSection(
  section: AdminSectionId,
): AdminNavGroup {
  return (
    ADMIN_NAV_GROUPS.find((group) =>
      group.items.some((item) => item.id === section),
    ) || ADMIN_NAV_GROUPS[0]
  );
}

export const DEFAULT_ADMIN_SECTION: AdminSectionId = "calendar-view";

/** ค่าที่จำไว้ก่อนรีเฟรช → section · ไม่มี/ไม่รู้จัก (หมวดถูกเปลี่ยนชื่อหรือ
 *  เอาออกใน version ใหม่) = หน้าเริ่มต้น ไม่งั้นได้หน้าว่าง */
export function restoreAdminSection(saved: string | null): AdminSectionId {
  return (
    ADMIN_NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === saved)?.id ??
    DEFAULT_ADMIN_SECTION
  );
}
