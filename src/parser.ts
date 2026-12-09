import { inflateSync } from 'fflate';
export const LIMIT = 256 * 1024 * 1024;
export function check(ok: unknown, msg: string): asserts ok { if (!ok)
    throw new Error(msg); }
export class Bin {
    v: DataView;
    constructor(public b: Uint8Array) { this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); }
    range(p: number, n: number) { check(Number.isSafeInteger(p) && Number.isSafeInteger(n) && p >= 0 && n >= 0 && p + n <= this.b.length, 'Invalid binary bounds'); }
    u16(p: number) { this.range(p, 2); return this.v.getUint16(p, true); }
    u32(p: number) { this.range(p, 4); return this.v.getUint32(p, true); }
    slice(p: number, n: number) { this.range(p, n); return this.b.subarray(p, p + n); }
}
const utf = new TextDecoder();
export function archive(b: Bin) { let e = b.b.length - 22; for (; e >= Math.max(0, b.b.length - 65557); e--)
    if (b.u32(e) === 0x06054b50 && e + 22 + b.u16(e + 20) === b.b.length)
        break; check(e >= 0 && e >= b.b.length - 65557, 'ZIP end record missing'); check(b.u16(e + 4) === 0 && b.u16(e + 6) === 0, 'Multi-disk ZIP unsupported'); let n = b.u16(e + 10), p = b.u32(e + 16), end = p + b.u32(e + 12); check(n < 30000 && end === e && b.u16(e + 8) === n, 'Unsupported ZIP directory'); const entries = new Map<string, {
    size: number;
    compressed: number;
    offset: number;
    method: number;
}>(); let total = 0; for (let i = 0; i < n; i++) {
    check(b.u32(p) === 0x02014b50, 'Invalid central directory');
    const flags = b.u16(p + 8), method = b.u16(p + 10), compressed = b.u32(p + 20), size = b.u32(p + 24), nl = b.u16(p + 28), xl = b.u16(p + 30), cl = b.u16(p + 32), off = b.u32(p + 42), name = utf.decode(b.slice(p + 46, nl));
    check(!(flags & 1) && !name.includes('\\') && !name.startsWith('/') && !name.split('/').includes('..') && !name.includes('\0') && !entries.has(name), 'Unsafe or duplicate ZIP entry');
    check(size <= 64 * 1024 * 1024 && (total += size) <= 768 * 1024 * 1024, 'Archive expansion limit exceeded');
    check(b.u32(off) === 0x04034b50 && b.u16(off + 8) === method && utf.decode(b.slice(off + 30, b.u16(off + 26))) === name, 'Invalid local ZIP header');
    const offset = off + 30 + b.u16(off + 26) + b.u16(off + 28);
    check(offset + compressed <= p, 'Invalid entry range');
    entries.set(name, { size, compressed, offset, method });
    p += 46 + nl + xl + cl;
} check(p === end, 'Directory size mismatch'); return { entries, central: b.u32(e + 16), read(name: string) { const x = entries.get(name); check(x, 'Missing ' + name); const raw = b.slice(x.offset, x.compressed); check(x.method === 0 || x.method === 8, 'Unsupported compression'); const out = x.method === 0 ? raw : inflateSync(raw, { out: new Uint8Array(x.size + 1) }); check(out.length === x.size, 'Entry size mismatch'); return out; } }; }
export function strings(b: Bin, p: number) { const h = b.u16(p + 2), size = b.u32(p + 4), n = b.u32(p + 8), flags = b.u32(p + 16), start = b.u32(p + 20); check(h >= 28 && n <= 500000 && h + n * 4 <= size && start >= h + n * 4 && start <= size, 'Invalid string pool'); b.range(p, size); const out: string[] = []; for (let i = 0; i < n; i++) {
    let q = p + start + b.u32(p + h + i * 4);
    check(q < p + size, 'Invalid string offset');
    let len = 0;
    if (flags & 256) {
        const read = () => { let v = b.slice(q++, 1)[0]; if (v & 128)
            v = ((v & 127) << 8) | b.slice(q++, 1)[0]; return v; };
        read();
        len = read();
        check(q + len < p + size, 'Invalid UTF8 string');
        out.push(utf.decode(b.slice(q, len)));
    }
    else {
        len = b.u16(q);
        q += 2;
        if (len & 32768) {
            len = ((len & 32767) * 65536) + b.u16(q);
            q += 2;
        }
        check(q + len * 2 + 2 <= p + size, 'Invalid UTF16 string');
        out.push(new TextDecoder('utf-16le').decode(b.slice(q, len * 2)));
    }
} return out; }
export function manifest(raw: Uint8Array) { const b = new Bin(raw); check(b.u16(0) === 3 && b.u32(4) === raw.length, 'Invalid Android binary manifest'); let pool: string[] = []; const get = (i: number) => pool[i] ?? ''; const result = { name: '', package: '', version: '', versionCode: '', minSdk: '1', targetSdk: '', maxSdk: '', permissions: [] as {
        name: string;
        maxSdk: string;
        kind: string;
    }[] }; let p = b.u16(2); check(p >= 8, 'Invalid XML header'); for (; p < raw.length;) {
    const t = b.u16(p), h = b.u16(p + 2), s = b.u32(p + 4);
    check(h >= 8 && s >= h && p + s <= raw.length, 'Invalid XML chunk');
    if (t === 1)
        pool = strings(b, p);
    if (t === 0x102) {
        check(h >= 16 && s >= 36, 'Invalid XML node');
        const tag = get(b.u32(p + 20)), start = p + 16 + b.u16(p + 24), stride = b.u16(p + 26), n = b.u16(p + 28);
        check(stride >= 20 && start + n * stride <= p + s, 'Invalid attributes');
        const a: Record<string, string> = Object.create(null);
        for (let i = 0; i < n; i++) {
            const q = start + i * stride, key = get(b.u32(q + 4)), ns = get(b.u32(q)), r = b.u32(q + 8), type = b.slice(q + 15, 1)[0], v = b.u32(q + 16);
            if (ns && ns !== 'http://schemas.android.com/apk/res/android')
                continue;
            a[key] = r !== 0xffffffff ? get(r) : type === 3 ? get(v) : type === 1 ? '@0x' + v.toString(16) : String(v);
        }
        if (tag === 'manifest') {
            result.package = a.package ?? '';
            result.version = a.versionName ?? '';
            result.versionCode = a.versionCode ?? '';
            if (a.versionCodeMajor)
                result.versionCode = String((BigInt(a.versionCodeMajor) << 32n) + BigInt(result.versionCode));
        }
        if (tag === 'application')
            result.name = a.label ?? '';
        if (tag === 'uses-sdk') {
            result.minSdk = a.minSdkVersion ?? '1';
            result.targetSdk = a.targetSdkVersion ?? '';
            result.maxSdk = a.maxSdkVersion ?? '';
        }
        if (['uses-permission', 'uses-permission-sdk-23', 'uses-permission-sdk-m', 'permission'].includes(tag) && a.name)
            result.permissions.push({ name: a.name, maxSdk: a.maxSdkVersion ?? '', kind: tag });
    }
    p += s;
} check(result.package, 'Manifest package missing'); result.targetSdk ||= result.minSdk; return result; }
export function signing(b: Bin, central: number) { const certs: {
    scheme: string;
    der: Uint8Array;
}[] = []; const schemes: string[] = []; if (central < 32 || utf.decode(b.slice(central - 16, 16)) !== 'APK Sig Block 42')
    return { schemes, certs }; const size = Number(b.v.getBigUint64(central - 24, true)), start = central - size - 8; check(size >= 24 && start >= 0 && b.v.getBigUint64(start, true) === BigInt(size), 'Invalid signing block'); const lp = (x: Bin, p: number) => { const n = x.u32(p); return { b: new Bin(x.slice(p + 4, n)), next: p + 4 + n }; }; for (let p = start + 8; p < central - 24;) {
    const n = Number(b.v.getBigUint64(p, true));
    check(n >= 4 && p + 8 + n <= central - 24, 'Invalid signing pair');
    const id = b.u32(p + 8), scheme = ({ 0x7109871a: 'V2', 0xf05368c0: 'V3', 0x1b93ad61: 'V3.1' } as Record<number, string>)[id];
    if (scheme) {
        schemes.push(scheme);
        const x = new Bin(b.slice(p + 12, n - 4)), seq = lp(x, 0).b;
        for (let j = 0; j < seq.b.length;) {
            const signer = lp(seq, j);
            j = signer.next;
            const signed = lp(signer.b, 0).b;
            const dig = lp(signed, 0);
            const cs = lp(signed, dig.next).b;
            for (let k = 0; k < cs.b.length;) {
                const c = lp(cs, k);
                k = c.next;
                certs.push({ scheme, der: c.b.b });
            }
        }
    }
    p += 8 + n;
} return { schemes, certs }; }
