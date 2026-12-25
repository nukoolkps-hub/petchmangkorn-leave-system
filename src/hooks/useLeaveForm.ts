/* ─── useLeaveForm — Leave request form logic ────────────────── */

import { useState } from "react";
import type { LeaveEntry, StoreCalendar } from "../types";
import { addDaysYmd, countWorkdays, todayYmd } from "../utils/dateUtils";
import {
  exceedsMaxLeaveDays,
  getLeaveRangeError,
} from "../utils/leaveValidation";

interface UseLeaveFormOptions {
  profileName: string | null;
  allLeaves: LeaveEntry[];
  employeeDirectory: {
    id: string;
    name: string;
    nickname?: string;
  }[];
  storeCalendar?: StoreCalendar | null;
  addLeave: (
    leave: Omit<LeaveEntry, "id">,
  ) => string | number | Promise<string>;
  deleteLeave: (id: string | number) => void | Promise<void>;
  authUid: string;
  showToast: (msg: string) => void;
}

export default function useLeaveForm({
  profileName,
  allLeaves,
  employeeDirectory,
  storeCalendar,
  addLeave,
  deleteLeave,
  authUid,
  showToast,
}: UseLeaveFormOptions) {
  const [form, setForm] = useState({ type: "", startDate: "", endDate: "" });
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [histDetail, setHistDetail] = useState<string | number | null>(null);

  /* ─── Derived values ───────────────────────────────────────── */
  // filter ด้วย employeeId (ไม่ใช่ชื่อ) — กันชื่อใน Firestore mismatch กับ
  // profile.name (โดน rename / space / ตัวพิมพ์) แล้วประวัติว่างเปล่า
  const myLeaves = allLeaves.filter(
    (lv) => authUid && lv.employeeId === authUid,
  );

  const employeeEntry = employeeDirectory.find(
    (e) => authUid && e.id === authUid,
  );

  const days = countWorkdays(form.startDate, form.endDate, storeCalendar);
  const overLimit = exceedsMaxLeaveDays(form.startDate, form.endDate);

  /* ─── Validation ───────────────────────────────────────────── */
  function validate() {
    const e: Record<string, string> = {};
    if (!form.type) e.type = "กรุณาเลือกประเภทการลา";
    if (!form.startDate) e.startDate = "กรุณาเลือกวันที่เริ่มลา";
    if (!form.endDate) e.endDate = "กรุณาเลือกวันที่สิ้นสุด";
    if (form.startDate && form.endDate && form.endDate < form.startDate)
      e.endDate = "วันที่สิ้นสุดต้องไม่ก่อนวันเริ่มต้น";
    // ลาป่วยล่วงหน้าได้ไม่เกิน 2 อาทิตย์ · เรียก todayYmd() เพื่อไม่ stale
    // ข้าม midnight ใน session ที่เปิดค้างทั้งคืน
    if (form.type === "sick") {
      const sickMaxDate = addDaysYmd(todayYmd(), 14);
      if (form.startDate && form.startDate > sickMaxDate)
        e.startDate = "ลาป่วยล่วงหน้าได้ไม่เกิน 2 อาทิตย์";
      if (form.endDate && form.endDate > sickMaxDate)
        e.endDate = "ลาป่วยล่วงหน้าได้ไม่เกิน 2 อาทิตย์";
    }
    // ทับใบเดิม · ร้านปิดทั้งช่วง · ยาวเกินเพดานต่อใบ
    const rangeError = getLeaveRangeError(
      form.startDate,
      form.endDate,
      myLeaves,
      storeCalendar,
    );
    if (rangeError) e.over = rangeError;
    return e;
  }

  /** run validate() + setErrors() · return true ถ้าไม่มี error · ใช้ตอน
   *  เปิด confirm modal ก่อนยื่นจริง (ถ้า invalid → ขึ้น error inline ไม่เปิด modal) */
  function validateAndSetErrors(): boolean {
    const e = validate();
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  /* ─── Submit — writes to Firestore ─────────────────────────── */
  async function submit(profile: {
    name: string;
    avatar: string;
    avatarType: string;
  }) {
    const e = validate();
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    setErrors({});
    const now = new Date().toLocaleDateString("th-TH", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    try {
      await addLeave({
        employeeId: authUid,
        employeeName: profile.name,
        // ?? null กัน Firestore reject undefined (config.ts ไม่ได้เปิด
        // ignoreUndefinedProperties · พนักงานที่ไม่ตั้งชื่อเล่นจะกลายเป็น undefined)
        employeeNickname: employeeEntry?.nickname ?? null,
        type: form.type as "personal" | "sick",
        start: form.startDate,
        end: form.endDate,
        days,
        reason: "",
        submitted: now,
      });
      setSubmitted(true);
    } catch (err) {
      console.error("[useLeaveForm] submit error:", err);
      showToast(
        err instanceof Error && err.message
          ? err.message
          : "เกิดข้อผิดพลาดในการบันทึก กรุณาลองใหม่",
      );
    }
  }

  /* ─── Reset ────────────────────────────────────────────────── */
  function reset() {
    setForm({ type: "", startDate: "", endDate: "" });
    setSubmitted(false);
    setErrors({});
  }

  /* ─── Delete — deletes from Firestore ──────────────────────── */
  async function handleDelete(id: string | number) {
    try {
      await deleteLeave(id);
      showToast("ลบรายการลาเรียบร้อยแล้ว");
    } catch (err) {
      console.error("[useLeaveForm] delete error:", err);
      showToast(
        err instanceof Error && err.message
          ? err.message
          : "ลบรายการไม่สำเร็จ กรุณาลองใหม่",
      );
    }
  }

  return {
    form,
    setForm,
    errors,
    submitted,
    setSubmitted,
    histDetail,
    setHistDetail,
    myLeaves,
    days,
    overLimit,
    validate,
    validateAndSetErrors,
    submit,
    reset,
    handleDelete,
  };
}
