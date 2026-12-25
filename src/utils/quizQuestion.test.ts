import { describe, expect, it } from "vitest";
import type { QuizQuestion } from "../content/quiz/basicExam";
import { isAnswered } from "./quizAttempt";
import {
  choiceAnswerText,
  composeFieldsAnswer,
  fieldAnswerKey,
  nextFieldId,
  normalizeQuestion,
  normalizeQuestions,
  questionKind,
  questionProblems,
  questionPromptText,
  selectedChoiceIndex,
  setQuestionKind,
  withChoiceAnswer,
  withFieldAnswer,
} from "./quizQuestion";
import { duplicateAsDraft, validateQuizSet } from "./quizSetEdit";

const choiceQ: QuizQuestion = {
  id: "m5",
  text: "ราคาเท่าไร",
  kind: "choice",
  choices: ["1,000", "2,000", "3,000", "4,000"],
};
const fieldsQ: QuizQuestion = {
  id: "m1",
  text: "เขียนน้ำหนัก",
  fields: [
    { id: "f1", label: "1 กรัม" },
    { id: "f2", label: "1/2 สลึง" },
  ],
};

describe("ข้อเก่า (ไม่มี kind) — migrate-on-read", () => {
  it("อ่านเป็นพิมพ์ตอบช่องเดียว ไม่เติม key undefined", () => {
    const q = normalizeQuestion({ id: "m1", text: "x" });
    expect(q).toEqual({ id: "m1", text: "x" });
    expect(q && questionKind(q)).toBe("text");
    expect(q && questionPromptText(q)).toBe("x");
  });

  it("ไม่มี id = ทิ้ง", () => {
    expect(
      normalizeQuestions([{ text: "x" }, { id: "g1", text: "y" }]),
    ).toEqual([{ id: "g1", text: "y" }]);
  });

  it("ข้อพิมพ์ตอบที่มี choices ค้าง (เคยสลับไปมา) → ตัดทิ้งตอนบันทึก", () => {
    const q = normalizeQuestion({ id: "m1", text: "x", choices: ["a"] });
    expect(q).toEqual({ id: "m1", text: "x" });
  });

  it("fields ว่าง = ไม่มี key fields", () => {
    expect(normalizeQuestion({ id: "m1", text: "x", fields: [] })).toEqual({
      id: "m1",
      text: "x",
    });
  });
});

describe("เลือกตอบ 1 2 3 4 …", () => {
  it("เลือกแล้วเก็บข้อความที่อ่านได้ที่ answers[q.id] + เลขตัวเลือกแยก", () => {
    const a = withChoiceAnswer({}, choiceQ, 1);
    expect(a.m5).toBe("2. 2,000");
    expect(selectedChoiceIndex(choiceQ, a)).toBe(1);
    expect(isAnswered(a, "m5")).toBe(true);
  });

  it("ยังไม่เลือก = -1 · เลขเกินจำนวนตัวเลือก = -1", () => {
    expect(selectedChoiceIndex(choiceQ, {})).toBe(-1);
    expect(
      selectedChoiceIndex(choiceQ, { [fieldAnswerKey("m5", "choice")]: "9" }),
    ).toBe(-1);
  });

  it("เปลี่ยนตัวเลือก = ทับของเดิม", () => {
    const a = withChoiceAnswer(withChoiceAnswer({}, choiceQ, 0), choiceQ, 3);
    expect(a.m5).toBe("4. 4,000");
    expect(selectedChoiceIndex(choiceQ, a)).toBe(3);
  });

  it("ส่งให้ AI พร้อมตัวเลือกทั้งหมด", () => {
    const t = questionPromptText(choiceQ);
    expect(t).toContain("1. 1,000");
    expect(t).toContain("4. 4,000");
  });

  it("สลับเป็นเลือกตอบได้ 4 ช่องว่าง · สลับกลับคงโจทย์", () => {
    const c = setQuestionKind({ id: "m2", text: "t" }, "choice");
    expect(c.choices).toEqual(["", "", "", ""]);
    expect(setQuestionKind(c, "text")).toEqual({ id: "m2", text: "t" });
  });

  it("choiceAnswerText ตัวเลือกว่าง = เลขอย่างเดียว", () => {
    expect(choiceAnswerText({ ...choiceQ, choices: ["", "x"] }, 0)).toBe("1");
  });

  it("ไม่มีเพดานจำนวนตัวเลือก — ตัวที่ 7 ขึ้นไปไม่ถูกตัดทิ้ง", () => {
    const many = Array.from({ length: 12 }, (_, i) => `c${i + 1}`);
    const q = normalizeQuestion({
      id: "m9",
      text: "x",
      kind: "choice",
      choices: many,
    });
    expect(q?.choices).toHaveLength(12);
    expect(choiceAnswerText({ ...choiceQ, choices: many }, 11)).toBe("12. c12");
    expect(
      selectedChoiceIndex(
        { ...choiceQ, choices: many },
        withChoiceAnswer({}, { ...choiceQ, choices: many }, 9),
      ),
    ).toBe(9);
  });
});

