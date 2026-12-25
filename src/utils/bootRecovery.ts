/* ─── เปิดแอปแล้วค้างหน้าโหลด — ตัดสินว่าจะทำอะไร (logic ล้วน) ─────────────
   ช่วงเช็ค login Firebase Auth ต้องคุยกับ Google ก่อน และรอได้ถึง 60 วิต่อ
   request บนมือถือ (ไม่มี error ระหว่างนั้น) → เน็ตไม่ดี = ค้างหน้าโหลดยาว
   · request ที่ค้างไปแล้วมักไม่ฟื้นเองแม้เน็ตกลับมา ต้องโหลดหน้าใหม่
   · แต่โหลดใหม่**ตอนเน็ตยังไม่มา** = หน้าขาว/หน้า error ของ LINE แทน
   จึงต้องเช็คก่อนว่าต่อเน็ตได้จริง (`reachable`) แล้วค่อยโหลดใหม่ให้        */

/** เริ่มเช็คเน็ตหลังค้างนานเท่านี้ */
export const BOOT_CHECK_AFTER_MS = 10_000;
/** เช็คซ้ำทุกเท่านี้ */
export const BOOT_CHECK_EVERY_MS = 3_000;
/** เช็คหนึ่งครั้งรอได้นานสุด */
export const BOOT_CHECK_TIMEOUT_MS = 4_000;
/** โหลดใหม่อัตโนมัติได้กี่ครั้งติดกัน (เน็ตกลับมาหลังหลุด) — กันวนไม่จบ */
export const BOOT_MAX_RELOADS = 3;

export function shouldAutoReload(s: {
  /** false = ห้ามโหลดใหม่เอง (กำลังแลก code จาก LINE ฯลฯ) */
  allowed: boolean;
  /** ผลเช็คเน็ตล่าสุด */
  reachable: boolean;
  /** รอบนี้เคยเช็คแล้วต่อไม่ได้ */
  wasDown: boolean;
  /** โหลดใหม่อัตโนมัติไปแล้วกี่ครั้งติดกัน */
  reloads: number;
}): boolean {
  if (!s.allowed || !s.reachable) return false;
  // ครั้งแรกให้เสมอ (request ค้าง) · หลังจากนั้นเฉพาะตอนเน็ตเพิ่งกลับมา
  return s.reloads === 0 || (s.wasDown && s.reloads < BOOT_MAX_RELOADS);
}

/** ต่อทุก url ได้ไหม — ได้คำตอบกลับมา (แม้เป็น 404) = ต่อถึง · ไม่ throw */
export async function canReach(
  urls: string[],
  fetchFn: typeof fetch = fetch,
  timeoutMs = BOOT_CHECK_TIMEOUT_MS,
): Promise<boolean> {
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
      ctrl.abort();
    }, timeoutMs);
  });
  const all = Promise.all(
    urls.map((url) =>
      fetchFn(url, { mode: "no-cors", cache: "no-store", signal: ctrl.signal }),
    ),
  ).then(
    () => true,
    () => false,
  );
  const ok = await Promise.race([all, timeout]);
  clearTimeout(timer);
  return ok;
}
