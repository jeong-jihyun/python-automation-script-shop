import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { findScripts, join, split, unique, withMine } from "../lib/args.ts";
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
