/* ─── หน้าแก้ชุดข้อสอบ (ร่าง หรือชุดที่เผยแพร่แล้ว) ─────────────────────
   แยกออกจาก `QuizSettingsPanel` (หน้ารายการ) — state ของร่างยังอยู่ที่ panel
   (ยกขึ้นไว้เพราะ panel ต้องเปิด/ปิดหน้านี้ + ใช้ `run`/`busy` ร่วมกัน)

   - ร่าง: "บันทึกร่าง" (เขียนตรง) · "เผยแพร่ + ใช้งาน"
   - ชุดที่เผยแพร่แล้ว: "บันทึกการแก้ไข" ผ่าน callable `updatePublishedQuizSet`
     ซึ่งตรึงโจทย์เดิมลงใบสอบที่อ้างถึงทุกใบก่อน — ผลสอบเก่าไม่เปลี่ยน       */

import {
  ArrowDown as IconArrowDown,
  ArrowUp as IconArrowUp,
  Plus as IconPlus,
  Save as IconSave,
  Send as IconSend,
  Trash2 as IconTrash,
} from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { useMemo } from "react";
import type { QuizQuestion, QuizSet } from "../../content/quiz/basicExam";
import {
  publishQuizSet,
  saveQuizDraft,
  updatePublishedQuizSet,
} from "../../firebase/quizSets";
import {
  moveQuestion,
  nextQuestionId,
  validateQuizSet,
} from "../../utils/quizSetEdit";
import QuizQuestionAnswerEditor from "./QuizQuestionAnswerEditor";

export type QuizDraft = Pick<
  QuizSet,
  | "id"
  | "title"
  | "durationMinutes"
  | "passPercent"
  | "rules"
  | "main"
  | "general"
>;

interface Props {
  draft: QuizDraft;
  setDraft: Dispatch<SetStateAction<QuizDraft | null>>;
  /** เผยแพร่แล้ว → บันทึกผ่าน Cloud Function · ไม่มีปุ่มเผยแพร่ */
  isPublished: boolean;
  /** ร่างนี้มีอยู่ใน Firestore แล้ว (เผยแพร่ได้) */
  canPublish: boolean;
  busy: boolean;
  run: (label: string, fn: () => Promise<void>) => Promise<void>;
  who: string;
  showToast?: (msg: string) => void;
  /** กด "กลับ" — ผู้เรียกเตือนถ้ายังไม่บันทึก */
  onBack: () => void;
  /** บันทึก/เผยแพร่สำเร็จแล้ว ปิดได้เลย (ไม่ต้องเตือน) */
  onClose: () => void;
}

