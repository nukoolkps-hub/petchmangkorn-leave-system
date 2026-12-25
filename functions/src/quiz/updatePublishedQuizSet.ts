/**
 * แก้ชุดข้อสอบที่เผยแพร่แล้ว — callable (admin เท่านั้น)
 *
 * เดิมชุดที่เผยแพร่แล้วล็อกถาวร เพราะใบที่สอบไปแล้วอ่านโจทย์/เกณฑ์ผ่าน
 * `attempt.quizId` → แก้ชุดเมื่อไหร่ ผลสอบเก่าเปลี่ยนย้อนหลังเงียบๆ
 * (เพิ่มข้อ → ใบเก่ากลายเป็น "ตรวจไม่ครบ" · ขยับเกณฑ์ → ผ่านกลายเป็นตก)
 *
 * ทางออก: **ก่อนแก้ ตรึงเนื้อหาเดิมลงในใบสอบทุกใบที่อ้างถึงชุดนี้**
 * (`attempt.quizSnapshot`) แล้วหน้าตรวจ/หน้าทำข้อสอบอ่าน snapshot ของใบ
 * ก่อนเสมอ — ใบเก่าเห็นโจทย์เดิมตลอดไป ส่วนใบที่เริ่มหลังจากนี้ได้โจทย์ใหม่
 *
 * ทำใน transaction เดียว: อ่านชุด + ใบสอบทั้งหมด → ตรึงใบที่ยังไม่มี snapshot
 * → เขียนชุดใหม่ · ใบไหนมี snapshot อยู่แล้ว (เคยถูกตรึงจากการแก้ครั้งก่อน)
 * **ไม่ทับ** — ไม่งั้นแก้ครั้งที่ 2 จะตรึงเนื้อหาของครั้งที่ 1 ทับของจริง
 *
 * client เขียน `quizSnapshot` เองไม่ได้ (firestore.rules) — เขียนได้ทางนี้ทางเดียว
 */

import { FieldValue } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { getAppFirestore } from "../helpers/config.js";

/** transaction เขียนได้ ~500 doc — เผื่อชุด + รอบสอบไว้ */
const MAX_FROZEN_ATTEMPTS = 450;

interface Question {
	id: string;
	text: string;
	kind?: "choice";
	choices?: string[];
	fields?: { id: string; label: string }[];
}

/** ต้องตรงกับ `normalizeQuestion` ใน `src/utils/quizQuestion.ts` */
function toQuestions(raw: unknown): Question[] {
	if (!Array.isArray(raw)) return [];
	const out: Question[] = [];
	for (const r of raw) {
		const q = (r ?? {}) as Record<string, unknown>;
		const id = String(q.id ?? "").trim();
		if (!id) continue;
		const item: Question = { id, text: String(q.text ?? "") };
		if (q.kind === "choice") {
			item.kind = "choice";
			item.choices = Array.isArray(q.choices)
				? q.choices.map((c) => String(c ?? ""))
				: [];
		} else if (Array.isArray(q.fields)) {
			const fields = q.fields
				.map((f) => {
					const ff = (f ?? {}) as Record<string, unknown>;
					return { id: String(ff.id ?? ""), label: String(ff.label ?? "") };
				})
				.filter((f) => f.id.length > 0);
			if (fields.length > 0) item.fields = fields;
		}
		out.push(item);
	}
	return out;
}

interface QuizContent {
	title: string;
	durationMinutes: number;
	passPercent: number;
	rules: string[];
	main: Question[];
	general: Question[];
}

function toContent(raw: Record<string, unknown>): QuizContent {
	return {
		title: String(raw.title ?? "").trim(),
		durationMinutes: Number(raw.durationMinutes ?? 0),
		passPercent: Number(raw.passPercent ?? 0),
		rules: Array.isArray(raw.rules) ? raw.rules.map(String) : [],
		main: toQuestions(raw.main),
		general: toQuestions(raw.general),
	};
}

