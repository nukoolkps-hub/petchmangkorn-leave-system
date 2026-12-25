/* ─── รูปแบบข้อสอบ: พิมพ์ตอบ (ช่องเดียว / หลายช่อง) · เลือกตอบ 1 2 3 4 … ──
   logic ล้วน (ไม่แตะ Firebase/React) — ใช้ทั้งหน้าตั้งค่า, หน้าทำข้อสอบ,
   หน้าตรวจ และตอนส่งให้ AI ช่วยตรวจ

   **คำตอบยังเป็น `Record<string, string>` เหมือนเดิม** และ `answers[q.id]`
   เก็บ "คำตอบฉบับอ่านได้" ของทั้งข้อเสมอ (ข้อเลือกตอบ = "2. ข้อความ" · ข้อหลาย
   ช่อง = "ป้าย: คำตอบ" บรรทัดละช่อง) — หน้าตรวจ/นับข้อที่ตอบ/AI/ใบสอบเก่า
   อ่านจาก key เดิมได้โดยไม่ต้องรู้จักรูปแบบใหม่ · ค่าดิบของแต่ละช่องเก็บแยกที่
   `"<qid>|<fieldId>"` (และ `"<qid>|choice"` = เลขตัวเลือก) ไว้ให้หน้าทำ
   ข้อสอบเติมช่องกลับมาตอนรีเฟรช                                          */

import type {
  QuizAnswerField,
  QuizQuestion,
  QuizQuestionKind,
} from "../content/quiz/basicExam";

export const MIN_CHOICES = 2;
export const DEFAULT_CHOICE_COUNT = 4;

/** ป้ายตัวเลือกที่ index นี้ — เลข 1 2 3 4 … ไม่มีเพดานจำนวนตัวเลือก
 *  (เดิมใช้ ก ข ค ง จ ฉ ซึ่งตันที่ 6 ตัว) · ใบสอบเก่าที่ `answers[q.id]` เก็บ
 *  "ข. ข้อความ" ไว้ยังอ่านได้ตามเดิม (ข้อความนั้นเป็นของใบนั้น ไม่ถูกเขียนทับ)
 *  และเลขตัวเลือกจริงอยู่ที่ `"<qid>|choice"` เป็น index อยู่แล้ว */
export function choiceLabel(index: number): string {
  return String(index + 1);
}

const SUB_KEY_SEP = "|";
const CHOICE_SUB_KEY = "choice";

export function questionKind(q: QuizQuestion): QuizQuestionKind {
  return q.kind === "choice" ? "choice" : "text";
}

/** ช่องตอบย่อยของข้อนี้ (ว่าง = ช่องพิมพ์ช่องเดียว) */
export function answerFields(q: QuizQuestion): QuizAnswerField[] {
  return questionKind(q) === "text" ? (q.fields ?? []) : [];
}

export function fieldAnswerKey(qid: string, fieldId: string): string {
  return `${qid}${SUB_KEY_SEP}${fieldId}`;
}

/** ข้อมูลจาก Firestore / ร่างที่กำลังแก้ → รูปที่บันทึกได้
 *  (ไม่มี key ที่เป็น `undefined` · Firestore ปฏิเสธ) — คืน null ถ้าไม่มี id */
export function normalizeQuestion(raw: unknown): QuizQuestion | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const id = String(r.id ?? "");
  if (!id) return null;
  const out: QuizQuestion = { id, text: String(r.text ?? "") };
  if (r.kind === "choice") {
    out.kind = "choice";
    out.choices = Array.isArray(r.choices)
      ? r.choices.map((c) => String(c ?? ""))
      : [];
    return out;
  }
  if (Array.isArray(r.fields) && r.fields.length > 0) {
    out.fields = r.fields
      .map((f) => {
        const ff = (f ?? {}) as Record<string, unknown>;
        return { id: String(ff.id ?? ""), label: String(ff.label ?? "") };
      })
      .filter((f) => f.id.length > 0);
    if (out.fields.length === 0) delete out.fields;
  }
  return out;
}

export function normalizeQuestions(raw: unknown): QuizQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeQuestion)
    .filter((q): q is QuizQuestion => q !== null);
}

/** สลับรูปแบบข้อ — คงโจทย์ไว้ · เปลี่ยนเป็นเลือกตอบได้ช่องว่าง 4 ตัวเลือก */
export function setQuestionKind(
  q: QuizQuestion,
  kind: QuizQuestionKind,
): QuizQuestion {
  if (kind === "choice") {
    return {
      id: q.id,
      text: q.text,
      kind: "choice",
      choices:
        q.choices && q.choices.length >= MIN_CHOICES
          ? q.choices
          : Array.from({ length: DEFAULT_CHOICE_COUNT }, () => ""),
    };
  }
  const out: QuizQuestion = { id: q.id, text: q.text };
  if (q.fields && q.fields.length > 0) out.fields = q.fields;
  return out;
}

