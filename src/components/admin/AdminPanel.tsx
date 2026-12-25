import { useCallback, useState } from "react";
import usePeriodLock from "../../hooks/usePeriodLock";
import { useUnsavedChanges } from "../../hooks/useUnsavedChanges";
import { todayYmd } from "../../utils/dateUtils";
import type { PeriodSnapshot } from "../../utils/periodSettlement";
import TeamCalendar from "../home/TeamCalendar";
import { AdminSectionChips } from "../layout/AdminMobileNav";
import QuizPanel from "../quiz/QuizPanel";
import DutySchedulePanel from "./DutySchedulePanel";
import EmployeeAdminPanel from "./EmployeeAdminPanel";
import { hasEmployeeDraft } from "./employeeEditFields";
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
  settlementReady,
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
    // และต้อง "ได้ข้อมูลจริง" ไม่ใช่แค่หยุดโหลด — โหลดพลาดก็หยุดโหลดเหมือนกัน
    enabled: settlementReady,
  });

  const relockPeriod = useCallback(
    async (yearMonth: string, snapshot: PeriodSnapshot) => {
      if (!settlementReady)
        throw new Error("ข้อมูลใบลา/ปฏิทินร้านยังโหลดไม่ครบ — ลองรีเฟรชหน้า");
      await onRelockPeriod(yearMonth, snapshot);
    },
    [settlementReady, onRelockPeriod],
  );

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

  // ร่างแก้พนักงานรอดตอนสลับหมวด — เตือนเฉพาะก่อนปิด/รีเฟรชหน้า
  useUnsavedChanges(
    (employeeDirectory || []).some((e) =>
      hasEmployeeDraft(employeeEditingRole, e.id),
    ),
    "panel",
  );

  return (
    <div>
      {/* หัวข้อย่อย — เฉพาะ mobile · หมวดอยู่ที่ AdminBottomNav · desktop ใช้ sidebar */}
      <AdminSectionChips section={section} onSectionChange={onSectionChange} />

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
            periodSnapshots={periodSnapshots}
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
            onRelockPeriod={relockPeriod}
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
