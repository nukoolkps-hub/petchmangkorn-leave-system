/* ─── QuizPanel — แบบทดสอบความรู้พื้นฐาน (admin section) ──────────────
   router บางๆ 3 โหมด: รายการ → ทำข้อสอบ → ตรวจ

   **ชุดที่ทำค้างไว้จะถูกหยิบกลับมาต่อเสมอ** — ไม่สร้างชุดใหม่ทับ ไม่งั้น
   กดเริ่มซ้ำ/เผลอรีเฟรช = ได้เวลาใหม่ 100 นาทีฟรี · ชุดที่หมดเวลาแล้วแต่
   ยังไม่ได้ส่ง (ปิดแท็บหนีไป) ก็นับว่าจบ ไม่ให้ทำต่อ

   **ผู้สอบพิมพ์ชื่อเองก่อนเริ่ม** — ใช้จริงคือ ADMIN เปิดเครื่องให้พนักงานทำ
   `uid` จึงเป็นของ ADMIN ไม่ใช่ของคนทำ · ชื่อที่พิมพ์คือสิ่งที่โชว์ในประวัติ
   และหน้าตรวจ ส่วน `employeeId` มาจาก `resolveExamineeId` (จับคู่ตรงตัว ·
   ชนกันหลายคนคืนค่าว่าง ไม่เดา)                                          */

import {
  ClipboardCheck as IconClipboardCheck,
  Clock as IconClock,
  FileText as IconFileText,
  Play as IconPlay,
  Trash2 as IconTrash,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  isKnownQuizId,
  quizForAttempt,
  resolveActiveQuiz,
} from "../../content/quiz";
import type { QuizSet } from "../../content/quiz/basicExam";
import { useAuth } from "../../contexts/AuthContext";
import { useGoldPrice } from "../../firebase/hooks/useFirestore";
import {
  deleteQuizAttempt,
  startQuizAttempt,
  subscribeAllQuizAttempts,
} from "../../firebase/quizAttempts";
import {
  subscribeActiveQuizId,
  subscribeQuizSets,
} from "../../firebase/quizSets";
import type { Employee } from "../../types";
import { fmtThaiDateTime } from "../../utils/dateUtils";
import {
  isExpired,
  isInProgress,
  type QuizAttempt,
  resolveExamineeId,
  scoreAttempt,
} from "../../utils/quizAttempt";
import GoldPriceHeader from "./GoldPriceHeader";
import QuizReview from "./QuizReview";
import QuizRoundCard from "./QuizRoundCard";
import QuizRunner from "./QuizRunner";

interface Props {
  employeeDirectory?: Employee[];
  showToast?: (msg: string) => void;
}

