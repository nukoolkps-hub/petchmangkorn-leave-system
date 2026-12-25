/**
 * คำตอบของผู้สอบผ่าน QR (ไม่ได้ login) → ของที่เขียนลง Firestore ได้จริง
 *
 * pure — ไม่ import อะไรเลย · เทสต์จาก `src/utils/guestAnswersServer.test.ts`
 * (crossImportPurity ห้ามลาก firebase-admin เข้ามา)
 *
 * callable พวกนี้เปิดให้คนที่ไม่ได้ login ยิงได้ (มีแค่รหัสรอบกั้น) จึงต้อง
 * จำกัดขนาด doc ไว้ต่ำกว่าเพดาน 1 MiB ของ Firestore **พร้อมเผื่อที่ให้
 * `quizSnapshot`** ที่ `updatePublishedQuizSet` ตรึงลงใบเดียวกันทีหลัง —
 * ถ้าใบไหนบวมจนเขียน snapshot เพิ่มไม่ได้ transaction ทั้งก้อนล้ม แล้ว
 * ADMIN จะแก้ชุดข้อสอบที่เผยแพร่แล้วไม่ได้อีกเลย (ใบนั้นลบได้แต่ต้องหาให้เจอ)
 */

/** คำตอบต่อข้อ — เท่ากับเพดานที่ AI ช่วยตรวจใช้ */
export const MAX_ANSWER_CHARS = 4_000;
/** กันยิงคำตอบมั่วเป็นพันคีย์จน doc บวม */
export const MAX_ANSWER_KEYS = 1000;
/** ชื่อ key ใช้จริงคือ "<qid>" หรือ "<qid>|<fieldId>" — สั้นมาก */
export const MAX_ANSWER_KEY_CHARS = 100;
/** รวมทุกข้อ (ชื่อ key + คำตอบ) · อักษรไทย UTF-8 = 3 byte/ตัว → ≤ ~450 KB
 *  เหลือที่ให้ `quizSnapshot` + field อื่นของใบ · ใช้จริงไม่ถึง 1% ของนี้ */
export const MAX_TOTAL_ANSWER_CHARS = 150_000;

export function sanitizeAnswers(raw: unknown): Record<string, string> {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
	const out: Record<string, string> = {};
	let keys = 0;
	let chars = 0;
	for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
		if (keys >= MAX_ANSWER_KEYS) break;
		if (typeof v !== "string") continue;
		if (k.length === 0 || k.length > MAX_ANSWER_KEY_CHARS) continue;
		const value = v.slice(0, MAX_ANSWER_CHARS);
		// doc เกิน 1MB = Firestore ปฏิเสธทั้งก้อน → คำตอบทุกข้อที่พิมพ์มาหายหมด
		// ตัดส่วนเกินทิ้งดีกว่าเสียทั้งใบ (ใช้จริงไม่มีทางถึง — กันคนยิงมั่ว)
		if (chars + k.length + value.length > MAX_TOTAL_ANSWER_CHARS) break;
		out[k] = value;
		chars += k.length + value.length;
		keys += 1;
	}
	return out;
}
