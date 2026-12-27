// 고객에게 줄 묶음. 고객 파일은 넣지 않는다.
import { MINE, split } from "./args.ts";
import type { Order, Test } from "./order.ts";
import type { Entry } from "./zip.ts";

type Src = { src: string; files: [string, string][]; tools: string[] };
const PIP: Record<string, [pip: string, mod: string]> = { openpyxl: ["openpyxl", "openpyxl"], pypdf: ["pypdf", "pypdf"], docx: ["python-docx", "docx"], pillow: ["Pillow", "PIL"], matplotlib: ["matplotlib", "matplotlib"] };
const enc = (s: string) => new TextEncoder().encode(s), crlf = (s: string) => s.replace(/\r?\n/g, "\r\n"), txt = (s: string) => enc("\ufeff" + crlf(s));
const when = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
export const testLine = (t: Test) => t.how === "pc" ? "판매자 PC에서 고객 샘플로 실행해 확인" : `${t.total ? `고객 샘플 ${t.total}개로 ` : ""}${t.runs}번 실행, 오류 ${t.failed}번`;
const RUN = `@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 run.py
  goto end
)
where python >nul 2>nul
if not errorlevel 1 (
  python run.py
  goto end
)
echo Python is not installed. Please read the guide file (txt) in this folder.
:end
pause
`;
const exe = (pip: boolean, sample: boolean) => `@echo off
chcp 65001 >nul
cd /d "%~dp0"
py -3 -m pip install -q pyinstaller${pip ? " -r requirements.txt" : ""}
if errorlevel 1 goto fail
py -3 -m PyInstaller --noconfirm --onefile --name run --python-option "X utf8" --add-data "main.py;."${sample ? ' --add-data "sample;sample"' : ""} run.py
if errorlevel 1 goto fail
copy /y dist\\run.exe run.exe >nul
echo.
echo OK: run.exe
goto end
:fail
echo.
echo FAILED
:end
pause
`;
/** launcher는 public/kit/run.py의 글 */
export function makeKit(o: Pick<Order, "title" | "args" | "revisions"> & { test: Test }, b: Src, launcher: string): Entry[] {
  const words = split(o.args) ?? [], slot = words.filter((w) => /^sample\w*(\/|$)/.test(w)), kept = o.test.kept;
  const own = [...b.src.matchAll(/with_name\("sample"\) \/ "([^"]+)"/g)].map((m) => `sample/${m[1]}`), keep = new Set([...kept, ...own]), conf = b.files.filter(([n]) => keep.has(n));
  if (conf.length) { const said = conf.map(([, v]) => new TextDecoder().decode(Uint8Array.from(atob(v), (c) => c.charCodeAt(0)))).join("\n"); for (const f of b.files) if (!keep.has(f[0]) && said.includes(f[0].split("/").pop()!)) conf.push(f); } // 설정 파일이 가리키는 파일도 함께
  const pip = b.tools.filter((t) => PIP[t]).map((t) => PIP[t]), need = [...new Set(slot.filter((w) => !kept.includes(w)))], folder = need.some((w) => w.includes("*") || !/\.\w+$/.test(w)), files = need.filter((w) => !w.includes("*") && /\.\w+$/.test(w)).map((w) => w.split("/").pop()!);
  const json = JSON.stringify({ title: o.title, args: words, kept: kept.filter((w) => !w.includes("*")), need: pip.map((p) => p[1]) }).replace(/[\u007f-\uffff']/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  const put = !need.length ? "이 작업은 넣을 파일이 없습니다. 2번으로 가세요." : folder ? "처리할 파일을 모두 '넣을파일' 폴더에 넣습니다." : files.length === 1 ? `처리할 .${files[0].split(".").pop()} 파일을 '넣을파일' 폴더에 넣습니다. 여러 개를 넣으면 하나씩 차례로 처리합니다.` : `아래 ${files.length}개를 이 이름으로 바꿔 '넣을파일' 폴더에 넣습니다.\n${files.map((f) => `   - ${f}`).join("\n")}`;
  const guide = `${o.title} 사용법

[처음 한 번]
파이썬이 필요합니다. https://www.python.org/downloads/ 에서 받아 설치해 주세요.
설치 첫 화면에서 'Add python.exe to PATH'를 꼭 체크합니다.
(이 폴더에 run.exe가 있으면 파이썬 없이 run.exe를 두 번 누르면 됩니다.)

[쓰는 방법]
1. ${put}
2. '실행.bat'을 두 번 누릅니다.
   맥에서는 터미널에서 이 폴더로 이동해 python3 run.py 를 실행합니다.
3. '결과' 폴더에 날짜와 시간 이름으로 결과가 생깁니다.

원본 파일은 바뀌지 않습니다. 화면에 나온 글은 결과 폴더의 '실행기록.txt'에 남습니다.
${pip.length ? "처음 실행할 때 필요한 도구를 인터넷에서 받습니다.\n" : ""}
[안 될 때]
- 창이 바로 닫히거나 Python is not installed 가 나오면 파이썬 설치를 확인해 주세요.
- 오류가 나오면 '실행기록.txt'를 마켓 메시지로 보내 주세요. 개인정보는 지우고 보내 주세요.
`;
  const result = `${o.title} 테스트 결과\n\n확인한 날: ${when(o.test.at)}\n결과: ${testLine(o.test)}\n실행 옵션: ${o.args.replace(/sample\w*(?=\/|\s|'|$)/g, MINE) || "(없음)"}\n\n실제 파일의 모양이 샘플과 다르면 결과가 다를 수 있습니다.\n`;
  return [["실행.bat", enc(crlf(RUN))], ["사용법.txt", txt(guide)], ["테스트 결과.txt", txt(result)], ["main.py", enc(b.src)], ["run.py", enc(launcher.replace("__CONF__", () => json))],
    ...(pip.length ? [["requirements.txt", enc(pip.map((p) => p[0]).join("\n") + "\n")] as Entry] : []), ...(need.length ? [["넣을파일/", new Uint8Array()] as Entry] : []),
    ...conf.map(([n, v]) => [n, Uint8Array.from(atob(v), (c) => c.charCodeAt(0))] as Entry), ["실행파일 만들기.bat", enc(crlf(exe(pip.length > 0, conf.length > 0)))]];
}
