/* ─── บันทึกเวรจริงรายวัน — /dutyLog/{YYYY-MM-DD} ───────────────────
   Cloud Function เขียน (คู่กับ dutyAssignmentsToday) · client อ่านอย่างเดียว
   subscribe เฉพาะตอนเปิดแท็บย้อนหลัง/จำนวนครั้ง (1 doc ต่อวัน)            */

import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { skipUnconfirmedEmpty } from "../utils/confirmedSnapshot";
import type { DutyLogDay } from "../utils/dutyLog";
import { db } from "./config";

/** days = null → ยังโหลดไม่เสร็จ (ลิสต์ว่างที่ server ยังไม่ยืนยันก็นับเป็นแบบนี้) */
export function useDutyLog(
  fromYmd: string,
  enabled: boolean,
): { days: DutyLogDay[] | null; failed: boolean } {
  const [days, setDays] = useState<DutyLogDay[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    setFailed(false);
    return onSnapshot(
      query(
        collection(db, "dutyLog"),
        where("date", ">=", fromYmd),
        orderBy("date"),
      ),
      { includeMetadataChanges: true },
      skipUnconfirmedEmpty((snap) => {
        setDays(
          snap.docs.map((d) => {
            const x = d.data() as Partial<DutyLogDay>;
            return {
              date: d.id,
              entries: x.entries ?? [],
              names: x.names ?? {},
            };
          }),
        );
      }),
      (err) => {
        console.error("[DutyLog] subscribe error:", err);
        setFailed(true);
      },
    );
  }, [fromYmd, enabled]);

  return { days, failed };
}
