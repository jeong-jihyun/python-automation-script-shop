"""auto-pytion-script 저장소의 스크립트를 앱에서 쓰는 자료(public/lib)로 묶는다.

사용: python3 scripts/build_library.py <auto-pytion-script 폴더>
필요: pip install openpyxl Pillow python-docx pypdf matplotlib   (실행 예시가 되는지 직접 돌려 보고 고른다)
"""
import base64, contextlib, hashlib, io, json, pathlib, re, runpy, shlex, shutil, subprocess, sys, tempfile

REPO, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent.parent / "public/lib"
PC = {"020": "인터넷 주소에 직접 접속합니다", "115": "내 PC의 디스크 용량을 읽습니다", "122": "인터넷 주소에 직접 접속합니다",
      "152": "내 PC에서 도는 프로그램을 확인합니다", "157": "서버 포트에 직접 접속합니다", "162": "다른 프로그램을 실행합니다"}
TOOLS = [("openpyxl", "openpyxl"), ("pypdf", "pypdf"), ("docx", "docx"), ("pillow", "PIL"), ("matplotlib", "matplotlib"), ("sqlite3", "sqlite3")]


def options(folder):
    """argparse가 가진 설명을 그대로 꺼낸다(스크립트 본문은 실행하지 않는다)."""
    import argparse
    found, old, here = [], argparse.ArgumentParser.parse_args, sys.path[:]

    class Stop(Exception): pass

    def walk(p, head=""):
        for a in p._actions:
            if isinstance(a, argparse._HelpAction): continue
            if isinstance(a, argparse._SubParsersAction):
                for k, sub in a.choices.items(): walk(sub, (head + " " + k).strip())
                continue
            text = (a.help or "").replace("%(default)s", str(a.default)).replace("%%", "%")
            if a.choices: text += f" ({', '.join(map(str, a.choices))} 중 하나)"
            name = ", ".join(a.option_strings) or a.metavar or a.dest
            found.append([(head + " " + str(name)).strip(), text.strip(), bool(a.required)])

    def grab(self, *a, **k): walk(self); raise Stop
    argparse.ArgumentParser.parse_args = grab
    sys.path.insert(0, str(folder)); sys.argv = ["main.py"]
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()): runpy.run_path(str(folder / "main.py"), run_name="__main__")
    except Stop: pass
    finally: argparse.ArgumentParser.parse_args = old; sys.path[:] = here
    return found


def examples(folder, readme):
    """README의 실행 예시 중 샘플로 실제로 돌아가는 것만 남긴다."""
    good = []
    for block in re.findall(r"```(?:bash|sh|shell)?\n(.*?)```", readme, re.S):
        for line in block.replace("\\\n", " ").splitlines():
            try: a = shlex.split(line.strip(), comments=True)
            except ValueError: continue
            if len(a) < 2 or a[0] not in ("python3", "python") or a[1] != "main.py" or {"|", ">", "&&", ";", "<"} & set(a): continue
            cmd = shlex.join(a[2:])
            if cmd in good: continue
            with tempfile.TemporaryDirectory() as t:  # 앱처럼 매번 새 폴더에서. 앞 예시의 결과가 있어야 되는 예시는 뺀다
                work = pathlib.Path(t) / folder.name; shutil.copytree(folder, work, ignore=shutil.ignore_patterns("README.md", "requirements.txt", "__pycache__"))
                try: r = subprocess.run([sys.executable, "main.py", *a[2:]], cwd=work, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, timeout=40)
                except subprocess.TimeoutExpired: continue
            out = r.stdout.decode("utf-8", "replace")
            if "Traceback" in out or r.returncode == 2 or (r.returncode and "No such file" in out): continue
            good.append(cmd)
    return good


shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir(parents=True)
index = []
for m in re.finditer(r"^\| (\d{3}) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \| \[폴더\]\(scripts/(.+?)\)", (REPO / "README.md").read_text("utf-8"), re.M):
    n, title, desc, level, _, name = m.groups(); folder = REPO / "scripts" / name
    src, readme = (folder / "main.py").read_text("utf-8"), (folder / "README.md").read_text("utf-8")
    files = [[str(f.relative_to(folder)), base64.b64encode(f.read_bytes()).decode()] for f in sorted(folder.rglob("*"))
             if f.is_file() and "__pycache__" not in f.parts and f.name not in ("main.py", "README.md", "requirements.txt")]
    body = json.dumps({"n": n, "src": src, "files": files, "examples": [] if n in PC else examples(folder, readme), "options": options(folder),
                       "tools": [k for k, q in TOOLS if re.search(rf"^\s*(?:from|import) {q}\b", src, re.M)]}, ensure_ascii=False, separators=(",", ":"))
    (OUT / f"{n}.json").write_text(body, "utf-8")
    index.append({"n": n, "title": title, "desc": desc, "level": level, "pc": PC.get(n, ""), "v": hashlib.sha1(body.encode()).hexdigest()[:8]})
(OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), "utf-8")
empty = [x["n"] for x in index if not x["pc"] and not json.loads((OUT / f"{x['n']}.json").read_text("utf-8"))["examples"]]
print(f"{len(index)}개, 실행 예시가 없는 것: {empty or '없음'}")
