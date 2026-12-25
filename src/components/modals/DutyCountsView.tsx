/* ─── แท็บ "จำนวนครั้ง" ในปฏิทินหน้าที่ — นับจากบันทึกเวรจริง (/dutyLog) ─── */

import {
  CalendarX as IconCalendarX,
  ChevronDown as IconChevronDown,
  ChevronRight as IconChevronRight,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { SnapshotPoolMember } from "../../firebase/dutyAssignments";
import type { Duty } from "../../types";
import { fmtDate, formatDayListThai } from "../../utils/dateUtils";
import { countDutyLog, type DutyLogDay } from "../../utils/dutyLog";
import AvatarCircle from "../shared/AvatarCircle";

/** 1 คน = 1 บล็อกในแท็บจำนวนครั้ง — บรรทัดบน: avatar + ชื่อ + จำนวนที่เป็น
 *  "คนหลัก" · บรรทัดย่อยใต้ชื่อ: ไปแทนใคร กี่วัน (รวมไว้ที่เดียวกัน ไม่ต้อง
 *  มองหาชื่อซ้ำใน 2 หมวด) · primaryLabel = null → ไม่ได้เป็นคนหลัก (มีแต่แทน) */
function CountRow({
  emp,
  empId,
  primaryLabel,
  subs,
}: {
  emp: SnapshotPoolMember | undefined;
  empId: string;
  primaryLabel: string | null;
  subs: {
    targetId: string;
    targetName: string;
    days: number;
    dates: string[];
  }[];
}) {
  // บรรทัดที่กางอยู่ (targetId) — กางทีละอัน พอสำหรับ "ขอดูวันหน่อย"
  const [openTarget, setOpenTarget] = useState<string | null>(null);
  return (
    <div className="px-3 py-2">
      <div className="flex items-center gap-2.5 text-sm">
        {emp && (
          <AvatarCircle
            avatar={emp.avatar}
            avatarType={emp.avatarType}
            avatarImageUrl={emp.avatarImageUrl}
            size={22}
            fontSize={10}
            border="none"
          />
        )}
        <span className="flex-1 min-w-0 font-semibold text-txt truncate">
          {emp?.nickname || emp?.name || empId}
        </span>
        <span
          className={`shrink-0 ${
            primaryLabel ? "font-bold text-maroon" : "text-txt-soft text-xs"
          }`}
        >
          {primaryLabel ?? "ไม่ได้เป็นคนหลัก"}
        </span>
      </div>
      {/* บรรทัดย่อย: ไปแทนใคร กี่วัน — เยื้องให้ตรงกับชื่อ (avatar 22 + gap 10) */}
      {subs.length > 0 && (
        <div className="mt-1 ml-8 flex flex-col gap-0.5">
          {subs.map((s) => {
            const open = openTarget === s.targetId;
            return (
              <div key={s.targetId}>
                {/* กดเพื่อกางดูว่าไปแทน "วันไหนบ้าง" — ตัวเลขวันอย่างเดียว
                    บอกไม่ได้ว่าตรงกับวันที่จำได้ไหม */}
                <button
                  type="button"
                  onClick={() => setOpenTarget(open ? null : s.targetId)}
                  className="w-full flex items-center justify-between gap-2 text-[11px] font-[inherit] cursor-pointer text-left"
                >
                  <span className="flex items-center gap-0.5 min-w-0">
                    {open ? (
                      <IconChevronDown
                        size={11}
                        strokeWidth={2.6}
                        className="shrink-0 text-txt-soft"
                      />
                    ) : (
                      <IconChevronRight
                        size={11}
                        strokeWidth={2.6}
                        className="shrink-0 text-txt-soft"
                      />
                    )}
                    <span className="text-txt-soft truncate min-w-0">
                      แทน {s.targetName}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-maroon/80">
                    {s.days} วัน
                  </span>
                </button>
                {open && s.dates.length > 0 && (
                  <div className="ml-3.5 mt-0.5 mb-1 px-2 py-1 rounded-[6px] bg-cream/70 border border-bdr text-[11px] text-txt leading-relaxed">
                    {formatDayListThai(s.dates)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface Props {
  /** บันทึกของปีนี้ เรียงเก่า→ใหม่ */
  days: DutyLogDay[];
  duties: Duty[];
  dutyFilter: string; // "" = ทุกหน้าที่
  empById: Map<string, SnapshotPoolMember>;
  onlyEmpId: string | null; // "เฉพาะของคุณ"
}

export default function DutyCountsView({
  days,
  duties,
  dutyFilter,
  empById,
  onlyEmpId,
}: Props) {
  const rows = useMemo(() => {
    const nick = (id: string) =>
      empById.get(id)?.nickname || empById.get(id)?.name || id;
    const counts = countDutyLog(days);
    // เรียงตามหน้าที่ปัจจุบัน แล้วต่อด้วยหน้าที่ที่ลบไปแล้วแต่ยังมีบันทึก
    const current = new Set(duties.map((d) => d.id));
    const sections = [
      ...duties.map((d) => ({ id: d.id, name: d.name })),
      ...[...counts.values()]
        .filter((c) => !current.has(c.dutyId))
        .map((c) => ({ id: c.dutyId, name: `${c.dutyName} (ลบแล้ว)` })),
    ];
    return sections
      .filter((d) => !dutyFilter || d.id === dutyFilter)
      .map((d) => {
        const count = counts.get(d.id);
        const people = [...(count?.people ?? [])]
          .filter(([empId]) => !onlyEmpId || empId === onlyEmpId)
          .map(([empId, p]) => {
            // รายเดือนนับเป็นเดือน (ไม่ซ้ำ) · รายสัปดาห์นับเป็นวัน
            const monthly = count?.period === "monthly";
            const n = monthly
              ? new Set(p.primaryDates.map((x) => x.slice(0, 7))).size
              : p.primaryDates.length;
            const subs = [...p.subDates]
              .map(([targetId, dates]) => ({
                targetId,
                targetName: nick(targetId),
                days: dates.length,
                dates,
              }))
              .sort(
                (a, b) =>
                  b.days - a.days ||
                  a.targetName.localeCompare(b.targetName, "th"),
              );
            return {
              empId,
              primaryCount: n,
              primaryLabel: n > 0 ? `${n} ${monthly ? "เดือน" : "วัน"}` : null,
              subs,
              subDays: subs.reduce((sum, s) => sum + s.days, 0),
            };
          })
          .sort(
            (a, b) =>
              b.primaryCount - a.primaryCount ||
              b.subDays - a.subDays ||
              nick(a.empId).localeCompare(nick(b.empId), "th"),
          );
        return { ...d, people };
      })
      .filter((r) => !onlyEmpId || r.people.length > 0);
  }, [days, duties, dutyFilter, empById, onlyEmpId]);

  return (
    <>
      <div className="text-xs text-txt-mid mb-3 leading-relaxed bg-gold-pale/50 border border-gold/30 rounded-[9px] px-3 py-2">
        <IconCalendarX
          size={12}
          strokeWidth={2.4}
          className="inline mr-1 -mt-0.5 text-maroon"
        />
        นับจาก <b>บันทึกเวรจริงของแต่ละวัน</b>
        {days[0] && (
          <>
            {" "}
            ตั้งแต่ <b>{fmtDate(days[0].date)}</b> ถึงวันนี้
          </>
        )}{" "}
        · ตัวเลขข้างชื่อ = จำนวนที่เป็น <b>คนหลัก</b> และทำเอง (รายสัปดาห์นับเป็น <b>วัน</b>{" "}
        · รายเดือนนับเป็น <b>เดือน</b>) · บรรทัดเล็กใต้ชื่อ = <b>ไปแทนใคร กี่วัน</b> ·{" "}
        <b>กดบรรทัดนั้นเพื่อดูว่าวันไหนบ้าง</b>
        <span className="block mt-1 text-txt-soft">
          แก้รายชื่อหรือลำดับพนักงานทีหลัง ตัวเลขของวันที่ผ่านไปแล้วไม่เปลี่ยน ·
          วันก่อนเริ่มบันทึกไม่ถูกนับ
        </span>
      </div>

      {rows.every((r) => r.people.length === 0) ? (
        <div className="text-center text-txt-soft py-10 px-6">
          {days.length === 0
            ? "ยังไม่มีบันทึกเวรในปีนี้"
            : onlyEmpId
              ? "คุณยังไม่มีบันทึกทำหน้าที่ในปีนี้"
              : "ยังไม่มีใครทำหน้าที่ในปีนี้"}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {rows.map((r) => (
            <div
              key={r.id}
              className="rounded-[11px] border border-bdr bg-white overflow-hidden"
            >
              <div className="px-3 py-1.5 bg-gold-pale/60 border-b border-bdr">
                <span className="text-sm font-bold text-maroon truncate">
                  {r.name}
                </span>
              </div>
              {r.people.length === 0 ? (
                <div className="px-3 py-2 text-xs text-txt-soft italic">
                  ยังไม่มีในปีนี้
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-bdr/40">
                  {r.people.map((p) => (
                    <CountRow
                      key={p.empId}
                      emp={empById.get(p.empId)}
                      empId={p.empId}
                      primaryLabel={p.primaryLabel}
                      subs={p.subs}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