describe("พิมพ์ตอบหลายช่อง", () => {
  it("ประกอบ answers[q.id] เป็นบรรทัดละช่อง", () => {
    let a = withFieldAnswer({}, fieldsQ, "f1", "0.0656 บาท");
    a = withFieldAnswer(a, fieldsQ, "f2", "1.9 กรัม");
    expect(a.m1).toBe("1 กรัม: 0.0656 บาท\n1/2 สลึง: 1.9 กรัม");
    expect(a[fieldAnswerKey("m1", "f2")]).toBe("1.9 กรัม");
  });

  it("ตอบบางช่อง = นับว่าตอบแล้ว · ลบจนว่างทุกช่อง = ยังไม่ตอบ", () => {
    let a = withFieldAnswer({}, fieldsQ, "f2", "x");
    expect(a.m1).toBe("1 กรัม: \n1/2 สลึง: x");
    a = withFieldAnswer(a, fieldsQ, "f2", "  ");
    expect(a.m1).toBe("");
    expect(isAnswered(a, "m1")).toBe(false);
    expect(composeFieldsAnswer(fieldsQ, a)).toBe("");
  });

  it("nextFieldId ไล่จากเลขสูงสุด ไม่ใช่จำนวนช่อง (ลบช่องกลางแล้วไม่ชน)", () => {
    expect(nextFieldId([])).toBe("f1");
    expect(
      nextFieldId([
        { id: "f1", label: "" },
        { id: "f3", label: "" },
      ]),
    ).toBe("f4");
  });

  it("ส่งให้ AI พร้อมป้ายช่อง", () => {
    expect(questionPromptText(fieldsQ)).toContain("1 กรัม / 1/2 สลึง");
  });
});

describe("validate ก่อนเผยแพร่", () => {
  it("ตัวเลือกว่าง / น้อยกว่า 2 / ป้ายช่องว่าง / id ช่องซ้ำ", () => {
    expect(questionProblems({ ...choiceQ, choices: ["a", ""] })).toHaveLength(
      1,
    );
    expect(questionProblems({ ...choiceQ, choices: ["a"] })).toHaveLength(1);
    expect(
      questionProblems({ ...fieldsQ, fields: [{ id: "f1", label: " " }] }),
    ).toHaveLength(1);
    expect(
      questionProblems({
        ...fieldsQ,
        fields: [
          { id: "f1", label: "a" },
          { id: "f1", label: "b" },
        ],
      }),
    ).toHaveLength(1);
    expect(questionProblems(choiceQ)).toEqual([]);
    expect(questionProblems(fieldsQ)).toEqual([]);
  });

  it("validateQuizSet รวมปัญหาของรูปแบบข้อด้วย", () => {
    const problems = validateQuizSet({
      title: "t",
      durationMinutes: 10,
      passPercent: 80,
      main: [{ ...choiceQ, choices: ["a", ""] }],
      general: [],
    });
    expect(problems.map((p) => p.field)).toEqual(["m5"]);
  });

  it("ทำสำเนาแล้วแก้ตัวเลือกชุดใหม่ ไม่กระทบชุดต้นทาง", () => {
    const src = {
      id: "a",
      title: "A",
      durationMinutes: 10,
      passPercent: 80,
      rules: [],
      main: [choiceQ, fieldsQ],
      general: [],
    };
    const copy = duplicateAsDraft(src, "b", "B");
    copy.main[0].choices?.splice(0, 1, "แก้แล้ว");
    copy.main[1].fields?.splice(0, 1);
    expect(choiceQ.choices?.[0]).toBe("1,000");
    expect(fieldsQ.fields).toHaveLength(2);
  });
});
