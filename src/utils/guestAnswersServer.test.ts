/* ─── คำตอบของผู้สอบผ่าน QR (`quizGuestSync`) ─────────────────────────────
   callable เปิดให้คนที่ไม่ได้ login ยิง → ขนาดใบต้องมีเพดาน และเหลือที่ให้
   `quizSnapshot` ที่ `updatePublishedQuizSet` ตรึงลงใบเดียวกันทีหลัง
   (ไม่งั้นใบที่บวมทำให้ ADMIN แก้ชุดข้อสอบที่เผยแพร่แล้วไม่ได้เลย)          */

import { describe, expect, it } from "vitest";
import {
  MAX_ANSWER_CHARS,
  MAX_ANSWER_KEY_CHARS,
  MAX_TOTAL_ANSWER_CHARS,
  sanitizeAnswers,
} from "../../functions/src/quiz/guestAnswers";

/** byte จริงตอนเขียนลง Firestore (UTF-8) ของ map คำตอบ */
const bytesOf = (o: Record<string, string>) =>
  Object.entries(o).reduce(
    (s, [k, v]) => s + Buffer.byteLength(k) + Buffer.byteLength(v),
    0,
  );

describe("sanitizeAnswers (guest exam)", () => {
  it("คำตอบปกติ (ช่องเดียว + หลายช่อง) ผ่านครบไม่ถูกแตะ", () => {
    const raw = { q1: "ตอบ 1", "q2|f1": "12,345", q2: "1 กรัม: 12,345" };
    expect(sanitizeAnswers(raw)).toEqual(raw);
  });

  it("ทิ้งค่าที่ไม่ใช่ string + input ที่ไม่ใช่ object", () => {
    expect(sanitizeAnswers({ q1: 5, q2: null, q3: "ok" })).toEqual({
      q3: "ok",
    });
    expect(sanitizeAnswers(null)).toEqual({});
    expect(sanitizeAnswers(["a"])).toEqual({});
    expect(sanitizeAnswers("x")).toEqual({});
  });

  it("ตัดคำตอบยาวเกินต่อข้อ", () => {
    const out = sanitizeAnswers({ q1: "ก".repeat(MAX_ANSWER_CHARS + 50) });
    expect(out.q1.length).toBe(MAX_ANSWER_CHARS);
  });

  it("ทิ้ง key ที่ยาวผิดปกติ (ใช้จริงเป็นแค่ q12 / q12|f1)", () => {
    const longKey = "k".repeat(MAX_ANSWER_KEY_CHARS + 1);
    expect(sanitizeAnswers({ [longKey]: "x", q1: "y" })).toEqual({ q1: "y" });
  });

  it("ยิงเต็มเพดานทุกแบบ → ใบยังเหลือที่ให้ quizSnapshot (≤ 600 KB)", () => {
    // key ยาวสุด + คำตอบไทยยาวสุด เป็นพันคีย์
    const raw: Record<string, string> = {};
    for (let i = 0; i < 1500; i++) {
      raw[`${String(i).padStart(MAX_ANSWER_KEY_CHARS, "k")}`] = "ก".repeat(
        MAX_ANSWER_CHARS,
      );
    }
    const out = sanitizeAnswers(raw);
    const chars = Object.entries(out).reduce(
      (s, [k, v]) => s + k.length + v.length,
      0,
    );
    expect(chars).toBeLessThanOrEqual(MAX_TOTAL_ANSWER_CHARS);
    expect(bytesOf(out)).toBeLessThan(600 * 1024);

    // key ยาวสุด + คำตอบสั้นๆ จนชนเพดานจำนวน key
    const manyKeys: Record<string, string> = {};
    for (let i = 0; i < 5000; i++) {
      manyKeys[String(i).padStart(MAX_ANSWER_KEY_CHARS, "k")] = "ก";
    }
    expect(bytesOf(sanitizeAnswers(manyKeys))).toBeLessThan(600 * 1024);
  });
});
