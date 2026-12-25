/* ─── ตั้งรูปแบบการตอบของ 1 ข้อ (หน้าตั้งค่าข้อสอบ) ────────────────────
   พิมพ์ตอบ (ช่องเดียว หรือเพิ่มช่องตอบย่อยตามป้าย เช่น "1 กรัม" / "1/2 สลึง")
   หรือเลือกตอบ 1 2 3 4 … · กฎ/การประกอบคำตอบอยู่ที่ `utils/quizQuestion.ts`        */

import {
  ListChecks as IconListChecks,
  Plus as IconPlus,
  Type as IconType,
  X as IconX,
} from "lucide-react";
import type { QuizQuestion } from "../../content/quiz/basicExam";
import {
  answerFields,
  choiceLabel,
  MIN_CHOICES,
  nextFieldId,
  questionKind,
  setQuestionKind,
} from "../../utils/quizQuestion";

interface Props {
  question: QuizQuestion;
  onChange: (next: QuizQuestion) => void;
}

const inputCls =
  "flex-1 min-w-0 px-3 py-2 rounded-[8px] border border-bdr bg-cream/40 text-sm text-txt font-[inherit] outline-none focus:border-maroon";
const iconBtnCls =
  "shrink-0 p-1.5 rounded-[7px] border border-bdr bg-white text-red cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed";
const addBtnCls =
  "self-start px-3 py-1.5 rounded-[8px] border border-dashed border-[#C9973A80] bg-gold-pale text-maroon text-sm font-bold font-[inherit] cursor-pointer inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed";

export default function QuizQuestionAnswerEditor({
  question: q,
  onChange,
}: Props) {
  const kind = questionKind(q);
  const choices = q.choices ?? [];
  const fields = answerFields(q);

  const kindBtn = (
    k: "text" | "choice",
    label: string,
    Icon: typeof IconType,
  ) => (
    <button
      type="button"
      onClick={() => kind !== k && onChange(setQuestionKind(q, k))}
      className={`flex-1 py-2 rounded-[8px] text-sm font-bold font-[inherit] cursor-pointer inline-flex items-center justify-center gap-1.5 border transition-colors ${
        kind === k
          ? "bg-maroon text-white border-maroon"
          : "bg-white text-txt-mid border-bdr"
      }`}
    >
      <Icon size={15} strokeWidth={2.4} />
      {label}
    </button>
  );

  return (
    <div className="mt-2.5 flex flex-col gap-2">
      <div className="flex gap-2">
        {kindBtn("text", "พิมพ์ตอบ", IconType)}
        {kindBtn("choice", "เลือกตอบ 1 2 3 4", IconListChecks)}
      </div>

      {kind === "choice" ? (
        <>
          {choices.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="shrink-0 w-7 h-7 rounded-full bg-cream-dk text-txt-mid text-sm font-extrabold flex items-center justify-center">
                {choiceLabel(i)}
              </span>
              <input
                type="text"
                value={c}
                onChange={(e) => {
                  const next = [...choices];
                  next[i] = e.target.value;
                  onChange({ ...q, choices: next });
                }}
                placeholder={`ตัวเลือกที่ ${choiceLabel(i)}`}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() =>
                  onChange({ ...q, choices: choices.filter((_, j) => j !== i) })
                }
                disabled={choices.length <= MIN_CHOICES}
                className={iconBtnCls}
                aria-label="ลบตัวเลือก"
              >
                <IconX size={14} strokeWidth={2.4} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onChange({ ...q, choices: [...choices, ""] })}
            className={addBtnCls}
          >
            <IconPlus size={14} strokeWidth={2.6} />
            เพิ่มตัวเลือก
          </button>
          <p className="text-xs text-txt-soft leading-relaxed">
            ระบบไม่เก็บเฉลย (ชุดข้อสอบเปิดอ่านได้ทุกคนที่ login) · ADMIN
            กดผ่าน/ไม่ผ่านเองในหน้าตรวจเหมือนข้ออื่น
          </p>
        </>
      ) : (
        <>
          {fields.map((f, i) => (
            <div key={f.id} className="flex items-center gap-2">
              <input
                type="text"
                value={f.label}
                onChange={(e) => {
                  const next = fields.map((x, j) =>
                    j === i ? { ...x, label: e.target.value } : x,
                  );
                  onChange({ ...q, fields: next });
                }}
                placeholder="ป้ายช่องตอบ เช่น 1 กรัม"
                className={inputCls}
              />
              <span className="shrink-0 w-[30%] px-3 py-2 rounded-[8px] border border-dashed border-bdr text-xs text-txt-soft">
                ช่องว่างให้ตอบ
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = fields.filter((_, j) => j !== i);
                  onChange(setQuestionKind({ ...q, fields: next }, "text"));
                }}
                className={iconBtnCls}
                aria-label="ลบช่องตอบ"
              >
                <IconX size={14} strokeWidth={2.4} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...q,
                fields: [...fields, { id: nextFieldId(fields), label: "" }],
              })
            }
            className={addBtnCls}
          >
            <IconPlus size={14} strokeWidth={2.6} />
            เพิ่มช่องตอบ
          </button>
          {fields.length === 0 && (
            <p className="text-xs text-txt-soft leading-relaxed">
              ยังไม่มีช่องตอบย่อย = ผู้สอบได้ช่องพิมพ์ใหญ่ช่องเดียว · กด "เพิ่มช่องตอบ"
              เพื่อแยกเป็นหลายช่องตามป้าย
            </p>
          )}
        </>
      )}
    </div>
  );
}
