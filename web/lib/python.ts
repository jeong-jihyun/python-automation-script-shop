// 화면과 따로 도는 파이썬(public/py/worker.js)을 부른다. 파일은 이 기기 안에서만 오간다.
export type Made = { name: string; size: number; rows?: string[][]; text?: string; image?: string; bytes?: Uint8Array<ArrayBuffer> };
export type Result = { code: number; crash: boolean; out: string; cut: boolean; sec: number; more: number; files: Made[] };
export type Job = { tools: string[]; cmd: string; files: [name: string, bytes: Uint8Array<ArrayBuffer>, ms?: number][] };
export class Stopped extends Error {}
/** 준비는 됐는데 실행하다가 실행기까지 멈춤(메모리 부족 등) */
export class Broke extends Error {}

let worker: Worker | null = null, fail: ((e: Error) => void) | null = null;
const kill = () => { worker?.terminate(); worker = null; };
export function runPython(job: Job, say: (text: string) => void): Promise<Result> {
  stopPython();
  const w = (worker ??= new Worker("/py/worker.js"));
  return new Promise<Result>((ok, no) => {
    fail = no;
    w.onmessage = ({ data }) => { if (data.say) say(data.say); else if (data.done) { fail = null; ok(data.done); } else if (data.fail) { fail = null; kill(); no(data.going ? new Broke(data.fail) : new Error(data.fail)); } };
    w.onerror = (e) => { e.preventDefault(); fail = null; kill(); no(new Error(e.message || "worker")); };
    w.postMessage(job);
  });
}
/** 돌고 있으면 바로 끊는다. 다음 실행 때 다시 준비한다. */
export function stopPython() { if (!fail) return; const no = fail; fail = null; kill(); no(new Stopped()); }
