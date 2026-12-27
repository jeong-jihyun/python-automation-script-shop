import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { byRun, findScripts, join, newest, planTest, skipped, split, unique, withMine } from "../lib/args.ts";
const lib = JSON.parse(fs.readFileSync("public/lib/index.json", "utf8"));

test("나누고 다시 합친다", () => {
  assert.deepEqual(split(`a.csv -o 'b c.csv' --x "d\\"e" f\\ g ''`), ["a.csv", "-o", "b c.csv", "--x", 'd"e', "f g", ""]);
  assert.equal(split("a 'b"), null); assert.deepEqual(split("   "), []);
  for (const w of [["it's", "", "한글 이름.xlsx", "*.csv", "$HOME"]]) assert.deepEqual(split(join(w)), w);
});
test("sample 자리를 내 파일로 바꾼다", () => {
  assert.deepEqual(withMine("sample -o output/merged.csv", ["1월.csv"]), { cmd: "내파일 -o output/merged.csv", kept: [] });
  assert.deepEqual(withMine("sample/a.csv sample/b.CSV --map sample/m.json", ["내 표.csv", "둘.csv"]), { cmd: "'내파일/내 표.csv' 내파일/둘.csv --map sample/m.json", kept: ["sample/m.json"] });
  assert.equal(withMine("sample/a.csv --again sample/a.csv", ["x.csv"]).cmd, "내파일/x.csv --again 내파일/x.csv");
  assert.equal(withMine("'sample/r/*.json'", ["x.json"]).cmd, "'내파일/*.json'"); assert.equal(withMine("sample_mac_files", ["x"]).cmd, "내파일");
  assert.equal(withMine("sample/a.csv", []).cmd, "sample/a.csv"); assert.equal(withMine("samples.txt output/sample.csv", ["x.txt"]).cmd, "samples.txt output/sample.csv");
});
test("같은 이름은 번호를 붙인다", () => assert.deepEqual(unique(["a.csv", "a.csv", "b/../c.csv", ".env", ".env"]), ["a.csv", "a (2).csv", "b_.._c.csv", ".env", ".env (2)"]));
test("스크립트 찾기", () => {
  assert.equal(lib.length, 190); assert.equal(findScripts(lib, "", "PC 전용").length, 6); assert.equal(["초급", "중급", "PC 전용"].reduce((a, k) => a + findScripts(lib, "", k as "초급").length, 0), 190);
  for (const q of ["엑셀 합치기", "CSV 병합", "사진 이름 바꾸기", "PDF 나누기", "중복 지우기", "엑셀 합치기".normalize("NFD")]) assert.ok(findScripts(lib, q, "전체").length > 0, q);
  assert.equal(findScripts(lib, "001", "전체")[0].n, "001"); assert.equal(findScripts(lib, "없는낱말", "전체").length, 0);
});
test("최근 실행 순", () => {
  const r = (ran_at: string, result: "ok" | "error" = "ok") => ({ ran_at, result }), a = { "005": r("2026-12-27T03:00:00.000Z"), "003": r("2026-12-27T01:00:00+00:00") }, b = { "003": r("2026-12-27T04:00:00.000Z", "error"), "005": r("2026-12-26T00:00:00Z") };
  const m = newest(a, b); assert.equal(m["003"].result, "error"); assert.equal(m["005"], a["005"]);
  assert.deepEqual(byRun(lib, m).slice(0, 4).map((s: { n: string }) => s.n), ["003", "005", "001", "002"]); assert.equal(lib[0].n, "001");
});
test("고객 샘플 시험 계획", () => {
  const p = (c: string, n: string[], f = {}) => { const x = planTest(c, n, f)!; return [x.each, x.runs.map((r) => r.cmd), x.kept, x.unused]; };
  assert.deepEqual(p("sample -o out/a.csv", ["1.csv", "2.csv"]), [false, ["내파일 -o out/a.csv"], [], []]);
  assert.deepEqual(p("sample/a.csv --rules sample/r.json", ["b.csv", "a.csv", "x.txt"]), [true, ["내파일/a.csv --rules sample/r.json", "내파일/b.csv --rules sample/r.json"], ["sample/r.json"], ["x.txt"]]);
  assert.deepEqual(planTest("sample/a.csv", ["b.csv", "a.csv", "x.txt"])!.runs[1].names, ["b.csv", "x.txt"]);
  assert.deepEqual(p("sample/bank.csv sample/book.csv", ["가장부.csv", "bank.csv"]), [false, ["내파일/bank.csv 내파일/가장부.csv"], [], []]);
  assert.deepEqual(p("sample/bank.csv sample/book.csv", ["1.csv", "2.csv"], { "sample/bank.csv": "2.csv" }), [false, ["내파일/2.csv 내파일/1.csv"], [], []]);
  assert.deepEqual(p("sample/a.csv", ["x.pdf"]), [false, [], ["sample/a.csv"], ["x.pdf"]]); assert.deepEqual(p("--year 2027", []), [false, ["--year 2027"], [], []]);
  assert.equal(planTest("'a", []), null); assert.equal(planTest("sample", [])!.runs.length, 0);
});
test("건너뛴 것 찾기", () => {
  assert.equal(skipped("완료\n[건너뜀] a.csv: 헤더가 달라요"), "[건너뜀] a.csv: 헤더가 달라요"); assert.equal(skipped("변환 대상 3개, 건너뜀 0개, 실패 0개"), ""); assert.equal(skipped("변환 대상 3개, 건너뜀 10개"), "변환 대상 3개, 건너뜀 10개"); assert.equal(skipped("끝"), "");
});
