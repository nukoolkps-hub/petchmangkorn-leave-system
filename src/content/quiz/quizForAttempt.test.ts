import { describe, expect, it } from "vitest";
import { parseQuizSnapshot } from "../../utils/quizSetEdit";
import type { QuizSet } from "./basicExam";
import { quizForAttempt } from "./index";

const edited: QuizSet = {
  id: "set-a",
  title: "ชุด A (แก้แล้ว)",
  durationMinutes: 60,
  passPercent: 70,
  rules: [],
  main: [
    { id: "m1", text: "โจทย์ใหม่" },
    { id: "m2", text: "ข้อที่เพิ่มทีหลัง" },
  ],
  general: [],
};

describe("quizForAttempt — ใบเก่าต้องเห็นโจทย์ตอนที่ตัวเองสอบ", () => {
  it("มีโจทย์ที่ตรึงไว้ = ใช้ของใบ ไม่ใช่ชุดที่แก้ทีหลัง", () => {
    const frozen = parseQuizSnapshot("set-a", {
      title: "ชุด A",
      durationMinutes: 100,
      passPercent: 80,
      rules: ["x"],
      main: [{ id: "m1", text: "โจทย์เดิม" }],
      general: [],
    });
    const quiz = quizForAttempt(
      { quizId: "set-a", quizSnapshot: frozen },
      { "set-a": edited },
      "set-a",
    );
    expect(quiz.id).toBe("set-a");
    expect(quiz.main).toEqual([{ id: "m1", text: "โจทย์เดิม" }]);
    expect(quiz.passPercent).toBe(80);
  });

  it("ไม่มีโจทย์ที่ตรึงไว้ = อ่านจากทะเบียนชุดตามเดิม", () => {
    const quiz = quizForAttempt(
      { quizId: "set-a", quizSnapshot: null },
      { "set-a": edited },
      "set-a",
    );
    expect(quiz.main).toHaveLength(2);
  });
});

describe("parseQuizSnapshot", () => {
  it("ไม่มี/เสีย/ไม่มีข้อหลัก = null", () => {
    expect(parseQuizSnapshot("a", undefined)).toBeNull();
    expect(parseQuizSnapshot("a", [])).toBeNull();
    expect(parseQuizSnapshot("a", { main: [] })).toBeNull();
  });

  it("คงรูปแบบข้อเลือกตอบ / ช่องตอบย่อย", () => {
    const q = parseQuizSnapshot("a", {
      title: "t",
      durationMinutes: 10,
      passPercent: 80,
      main: [
        { id: "m1", text: "x", kind: "choice", choices: ["1", "2"] },
        { id: "m2", text: "y", fields: [{ id: "f1", label: "1 กรัม" }] },
      ],
    });
    expect(q?.main[0].choices).toEqual(["1", "2"]);
    expect(q?.main[1].fields).toEqual([{ id: "f1", label: "1 กรัม" }]);
    expect(q?.general).toEqual([]);
  });
});
