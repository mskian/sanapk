import { Bin, check, strings } from './parser';
export function resolveLabel(raw: Uint8Array, label: string): string | undefined {
    const b = new Bin(raw);
    check(b.u16(0) === 2 && b.u32(4) === raw.length, 'Invalid resource table');
    const values = new Map<number, {
        type: number;
        value: number;
        rank: number;
    }>();
    let pool: string[] = [];
    let budget = 2000000;
    function chunks(start: number, end: number, fn: (p: number, t: number, h: number, s: number) => void) { for (let p = start; p < end;) {
        check(end - p >= 8, 'Truncated resource chunk');
        const t = b.u16(p), h = b.u16(p + 2), s = b.u32(p + 4);
        check(h >= 8 && s >= h && s <= end - p, 'Invalid resource chunk');
        fn(p, t, h, s);
        p += s;
    } }
    chunks(b.u16(2), raw.length, (p, t, h, s) => { if (t === 1 && !pool.length)
        pool = strings(b, p); if (t !== 0x200)
        return; check(h >= 284, 'Invalid resource package'); const pkg = b.u32(p + 8), offset = h >= 288 ? b.u32(p + 284) : 0; check(pkg <= 255 && offset <= 255, 'Invalid resource package ID'); chunks(p + h, p + s, (q, kind, head, size) => { if (kind !== 0x201)
        return; check(head >= 24, 'Invalid resource type'); const id = b.b[q + 8] + offset, flags = b.b[q + 9], count = b.u32(q + 12), start = b.u32(q + 16), config = b.u32(q + 20); check(id > 0 && id <= 255 && config >= 4 && 20 + config <= head && start >= head && start <= size && count <= 65536, 'Invalid resource type header'); const stride = flags & 1 ? 4 : flags & 2 ? 2 : 4; check(count * stride <= start - head, 'Invalid resource offsets'); let rank = 0; for (let j = q + 24; j < q + 20 + config; j++)
        if (b.b[j])
            rank++; for (let i = 0; i < count; i++) {
        check(--budget >= 0, 'Resource entry limit exceeded');
        const at = q + head + i * stride;
        let index = i, off: number;
        if (flags & 1) {
            index = b.u16(at);
            off = b.u16(at + 2) * 4;
        }
        else if (flags & 2) {
            const v = b.u16(at);
            if (v === 65535)
                continue;
            off = v * 4;
        }
        else {
            off = b.u32(at);
            if (off === 0xffffffff)
                continue;
        }
        const e = q + start + off;
        check(e + 8 <= q + size, 'Invalid resource entry');
        const len = b.u16(e), ef = b.u16(e + 2);
        if (ef & 1)
            continue;
        let type: number, value: number;
        if (ef & 8) {
            type = ef >>> 8;
            value = b.u32(e + 4);
        }
        else {
            check(len >= 8 && e + len + 8 <= q + size, 'Invalid resource value');
            const v = e + len;
            check(b.u16(v) >= 8, 'Invalid resource value size');
            type = b.b[v + 3];
            value = b.u32(v + 4);
        }
        if (type !== 1 && type !== 3)
            continue;
        const key = ((pkg << 24) | (id << 16) | index) >>> 0;
        const old = values.get(key);
        if (!old || rank < old.rank)
            values.set(key, { type, value, rank });
    } }); });
    let id = Number(label.slice(1));
    const seen = new Set<number>();
    for (let i = 0; i < 32; i++) {
        if (seen.has(id))
            return;
        seen.add(id);
        const v = values.get(id);
        if (!v)
            return;
        if (v.type === 3)
            return pool[v.value];
        id = v.value;
    }
    return;
}
