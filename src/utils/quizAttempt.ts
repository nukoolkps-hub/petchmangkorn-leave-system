/* ─── Quiz attempt — logic ล้วน (ไม่แตะ Firebase/React) ─────────────────
   เวลาและคะแนนอยู่ที่นี่ที่เดียว · UI แค่เรียกใช้

   **นาฬิกายึด `startedAt` ที่เก็บไว้ ไม่ใช่ตัวนับใน React** — ถ้านับถอยหลัง
   ด้วย state แล้วผู้ใช้ปิดจอ/รีเฟรช/สลับแท็บ (มือถือ throttle timer) เวลาจะ
   เดินไม่ตรงหรือรีเซ็ต · คำนวณจาก "เวลาเริ่ม + ระยะเวลา − ตอนนี้" ทุกครั้ง
   แทน → รีโหลดกลางคันก็ได้เวลาที่เหลือถูกต้องเสมอ

   หมดเวลา = หมดจริง ไม่ต้องรอ UI มากด — `isExpired` ตัดสินจากเวลา ดังนั้น
   คนที่ปิดแท็บทิ้งไว้ข้ามวันกลับมาเปิด จะเจอสถานะ "หมดเวลา" ทันที          */

import type { QuizSet } from "../content/quiz/basicExam";

export interface QuizAttempt {
  id: string;
  quizId: string;
  /** auth uid (LINE user id) — เจ้าของชุดนี้ · เป็นตัวที่ firestore.rules ใช้
   *  ตัดสินสิทธิ์ ต้องเท่ากับ `request.auth.uid` เสมอ */
  uid: string;
  /** id ของ doc ใน `employees` — ใช้ join กับระบบอื่น (เช่น ล้างข้อมูลรายคน)
   *  · ว่างได้ถ้าคนที่ทำไม่มี employee doc (เช่น ADMIN เปล่าๆ) */
  employeeId: string;
  employeeName: string;
  /** epoch ms ตอนกด "เริ่มทำข้อสอบ" */
  startedAt: number;
  durationMinutes: number;
  /** questionId → คำตอบ (ข้อที่ยังไม่ตอบจะไม่มี key) */
  answers: Record<string, string>;
  /** epoch ms ตอนส่ง · null = ยังทำอยู่ */
  submittedAt: number | null;
  /** ส่งเพราะหมดเวลา (ไม่ได้กดส่งเอง) */
  autoSubmitted?: boolean;
  /** epoch ms ตอนกด "ยกเลิกการทำข้อสอบ" · null = ไม่ได้ยกเลิก
   *  ยกเลิกแล้วไม่นับเป็นผลสอบ + ทำต่อไม่ได้ แต่ doc ยังอยู่ (เห็นในประวัติว่า
   *  เคยเริ่มแล้วเลิกกลางคัน — ลบทิ้งจะกลายเป็นว่าไม่เคยมีอะไรเกิดขึ้น) */
  cancelledAt?: number | null;

  /** ราคา/ค่าแรง ณ เวลาที่กดเริ่มสอบ — **หัวใจของการตรวจย้อนหลัง**
   *  กติกาข้อสอบคือ "ทุกข้ออ้างอิงจากราคาทองคำแท่ง ณ วันที่ทำข้อสอบ" ถ้าไม่
   *  ตรึงไว้ พอตรวจวันถัดไปเฉลยจะคิดจากราคาใหม่ → คำตอบที่ถูกกลายเป็นผิด
   *  ทั้งกระดาน โดยไม่มี error อะไรให้เห็น · ว่าง = ชุดเก่าก่อนมี field นี้ */
  priceSnapshot?: QuizPriceSnapshot | null;

  /** โจทย์/เกณฑ์ที่ตรึงไว้ในใบนี้ — มีเมื่อ ADMIN แก้ชุดที่เผยแพร่แล้วหลังใบนี้
   *  เริ่ม (`updatePublishedQuizSet`) · มี = ต้องใช้ตัวนี้ ไม่ใช่ชุดปัจจุบัน */
  quizSnapshot?: QuizSet | null;