export default function QuizPanel({ employeeDirectory, showToast }: Props) {
  const { user } = useAuth();
  // `DEFAULT_GOLD_PRICE` เป็นค่า placeholder (50,000) ไม่ใช่ราคาจริง —
  // ถ้าเผลอ snapshot ตอนยังโหลดไม่เสร็จ ข้อสอบทั้งใบจะอ้างอิงราคาปลอม
  // โดยไม่มีอะไรฟ้อง → กันไว้ที่ปุ่มเริ่ม (`priceReady`)
  const { data: gold, loading: goldLoading } = useGoldPrice();
  const priceReady =
    !goldLoading && gold.updatedAt > 0 && gold.pricePerBaht > 0;
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  /** ใบที่กด "ลบ" ไว้รอยืนยัน — ลบแล้วกู้คืนไม่ได้ จึงต้องกด 2 จังหวะ */
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => subscribeAllQuizAttempts(setAttempts), []);

  // ชุดข้อสอบที่ admin แก้ผ่านหน้า "ตั้งค่าข้อสอบ" — ทับชุดที่ฝังมากับโค้ด
  // (ยังโหลดไม่มา/Firestore ล่ม → ใช้ชุดที่ฝังมา ไม่ใช่จอว่าง)
  const [remoteSets, setRemoteSets] = useState<Record<string, QuizSet>>({});
  const [activeQuizId, setActiveQuizId] = useState("");
  useEffect(
    () =>
      subscribeQuizSets((list) =>
        setRemoteSets(
          Object.fromEntries(
            list
              .filter((q) => q.status === "published")
              .map((q) => [q.id, q as QuizSet]),
          ),
        ),
      ),
    [],
  );
  useEffect(() => subscribeActiveQuizId(setActiveQuizId), []);

  /** ชุดที่จะใช้เมื่อกดเริ่มสอบตอนนี้ */
  const currentQuiz = useMemo(
    () => resolveActiveQuiz(remoteSets, activeQuizId),
    [remoteSets, activeQuizId],
  );
  /** ชุดของใบนั้นๆ — ใบเก่าต้องอ่านชุดของตัวเอง ไม่ใช่ชุดที่ใช้อยู่ตอนนี้ */
  const quizOf = useMemo(
    () => (attempt: QuizAttempt) =>
      quizForAttempt(attempt, remoteSets, activeQuizId),
    [remoteSets, activeQuizId],
  );

  const uid = user?.uid ?? "";
  const me = useMemo(
    () => (employeeDirectory ?? []).find((e) => e.lineUserId === uid) ?? null,
    [employeeDirectory, uid],
  );
  const myName = me?.nickname || me?.name || user?.displayName || "ADMIN";

  // ชื่อผู้สอบ — **เริ่มว่างเสมอ ไม่เติมชื่อคนที่ login ให้**
  // เครื่องเดียวใช้สอบหลายคน (ADMIN เปิดให้พนักงานทำ) ถ้าเติมชื่อไว้ให้
  // คนกดเริ่มโดยไม่ทันแก้ = ผลสอบไปติดชื่อผิดคน ซึ่งเงียบสนิทจนถึงตอนตรวจ
  const [examineeName, setExamineeName] = useState("");
  const trimmedName = examineeName.trim();

  // ชุดของเราที่ยังทำอยู่จริง (ยังไม่ส่ง · ยังไม่ยกเลิก · ยังไม่หมดเวลา)
  const inProgress = useMemo(
    () =>
      attempts.find((a) => a.uid === uid && isInProgress(a, Date.now())) ??
      null,
    [attempts, uid],
  );

  const running = attempts.find((a) => a.id === runningId) ?? null;
  const reviewing = attempts.find((a) => a.id === reviewId) ?? null;

  // ตรึงโจทย์ของใบที่กำลังทำไว้ตั้งแต่เปิดจอ — ADMIN กด "บันทึกการแก้ไข"
  // ชุดที่เผยแพร่แล้วระหว่างที่มีคนสอบ listener ของชุด (โจทย์ใหม่) กับของใบ
  // (quizSnapshot = โจทย์เดิม) มาถึงไม่พร้อมกัน → ช่วงสั้นๆ ใบยังไม่มี snapshot
  // แต่ชุดเป็นของใหม่แล้ว จอจะกะพริบไปโจทย์ใหม่แวบหนึ่ง
  // ตรึงเฉพาะเมื่อแน่ใจว่าได้ชุดจริง (มี snapshot / ชุดจาก Firestore โหลดมาแล้ว)
  // ไม่งั้นจะไปตรึงชุดที่ฝังมากับโค้ดก่อน Firestore โหลดเสร็จ
  const pinnedQuiz = useRef(new Map<string, QuizSet>());
  let runningQuiz: QuizSet | null = null;
  if (running) {
    const pinned = pinnedQuiz.current.get(running.id);
    if (running.quizSnapshot) {
      runningQuiz = running.quizSnapshot;
      pinnedQuiz.current.set(running.id, runningQuiz);
    } else if (pinned) {
      runningQuiz = pinned;
    } else {
      runningQuiz = quizOf(running);
      if (running.quizId && running.quizId in remoteSets) {
        pinnedQuiz.current.set(running.id, runningQuiz);
      }
    }
  }

  async function handleStart() {
    if (starting) return;
    // มีชุดค้างอยู่ → ทำต่อ ไม่สร้างใหม่ (กันกดเริ่มซ้ำได้เวลาเพิ่ม)
    if (inProgress) {
      setRunningId(inProgress.id);
      return;
    }
    setStarting(true);
    try {
      const id = await startQuizAttempt(
        currentQuiz,
        uid,
        resolveExamineeId(trimmedName, employeeDirectory ?? []),
        trimmedName,
        // ตรึงราคาไว้ตรงนี้ — ตรวจย้อนหลังต้องคิดจากราคา "วันที่สอบ"
        {
          goldSellPerBaht: gold.pricePerBaht,
          goldBuyPerBaht: gold.buyPrice,
          silverSellPerGram: gold.silverSellPerGram,
          silverBuyPerGram: gold.silverBuyPerGram,
          capturedAt: Date.now(),
          priceUpdatedAt: gold.updatedAt,
        },
      );
      setRunningId(id);
    } catch (err) {
      showToast?.(
        err instanceof Error ? `เริ่มไม่สำเร็จ: ${err.message}` : "เริ่มไม่สำเร็จ",
      );
    } finally {
      setStarting(false);
    }
  }

  async function handleDelete(id: string) {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteQuizAttempt(id);
      setConfirmDelete(null);
      showToast?.("ลบใบสอบแล้ว");
    } catch (err) {
      showToast?.(
        err instanceof Error ? `ลบไม่สำเร็จ: ${err.message}` : "ลบไม่สำเร็จ",
      );
    } finally {
      setDeleting(false);
    }
  }

  if (running) {
    return (
      <QuizRunner
        // ชุดที่ใบนี้เริ่มไว้ ไม่ใช่ชุดปัจจุบัน — ถ้ามีการออกชุดใหม่ระหว่างที่
        // ใครทำค้างอยู่ โจทย์ต้องไม่เปลี่ยนกลางคัน
        quiz={runningQuiz ?? quizOf(running)}
        attempt={running}
        onFinished={() => {
          setRunningId(null);
          setReviewId(running.id);
        }}
        showToast={showToast}
      />
    );
  }

  if (reviewing) {
    return (
      <QuizReview
        quiz={quizOf(reviewing)}
        quizKnown={
          !!reviewing.quizSnapshot ||
          isKnownQuizId(reviewing.quizId, remoteSets)
        }
        attempt={reviewing}
        gradedBy={myName}
        onBack={() => setReviewId(null)}
        showToast={showToast}
      />
    );
  }

  // ชุดที่ฝังมากับโค้ดอยู่ฝั่ง frontend — Cloud Function หยิบโจทย์ส่งให้คนที่
  // สแกน QR ไม่ได้ จึงต้องมีชุดที่เผยแพร่ลง Firestore ก่อนถึงจะเปิดรอบได้
  const builtInOnly = !(activeQuizId && remoteSets[activeQuizId]);

  return (
    <div className="font-sans">
      {/* ── ราคาทองวันนี้ — ตัวนี้คือที่จะถูกตรึงตอนกดเริ่มสอบ · admin กดดึงใหม่ได้ ── */}
      <GoldPriceHeader isAdmin showToast={showToast} />

      {/* ── เปิดรอบสอบ + QR ให้พนักงานสแกนทำจากมือถือตัวเอง ── */}
      <QuizRoundCard
        quizId={activeQuizId}
        quizTitle={currentQuiz.title}
        builtInOnly={builtInOnly}
        openedBy={myName}
        showToast={showToast}
      />

      {/* ── กติกา + ปุ่มเริ่ม (ADMIN เปิดเครื่องให้ทำตรงนี้) ── */}
      <div className="rounded-[12px] border-[1.5px] border-[#C9973A50] bg-gold-pale/60 p-3.5 mb-4">
        <div className="text-base font-extrabold text-maroon mb-2 flex items-center gap-1.5">
          <IconClipboardCheck size={18} strokeWidth={2.4} />
          {currentQuiz.title}
        </div>
        <ul className="mb-3 space-y-1">
          {currentQuiz.rules.map((rule) => (
            <li
              key={rule}
              className="text-xs text-txt-mid leading-relaxed flex items-start gap-1.5"
            >
              <span className="shrink-0 mt-[7px] w-1 h-1 rounded-full bg-maroon" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>

        {inProgress ? (
          <div className="mb-3 px-3 py-2.5 rounded-[8px] bg-amber-lt/70 border border-amber/40 text-xs text-txt font-semibold flex items-start gap-1.5">
            <IconClock
              size={14}
              strokeWidth={2.4}
              className="text-amber shrink-0 mt-0.5"
            />
            <span>
              มีชุดของ <b>{inProgress.employeeName || "(ไม่ทราบชื่อ)"}</b> ทำค้างไว้ —
              กดเพื่อทำต่อ (เวลาเดินต่อจากเดิม ไม่ได้เริ่มใหม่) · ถ้าจะให้คนอื่นทำ ต้องส่งชุดนี้ก่อน
            </span>
          </div>
        ) : (
          /* ชื่อที่พิมพ์ตรงนี้คือชื่อที่จะโชว์ในประวัติ + หน้าตรวจ
             ต้องกรอกก่อนถึงจะกดเริ่มได้ — ไม่งั้นได้ใบที่ไม่รู้ว่าของใคร */
          <label className="block mb-3">
            <span className="block text-xs font-bold text-txt mb-1.5">
              ชื่อผู้ทำข้อสอบ
            </span>
            <input
              type="text"
              value={examineeName}
              onChange={(e) => setExamineeName(e.target.value)}
              placeholder="พิมพ์ชื่อ-ชื่อเล่นของผู้ทำข้อสอบ"
              className="w-full px-3 py-2.5 rounded-[9px] border border-bdr bg-white text-sm text-txt font-[inherit] outline-none focus:border-maroon transition-colors"
            />
          </label>
        )}

        {!inProgress && !priceReady && (
          <div className="mb-2.5 px-3 py-2 rounded-[8px] bg-[#FDECEA] border border-[#C0392B50] text-xs text-red font-semibold">
            ยังโหลดราคาทองไม่สำเร็จ — เริ่มสอบตอนนี้ไม่ได้ เพราะทุกข้อต้องอ้างอิงราคา ณ วันที่สอบ
            (ถ้าค้างนาน กดปุ่มดึงราคาในกล่องราคาทองด้านบน)
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleStart()}
          disabled={
            starting || !uid || (!inProgress && (!trimmedName || !priceReady))
          }
          className="w-full py-3 rounded-[12px] bg-maroon text-white text-sm font-bold font-[inherit] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
        >
          <IconPlay size={16} strokeWidth={2.6} />
          {starting ? "กำลังเริ่ม…" : inProgress ? "ทำข้อสอบต่อ" : "เริ่มทำข้อสอบ"}
        </button>
      </div>

      {/* ── ประวัติการทำข้อสอบ ── */}
      <div className="text-sm font-extrabold text-maroon mb-2 flex items-center gap-1.5">
        <IconFileText size={16} strokeWidth={2.4} />
        ประวัติการทำข้อสอบ
      </div>

      {attempts.length === 0 ? (
        <div className="text-center text-xs text-txt-soft py-6 px-4 bg-cream/60 rounded-[10px] border border-dashed border-bdr">
          ยังไม่มีใครทำข้อสอบ
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {attempts.map((a) => {
            // ตรวจ/คิด % ด้วยชุดของใบนั้นเอง — ออกชุดใหม่แล้วใบเก่าต้องไม่
            // กลายเป็น "ตรวจไม่ครบ" เพราะจำนวนข้อเปลี่ยน
            const score = scoreAttempt(a, quizOf(a));
            const cancelled = !!a.cancelledAt;
            const done = !cancelled && !isInProgress(a, Date.now());
            const confirming = confirmDelete === a.id;
            return (
              /* แถวเดียวมี 2 ปุ่ม (เปิดดู/ลบ) จึงเป็น div ครอบ ไม่ใช่ปุ่มเดียว
                 — ปุ่มซ้อนในปุ่มเป็น HTML ที่ไม่ถูกต้องและกดโดนกันเอง */
              <div
                key={a.id}
                className={`rounded-[10px] border bg-white flex items-stretch overflow-hidden transition-colors ${
                  confirming
                    ? "border-red"
                    : "border-bdr hover:border-maroon/40"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setReviewId(a.id)}
                  className="flex-1 min-w-0 text-left p-3 cursor-pointer font-[inherit]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-txt">
                      {a.employeeName || "(ไม่ทราบชื่อ)"}
                    </span>
                    {cancelled ? (
                      <span className="text-[11px] px-2 py-0.5 rounded-lg bg-cream-dk text-txt-soft font-bold">
                        ยกเลิกแล้ว
                      </span>
                    ) : !done ? (
                      <span className="text-[11px] px-2 py-0.5 rounded-lg bg-amber-lt text-amber font-bold">
                        กำลังทำ
                      </span>
                    ) : score.passed === null ? (
                      <span className="text-[11px] px-2 py-0.5 rounded-lg bg-cream-dk text-txt-soft font-bold">
                        รอตรวจ
                      </span>
                    ) : (
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-lg font-bold ${
                          score.passed
                            ? "bg-green-lt/70 text-green"
                            : "bg-[#FDECEA] text-red"
                        }`}
                      >
                        {score.percent}% · {score.passed ? "ผ่าน" : "ไม่ผ่าน"}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-txt-soft mt-0.5">
                    {fmtThaiDateTime(a.startedAt)}
                    {a.autoSubmitted && " · หมดเวลา"}
                    {!a.submittedAt && !cancelled && isExpired(a, Date.now())
                      ? " · หมดเวลา (ไม่ได้ส่ง)"
                      : ""}
                    {done && score.graded > 0 && score.passed === null
                      ? ` · ตรวจไป ${score.graded}/${score.total}`
                      : ""}
                  </div>
                </button>

                {/* ลบใบสอบ — กู้คืนไม่ได้ จึงต้องกดยืนยันอีกจังหวะ */}
                {confirming ? (
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(null)}
                      className="px-3 text-xs font-bold text-txt-soft font-[inherit] cursor-pointer"
                    >
                      ไม่ลบ
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(a.id)}
                      disabled={deleting}
                      className="px-3 bg-red text-white text-xs font-bold font-[inherit] cursor-pointer disabled:opacity-60"
                    >
                      ยืนยันลบ
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(a.id)}
                    aria-label={`ลบใบสอบของ ${a.employeeName || "(ไม่ทราบชื่อ)"}`}
                    className="px-3 text-txt-soft hover:text-red cursor-pointer transition-colors"
                  >
                    <IconTrash size={15} strokeWidth={2.4} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
