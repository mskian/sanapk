import { Bin, check, strings } from './parser';
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]!));
export function decodeXml(raw: Uint8Array) {
    const b = new Bin(raw);
    check(raw.length <= 8 * 1024 * 1024 && b.u16(0) === 3 && b.u32(4) === raw.length, 'Unsupported binary XML');
    let pool: string[] = [];
    const get = (i: number) => { if (i === 0xffffffff)
        return ''; check(i < pool.length, 'Invalid XML string index'); return pool[i]; };
    const ns = new Map<string, string>();
    const pending: [
        string,
        string
    ][] = [];
    const stack: string[] = [];
    const lines = ['<?xml version="1.0" encoding="utf-8"?>'];
    let length = lines[0].length;
    let nodes = 0;
    const application: Record<string, string> = Object.create(null);
    const policies: {
        tag: string;
        attributes: Record<string, string>;
    }[] = [];
    const add = (s: string) => { length += s.length + 1; check(length <= 4 * 1024 * 1024, 'Decoded XML output limit'); lines.push(s); };
    const qualified = (uri: string, name: string) => { const prefix = ns.get(uri); return prefix ? prefix + ':' + name : name; };
    const nameCheck = (s: string) => { check(/^[\p{L}_][\p{L}\p{N}_.:-]*$/u.test(s), 'Invalid XML name'); return s; };
    let p = b.u16(2);
    check(p >= 8, 'Invalid XML header');
    for (; p < raw.length;) {
        check(++nodes <= 100000, 'XML node limit');
        const t = b.u16(p), h = b.u16(p + 2), s = b.u32(p + 4);
        check(h >= 8 && s >= h && p + s <= raw.length, 'Invalid XML chunk');
        if (t === 1)
            pool = strings(b, p);
        if (t === 0x100 || t === 0x101) {
            check(h >= 16 && s >= 24, 'Invalid namespace');
            const prefix = get(b.u32(p + 16)), uri = get(b.u32(p + 20));
            if (t === 0x100) {
                if (prefix)
                    nameCheck(prefix);
                ns.set(uri, prefix);
                pending.push([prefix, uri]);
            }
            else
                ns.delete(uri);
        }
        if (t === 0x102) {
            check(h >= 16 && s >= 36 && stack.length < 128, 'Invalid XML element');
            const tag = nameCheck(qualified(get(b.u32(p + 16)), get(b.u32(p + 20))));
            const start = p + 16 + b.u16(p + 24), stride = b.u16(p + 26), n = b.u16(p + 28);
            check(start >= p + 36 && stride >= 20 && n <= 1024 && start + n * stride <= p + s, 'Invalid XML attributes');
            const attrs: Record<string, string> = Object.create(null);
            const parts = pending.splice(0).map(([k, v]) => `xmlns${k ? ':' + k : ''}="${esc(v)}"`);
            for (let i = 0; i < n; i++) {
                const q = start + i * stride, key = nameCheck(qualified(get(b.u32(q)), get(b.u32(q + 4)))), r = b.u32(q + 8), type = b.b[q + 15], v = b.u32(q + 16);
                check(b.u16(q + 12) >= 8, 'Invalid XML value');
                const value = r !== 0xffffffff ? get(r) : type === 3 ? get(v) : type === 1 ? '@0x' + v.toString(16) : type === 2 ? '?0x' + v.toString(16) : type === 18 ? (v ? 'true' : 'false') : type === 17 ? '0x' + v.toString(16) : type === 16 ? String(v | 0) : '0x' + v.toString(16);
                check(!(key in attrs), 'Duplicate XML attribute');
                attrs[key] = value;
                parts.push(`${key}="${esc(value)}"`);
            }
            if (tag === 'application' && stack.length === 1)
                Object.assign(application, attrs);
            if (['base-config', 'domain-config', 'debug-overrides', 'certificates', 'pin-set', 'domain', 'pin'].includes(tag))
                policies.push({ tag, attributes: attrs });
            add('  '.repeat(stack.length) + '<' + tag + (parts.length ? ' ' + parts.join(' ') : '') + '>');
            stack.push(tag);
        }
        else if (t === 0x103) {
            check(h >= 16 && s >= 24, 'Invalid XML end');
            const tag = qualified(get(b.u32(p + 16)), get(b.u32(p + 20)));
            check(stack.pop() === tag, 'Unbalanced XML');
            add('  '.repeat(stack.length) + '</' + tag + '>');
        }
        else if (t === 0x104) {
            check(s >= 28, 'Invalid XML text');
            add('  '.repeat(stack.length) + esc(get(b.u32(p + 16))));
        }
        p += s;
    }
    check(!stack.length, 'Unclosed XML elements');
    return { xml: lines.join('\n'), application, policies };
}
