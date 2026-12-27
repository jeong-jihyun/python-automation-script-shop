// 브라우저용 파이썬(Pyodide)을 npm에서 받은 그대로 앱에 넣는다. 파일이 커서 저장소에는 올리지 않는다.
import fs from "node:fs";
const from = "node_modules/pyodide", { version } = JSON.parse(fs.readFileSync(`${from}/package.json`, "utf8")), to = `public/py/core-${version}`;
if (!fs.readFileSync("public/py/worker.js", "utf8").includes(`core-${version}/`)) throw new Error(`public/py/worker.js의 버전을 ${version}(으)로 맞춰 주세요`);
fs.mkdirSync(to, { recursive: true });
for (const f of ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]) fs.copyFileSync(`${from}/${f}`, `${to}/${f}`);
