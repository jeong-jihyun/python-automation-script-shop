// 화면과 따로 도는 파이썬 실행기. 고객 파일은 이 안에서만 열고 밖으로 보내지 않는다.
const CORE = "/py/core-0.29.5/", EXTRA = "/py/extra/", CDN = "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/"; // CDN 파일은 core의 목록에 적힌 sha256과 맞을 때만 쓴다
const WHEELS = { openpyxl: ["et_xmlfile-2.0.0-py3-none-any.whl", "openpyxl-3.1.5-py2.py3-none-any.whl"], pypdf: ["pypdf-7.4.2-py3-none-any.whl"], docx: ["python_docx-1.2.0-py3-none-any.whl"] };
const NAME = { openpyxl: "엑셀", pypdf: "PDF", docx: "워드", pillow: "이미지", matplotlib: "차트", sqlite3: "데이터베이스" };
const FONT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc";
const PY = `
import contextlib, csv, importlib, io, json, os, runpy, shlex, shutil, site, sys, time, traceback
def ready(d):
    os.chdir('/'); shutil.rmtree('/w', ignore_errors=True); os.makedirs(d)
def snap(d):
    r = {}
    for a, _, fs in os.walk(d):
        for f in fs:
            p = os.path.join(a, f)
            if '__pycache__' not in p:
                s = os.stat(p); r[os.path.relpath(p, d)] = (s.st_size, s.st_mtime_ns)
    return r
def peek(p):
    e = p.rsplit('.', 1)[-1].lower()
    try:
        if e == 'xlsx':
            import openpyxl
            w = openpyxl.load_workbook(p, read_only=True); s = w.worksheets[0]
            r = [['' if c is None else str(c)[:200] for c in x[:12]] for x in s.iter_rows(max_row=15, values_only=True)]; w.close(); return {'rows': r}
        if e in ('png', 'jpg', 'jpeg', 'webp', 'gif'): return {'image': e.replace('jpg', 'jpeg')}
        if e in ('pdf', 'docx', 'zip', 'gz', 'db', 'xls', 'bmp', 'tif', 'tiff'): return {}
        with open(p, 'rb') as f: b = f.read(60000)
        for enc in ('utf-8-sig', 'cp949'):
            try: t = b.decode(enc); break
            except UnicodeDecodeError as x:
                if len(b) == 60000 and x.start > 59990: t = b[:x.start].decode(enc); break
        else: return {}
        if e == 'csv': return {'rows': [[c[:200] for c in x[:12]] for x in list(csv.reader(io.StringIO(t)))[:15]]}
        return {'text': t[:4000]}
    except Exception: return {}
class Out(io.StringIO):
    # 끝없이 쏟아내는 출력으로 메모리가 차지 않게 30만 자까지만 담는다
    n = 0
    encoding = 'utf-8'
    def write(self, s):
        if self.n < 300000: super().write(s[:300000 - self.n])
        self.n += len(s); return len(s)
    def reconfigure(self, **k): pass
def run(d, cmd):
    os.chdir(d); importlib.invalidate_caches(); old = snap(d); o = Out(); code = 0; crash = False
    env = dict(os.environ); si = sys.stdin; sys.stdin = io.StringIO(''); sys.path.insert(0, d); t = time.time()
    with contextlib.redirect_stdout(o), contextlib.redirect_stderr(o):
        try: sys.argv = ['main.py', *shlex.split(cmd)]; runpy.run_path('main.py', run_name='__main__')
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
            if isinstance(e.code, str): print(e.code)
        except BaseException: traceback.print_exc(); code = 1; crash = True
    sec = time.time() - t; os.chdir(d); sys.path.remove(d); sys.stdin = si; os.environ.clear(); os.environ.update(env)
    new = snap(d); names = [k for k, v in sorted(new.items()) if old.get(k) != v]
    return json.dumps({'code': code, 'crash': crash, 'out': o.getvalue(), 'cut': o.n > 300000, 'sec': sec, 'more': max(0, len(names) - 1000), 'files': [{'name': k, 'size': new[k][0], **(peek(os.path.join(d, k)) if i < 50 else {})} for i, k in enumerate(names[:1000])]})
`;
let py, boot, going = false; const have = new Set(), say = (text) => postMessage({ say: text });
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u.split("/").pop()} (${r.status})`); return new Uint8Array(await r.arrayBuffer()); };
async function start() {
  say("파이썬을 준비하고 있어요. 처음 한 번만 걸려요");
  importScripts(CORE + "pyodide.js");
  py = await loadPyodide({ indexURL: CORE, packageBaseUrl: CDN, env: { HOME: "/home/pyodide", TZ: "Asia/Seoul", MPLBACKEND: "Agg" }, stdout() {}, stderr() {} });
  py.runPython(PY);
}
async function add(names) { // 받지 못한 도구가 있으면 조용히 넘어가지 않고 알린다
  await py.loadPackage(names, { messageCallback() {}, errorCallback() {} });
  const ok = Object.keys(py.loadedPackages).map((n) => n.toLowerCase().replace(/_/g, "-")); // Pillow처럼 대문자로 적힌 이름이 있다
  for (const n of names) if (!ok.includes(n)) throw new Error(n);
}
async function need(tools) {
  for (const k of tools) {
    if (have.has(k)) continue; say(`${NAME[k]} 도구를 받고 있어요. 처음 한 번만 걸려요`);
    if (k === "docx") await add(["lxml", "typing-extensions"]); if (!WHEELS[k]) await add([k]);
    const lib = py.runPython("site.getsitepackages()[0]");
    for (const w of WHEELS[k] ?? []) py.unpackArchive(await get(EXTRA + w), "whl", { extractDir: lib });
    if (k === "pillow" || k === "matplotlib") { py.FS.mkdirTree(FONT.replace(/\/[^/]+$/, "")); py.FS.writeFile(FONT, await get(EXTRA + "ko-2350.otf")); if (k === "matplotlib") py.runPython(`from matplotlib import font_manager as _f; _f.fontManager.addfont('${FONT}')`); }
    py.runPython("importlib.invalidate_caches()"); have.add(k);
  }
}
onmessage = async ({ data }) => {
  try {
    await (boot ??= start()); await need(data.tools); say("실행하고 있어요"); going = true;
    const d = "/w/run"; py.globals.get("ready")(d);
    for (const [name, bytes, ms] of data.files) { const p = `${d}/${name}`; py.FS.mkdirTree(p.replace(/\/[^/]+$/, "")); py.FS.writeFile(p, bytes); if (ms) py.FS.utime(p, ms, ms); }
    const r = JSON.parse(py.globals.get("run")(d, data.cmd)); let left = 200e6;
    for (const f of r.files) if (f.size <= left) { f.bytes = py.FS.readFile(`${d}/${f.name}`); left -= f.size; }
    going = false; postMessage({ done: r }, r.files.filter((f) => f.bytes).map((f) => f.bytes.buffer));
  } catch (e) { boot = py ? boot : undefined; postMessage({ fail: String(e?.message ?? e).slice(0, 300), going }); }
};
