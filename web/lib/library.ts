import index from "@/public/lib/index.json";
import type { Script } from "./args";

export const SCRIPTS: Script[] = index;
export const scriptOf = (n: string | null) => SCRIPTS.find((s) => s.n === n);
/** 코드, 샘플 파일(base64), 실제로 돌아가는 실행 예시, 옵션 설명, 필요한 도구 */
export type Body = { n: string; src: string; files: [string, string][]; examples: string[]; options: [string, string, boolean][]; tools: string[] };
const got = new Map<string, Promise<Body>>();
export function getBody(n: string): Promise<Body> {
  const old = got.get(n); if (old) return old;
  const p = fetch(`/lib/${n}.json?v=${scriptOf(n)?.v ?? ""}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Body>; });
  got.set(n, p); p.catch(() => got.delete(n)); return p;
}
