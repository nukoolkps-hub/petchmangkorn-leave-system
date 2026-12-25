/* ─── "ว่าง" ที่ server ยังไม่ยืนยัน ≠ ไม่มีข้อมูล ────────────────────────
   ต่อ server ไม่ได้ครบ ~10 วิ Firestore SDK จะถือว่า offline แล้วส่ง snapshot
   จากแคชออกมา — แอปนี้ไม่เก็บแคชข้ามรอบ แคชตอนเปิดแอปจึงว่างเสมอ → ได้ลิสต์
   ว่างที่หน้าตาเหมือน "ไม่มีข้อมูล" ทุกอย่าง (ไม่มี error) · เชื่อตามนั้นแล้ว
   พนักงานจะเห็น "ยังไม่พบข้อมูลพนักงาน" ทั้งที่แค่เน็ตไม่ดี และ ADMIN จะเข้า
   แอปที่รายชื่อพนักงานว่างเปล่า                                          */

interface SnapshotLike {
  empty: boolean;
  metadata: { fromCache: boolean };
  docChanges: () => unknown[];
}

/** ห่อ callback ของ `onSnapshot` — ข้ามลิสต์ว่างที่ยังไม่ได้ยืนยันจาก server
 *  จนกว่าจะมีข้อมูลชุดแรก (ระหว่างนั้น = ยังโหลดอยู่ ให้ stall timer ตัดสิน)
 *
 *  **ต้องใช้คู่กับ `{ includeMetadataChanges: true }`** — ถ้า server ตอบว่า "ว่างจริง"
 *  หลังจากที่ข้ามชุดแคชไป ข้อมูลไม่เปลี่ยน (ว่าง → ว่าง) SDK จะแจ้งเฉพาะคนที่
 *  ขอ metadata · ไม่ขอ = คนที่ยังไม่ผูกบัญชีจริงๆ ค้างหน้าโหลด
 *  event ที่เปลี่ยนแค่ metadata หลังได้ข้อมูลแล้วถูกกรองทิ้ง (เท่ากับไม่ได้ขอ) */
export function skipUnconfirmedEmpty<S extends SnapshotLike>(
  onSnap: (snap: S) => void,
): (snap: S) => void {
  let delivered = false;
  return (snap) => {
    if (!delivered && snap.empty && snap.metadata.fromCache) return;
    if (delivered && snap.docChanges().length === 0) return;
    delivered = true;
    onSnap(snap);
  };
}
