// 압축 없이 묶기만 하는 zip. 이름은 UTF-8로 적어 윈도우와 맥에서 한글 이름이 그대로 풀린다. '/'로 끝나는 이름은 빈 폴더.
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export type Entry = [name: string, bytes: Uint8Array<ArrayBuffer>];
export function zip(entries: Entry[], now = new Date()): Blob {
  const parts: Uint8Array<ArrayBuffer>[] = [], list: Uint8Array<ArrayBuffer>[] = []; let at = 0, dir = 0;
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  for (const [name, b] of entries) {
    const n = new TextEncoder().encode(name.normalize("NFC")), sum = crc(b);
    const head = (size: number, sig: number, off: number) => { const h = new Uint8Array(size + n.length), v = new DataView(h.buffer); v.setUint32(0, sig, true); [20, 0x800, 0, time, date].forEach((x, i) => v.setUint16(off + i * 2, x, true)); v.setUint32(off + 10, sum, true); v.setUint32(off + 14, b.length, true); v.setUint32(off + 18, b.length, true); v.setUint16(off + 22, n.length, true); h.set(n, size); return [h, v] as const; };
    const [local] = head(30, 0x04034b50, 4), [c, v] = head(46, 0x02014b50, 6);
    v.setUint16(4, 20, true); if (name.endsWith("/")) v.setUint32(38, 0x10, true); v.setUint32(42, at, true);
    parts.push(local, b); list.push(c); at += local.length + b.length; dir += c.length;
  }
  const end = new Uint8Array(22), v = new DataView(end.buffer); v.setUint32(0, 0x06054b50, true); v.setUint16(8, entries.length, true); v.setUint16(10, entries.length, true); v.setUint32(12, dir, true); v.setUint32(16, at, true);
  return new Blob([...parts, ...list, end], { type: "application/zip" });
}
export const fileName = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "").slice(0, 60) || "자동손";
export function saveFile(name: string, blob: Blob) {
  const a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
