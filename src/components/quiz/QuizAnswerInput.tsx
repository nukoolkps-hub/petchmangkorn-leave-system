/* ─── ช่องตอบของ 1 ข้อ — ใช้ใน QuizRunner ทั้งทาง ADMIN และทาง QR ──────
   3 แบบตามรูปแบบข้อ: ช่องพิมพ์ช่องเดียว (แบบเดิม) · หลายช่องตามป้าย ·
   เลือกตอบ 1 2 3 4 … · การประกอบคำตอบอยู่ที่ `utils/quizQuestion.ts` ที่เดียว          */

import type { QuizQuestion } from "../../content/quiz/basicExam";
import {
  answerFields,
  choiceLabel,
  fieldAnswerKey,
  questionKind,
  selectedChoiceIndex,
  withChoiceAnswer,
  withFieldAnswer,
} from "../../utils/quizQuestion";

interface Props {
  question: QuizQuestion;
  answers: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
  disabled?: boolean;
}

export default function QuizAnswerInput({
  question: q,
  answers,
  onChange,
  disabled,
}: Props) {
  if (questionKind(q) === "choice") {
    const picked = selectedChoiceIndex(q, answers);
    return (
      <div className="flex flex-col gap-2">
        {(q.choices ?? []).map((choice, i) => {
          const active = picked === i;
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => onChange(withChoiceAnswer(answers, q, i))}
              className={`w-full text-left px-3.5 py-3 rounded-[10px] border-[1.5px] text-base leading-relaxed font-[inherit] cursor-pointer transition-colors flex items-start gap-2.5 disabled:cursor-not-allowed ${
                active
                  ? "bg-gold-pale border-maroon text-txt"
                  : "bg-white border-bdr text-txt hover:border-[#C9973A80]"
              }`}
            >
              <span
                className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-extrabold ${
                  active ? "bg-maroon text-white" : "bg-cream-dk text-txt-mid"
                }`}
              >
                {choiceLabel(i)}
              </span>
              <span className="pt-0.5">{choice}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const fields = answerFields(q);
  if (fields.length > 0) {
    return (
      <div className="flex flex-col gap-2.5">
        {fields.map((f) => (
          <label key={f.id} className="flex flex-col gap-1">
            <span className="text-sm font-bold text-txt-mid">{f.label}</span>
            <input
              type="text"
              value={answers[fieldAnswerKey(q.id, f.id)] ?? ""}
              disabled={disabled}
              onChange={(e) =>
                onChange(withFieldAnswer(answers, q, f.id, e.target.value))
              }
              placeholder="พิมพ์คำตอบ"
              className="w-full px-3.5 py-2.5 rounded-[9px] border border-bdr bg-cream/40 text-base text-txt font-[inherit] outline-none focus:border-maroon transition-colors"
            />
          </label>
        ))}
      </div>
    );
  }

  return (
    <textarea
      value={answers[q.id] ?? ""}
      disabled={disabled}
      onChange={(e) => onChange({ ...answers, [q.id]: e.target.value })}
      placeholder="พิมพ์คำตอบ + แสดงวิธีคิดคำนวณให้ชัดเจน"
      rows={8}
      className="w-full px-3.5 py-3 rounded-[9px] border border-bdr bg-cream/40 text-base text-txt leading-relaxed font-[inherit] outline-none focus:border-maroon transition-colors resize-y"
    />
  );
}