/** id ช่องถัดไป — ไล่จากเลขสูงสุดที่เคยใช้ (หลักเดียวกับ nextQuestionId) */
export function nextFieldId(fields: QuizAnswerField[]): string {
  let max = 0;
  for (const f of fields) {
    const n = Number(f.id.replace(/^f/, ""));
    if (Number.isInteger(n) && n > max) max = n;
  }
  return `f${max + 1}`;
}

/** "2. ข้อความ" — สิ่งที่เก็บลง `answers[q.id]` เมื่อเลือกตัวเลือกนั้น */
export function choiceAnswerText(q: QuizQuestion, index: number): string {
  const label = choiceLabel(index);
  const text = (q.choices?.[index] ?? "").trim();
  return text ? `${label}. ${text}` : label;
}

/** ตัวเลือกที่เลือกไว้ (-1 = ยังไม่เลือก) */
export function selectedChoiceIndex(
  q: QuizQuestion,
  answers: Record<string, string> | undefined,
): number {
  const raw = answers?.[fieldAnswerKey(q.id, CHOICE_SUB_KEY)];
  const n = Number(raw);
  const count = q.choices?.length ?? 0;
  if (raw !== undefined && raw !== "" && Number.isInteger(n) && n >= 0) {
    return n < count ? n : -1;
  }
  return -1;
}

/** เลือกตัวเลือก → คำตอบชุดใหม่ (เลขตัวเลือก + ข้อความที่อ่านได้) */
export function withChoiceAnswer(
  answers: Record<string, string>,
  q: QuizQuestion,
  index: number,
): Record<string, string> {
  return {
    ...answers,
    [fieldAnswerKey(q.id, CHOICE_SUB_KEY)]: String(index),
    [q.id]: choiceAnswerText(q, index),
  };
}

/** ข้อความรวมของข้อหลายช่อง — ทุกช่องว่าง = "" (นับว่ายังไม่ตอบ) */
export function composeFieldsAnswer(
  q: QuizQuestion,
  answers: Record<string, string>,
): string {
  const fields = answerFields(q);
  const values = fields.map((f) =>
    (answers[fieldAnswerKey(q.id, f.id)] ?? "").trim(),
  );
  if (values.every((v) => v === "")) return "";
  return fields
    .map((f, i) => `${f.label.trim() || "ช่อง"}: ${values[i]}`)
    .join("\n");
}

/** พิมพ์ในช่องย่อย → คำตอบชุดใหม่ (ค่าดิบของช่อง + ข้อความรวมทั้งข้อ) */
export function withFieldAnswer(
  answers: Record<string, string>,
  q: QuizQuestion,
  fieldId: string,
  value: string,
): Record<string, string> {
  const next = { ...answers, [fieldAnswerKey(q.id, fieldId)]: value };
  next[q.id] = composeFieldsAnswer(q, next);
  return next;
}

/** โจทย์ฉบับเต็มที่ส่งให้ AI ช่วยตรวจ — รวมตัวเลือก/ป้ายช่องตอบไปด้วย
 *  (ไม่งั้น AI เห็นแค่ "2. 2,500" โดยไม่รู้ว่ามีตัวเลือกอะไรให้เลือกบ้าง) */
export function questionPromptText(q: QuizQuestion): string {
  if (questionKind(q) === "choice") {
    const opts = (q.choices ?? [])
      .map((_, i) => choiceAnswerText(q, i))
      .join("\n");
    return `${q.text}\n(ข้อเลือกตอบ — เลือก 1 ตัวเลือก)\n${opts}`;
  }
  const fields = answerFields(q);
  if (fields.length === 0) return q.text;
  return `${q.text}\n(ให้ตอบแยกตามช่อง: ${fields
    .map((f) => f.label.trim())
    .join(" / ")})`;
}

/** ปัญหาของข้อนี้ก่อนเผยแพร่ — ว่าง = ผ่าน */
export function questionProblems(q: QuizQuestion): string[] {
  const problems: string[] = [];
  if (questionKind(q) === "choice") {
    const choices = q.choices ?? [];
    if (choices.length < MIN_CHOICES) {
      problems.push(`ข้อ ${q.id} ต้องมีตัวเลือกอย่างน้อย ${MIN_CHOICES} ตัว`);
    }
    if (choices.some((c) => !c.trim())) {
      problems.push(`ข้อ ${q.id} มีตัวเลือกที่ยังว่าง`);
    }
    return problems;
  }
  const fields = answerFields(q);
  if (fields.some((f) => !f.label.trim())) {
    problems.push(`ข้อ ${q.id} มีช่องตอบที่ยังไม่ได้ตั้งชื่อ`);
  }
  const seen = new Set<string>();
  for (const f of fields) {
    if (seen.has(f.id)) {
      problems.push(`ข้อ ${q.id} มีช่องตอบ id "${f.id}" ซ้ำ`);
    }
    seen.add(f.id);
  }
  return problems;
}