export default function QuizSetEditor({
  draft,
  setDraft,
  isPublished,
  canPublish,
  busy,
  run,
  who,
  showToast,
  onBack,
  onClose,
}: Props) {
  const problems = useMemo(() => validateQuizSet(draft), [draft]);

  function patch(next: Partial<QuizDraft>) {
    setDraft((d) => (d ? { ...d, ...next } : d));
  }

  function editQuestion(group: "main" | "general", idx: number, text: string) {
    setDraft((d) => {
      if (!d) return d;
      const items = [...d[group]];
      items[idx] = { ...items[idx], text };
      return { ...d, [group]: items };
    });
  }

  function replaceQuestion(
    group: "main" | "general",
    idx: number,
    next: QuizQuestion,
  ) {
    setDraft((d) => {
      if (!d) return d;
      const items = [...d[group]];
      items[idx] = next;
      return { ...d, [group]: items };
    });
  }

  function addQuestion(group: "main" | "general") {
    setDraft((d) => {
      if (!d) return d;
      const prefix = group === "main" ? "m" : "g";
      // ไล่ id จากเลขสูงสุดที่เคยใช้ ไม่ใช่จำนวนข้อ (ดู nextQuestionId)
      const id = nextQuestionId(d[group], prefix);
      return { ...d, [group]: [...d[group], { id, text: "" }] };
    });
  }

  function removeQuestion(group: "main" | "general", idx: number) {
    setDraft((d) =>
      d ? { ...d, [group]: d[group].filter((_, i) => i !== idx) } : d,
    );
  }

  function shift(group: "main" | "general", idx: number, by: number) {
    setDraft((d) =>
      d ? { ...d, [group]: moveQuestion(d[group], idx, idx + by) } : d,
    );
  }

  return (
    <div className="font-sans">
      <button
        type="button"
        onClick={onBack}
        className="mb-3 text-sm font-bold text-maroon font-[inherit] cursor-pointer"
      >
        ← กลับไปรายการชุดข้อสอบ
      </button>

      <div className="rounded-[12px] border border-bdr bg-white p-3.5 mb-3">
        <label className="block mb-3">
          <span className="block text-sm font-bold text-txt mb-1.5">
            ชื่อชุดข้อสอบ
          </span>
          <input
            type="text"
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
            className="w-full px-3 py-2.5 rounded-[9px] border border-bdr bg-cream/40 text-sm text-txt font-[inherit] outline-none focus:border-maroon"
          />
        </label>

        <div className="flex gap-3">
          <label className="flex-1">
            <span className="block text-sm font-bold text-txt mb-1.5">
              เวลาทำข้อสอบ (นาที)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={draft.durationMinutes || ""}
              onChange={(e) =>
                patch({ durationMinutes: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2.5 rounded-[9px] border border-bdr bg-cream/40 text-sm text-txt font-[inherit] outline-none focus:border-maroon"
            />
          </label>
          <label className="flex-1">
            <span className="block text-sm font-bold text-txt mb-1.5">
              เกณฑ์ผ่าน (%)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={draft.passPercent || ""}
              onChange={(e) =>
                patch({ passPercent: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2.5 rounded-[9px] border border-bdr bg-cream/40 text-sm text-txt font-[inherit] outline-none focus:border-maroon"
            />
          </label>
        </div>

        <div className="text-xs text-txt-soft mt-2">
          เกณฑ์ผ่านนับจาก <b>ข้อสอบหลัก</b> เท่านั้น · ความรู้รอบตัวให้ตอบแต่ไม่นับ
        </div>
      </div>

      {/* ── กติกาที่โชว์ก่อนเริ่มสอบ ── */}
      <div className="rounded-[12px] border border-bdr bg-white p-3.5 mb-3">
        <div className="text-sm font-bold text-txt mb-1.5">
          กติกาที่โชว์ก่อนเริ่มสอบ (บรรทัดละข้อ)
        </div>
        <textarea
          value={draft.rules.join("\n")}
          // เก็บบรรทัดว่างระหว่างพิมพ์ — ตัดทิ้งทันทีแล้วกด Enter ขึ้นข้อใหม่ไม่ได้
          onChange={(e) => patch({ rules: e.target.value.split("\n") })}
          onBlur={() =>
            patch({ rules: draft.rules.filter((r) => r.trim() !== "") })
          }
          rows={5}
          className="w-full px-3 py-2.5 rounded-[9px] border border-bdr bg-cream/40 text-sm text-txt font-[inherit] outline-none focus:border-maroon resize-y"
        />
      </div>

      {(["main", "general"] as const).map((group) => (
        <div key={group} className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-extrabold text-maroon">
              {group === "main"
                ? `ข้อสอบหลัก (${draft.main.length} ข้อ · นับคะแนน)`
                : `ความรู้รอบตัว (${draft.general.length} ข้อ · ไม่นับ)`}
            </div>
            <button
              type="button"
              onClick={() => addQuestion(group)}
              className="px-3 py-1.5 rounded-[8px] bg-maroon text-white text-sm font-bold font-[inherit] cursor-pointer inline-flex items-center gap-1"
            >
              <IconPlus size={15} strokeWidth={2.6} />
              เพิ่มข้อ
            </button>
          </div>

          {draft[group].map((q, i) => (
            <div
              key={q.id}
              className="rounded-[10px] border border-bdr bg-white p-3 mb-2"
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="shrink-0 w-5 h-5 rounded-full bg-maroon text-white text-[11px] font-extrabold flex items-center justify-center">
                  {i + 1}
                </span>
                <span className="text-xs text-txt-soft font-[Prompt,monospace]">
                  {q.id}
                </span>
                <div className="ml-auto flex gap-1">
                  <button
                    type="button"
                    onClick={() => shift(group, i, -1)}
                    disabled={i === 0}
                    className="p-1.5 rounded-[7px] border border-bdr bg-white cursor-pointer disabled:opacity-30"
                  >
                    <IconArrowUp size={14} strokeWidth={2.4} />
                  </button>
                  <button
                    type="button"
                    onClick={() => shift(group, i, 1)}
                    disabled={i === draft[group].length - 1}
                    className="p-1.5 rounded-[7px] border border-bdr bg-white cursor-pointer disabled:opacity-30"
                  >
                    <IconArrowDown size={14} strokeWidth={2.4} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeQuestion(group, i)}
                    className="p-1.5 rounded-[7px] border border-bdr bg-white text-red cursor-pointer"
                  >
                    <IconTrash size={14} strokeWidth={2.4} />
                  </button>
                </div>
              </div>
              <textarea
                value={q.text}
                onChange={(e) => editQuestion(group, i, e.target.value)}
                rows={3}
                placeholder="พิมพ์โจทย์"
                className="w-full px-3 py-2.5 rounded-[9px] border border-bdr bg-cream/40 text-sm text-txt leading-relaxed font-[inherit] outline-none focus:border-maroon resize-y"
              />
              <QuizQuestionAnswerEditor
                question={q}
                onChange={(next) => replaceQuestion(group, i, next)}
              />
            </div>
          ))}
        </div>
      ))}

      {problems.length > 0 && (
        <div className="rounded-[10px] bg-[#FDECEA] border border-[#C0392B50] p-3 mb-3">
          <div className="text-sm font-bold text-red mb-1">
            {isPublished ? "ต้องแก้ก่อนบันทึก" : "ต้องแก้ก่อนเผยแพร่"}
          </div>
          <ul className="text-xs text-txt-mid space-y-0.5">
            {problems.map((p) => (
              <li key={`${p.field}-${p.message}`}>• {p.message}</li>
            ))}
          </ul>
        </div>
      )}

      {isPublished ? (
        <>
          <button
            type="button"
            onClick={() =>
              void run("บันทึกการแก้ไขแล้ว", async () => {
                const frozen = await updatePublishedQuizSet(draft);
                if (frozen > 0) {
                  showToast?.(`บันทึกแล้ว — ตรึงโจทย์เดิมไว้ให้ใบสอบเก่า ${frozen} ใบ`);
                }
                onClose();
              })
            }
            disabled={busy || problems.length > 0}
            className="w-full py-2.5 rounded-[10px] bg-maroon text-white text-sm font-bold font-[inherit] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
          >
            <IconSave size={15} strokeWidth={2.4} />
            บันทึกการแก้ไข
          </button>
          <div className="text-xs text-txt-soft mt-2 text-center leading-relaxed">
            มีผลกับใบสอบที่<b>เริ่มหลังบันทึก</b> · ใบที่ทำไปแล้ว (รวมใบที่กำลังทำอยู่)
            ยังใช้โจทย์และเกณฑ์เดิม ผลสอบเก่าไม่เปลี่ยน
          </div>
        </>
      ) : (
        <>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void run("บันทึกร่างแล้ว", () => saveQuizDraft(draft))}
              disabled={busy}
              className="flex-1 py-2.5 rounded-[10px] border border-bdr bg-white text-sm font-bold text-txt font-[inherit] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <IconSave size={15} strokeWidth={2.4} />
              บันทึกร่าง
            </button>
            <button
              type="button"
              onClick={() =>
                void run("เผยแพร่แล้ว — ชุดนี้ใช้สอบได้ทันที", async () => {
                  await saveQuizDraft(draft);
                  await publishQuizSet(draft.id, who);
                  onClose();
                })
              }
              disabled={busy || problems.length > 0 || !canPublish}
              className="flex-1 py-2.5 rounded-[10px] bg-maroon text-white text-sm font-bold font-[inherit] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <IconSend size={15} strokeWidth={2.4} />
              เผยแพร่ + ใช้งาน
            </button>
          </div>
          <div className="text-xs text-txt-soft mt-2 text-center">
            เผยแพร่แล้วยังแก้ได้ · ใบที่สอบไปแล้วจะใช้โจทย์เดิมเสมอ
          </div>
        </>
      )}
    </div>
  );
}
