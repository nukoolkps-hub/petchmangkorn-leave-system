/* ─── Firestore Collection Hooks ──────────────────────────────
   Reusable hooks ที่ใช้ pattern เดียวกัน:
   - subscribe to real-time updates
   - return { data, loading, error }
   - cleanup on unmount                                          */
import { type DependencyList, useEffect, useState } from "react";
import type { Duty, Employee, LeaveEntry } from "../../types";
import { subscribeDuties } from "../duties";
import {
  type DutyAssignmentsSnapshot,
  subscribeDutyAssignments,
} from "../dutyAssignments";
import {
  subscribeEmployeeByLineUserId,
  subscribeEmployees,
} from "../employees";
import { DEFAULT_GOLD_PRICE, subscribeGoldPrice } from "../goldPrice";
import { subscribeLeaves } from "../leaves";
import { EMPTY_PERIODS, subscribePayrollPeriods } from "../payrollPeriods";
import { EMPTY_STORE_CALENDAR, subscribeStoreCalendar } from "../storeCalendar";

interface SubscriptionResult<T> {
  data: T;
  loading: boolean;
  /** ได้ข้อมูลจริงแล้ว — error ทำให้ `loading` เป็น false เหมือนกัน แต่ตัวนี้ไม่ */
  ready: boolean;
  error: Error | null;
}

type SubscribeFn<T> = (
  onChange: (data: T) => void,
  onError?: (err: Error) => void,
) => () => void;

function useScopedSubscription<T>(
  getSubscribeFn: () => SubscribeFn<T> | null,
  defaultValue: T,
  deps: DependencyList,
  options?: { keepPreviousData?: boolean },
): SubscriptionResult<T> {
  const [data, setData] = useState<T>(defaultValue);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const subscribeFn = getSubscribeFn();
    // โดยปกติ reset ทุกครั้งที่ scope/เดือนเปลี่ยน — กันข้อมูล "ชุดเก่า" ค้างแสดง
    // (เช่น เปลี่ยนเดือนที่ดู แล้ว query ใหม่ยังไม่มา/ error →
    //  เดิมจะยังโชว์เดือนก่อน). ถ้า keepPreviousData = true จะ "ไม่ล้าง"
    // ข้อมูลเดิม รอแทนเมื่อชุดใหม่มา — ลดอาการ "กระพริบ" (เช่นหน้าจ่ายเงิน
    // ที่ยอดเด้งเป็น 0 ชั่ววินาทีตอนสลับเดือน)
    if (!options?.keepPreviousData) {
      setData(defaultValue);
    }
    setError(null);
    setReady(false);
    if (!subscribeFn) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeFn(
      (newData) => {
        setData(newData);
        setReady(true);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.warn(
          "[Firestore] scoped subscription error (degrading gracefully):",
          err.message,
        );
        // ทุกกรณี error → ล้างข้อมูลเป็นค่าเริ่มต้น ไม่ค้างข้อมูล scope เก่า
        setData(defaultValue);
        setReady(false);
        if (
          err.message?.includes("permission") ||
          err.message?.includes("allow")
        ) {
          setLoading(false);
        } else {
          setError(err);
          setLoading(false);
        }
      },
    );
    return unsub;
    // biome-ignore lint/correctness/useExhaustiveDependencies: this generic hook accepts the caller's scoped dependency list.
  }, deps);

  return { data, loading, ready, error };
}

/* ─── Specific hooks ─────────────────────────────────────────── */

/** ใบลาทั้งหมด — ทุกคน signed-in อ่านได้ (ปฏิทินทีม + กันยื่นลาทับวันเพื่อน)
 *  ไม่มีฟิลด์อ่อนไหวในใบลา · scope กรองที่ UI ตอนคำนวณเฉพาะตัว */
export function useLeavesForScope({
  isAdmin,
  employeeId,
}: {
  isAdmin: boolean;
  employeeId: string | null;
}) {
  return useScopedSubscription(
    () => {
      if (isAdmin || employeeId) return subscribeLeaves;
      return null;
    },
    [] as LeaveEntry[],
    [isAdmin, employeeId],
  );
}

/** พนักงาน — admin เห็นทุกคน · พนักงานเห็นเฉพาะของตัวเอง (scoped query) */
export function useEmployeesForScope({
  isAdmin,
  authUid,
}: {
  isAdmin: boolean;
  authUid: string;
}) {
  return useScopedSubscription(
    () => {
      if (isAdmin) return subscribeEmployees;
      if (authUid) {
        return (
          onChange: (data: Employee[]) => void,
          onError?: (err: Error) => void,
        ) => subscribeEmployeeByLineUserId(authUid, onChange, onError);
      }
      return null;
    },
    [] as Employee[],
    [isAdmin, authUid],
  );
}

/** ปฏิทินเปิด-ปิดร้าน — public read · admin write · doc เดียว
 *  /config/storeCalendar (ใช้นับวันลาว่าวันไหนหักเงิน/วันไหนร้านปิด) */
export function useStoreCalendar() {
  return useScopedSubscription(
    () => subscribeStoreCalendar,
    EMPTY_STORE_CALENDAR,
    [],
  );
}

/** รอบจ่ายเงินเดือน — public read · admin write · doc เดียว
 *  /config/payrollPeriods (วันตัดรอบ + ยอดที่ล็อกไว้ของรอบที่ปิดแล้ว) */
export function usePayrollPeriods() {
  return useScopedSubscription(
    () => subscribePayrollPeriods,
    EMPTY_PERIODS,
    [],
  );
}

/** ตารางหน้าที่ — ทุกคน signed-in อ่านได้ · admin เขียน */
export function useDuties() {
  return useScopedSubscription(() => subscribeDuties, [] as Duty[], []);
}

/** หน้าที่วันนี้ (server-computed snapshot · doc เดียว) — ทุกคน signed-in */
export function useDutyAssignments() {
  return useScopedSubscription(
    () => subscribeDutyAssignments,
    null as DutyAssignmentsSnapshot | null,
    [],
  );
}

/** ราคาทองคำ + เงิน (Cloud Function ดึงทุก 15 นาที) — signed-in อ่าน · doc เดียว
 *  /config/goldPrice · `updatedAt === 0` = ยังไม่เคยดึงสำเร็จ (ค่าเป็น placeholder) */
export function useGoldPrice() {
  return useScopedSubscription(
    () => subscribeGoldPrice,
    DEFAULT_GOLD_PRICE,
    [],
  );
}
