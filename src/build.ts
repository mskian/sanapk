export type Names = {
    total: number;
    short: number;
    eligible: number;
    shortPackages: number;
    root: number;
};
export const emptyNames = (): Names => ({ total: 0, short: 0, eligible: 0, shortPackages: 0, root: 0 });
export function countName(s: Names, descriptor: string) { s.total++; const parts = descriptor.slice(1, -1).split('/'); const name = parts.pop() || ''; if (/^(?:android|androidx|java|javax|kotlin|kotlinx|dalvik|sun)\//.test(parts.join('/') + '/') || /^(?:R(?:\$.*)?|BuildConfig|Manifest(?:\$.*)?)$/.test(name) || name.includes('$'))
    return; s.eligible++; if (/^[a-zA-Z]{1,2}$/.test(name))
    s.short++; if (!parts.length)
    s.root++;
else if (parts.every(p => /^[a-zA-Z]{1,2}$/.test(p)))
    s.shortPackages++; }
export function mergeNames(a: Names, b: Names) { for (const k of Object.keys(a) as (keyof Names)[])
    a[k] += b[k]; }
export function assess(s: Names, complete: boolean) { const ratio = s.eligible ? s.short / s.eligible : 0; const packageRatio = s.eligible ? (s.shortPackages + s.root) / s.eligible : 0; return { ratio, packageRatio, status: !complete ? 'Incomplete — observed evidence only' : s.eligible < 20 ? 'Insufficient class sample' : ratio >= .5 && s.short >= 20 && packageRatio >= .15 ? 'Strong naming-pattern evidence' : ratio >= .25 && s.short >= 10 ? 'Possible naming-pattern evidence' : 'No strong naming-pattern evidence', note: 'Heuristic only; libraries and generated code may influence results. Compiler attribution and shrinking cannot be established from names.' }; }
export function parseMarker(candidate: string) { const match = /^~~(R8|D8)(\{[\s\S]*\})$/.exec(candidate); if (!match || candidate.length > 4096)
    return null; try {
    const x = JSON.parse(match[2]);
    if (!x || typeof x !== 'object' || Array.isArray(x) || typeof x.version !== 'string' || !/^\d+\.\d+(?:\.\d+)?(?:[-+ .][\w.+ -]+)?$/.test(x.version) || x.version.length > 128)
        return null;
    const minApi = x['min-api'];
    if (minApi !== undefined && (!Number.isInteger(minApi) || minApi < 1 || minApi > 10000))
        return null;
    return { compiler: match[1], version: x.version, minApi: minApi ?? null, compilationMode: typeof x['compilation-mode'] === 'string' ? x['compilation-mode'].slice(0, 64) : null };
}
catch {
    return null;
} }
