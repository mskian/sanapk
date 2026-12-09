import { emptyNames, countName } from './build';
import { Bin, check } from './parser';
export function inspectDex(d: Bin, packageName = "") {
    const b = d.b;
    check(b.length >= 112 && new TextDecoder().decode(b.subarray(0, 4)) === 'dex\n' && b[7] === 0, 'Invalid DEX magic');
    const version = new TextDecoder().decode(b.subarray(4, 7));
    check(['035', '037', '038', '039', '040'].includes(version), 'Unsupported DEX version ' + version);
    check(d.u32(32) === b.length && d.u32(36) === 112 && d.u32(40) === 0x12345678, 'Invalid DEX header');
    const n = d.u32(96), off = d.u32(100), types = d.u32(64), typeOff = d.u32(68), strings = d.u32(56), strOff = d.u32(60);
    check(n <= 1000000 && types <= 65535 && strings <= 2000000, 'DEX table limit exceeded');
    for (const [count, start, stride] of [[n, off, 32], [types, typeOff, 4], [strings, strOff, 4]]) {
        check(!count || (start >= 112 && start % 4 === 0), 'Invalid DEX table offset');
        d.range(start, count * stride);
    }
    const prefix = "L" + packageName.replaceAll(".", "/") + "/";
    const classDecoder = new TextDecoder();
    const names = emptyNames();
    let short = 0;
    let appClasses = 0, appShort = 0;
    for (let i = 0; i < n; i++) {
        const t = d.u32(off + i * 32);
        check(t < types, 'Invalid DEX class type index');
        const si = d.u32(typeOff + t * 4);
        check(si < strings, 'Invalid DEX descriptor index');
        let p = d.u32(strOff + si * 4);
        check(p >= 112 && p < b.length, 'Invalid DEX string offset');
        let length = 0, done = false;
        for (let k = 0; k < 5; k++) {
            const v = d.slice(p++, 1)[0];
            check(k !== 4 || v <= 15, 'Invalid DEX ULEB128');
            length += (v & 127) * 2 ** (7 * k);
            if (!(v & 128)) {
                done = true;
                break;
            }
        }
        check(done && length <= 65535, 'Invalid DEX descriptor length');
        let end = p;
        while (end < b.length && b[end] !== 0 && end - p <= 196605)
            end++;
        check(end < b.length && b[end] === 0, 'Unterminated DEX descriptor');
        check(b[p] === 76 && b[end - 1] === 59, 'Invalid class descriptor');
        countName(names, classDecoder.decode(b.subarray(p, end)));
        let start = end - 1;
        while (start > p && b[start - 1] !== 47)
            start--;
        if (start === p)
            start++;
        const count = end - 1 - start;
        const tiny = count >= 1 && count <= 2 && b.subarray(start, end - 1).every(x => (x >= 65 && x <= 90) || (x >= 97 && x <= 122));
        if (tiny)
            short++;
        if (packageName && classDecoder.decode(b.subarray(p, Math.min(end, p + prefix.length))) === prefix) {
            appClasses++;
            if (tiny)
                appShort++;
        }
    }
    const urls = new Set<string>();
    let urlsTruncated = false;
    let scanBudget = 64 * 1024 * 1024;
    const decoder = new TextDecoder();
    const candidates: string[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < strings; i++) {
        let p = d.u32(strOff + i * 4);
        if (p < 112 || p >= b.length || seen.has(p))
            continue;
        let done = false;
        for (let k = 0; k < 5 && p < b.length; k++) {
            const v = b[p++];
            if (k === 4 && v > 15)
                break;
            if (!(v & 128)) {
                done = true;
                break;
            }
        }
        if (done && p < b.length && scanBudget > 0) {
            let end = p;
            while (end < b.length && end - p < 16384 && b[end] !== 0)
                end++;
            scanBudget -= end - p + 1;
            if (end < b.length && b[end] === 0) {
                const text = decoder.decode(b.subarray(p, end));
                for (const match of text.matchAll(/https?:\/\/[^\s<>"'`\\]+/gi)) {
                    const value = match[0];
                    if (value.length > 2048)
                        continue;
                    try {
                        const u = new URL(value);
                        if (!u.hostname)
                            continue;
                        if (urls.size < 1000)
                            urls.add(value);
                        else if (!urls.has(value))
                            urlsTruncated = true;
                    }
                    catch { }
                }
            }
            else
                urlsTruncated = true;
        }
        else if (scanBudget <= 0)
            urlsTruncated = true;
        if (!done || b[p] !== 126 || b[p + 1] !== 126 || !(b[p + 2] === 82 || b[p + 2] === 68) || b[p + 3] !== 56 || b[p + 4] !== 123)
            continue;
        seen.add(d.u32(strOff + i * 4));
        if (candidates.length >= 128)
            continue;
        let end = p;
        while (end < b.length && end - p <= 4096 && b[end] !== 0)
            end++;
        if (end < b.length && b[end] === 0 && end - p <= 4096 && candidates.length < 128)
            candidates.push(new TextDecoder().decode(b.subarray(p, end)));
    }
    return { names, classes: n, short, candidates, urls: [...urls], urlsTruncated, appClasses, appShort };
}