/** เช็คขั้นต่ำฝั่ง server — ตัวเต็มอยู่ที่ `validateQuizSet` ฝั่ง client */
function contentProblem(c: QuizContent): string {
	if (!c.title) return "ต้องตั้งชื่อชุดข้อสอบ";
	// จำนวนเต็ม 1-600 — firestore.rules บังคับแบบเดียวกันตอนเริ่มสอบ
	if (
		!Number.isInteger(c.durationMinutes) ||
		c.durationMinutes < 1 ||
		c.durationMinutes > 600
	) {
		return "เวลาทำข้อสอบต้องเป็นจำนวนเต็ม 1-600 นาที";
	}
	if (
		!Number.isFinite(c.passPercent) ||
		c.passPercent < 1 ||
		c.passPercent > 100
	) {
		return "เกณฑ์ผ่านต้องอยู่ระหว่าง 1-100%";
	}
	if (c.main.length === 0) return "ต้องมีข้อสอบอย่างน้อย 1 ข้อ";
	const seen = new Set<string>();
	for (const q of [...c.main, ...c.general]) {
		if (seen.has(q.id)) return `id "${q.id}" ซ้ำ`;
		seen.add(q.id);
	}
	return "";
}

export const updatePublishedQuizSet = onCall(
	async (req): Promise<{ updated: boolean; frozenAttempts: number }> => {
		if (req.auth?.token?.admin !== true) {
			throw new HttpsError("permission-denied", "admin only");
		}
		const data = (req.data ?? {}) as { quizId?: unknown; quiz?: unknown };
		const quizId = String(data.quizId ?? "").trim();
		if (!quizId) throw new HttpsError("invalid-argument", "ต้องระบุ quizId");
		const next = toContent((data.quiz ?? {}) as Record<string, unknown>);
		const problem = contentProblem(next);
		if (problem) throw new HttpsError("invalid-argument", problem);

		const db = getAppFirestore();
		const setRef = db.doc(`quizSets/${quizId}`);
		const roundRef = db.doc("config/quizRound");
		const attemptsQuery = db
			.collection("quizAttempts")
			.where("quizId", "==", quizId);
		const editor = req.auth?.uid ?? "";

		const frozen = await db.runTransaction(async (tx) => {
			const setSnap = await tx.get(setRef);
			if (!setSnap.exists) {
				throw new HttpsError("not-found", "ไม่พบชุดข้อสอบนี้");
			}
			const current = setSnap.data() ?? {};
			if (current.status !== "published") {
				throw new HttpsError(
					"failed-precondition",
					"ชุดนี้ยังเป็นร่าง — บันทึกร่างตามปกติได้เลย",
				);
			}
			const attempts = await tx.get(attemptsQuery);
			const round = await tx.get(roundRef);

			const toFreeze = attempts.docs.filter((d) => !d.data().quizSnapshot);
			if (toFreeze.length > MAX_FROZEN_ATTEMPTS) {
				throw new HttpsError(
					"failed-precondition",
					`มีใบสอบอ้างถึงชุดนี้ ${toFreeze.length} ใบ มากเกินจะแก้ในครั้งเดียว — ใช้ "ทำสำเนาเป็นชุดใหม่" แทน`,
				);
			}
			const before = toContent(current);
			for (const d of toFreeze) {
				tx.update(d.ref, { quizSnapshot: before });
			}

			tx.update(setRef, {
				...next,
				editedAt: Date.now(),
				editedAtServer: FieldValue.serverTimestamp(),
				editedBy: editor,
			});
			// รอบสอบที่เปิดค้างเก็บชื่อชุดเป็น snapshot ตอนเปิดรอบ (เหมือนตอนเปลี่ยนชื่อ)
			if (round.exists && round.data()?.quizId === quizId) {
				tx.update(roundRef, { quizTitle: next.title });
			}
			return toFreeze.length;
		});

		console.log(
			`[updatePublishedQuizSet] ${quizId} by ${editor} · froze ${frozen} attempt(s)`,
		);
		return { updated: true, frozenAttempts: frozen };
	},
);
