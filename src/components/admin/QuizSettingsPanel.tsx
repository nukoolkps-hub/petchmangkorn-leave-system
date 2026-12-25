/* ─── ตั้งค่าข้อสอบ — หน้ารายการชุดข้อสอบ ──────────────────────────────
   ร่าง / เผยแพร่แล้ว · เปลี่ยนชื่อ · ใช้ชุดนี้ · ทำสำเนา · ลบ
   หน้าแก้ชุด (ร่าง + ชุดที่เผยแพร่แล้ว) อยู่ที่ `QuizSetEditor`

   ชุดที่เผยแพร่แล้วแก้ได้ผ่าน callable `updatePublishedQuizSet` เท่านั้น —
   ตรึงโจทย์เดิมลงใบสอบที่อ้างถึงทุกใบก่อน ผลสอบเก่าจึงไม่เปลี่ยนย้อนหลัง    */

import {
  Check as IconCheck,
  CheckCircle2 as IconCheckCircle,
  ClipboardCheck as IconClipboardCheck,
  Copy as IconCopy,
  History as IconHistory,
  Lock as IconLock,
  Pencil as IconPencil,
  SquarePen as IconSquarePen,
  X as IconX,
} from "lucide-react";
import { useEffect, useState } from "react";
import { BUILT_IN_QUIZ } from "../../content/quiz";
import type { QuizSet } from "../../content/quiz/basicExam";
import { useAuth } from "../../contexts/AuthContext";
import { subscribeAllQuizAttempts } from "../../firebase/quizAttempts";
import { subscribeQuizRound } from "../../firebase/quizRound";
import {
  createQuizDraft,
  deletePublishedQuizSet,
  deleteQuizDraft,
  renameQuizSet,
  setActiveQuizId,
  subscribeActiveQuizId,
  subscribeQuizSets,
} from "../../firebase/quizSets";
import { useUnsavedChanges } from "../../hooks/useUnsavedChanges";
import { fmtThaiDateTime } from "../../utils/dateUtils";
import { isRoundOpen, type QuizRound } from "../../utils/quizRound";
import {
  countAttemptsByQuiz,
  duplicateAsDraft,
  type EditableQuizSet,
  makeQuizSetId,
  nextQuizTitle,
  quizDraftDiffers,
  quizSetDeletion,
  sanitizeQuizTitle,
} from "../../utils/quizSetEdit";
import UnsavedLeaveModal from "../shared/UnsavedLeaveModal";
import QuizSetEditor, { type QuizDraft } from "./QuizSetEditor";

interface Props {
  showToast?: (msg: string) => void;
}

