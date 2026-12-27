"""넣을파일 폴더의 파일을 main.py로 처리해 결과 폴더에 담는다. 원본 파일은 건드리지 않는다."""
import datetime, importlib.util, json, os, pathlib, re, runpy, shutil, subprocess, sys, tempfile, traceback

CONF = json.loads(r'''__CONF__''')
FROZEN = getattr(sys, "frozen", False)
BASE = pathlib.Path(sys.executable if FROZEN else __file__).resolve().parent
CODE = pathlib.Path(getattr(sys, "_MEIPASS", BASE))
INBOX, MINE = BASE / "넣을파일", "내파일"


def _for_exe():
    import main  # 실행 파일(.exe)을 만들 때 main.py가 쓰는 도구를 함께 담게 하는 줄. 부르지 않는다


class Tee:
    encoding = "utf-8"
    def __init__(self, a, b): self.a, self.b = a, b
    def write(self, s):
        try: self.a.write(s)
        except UnicodeEncodeError: self.a.write(s.encode("ascii", "replace").decode())
        self.b.write(s); return len(s)
    def flush(self): self.a.flush(); self.b.flush()
    def isatty(self): return False
    def reconfigure(self, **k): pass


def ext(s):
    m = re.search(r"\.(\w+)$", s); return m[1].lower() if m else ""


def plan(names):
    """앱의 lib/args.ts planTest와 같은 규칙: 어떤 파일로 몇 번 실행할지 정한다"""
    words, flat = CONF["args"], sorted(n for n in names if "/" not in n)
    is_slot = lambda w: re.match(r"sample\w*(/|$)", w) and w not in CONF["kept"]
    folder = any(is_slot(w) and ("*" in w or not ext(w)) for w in words)
    slots = [w for w in dict.fromkeys(words) if is_slot(w) and "*" not in w and ext(w)]
    if not folder and not slots: return [(words, names)], []
    if not names: return [], ["파일"]
    got, left = {}, flat[:]
    for w in slots:
        n = w.rsplit("/", 1)[-1]
        if n in left: got[w] = n; left.remove(n)
    for w in slots:
        n = next((n for n in left if ext(n) == ext(w)), None)
        if w not in got and n: got[w] = n; left.remove(n)
    lack = [w for w in slots if w not in got]
    if lack: return [], sorted({"." + ext(w) for w in lack})
    def cmd(m): return [f"{MINE}/{m[w]}" if w in m else w if not is_slot(w) else f"{MINE}/{w.rsplit('/', 1)[-1]}" if "*" in w else MINE for w in words]
    if not folder:
        for w in slots:
            same = [n for n in flat if ext(n) == ext(w) and n not in [v for k, v in got.items() if k != w]]
            if len(same) > 1 and sum(ext(x) == ext(w) for x in slots) == 1:
                rest = [n for n in names if n not in same]
                return [(cmd({**got, w: n}), [n, *rest]) for n in same], []
    return [(cmd(got), names)], []


def snap(d): return {p: (p.stat().st_size, p.stat().st_mtime_ns) for p in d.rglob("*") if p.is_file()}


def one(args, names, out):
    """빈 폴더에 필요한 것만 복사해 실행하고, 새로 생기거나 바뀐 파일만 남긴다"""
    out.mkdir(parents=True)
    shutil.copy2(CODE / "main.py", out / "main.py")
    if (CODE / "sample").is_dir(): shutil.copytree(CODE / "sample", out / "sample")
    for n in names: (out / MINE / n).parent.mkdir(parents=True, exist_ok=True); shutil.copy2(INBOX / n, out / MINE / n)
    old, code, here, so, se, path = snap(out), 0, os.getcwd(), sys.stdout, sys.stderr, sys.path[:]
    with tempfile.TemporaryFile("w+", encoding="utf-8", errors="replace") as log:
        sys.stdout, sys.stderr = Tee(so, log), Tee(se or so, log); os.chdir(out); sys.path.insert(0, str(out)); sys.argv = ["main.py", *args]
        try: runpy.run_path("main.py", run_name="__main__")
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else 0 if e.code is None else 1
            if isinstance(e.code, str): print(e.code)
        except BaseException: traceback.print_exc(); code = 3
        finally: sys.stdout, sys.stderr, sys.path[:] = so, se, path; os.chdir(here)
        log.seek(0); text = log.read()
    shutil.rmtree(out / "__pycache__", ignore_errors=True)
    for p, v in old.items():
        if p.exists() and (p.stat().st_size, p.stat().st_mtime_ns) == v: p.unlink()
    for d in sorted((p for p in out.rglob("*") if p.is_dir()), reverse=True):
        if not any(d.iterdir()): d.rmdir()
    (out / "실행기록.txt").write_text(text or "(화면에 나온 글이 없습니다)", "utf-8-sig")
    return code


def main_():
    if not FROZEN and not sys.flags.utf8_mode: return subprocess.call([sys.executable, "-X", "utf8", __file__])
    for s in (sys.stdout, sys.stderr):
        if hasattr(s, "reconfigure"): s.reconfigure(errors="replace")
    print(f"[{CONF['title']}]")
    if not FROZEN and [m for m in CONF["need"] if not importlib.util.find_spec(m)]:
        print("필요한 도구를 설치합니다. 처음 한 번만 걸립니다.")
        if subprocess.call([sys.executable, "-m", "pip", "install", "-q", "-r", str(BASE / "requirements.txt")]): print("도구를 설치하지 못했습니다. 인터넷 연결을 확인하고 다시 실행해 주세요."); return 1
    INBOX.mkdir(exist_ok=True)
    names = sorted(p.relative_to(INBOX).as_posix() for p in INBOX.rglob("*") if p.is_file() and not p.name.startswith(("._", "~$")) and p.name.lower() not in ("desktop.ini", "thumbs.db", ".ds_store"))
    runs, lack = plan(names)
    if lack: print(f"'넣을파일' 폴더에 처리할 {', '.join(lack)}을 넣고 다시 실행해 주세요." if lack == ["파일"] else f"'넣을파일' 폴더에 {', '.join(lack)} 파일이 모자랍니다. 사용법.txt를 확인해 주세요."); return 1
    out = BASE / "결과" / datetime.datetime.now().strftime("%Y%m%d_%H%M%S"); bad = 0
    for i, (args, use) in enumerate(runs, 1):
        if len(runs) > 1: print(f"\n({i}/{len(runs)}) {use[0]}")
        code = one(args, use, out / use[0] if len(runs) > 1 else out)
        if code in (2, 3): bad += 1; print("  -> 오류로 멈췄습니다")
    print(f"\n끝났습니다. {f'{len(runs)}번 중 {bad}번 오류. ' if bad else ''}결과 폴더: {out}")
    if os.name == "nt" and not os.environ.get("HAND_QUIET"): os.startfile(out)
    return 1 if bad else 0


if __name__ == "__main__":
    c = main_()
    if FROZEN and os.name == "nt": input("엔터를 누르면 닫힙니다.")
    sys.exit(c)
