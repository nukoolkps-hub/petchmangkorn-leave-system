import { useState } from "react";
import { COLORS } from "../../constants";
import usePeriodLock from "../../hooks/usePeriodLock";
import { todayYmd } from "../../utils/dateUtils";
import TeamCalendar from "../home/TeamCalendar";
import {
  ADMIN_NAV_GROUPS,
  type AdminNavGroup,
  type AdminSectionId,
  getAdminGroupForSection,
} from "../layout/adminNavConfig";
import QuizPanel from "../quiz/QuizPanel";
import DutySchedulePanel from "./DutySchedulePanel";
import EmployeeAdminPanel from "./EmployeeAdminPanel";
import LeaveListPanel from "./LeaveListPanel";
import LeaveSummaryPanel from "./LeaveSummaryPanel";
import LineBotCommandsPanel from "./LineBotCommandsPanel";
import LineBotNotificationsPanel from "./LineBotNotificationsPanel";
import PeriodSettlementPanel from "./PeriodSettlementPanel";
import QuizSettingsPanel from "./QuizSettingsPanel";
import StoreCalendarPanel from "./StoreCalendarPanel";

/* ─── Admin Panel (main container) ─────────────────────────────── */
export default function AdminPanel({
  allLeaves,
  leavesLoading,
  storeCalendarLoading,
  employeeDirectory,
  onDelete,
  onAddLeave,
  onUpdateRole,
  onDeleteEmployee,
  onReorderEmployees,
  storeCalendar,
  periodCutoffs,
  periodSnapshots,
  onClosePeriod,
  onReopenPeriod,
  onRelockPeriod,
  onFinalizePeriod,
  onUpdateStoreCalendar,
  duties,
  dutiesLoading,
  dutyAssignmentsToday,
  onUpsertDuty,
  onDeleteDuty,
  showToast,
  // controlled by App so the desktop Sidebar can drive section as well
  section,
  onSectionChange,
}) {
  /* ล็อกยอดรอบที่ถึงเวลาแล้ว — วางไว้ที่ AdminPanel ไม่ใช่ใน section
     "สรุปรอบจ่าย" เพราะต้องทำงานทุกครั้งที่ admin เปิดแอป ไม่ใช่เฉพาะตอน
     บังเอิญเปิด section นั้น

     ⚠️ enabled ต้องรอ `leaves` มาก่อน — /config/payrollPeriods เป็น doc เดียว
     มักมาถึงก่อน query ใบลา ถ้าล็อกตอนนั้นจะได้ยอดจาก allLeaves = [] คือ
     ทุกคนไม่ถูกหักและได้โบนัสเต็ม แล้ว pending พลิกเป็น false ถาวร แก้ไม่ได้ */
  usePeriodLock({
    employeeDirectory,
    allLeaves,
    storeCalendar,
    periodCutoffs,
    periodSnapshots,
    onFinalizePeriod,
    // ปฏิทินร้านก็ต้องมาก่อน — วันปิดร้านไม่นับเป็นวันลา ขาดไปยอดผิดเหมือนกัน
    enabled: !leavesLoading && !storeCalendarLoading,
  });

  function tryChangeSection(newId: AdminSectionId) {
    if (newId === section) return;
    onSectionChange(newId);
  }
  function tryChangeGroup(group: AdminNavGroup) {
    tryChangeSection(group.defaultSection);
  }

  // draft แก้ไขพนักงาน + modal ที่เปิดอยู่ — ถือไว้ที่ AdminPanel (parent ร่วม)
  // เพื่อให้รอดเมื่อสลับ section แล้วกลับมา (EmployeeAdminPanel ถูก unmount)
  const [employeeEditingRole, setEmployeeEditingRole] = useState<
    Record<string, any>
  >({});
  const [employeeEditingId, setEmployeeEditingId] = useState<string | null>(
    null,
  );
  // เดือนที่ admin กำลังดู (YYYY-MM) — share ระหว่าง "สรุปลา" กับ
  // "เพิ่ม-ลบการลา" · เลือก ส.ค. ในแท็บหนึ่ง อีกแท็บตามด้วย
  // default = เดือนปัจจุบัน (todayYmd() กัน stale ข้าม midnight)
  const [adminMonth, setAdminMonth] = useState(() => todayYmd().slice(0, 7));

  const activeGroup = getAdminGroupForSection(section);
  const ActiveGroupIcon = activeGroup.Icon;

  return (
    <div>
      {/* section tabs — แสดงเฉพาะ mobile; desktop ใช้ sidebar */}
      <div className="bg-cream-dk rounded-[14px] p-2.5 mb-[18px] flex-col gap-2 flex md:hidden">
        {/* หมวดหลัก — segmented control, หมวดที่เลือกพื้นเลือดหมูทึบให้เด่น */}
        <div className="grid grid-cols-3 gap-1.5">
          {ADMIN_NAV_GROUPS.map((group) => {
            const Icon = group.Icon;
            const active = activeGroup.id === group.id;
            return (
              <button
                key={group.id}
                type="button"
                aria-pressed={active}
                onClick={() => tryChangeGroup(group)}
                className={`relative min-w-0 px-2 py-2.5 rounded-[11px] cursor-pointer font-[inherit] transition-all duration-200 flex items-center justify-center gap-1.5 border ${active ? "bg-maroon text-white border-maroon shadow-[0_2px_8px_rgba(123,28,28,0.30)]" : "bg-transparent text-txt-soft border-[#C9973A30] hover:border-[#C9973A50]"}`}
              >
                <Icon
                  size={16}
                  color={active ? COLORS.gold : COLORS.textSoft}
                  strokeWidth={active ? 2.5 : 2}
                />
                <span className="min-w-0 truncate text-sm font-bold">
                  {group.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* หัวข้อย่อย — กล่องซ้อนใน + caption บอกว่าอยู่ใต้หมวดไหน */}
        <div className="rounded-[12px] bg-white/55 border border-[#C9973A25] p-2">
          <div className="flex items-center gap-1 px-1 pb-1.5 text-[11px] font-bold text-txt-soft tracking-wide">
            <ActiveGroupIcon size={12} color={COLORS.gold} strokeWidth={2.5} />
            <span className="truncate">{activeGroup.label}</span>
          </div>
          <div
            className={`min-h-[86px] ${
              activeGroup.items.length > 2
                ? "grid grid-cols-2 gap-1.5"
                : "flex flex-wrap gap-1.5"
            }`}
          >
            {activeGroup.items.map((item) => {
              const Icon = item.Icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => tryChangeSection(item.id)}
                  className={`relative min-w-0 flex-1 px-2.5 py-[9px] rounded-[9px] border cursor-pointer font-[inherit] text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap ${active ? "bg-gold-pale text-maroon border-[#C9973A80] shadow-[0_1px_5px_rgba(201,151,58,0.25)]" : "bg-transparent text-txt-soft border-transparent hover:bg-white/70"}`}
                >
                  <Icon
                    size={16}
                    color={active ? COLORS.maroon : COLORS.textSoft}
                    strokeWidth={active ? 2.4 : 2}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section content · keyed by section → fadeIn re-triggers on swap */}
      <div key={section} className="animate-[fadeIn_0.18s_ease-out]">
        {/* ── CALENDAR VIEW section (ปฏิทินรวม — ลาทุกคน + วันเปิด-ปิดร้าน) ── */}
        {section === "calendar-view" && (
          <TeamCalendar
            leaveEntries={allLeaves}
            employeeDirectory={employeeDirectory}
            storeCalendar={storeCalendar}
          />
        )}

        {/* ── STORE CALENDAR section (วันเปิด-ปิดร้าน) ── */}
        {section === "store-calendar" && (
          <StoreCalendarPanel
            storeCalendar={storeCalendar}
            onUpdate={onUpdateStoreCalendar}
            allLeaves={allLeaves}
            employeeDirectory={employeeDirectory}
            onDeleteLeave={onDelete}
            showToast={showToast}
          />
        )}

        {/* ── DUTY SCHEDULE section (ตารางหน้าที่) ── */}
        {section === "duty-schedule" && (
          <DutySchedulePanel
            duties={duties || []}
            dutiesLoading={dutiesLoading}
            dutyAssignmentsToday={dutyAssignmentsToday}
            employeeDirectory={employeeDirectory}
            allLeaves={allLeaves}
            storeCalendar={storeCalendar}
            onUpsertDuty={onUpsertDuty}
            onDeleteDuty={onDeleteDuty}
            showToast={showToast}
          />
        )}

        {/* ── LINE BOT > NOTIFICATIONS section ── */}
        {section === "linebot-notifications" && (
          <LineBotNotificationsPanel showToast={showToast} />
        )}

        {/* ── LINE BOT > COMMANDS section ── */}
        {section === "linebot-commands" && <LineBotCommandsPanel />}

        {/* ── ฝึกอบรม > แบบทดสอบ ── */}
        {section === "quiz" && (
          <QuizPanel
            employeeDirectory={employeeDirectory}
            showToast={showToast}
          />
        )}

        {/* ── ฝึกอบรม > ตั้งค่าข้อสอบ ── */}
        {section === "quiz-settings" && (
          <QuizSettingsPanel showToast={showToast} />
        )}

        {/* ── SUMMARY section (ใครลาไปกี่วัน) ── */}
        {section === "summary" && (
          <LeaveSummaryPanel
            allLeaves={allLeaves}
            employeeDirectory={employeeDirectory}
            storeCalendar={storeCalendar}
            periodCutoffs={periodCutoffs}
            selectedMonth={adminMonth}
            onSelectMonth={setAdminMonth}
          />
        )}

        {/* ── PERIOD SETTLEMENT section (จ่ายเงินรอบนี้เท่าไหร่) ── */}
        {section === "period-settlement" && (
          <PeriodSettlementPanel
            allLeaves={allLeaves}
            employeeDirectory={employeeDirectory}
            storeCalendar={storeCalendar}
            periodCutoffs={periodCutoffs}
            periodSnapshots={periodSnapshots}
            onClosePeriod={onClosePeriod}
            onReopenPeriod={onReopenPeriod}
            onRelockPeriod={onRelockPeriod}
            showToast={showToast}
            selectedMonth={adminMonth}
            onSelectMonth={setAdminMonth}
          />
        )}

        {/* ── LEAVES section ── */}
        {section === "leaves" && (
          <LeaveListPanel
            allLeaves={allLeaves}
            leavesLoading={leavesLoading}
            periodCutoffs={periodCutoffs}
            employeeDirectory={employeeDirectory}
            storeCalendar={storeCalendar}
            onDelete={onDelete}
            onAddLeave={onAddLeave}
            selectedMonth={adminMonth}
            onSelectMonth={setAdminMonth}
            showToast={showToast}
          />
        )}

        {/* ── EMPLOYEE (พนักงาน) section ── */}
        {section === "roles" && (
          <EmployeeAdminPanel
            employeeDirectory={employeeDirectory}
            onUpdateRole={onUpdateRole}
            onDeleteEmployee={onDeleteEmployee}
            onReorderEmployees={onReorderEmployees}
            editingRole={employeeEditingRole}
            setEditingRole={setEmployeeEditingRole}
            editingEmpId={employeeEditingId}
            setEditingEmpId={setEmployeeEditingId}
          />
        )}
      </div>
    </div>
  );
}