export default function QuizSettingsPanel({ showToast }: Props) {
  const { user } = useAuth();
  const [sets, setSets] = useState<EditableQuizSet[]>([]);
  const [activeId, setActiveId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<QuizDraft | null>(null);
  /** ร่าง ณ ตอนกดเปิด — ใช้เทียบหาของที่ยังไม่บันทึกจนกว่าชุดจาก Firestore จะมาถึง */
  const [openedDraft, setOpenedDraft] = useState<QuizDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  /** ชุดที่กำลังเปลี่ยนชื่อ + ชื่อที่พิมพ์ค้างอยู่ */
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  /** จำนวนใบสอบต่อชุด — ใช้บอกว่าชุดไหนลบได้ (ยังไม่โหลด = ยังไม่โชว์ปุ่มลบ) */
  const [attemptCounts, setAttemptCounts] = useState<Record<
    string,
    number
  > | null>(null);

  useEffect(() => subscribeQuizSets(setSets), []);
  useEffect(() => subscribeActiveQuizId(setActiveId), []);
  /** รอบสอบ QR — ชุดที่รอบเปิดอยู่ใช้ ลบไม่ได้ (บอกเหตุผลก่อนกด) */
  const [round, setRound] = useState<QuizRound | null>(null);
  useEffect(() => subscribeQuizRound(setRound), []);
  useEffect(
    () =>
      subscribeAllQuizAttempts((attempts) =>
        setAttemptCounts(countAttemptsByQuiz(attempts)),
      ),
    [],
  );

  const who = user?.displayName || user?.uid || "admin";

  // ร่างที่ยังไม่บันทึก → เตือนก่อนสลับ section (สลับแล้ว panel นี้ unmount
  // ร่างหายทั้งก้อน · แก้โจทย์ 30 ข้อมาครึ่งชั่วโมงแล้วหายเงียบ) · เทียบกับชุด
  // ใน Firestore (กด "บันทึกร่าง" แล้วกลับเป็นไม่ต่างเอง) · ยังไม่มา = ตอนเปิด
  const savedForEditing =
    sets.find((s) => s.id === editingId) ?? openedDraft ?? null;
  const unsaved =
    !!draft && !!editingId && quizDraftDiffers(draft, savedForEditing);
  useUnsavedChanges(unsaved);
  const [confirmLeave, setConfirmLeave] = useState(false);

  function openDraft(set: EditableQuizSet) {
    setEditingId(set.id);
    const next: QuizDraft = {
      id: set.id,
      title: set.title,
      durationMinutes: set.durationMinutes,
      passPercent: set.passPercent,
      rules: [...set.rules],
      main: set.main.map((q) => ({ ...q })),
      general: set.general.map((q) => ({ ...q })),
    };
    setDraft(next);
    // สำเนาแยก — ร่างถูกแก้ทีละข้อ ห้ามแชร์ object กับตัวตั้งต้นที่ใช้เทียบ
    setOpenedDraft(structuredClone(next));
  }

  async function run(label: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      showToast?.(label);
    } catch (err) {
      showToast?.(err instanceof Error ? `ไม่สำเร็จ: ${err.message}` : "ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  /** ทำสำเนาเป็นร่างใหม่ — ใช้ทั้งกับชุดที่เผยแพร่แล้วและชุดที่ฝังมากับโค้ด
   *
   *  ชื่อใหม่เป็น `ชื่อฐาน v<ถัดไป>` ไม่ใช่ต่อท้าย "(สำเนา)" ไปเรื่อยๆ
   *  (ทำสำเนาจากสำเนาแล้วชื่อจะยาวขึ้นทุกครั้งจนอ่านไม่ออก) */
  async function duplicate(source: QuizSet) {
    const now = Date.now();
    const title = nextQuizTitle(
      source.title,
      sets.map((s) => s.title),
    );
    const copy = duplicateAsDraft(source, makeQuizSetId(title, now), title);
    await run("สร้างร่างใหม่แล้ว", async () => {
      await createQuizDraft(copy, who);
      openDraft({
        ...copy,
        status: "draft",
        createdAt: now,
        createdBy: who,
      });
    });
  }

  async function saveRename(quizId: string) {
    const title = sanitizeQuizTitle(renameText);
    if (!title) return;
    await run("เปลี่ยนชื่อชุดข้อสอบแล้ว", async () => {
      await renameQuizSet(quizId, title);
      setRenamingId(null);
    });
  }

  /** ชื่อชุดในการ์ด + ปุ่มเปลี่ยนชื่อ — ใช้ทั้งการ์ดร่างและการ์ดที่เผยแพร่แล้ว
   *
   *  **เปลี่ยนชื่อชุดที่เผยแพร่แล้วได้** เพราะชื่อเป็นแค่ป้ายเรียก ไม่ใช่สิ่งที่
   *  ใช้ตรวจ (โจทย์/จำนวนข้อ/เวลา/เกณฑ์ ยังแช่แข็งครบ ผลสอบเก่าไม่เปลี่ยนตาม)
   *
   *  เขียนเป็นฟังก์ชันคืน JSX ไม่ใช่ component ซ้อน — component ที่ประกาศ
   *  ระหว่าง render จะถูก mount ใหม่ทุกตัวอักษรที่พิมพ์ (ช่องกรอกหลุด focus) */
  function renderTitle(s: EditableQuizSet) {
    if (renamingId === s.id) {
      const next = sanitizeQuizTitle(renameText);
      return (
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <input
            type="text"
            value={renameText}
            onChange={(e) => setRenameText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void saveRename(s.id);
              if (e.key === "Escape") setRenamingId(null);
            }}
            // กดปุ่มเปลี่ยนชื่อแล้วต้องพิมพ์ได้เลย ไม่ต้องคลิกซ้ำ
            autoFocus
            className="flex-1 min-w-0 px-2 py-1 rounded-[7px] border border-maroon bg-white text-sm text-txt font-[inherit] outline-none"
          />
          <button
            type="button"
            onClick={() => void saveRename(s.id)}
            disabled={busy || !next}
            aria-label="บันทึกชื่อใหม่"
            className="p-1.5 rounded-[7px] bg-maroon text-white cursor-pointer disabled:opacity-40"
          >
            <IconCheck size={14} strokeWidth={2.6} />
          </button>
          <button
            type="button"
            onClick={() => setRenamingId(null)}
            aria-label="ยกเลิกการเปลี่ยนชื่อ"
            className="p-1.5 rounded-[7px] border border-bdr bg-white text-txt-soft cursor-pointer"
          >
            <IconX size={14} strokeWidth={2.6} />
          </button>
        </div>
      );
    }
    return (
      <span className="flex items-center gap-1.5 min-w-0">
        <span className="text-sm font-bold text-txt truncate">{s.title}</span>
        <button
          type="button"
          onClick={() => {
            setRenamingId(s.id);
            setRenameText(s.title);
          }}
          aria-label={`เปลี่ยนชื่อ ${s.title}`}
          className="shrink-0 p-1 rounded-[6px] text-txt-soft hover:text-maroon cursor-pointer transition-colors"
        >
          <IconPencil size={13} strokeWidth={2.4} />
        </button>
      </span>
    );
  }

  /* ══════════ โหมดแก้ร่าง / แก้ชุดที่เผยแพร่แล้ว ══════════ */
  if (draft && editingId) {
    const editing = sets.find((s) => s.id === editingId);
    const closeEditor = () => {
      setConfirmLeave(false);
      setDraft(null);
      setOpenedDraft(null);
      setEditingId(null);
    };
    return (
      <>
        {confirmLeave && (
          <UnsavedLeaveModal
            onStay={() => setConfirmLeave(false)}
            onLeave={closeEditor}
          />
        )}
        <QuizSetEditor
          draft={draft}
          setDraft={setDraft}
          // ชุดที่เผยแพร่แล้ว: บันทึกผ่าน Cloud Function (ตรึงโจทย์เดิมลงใบสอบเก่าก่อน)
          isPublished={editing?.status === "published"}
          canPublish={!!editing}
          busy={busy}
          run={run}
          who={who}
          showToast={showToast}
          onBack={() => (unsaved ? setConfirmLeave(true) : closeEditor())}
          onClose={closeEditor}
        />
      </>
    );
  }

  /* ══════════ โหมดรายการ ══════════ */
  const published = sets.filter((s) => s.status === "published");
  const drafts = sets.filter((s) => s.status === "draft");
  const activeSet = sets.find((s) => s.id === activeId);

  return (
    <div className="font-sans">
      <div className="rounded-[12px] border-[1.5px] border-[#C9973A50] bg-gold-pale/60 p-3.5 mb-4">
        <div className="text-base font-extrabold text-maroon mb-1.5 flex items-center gap-1.5">
          <IconClipboardCheck size={18} strokeWidth={2.4} />
          ตั้งค่าข้อสอบ
        </div>
        <p className="text-xs text-txt-mid leading-relaxed">
          กด <b>"แก้ไข"</b> ได้ทั้งร่างและชุดที่เผยแพร่แล้ว · แก้ชุดที่เผยแพร่แล้ว ระบบจะ
          <b>เก็บโจทย์เดิมไว้ในใบสอบที่ทำไปแล้ว</b> ผลสอบเก่าไม่เปลี่ยน ·
          อยากเก็บชุดเดิมไว้ใช้ต่อด้วยให้ "ทำสำเนาเป็นชุดใหม่" · ชุดเก่าที่
          <b>ยังไม่มีใครสอบด้วย</b>ลบทิ้งได้
        </p>
        <div className="mt-2.5 text-xs text-txt">
          ใช้สอบอยู่ตอนนี้:{" "}
          <b className="text-maroon">
            {activeSet?.title ?? `${BUILT_IN_QUIZ.title} (ชุดตั้งต้นในระบบ)`}
          </b>
        </div>
      </div>

      {/* ── ร่าง ── */}
      {drafts.length > 0 && (
        <>
          <div className="text-sm font-extrabold text-maroon mb-2">
            ร่าง ({drafts.length})
          </div>
          {drafts.map((s) => (
            <div
              key={s.id}
              className="rounded-[10px] border border-amber/40 bg-amber-lt/30 p-3 mb-2"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                {renderTitle(s)}
                <span className="text-[11px] px-2 py-0.5 rounded-lg bg-amber-lt text-amber font-bold">
                  ร่าง
                </span>
              </div>
              <div className="text-xs text-txt-soft mb-2.5">
                {s.main.length} ข้อหลัก · {s.general.length} ความรู้รอบตัว ·{" "}
                {s.durationMinutes} นาที · เกณฑ์ {s.passPercent}%
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openDraft(s)}
                  className="flex-1 py-2 rounded-[8px] bg-maroon text-white text-sm font-bold font-[inherit] cursor-pointer"
                >
                  แก้ไขร่าง
                </button>
                {confirmDelete === s.id ? (
                  <button
                    type="button"
                    onClick={() =>
                      void run("ลบร่างแล้ว", async () => {
                        await deleteQuizDraft(s.id);
                        setConfirmDelete(null);
                      })
                    }
                    className="px-3 py-2 rounded-[8px] bg-red text-white text-sm font-bold font-[inherit] cursor-pointer"
                  >
                    ยืนยันลบ
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(s.id)}
                    className="px-3 py-2 rounded-[8px] border border-bdr bg-white text-sm font-bold text-red font-[inherit] cursor-pointer"
                  >
                    ลบ
                  </button>
                )}
              </div>
            </div>
          ))}
        </>
      )}

      {/* ── เผยแพร่แล้ว ── */}
      <div className="text-sm font-extrabold text-maroon mb-2 mt-4">
        เผยแพร่แล้ว ({published.length})
      </div>

      {published.length === 0 && (
        <div className="rounded-[10px] border border-dashed border-bdr bg-cream/60 p-3.5 mb-2">
          <div className="text-xs text-txt-mid leading-relaxed mb-2.5">
            ยังไม่มีชุดใน Firestore — ตอนนี้ใช้ชุดตั้งต้นที่ฝังมากับระบบ (
            <b>{BUILT_IN_QUIZ.title}</b> · {BUILT_IN_QUIZ.main.length} ข้อหลัก)
          </div>
          <button
            type="button"
            onClick={() => void duplicate(BUILT_IN_QUIZ)}
            disabled={busy}
            className="w-full py-2.5 rounded-[9px] bg-maroon text-white text-sm font-bold font-[inherit] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
          >
            <IconCopy size={16} strokeWidth={2.4} />
            คัดลอกชุดตั้งต้นมาเป็นร่างเพื่อแก้
          </button>
        </div>
      )}

      {published.map((s) => {
        // ลบได้เฉพาะชุดที่ไม่มีใบสอบอ้างถึงเลย + ไม่ใช่ชุดที่ใช้สอบอยู่
        // (ตัวตัดสินจริงอยู่ที่ Cloud Function — ตรงนี้ไว้บอกเหตุผลก่อนกด)
        const del = quizSetDeletion(
          s.id,
          activeId,
          attemptCounts?.[s.id] ?? 0,
          round && isRoundOpen(round, Date.now()) ? round.quizId : "",
        );
        return (
          <div
            key={s.id}
            className={`rounded-[10px] border bg-white p-3 mb-2 ${
              s.id === activeId ? "border-maroon" : "border-bdr"
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              {renderTitle(s)}
              {s.id === activeId ? (
                <span className="text-[11px] px-2 py-0.5 rounded-lg bg-green-lt/70 text-green font-bold inline-flex items-center gap-1">
                  <IconCheckCircle size={12} strokeWidth={2.6} />
                  ใช้สอบอยู่
                </span>
              ) : (
                <span className="text-[11px] px-2 py-0.5 rounded-lg bg-cream-dk text-txt-soft font-bold inline-flex items-center gap-1">
                  <IconHistory size={12} strokeWidth={2.6} />
                  เก่า
                </span>
              )}
            </div>
            <div className="text-xs text-txt-soft mb-2.5">
              {s.main.length} ข้อหลัก · {s.general.length} ความรู้รอบตัว ·{" "}
              {s.durationMinutes} นาที · เกณฑ์ {s.passPercent}%
              {s.publishedAt
                ? ` · เผยแพร่ ${fmtThaiDateTime(s.publishedAt)}`
                : ""}
            </div>
            {/* 3 ปุ่มบนจอ 430px แน่นไป — ให้ห่อบรรทัดแทนบีบตัวหนังสือจนขาด */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openDraft(s)}
                disabled={busy}
                className="flex-1 min-w-[110px] py-2 rounded-[8px] bg-maroon text-white text-sm font-bold font-[inherit] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
              >
                <IconSquarePen size={15} strokeWidth={2.4} />
                แก้ไข
              </button>
              <button
                type="button"
                onClick={() => void duplicate(s)}
                disabled={busy}
                className="flex-1 min-w-[150px] py-2 rounded-[8px] border border-bdr bg-white text-sm font-bold text-txt font-[inherit] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
              >
                <IconCopy size={15} strokeWidth={2.4} />
                ทำสำเนาเป็นชุดใหม่
              </button>
              {s.id !== activeId && (
                <button
                  type="button"
                  onClick={() =>
                    void run("เปลี่ยนชุดที่ใช้สอบแล้ว", () =>
                      setActiveQuizId(s.id, who),
                    )
                  }
                  disabled={busy}
                  className="px-3 py-2 rounded-[8px] border border-maroon bg-white text-maroon text-sm font-bold font-[inherit] cursor-pointer disabled:opacity-60"
                >
                  ใช้ชุดนี้
                </button>
              )}
              {/* ลบได้ต่อเมื่อไม่มีใบสอบอ้างถึง — รอให้ใบสอบโหลดเสร็จก่อน
                  ไม่งั้นปุ่มจะโผล่ให้กดทั้งที่ชุดนั้นลบไม่ได้ */}
              {attemptCounts !== null &&
                del.canDelete &&
                (confirmDelete === s.id ? (
                  <button
                    type="button"
                    onClick={() =>
                      void run("ลบชุดข้อสอบแล้ว", async () => {
                        await deletePublishedQuizSet(s.id);
                        setConfirmDelete(null);
                      })
                    }
                    disabled={busy}
                    className="px-3 py-2 rounded-[8px] bg-red text-white text-sm font-bold font-[inherit] cursor-pointer disabled:opacity-60"
                  >
                    ยืนยันลบ
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(s.id)}
                    disabled={busy}
                    className="px-3 py-2 rounded-[8px] border border-bdr bg-white text-sm font-bold text-red font-[inherit] cursor-pointer disabled:opacity-60"
                  >
                    ลบ
                  </button>
                ))}
            </div>
            {/* ลบไม่ได้เพราะอะไร — บอกตรงนี้ ดีกว่าปล่อยให้กดแล้วเด้ง error */}
            {attemptCounts !== null && !del.canDelete && s.id !== activeId && (
              <div className="text-xs text-txt-soft mt-2 inline-flex items-start gap-1">
                <IconLock
                  size={12}
                  strokeWidth={2.6}
                  className="mt-0.5 shrink-0"
                />
                {del.reason}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
