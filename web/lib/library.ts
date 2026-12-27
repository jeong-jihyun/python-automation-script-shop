import index from "@/public/lib/index.json";
import type { Script } from "./args";

export const SCRIPTS: Script[] = index;
export const scriptOf = (n: string | null) => SCRIPTS.find((s) => s.n === n);
/** 코드, 샘플 파일(base64), 실제로 돌아가는 실행 예시, 옵션 설명, 필요한 도구 */
export type Body = { n: string; src: string; files: [string, string][]; examples: string[]; options: [string, string, boolean][]; tools: string[] };
const bytesOf = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
/** 스크립트와 샘플을 실행기에 넣을 모양으로 */
export const baseFiles = (b: Body): [string, Uint8Array<ArrayBuffer>][] => [["main.py", new TextEncoder().encode(b.src)], ...b.files.map(([k, v]) => [k, bytesOf(v)] as [string, Uint8Array<ArrayBuffer>])];
const got = new Map<string, Promise<Body>>();
export function getBody(n: string): Promise<Body> {
  const old = got.get(n); if (old) return old;
  const p = fetch(`/lib/${n}.json?v=${scriptOf(n)?.v ?? ""}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Body>; });
  got.set(n, p); p.catch(() => got.delete(n)); return p;
}
