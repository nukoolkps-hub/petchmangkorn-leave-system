import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("re2js ถูกแทนด้วย stub", () => {
  it("แอปไม่ใช้ Firestore Pipelines (ตัวเดียวที่ต้องใช้ re2js)", () => {
    const src = join(root, "src");
    const users = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !f.includes("re2jsStub"))
      .filter((f) =>
        /firestore\/(lite\/)?pipelines/.test(
          readFileSync(join(src, f), "utf8"),
        ),
      );
    expect(users).toEqual([]);
  });

  // อัปเดต firebase แล้ว SDK ไปใช้ re2js ที่อื่น/แบบอื่น → stub จะไม่พอ
  it("SDK เรียก re2js แค่ RE2JS.compile ใน 3 คำสั่งของ Pipelines", () => {
    const dist = join(root, "node_modules/@firebase/firestore/dist");
    const code = readdirSync(dist)
      .filter((f) => f.endsWith(".esm.js"))
      .map((f) => readFileSync(join(dist, f), "utf8"))
      .join("\n");
    expect(code.match(/\bRE2JS\.\w+/g)).toEqual([
      "RE2JS.compile",
      "RE2JS.compile",
      "RE2JS.compile",
    ]);
    const imports = code.match(/import [^;]*['"]re2js['"]/g) ?? [];
    for (const i of imports)
      expect(i).toMatch(/^import (\{ RE2JS \} from )?['"]re2js['"]$/);
  });
});