  /* ── ADMIN ตรวจทีหลัง (อัตนัยล้วน ระบบตรวจเองไม่ได้) ── */
  /** questionId → ผ่าน/ไม่ผ่าน · เฉพาะข้อหลัก · ข้อที่ยังไม่ตรวจไม่มี key */
  grades?: Record<string, boolean>;
  gradedAt?: number | null;
  gradedBy?: string | null;
  note?: string;
}

/** ราคา/ค่าแรงที่ตรึงไว้ตอนเริ่มสอบ — ทุกค่าที่โจทย์ต้องใช้คำนวณ */
export interface QuizPriceSnapshot {
  /** ราคาทองคำแท่ง 96.5% ขายออก ฿/บาท */
  goldSellPerBaht: number;
  /** ราคาทองคำแท่ง 96.5% รับซื้อ ฿/บาท */
  goldBuyPerBaht: number;
  silverSellPerGram: number;
  silverBuyPerGram: number;
  /** epoch ms ที่ถ่ายภาพราคาชุดนี้ (= ตอนกดเริ่มสอบ) */
  capturedAt: number;
  /** `updatedAt` ของ `/config/goldPrice` ตอนนั้น — ดูได้ว่าราคาค้างไหม */
  priceUpdatedAt: number;
}

/** เวลาที่ข้อสอบชุดนี้ "ควรจะ" หมด (epoch ms) */
export function deadlineOf(attempt: {
  startedAt: number;
  durationMinutes: number;
}): number {
  return attempt.startedAt + attempt.durationMinutes * 60_000;
}

/** ชุดนี้จบไปแล้วไหม — ส่งแล้ว หรือยกเลิกไปแล้ว (นาฬิกาหยุดทั้งคู่) */
type ClockFields = Pick<
  QuizAttempt,
  "startedAt" | "durationMinutes" | "submittedAt" | "cancelledAt"
>;

function isClosed(attempt: ClockFields): boolean {
  return !!attempt.submittedAt || !!attempt.cancelledAt;
}

/** เหลือเวลาอีกกี่ ms (ไม่ติดลบ) — ส่ง/ยกเลิกแล้วถือว่าเหลือ 0 */
export function remainingMs(attempt: ClockFields, now: number): number {
  if (isClosed(attempt)) return 0;
  return Math.max(0, deadlineOf(attempt) - now);
}

/** หมดเวลาแล้วไหม (ยังไม่ส่ง/ยังไม่ยกเลิก แต่เลยเส้นตาย)
 *
 *  ยกเลิกแล้ว **ไม่ใช่** "หมดเวลา" — มันจบด้วยเหตุอื่น · ถ้าเหมารวมกัน UI
 *  จะขึ้นว่าหมดเวลาให้ชุดที่คนกดเลิกเอง ซึ่งอ่านแล้วเข้าใจผิด */
export function isExpired(attempt: ClockFields, now: number): boolean {
  return !isClosed(attempt) && now >= deadlineOf(attempt);
}

/** ยังทำอยู่จริงไหม (ยังไม่ส่ง · ยังไม่ยกเลิก · ยังไม่หมดเวลา) */
export function isInProgress(attempt: ClockFields, now: number): boolean {
  return !isClosed(attempt) && !isExpired(attempt, now);
}

/** ms → "MM:SS" หรือ "H:MM:SS" เมื่อเกิน 1 ชม. (ปัดขึ้นวินาที ไม่ให้ค้าง 0:00) */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** ตอบข้อนี้แล้วไหม — ช่องว่าง/เว้นวรรคล้วนไม่นับ */
export function isAnswered(
  answers: Record<string, string> | undefined,
  questionId: string,
): boolean {
  return (answers?.[questionId] ?? "").trim().length > 0;
}

/** นับข้อที่ตอบแล้ว (ใช้โชว์ความคืบหน้าตอนทำข้อสอบ) */
export function answeredCount(
  answers: Record<string, string> | undefined,
  questionIds: string[],
): number {
  return questionIds.filter((id) => isAnswered(answers, id)).length;
}

