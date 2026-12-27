// 실행 옵션을 다루는 규칙. 화면과 떼어 두어 시험(tests/args.test.ts)으로 확인한다.
export type Script = { n: string; title: string; desc: string; level: string; pc: string; v: string };
export const KINDS = ["전체", "초급", "중급", "PC 전용"] as const;
export type Kind = (typeof KINDS)[number];
export const MINE = "내파일";

const SAME = [["합치", "병합", "모으"], ["나누", "분할", "분리"], ["바꾸", "변경", "변환"], ["지우", "제거", "삭제"], ["엑셀", "xlsx"], ["사진", "이미지"], ["글자 깨짐", "인코딩"], ["워드", "docx"]];
/** '합치기'로 찾아도 '합칩니다', '병합'이 나오게 한다. 자모로 풀어 비교하면 '합치'가 '합칩'의 앞부분이 된다. */
const forms = (w: string) => { const stem = w.length > 2 ? w.replace(/(하기|기)$/, "") : w; return [w, stem, ...SAME.filter((g) => g.some((x) => stem === x)).flat()].map((x) => x.normalize("NFD")); };
export function findScripts(l: Script[], q: string, kind: Kind) {
  const w = q.normalize("NFC").trim().toLowerCase().split(/\s+/).filter(Boolean).map(forms);
  return l.filter((s) => (kind === "전체" || (kind === "PC 전용" ? !!s.pc : !s.pc && s.level === kind)) && w.every((f) => f.some((x) => `${s.n} ${s.title} ${s.desc}`.toLowerCase().normalize("NFD").includes(x))));
}
/** 마지막 실행. ok 끝남 / check 끝났지만 확인할 것이 있음 / error 오류 */
export type Run = { result: "ok" | "check" | "error"; ran_at: string };
export type Runs = Record<string, Run>;
const ms = (r?: Run) => (r ? Date.parse(r.ran_at) || 0 : 0);
/** 같은 스크립트는 더 나중에 실행한 쪽을 남긴다 */
export const newest = (...l: Runs[]) => l.reduce<Runs>((a, m) => { for (const [n, r] of Object.entries(m)) if (!a[n] || ms(r) > ms(a[n])) a[n] = r; return a; }, {});
/** 실행한 것을 최근 순으로 먼저, 나머지는 원래 순서대로 */
export const byRun = (l: Script[], runs: Runs) => [...l].sort((a, b) => ms(runs[b.n]) - ms(runs[a.n]));
export const ranAt = (r: Run) => { const d = new Date(r.ran_at); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} 실행`; };

/** 띄어쓰기로 나누되 따옴표 안은 한 덩어리로 본다. 따옴표가 닫히지 않았으면 null. */
export function split(cmd: string): string[] | null {
  const out: string[] = []; let cur: string | null = null, q = "";
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (q) { if (c === q) q = ""; else if (c === "\\" && q === '"' && /["\\]/.test(cmd[i + 1] ?? "")) cur += cmd[++i]; else cur += c; }
    else if (c === "'" || c === '"') { q = c; cur ??= ""; }
    else if (c === "\\" && i + 1 < cmd.length) cur = (cur ?? "") + cmd[++i];
    else if (/\s/.test(c)) { if (cur !== null) out.push(cur); cur = null; }
    else cur = (cur ?? "") + c;
  }
  if (q) return null;
  if (cur !== null) out.push(cur);
  return out;
}
export const join = (w: string[]) => w.map((x) => (/^[\w@%+=:,./가-힣-]+$/.test(x) ? x : `'${x.replace(/'/g, `'"'"'`)}'`)).join(" ");
const ext = (s: string) => /\.(\w+)$/.exec(s)?.[1].toLowerCase() ?? "";
const SLOT = /^sample\w*(\/|$)/, base = (s: string) => s.split("/").pop() ?? s;
/** 짝지은 파일 이름. 이름이 같은 것끼리 먼저, 나머지는 이름 순서대로 같은 종류끼리. fix는 사람이 고른 짝. */
function pair(slots: string[], names: string[], fix: Record<string, string>) {
  const got: Record<string, string> = {}, left = [...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const take = (w: string, i: number) => { if (i >= 0 && !got[w]) got[w] = left.splice(i, 1)[0]; };
  for (const w of slots) take(w, left.indexOf(fix[w] ?? "")); for (const w of slots) take(w, left.indexOf(base(w))); for (const w of slots) take(w, left.findIndex((n) => ext(n) === ext(w)));
  return got;
}
const fill = (words: string[], got: Record<string, string>) => join(words.map((w) => !SLOT.test(w) ? w : w.includes("*") ? `${MINE}/${base(w)}` : !ext(w) ? MINE : got[w] ? `${MINE}/${got[w]}` : w));
const slotsOf = (words: string[]) => [...new Set(words)].filter((w) => SLOT.test(w) && !w.includes("*") && ext(w));
/** 옵션의 sample 자리를 내 파일로 바꾼다. kept는 맞는 종류의 파일이 없어 샘플로 남은 자리. */
export function withMine(cmd: string, names: string[]): { cmd: string; kept: string[] } {
  const words = split(cmd); if (!words || !names.length) return { cmd, kept: [] };
  const slots = slotsOf(words), got = pair(slots, names, {});
  return { cmd: fill(words, got), kept: slots.filter((w) => !got[w]) };
}
/** 고객 샘플로 어떻게 시험할지. need: 파일이 필요한가 / pairs: 두 개 이상 짝지어야 하는 자리 / runs: 실행 목록 / kept: 우리 샘플을 설정 파일로 쓰는 자리 / unused: 옵션에 바로 쓰이지 않는 파일(설정이 가리키는 파일일 수 있어 함께 넣어는 준다).
 *  고객에게 주는 public/kit/run.py의 plan과 같은 규칙이다. 한쪽을 고치면 다른 쪽도 고친다. */
export type Plan = { need: boolean; each: boolean; pairs: [slot: string, name: string][]; runs: { cmd: string; names: string[] }[]; kept: string[]; unused: string[] };
export function planTest(cmd: string, names: string[], fix: Record<string, string> = {}): Plan | null {
  const words = split(cmd); if (!words) return null;
  const folder = words.some((w) => SLOT.test(w) && (w.includes("*") || !ext(w))), slots = slotsOf(words), got = pair(slots, names, fix), used = slots.flatMap((w) => got[w] ?? []), kept = slots.filter((w) => !got[w]), pairs = slots.length > 1 ? slots.map((w) => [w, got[w] ?? ""] as [string, string]) : [];
  if (!folder && !slots.length) return { need: false, each: false, pairs, runs: [{ cmd, names }], kept, unused: [] };
  if (folder || !used.length) return { need: true, each: false, pairs, runs: folder && names.length ? [{ cmd: fill(words, got), names }] : [], kept, unused: folder ? [] : names };
  for (const w of slots) {
    const others = slots.filter((x) => x !== w && got[x]).map((x) => got[x]), same = names.filter((n) => ext(n) === ext(w) && !others.includes(n));
    if (same.length > 1 && slots.filter((x) => ext(x) === ext(w)).length === 1) { const all = [...same, ...others]; return { need: true, each: true, pairs: pairs.filter(([x]) => x !== w), runs: same.sort((a, b) => (a < b ? -1 : 1)).map((n) => ({ cmd: fill(words, { ...got, [w]: n }), names: [n, ...names.filter((x) => !same.includes(x))] })), kept, unused: names.filter((n) => !all.includes(n)) }; }
  }
  return { need: true, each: false, pairs, runs: [{ cmd: fill(words, got), names }], kept, unused: names.filter((n) => !used.includes(n)) };
}
/** 이름이 같은 파일이 있으면 (2)를 붙이고, 폴더로 읽힐 글자는 바꾼다 */
export function unique(names: string[]) {
  const seen = new Set<string>();
  return names.map((raw) => { const n = raw.replace(/[/\\\0]/g, "_"), dot = n.lastIndexOf("."), a = dot > 0 ? n.slice(0, dot) : n, b = dot > 0 ? n.slice(dot) : ""; let x = n; for (let i = 2; seen.has(x); i++) x = `${a} (${i})${b}`; seen.add(x); return x; });
}
/** 정상으로 끝났어도 "건너뜀"이라고 말한 첫 줄. 고객 파일이 조용히 빠지는 것을 놓치지 않게 한다. "건너뜀 0개"는 아니다. */
export const skipped = (out: string) => out.split("\n").find((l) => /건너(뜀|뛰|뜁)/.test(l) && !/건너(뜀|뛴[^0-9]*)\]?\s*:?\s*0(?!\d)/.test(l))?.trim().slice(0, 200) ?? "";
export const size = (n: number) => n < 1024 ? `${n}B` : n < 1048576 ? `${(n / 1024).toFixed(1)}KB` : `${(n / 1048576).toFixed(1)}MB`;