export interface QuizScore {
  /** จำนวนข้อหลักที่ ADMIN กดผ่าน */
  correct: number;
  /** จำนวนข้อหลักทั้งหมด */
  total: number;
  /** จำนวนข้อหลักที่ตรวจแล้ว (ผ่าน + ไม่ผ่าน) */
  graded: number;
  /** % ของข้อหลัก (ปัดทศนิยม 1 ตำแหน่ง) */
  percent: number;
  /** ผ่านเกณฑ์ไหม — `null` ถ้ายังตรวจไม่ครบ (ตัดสินก่อนไม่ได้) */
  passed: boolean | null;
}

/** คะแนนจากผลตรวจของ ADMIN
 *
 *  **นับจาก `quiz.main` เท่านั้น** — ความรู้รอบตัวไม่เข้าเกณฑ์ตามกติกาใน
 *  ต้นฉบับ · ถ้าเผลอนับรวมจะได้เกณฑ์ผ่านที่ง่ายกว่าที่ห้างตั้งไว้
 *
 *  ยังตรวจไม่ครบ → `passed: null` ไม่ใช่ `false` · UI ต้องแยก "ยังไม่ตัดสิน"
 *  ออกจาก "ไม่ผ่าน" ไม่งั้นคนที่เพิ่งส่งจะขึ้นว่าตกทันที                   */
export function scoreAttempt(
  attempt: Pick<QuizAttempt, "grades">,
  quiz: Pick<QuizSet, "main" | "passPercent">,
): QuizScore {
  const grades = attempt.grades ?? {};
  const total = quiz.main.length;
  let correct = 0;
  let graded = 0;
  for (const q of quiz.main) {
    const g = grades[q.id];
    if (typeof g !== "boolean") continue;
    graded += 1;
    if (g) correct += 1;
  }
  const percent = total === 0 ? 0 : Math.round((correct / total) * 1000) / 10;
  return {
    correct,
    total,
    graded,
    percent,
    // เทียบคะแนนจริง ไม่ใช่ % ที่ปัดแล้ว (17/21 = 80.95 ปัดเป็น 81.0)
    passed: graded < total ? null : correct * 100 >= quiz.passPercent * total,
  };
}

/** คนที่อาจเป็นผู้สอบ — รูปร่างขั้นต่ำที่ `resolveExamineeId` ต้องใช้ */
export interface QuizExamineeCandidate {
  id: string;
  name?: string;
  nickname?: string;
}

/** ตัดช่องว่างหัว-ท้าย + ยุบช่องว่างซ้อนให้เหลือตัวเดียว แล้วเทียบแบบไม่สนตัวพิมพ์ */
function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/** ชื่อที่ผู้สอบพิมพ์ → id ของ doc ใน `employees` (ว่าง = จับคู่ไม่ได้)
 *
 *  ผู้สอบพิมพ์ชื่อตัวเองตอนกดเริ่ม (ADMIN อาจเปิดเครื่องให้ทำ — `uid` จึงเป็น
 *  ของ ADMIN ไม่ใช่ของคนทำ) · ตัวนี้แปลงชื่อกลับเป็น `employeeId` ให้ระบบอื่น
 *  join ได้ เช่น ล้างข้อมูลรายคน
 *
 *  **เทียบแบบตรงตัวเท่านั้น** (หลัง trim/ยุบช่องว่าง/ไม่สนตัวพิมพ์) และ
 *  **ชนกันหลายคน = คืนค่าว่าง** — เดาผิดแปลว่าผลสอบไปผูกกับพนักงานผิดคน
 *  ซึ่งแย่กว่าไม่ผูกเลย · ชื่อที่โชว์ยังเป็นสิ่งที่พิมพ์มาเสมอ ไม่ถูกเขียนทับ */
export function resolveExamineeId(
  typedName: string,
  people: QuizExamineeCandidate[],
): string {
  const target = normalizeName(typedName);
  if (!target) return "";
  const hits = people.filter(
    (p) =>
      normalizeName(p.nickname ?? "") === target ||
      normalizeName(p.name ?? "") === target,
  );
  return hits.length === 1 ? hits[0].id : "";
}
