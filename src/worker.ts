import { emptyNames, mergeNames, assess, parseMarker } from './build';
import { decodeXml } from './xml';
import { resolveLabel } from './resources';
import { inspectDex } from './dex';
import { archive, Bin, manifest, signing, check, LIMIT } from './parser';
import wasmUrl from './scan.wasm?url';
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
const hash = async (b: Uint8Array) => hex(await crypto.subtle.digest('SHA-256', new Uint8Array(b)));
self.onmessage = async (e: MessageEvent<File>) => { try {
    const f = e.data;
    check(f.size >= 22 && f.size <= LIMIT, 'APK must be between 22 bytes and 256 MiB');
    const b = new Bin(new Uint8Array(await f.arrayBuffer()));
    const a = archive(b);
    const m = manifest(a.read('AndroidManifest.xml'));
    self.postMessage({ progress: 'Inspecting signing block and DEX files…' });
    const warnings: string[] = [];
    let manifestXml = '', networkXml = '', networkReference = '', networkStatus = 'Unknown', cleartext = 'Not declared';
    let networkPolicies: ReturnType<typeof decodeXml>['policies'] = [];
    try {
        const decoded = decodeXml(a.read('AndroidManifest.xml'));
        manifestXml = decoded.xml;
        networkReference = decoded.application['android:networkSecurityConfig'] ?? '';
        cleartext = decoded.application['android:usesCleartextTraffic'] ?? 'Not declared';
        networkStatus = networkReference ? 'Declared — unresolved' : 'Not declared';
        if (networkReference) {
            try {
                const path = networkReference.startsWith('@0x') ? resolveLabel(a.read('resources.arsc'), networkReference) : networkReference;
                check(path && a.entries.has(path) && !path.includes('..'), 'Configuration resource not resolved');
                const config = decodeXml(a.read(path));
                check(/<network-security-config(?:\s|>)/.test(config.xml), 'Unexpected configuration root');
                networkXml = config.xml;
                networkPolicies = config.policies;
                networkStatus = 'Declared and decoded';
            }
            catch (err) {
                warnings.push('Network configuration: ' + (err instanceof Error ? err.message : String(err)));
            }
        }
    }
    catch (err) {
        warnings.push('Manifest code view: ' + (err instanceof Error ? err.message : String(err)));
    }
    const labelReference = m.name.startsWith('@0x') ? m.name : '';
    if (labelReference) {
        try {
            m.name = resolveLabel(a.read('resources.arsc'), labelReference) || m.name;
            if (m.name === labelReference)
                warnings.push('Application label resource could not be resolved');
        }
        catch (err) {
            warnings.push('Application label: ' + (err instanceof Error ? err.message : String(err)));
        }
    }
    const groups = new Map<string, {
        name: string;
        compressed: number;
        size: number;
        count: number;
    }>();
    let payload = 0;
    const ranges: [
        number,
        number
    ][] = [];
    for (const [name, e] of a.entries) {
        const group = /^classes(?:\d+)?\.dex$/.test(name) ? 'DEX' : name.startsWith('lib/') ? 'Native libraries' : name.startsWith('assets/') ? 'Assets' : name.startsWith('res/') || name === 'resources.arsc' ? 'Resources' : name === 'AndroidManifest.xml' ? 'Manifest' : name.startsWith('META-INF/') ? 'META-INF' : 'Other files';
        const g = groups.get(group) || { name: group, compressed: 0, size: 0, count: 0 };
        g.compressed += e.compressed;
        g.size += e.size;
        g.count++;
        groups.set(group, g);
        payload += e.compressed;
        if (e.compressed)
            ranges.push([e.offset, e.offset + e.compressed]);
    }
    ranges.sort((a, b) => a[0] - b[0]);
    let last = 0;
    for (const [start, end] of ranges) {
        check(start >= last, 'Overlapping ZIP payloads');
        last = end;
    }
    check(payload <= f.size, 'Invalid APK composition');
    const composition = [...groups.values()].sort((a, b) => b.compressed - a.compressed);
    composition.push({ name: 'Archive overhead / signing block', compressed: f.size - payload, size: 0, count: 0 });
    let s: ReturnType<typeof signing> = { schemes: [], certs: [] };
    try {
        s = signing(b, a.central);
    }
    catch (err) {
        warnings.push(`Signing analysis: ${err instanceof Error ? err.message : String(err)}`);
    }
    const certificates = await Promise.all(s.certs.map(async (c) => ({ scheme: c.scheme, sha256: await hash(c.der), derBase64: btoa(Array.from(c.der, x => String.fromCharCode(x)).join('')) })));
    const v1 = [...a.entries.keys()].filter(x => /^META-INF\/[^/]+\.(RSA|DSA|EC)$/i.test(x));
    const wasm = await WebAssembly.instantiate(await (await fetch(wasmUrl)).arrayBuffer());
    const { memory, marker } = wasm.instance.exports as unknown as {
        memory: WebAssembly.Memory;
        marker: (p: number, n: number) => number;
    };
    const markers = new Set<string>();
    const names = emptyNames();
    const compilerEvidence: {
        dex: string;
        compiler: string;
        version: string;
        minApi: number | null;
        compilationMode: string | null;
    }[] = [];
    const dexFiles: {
        name: string;
        size: number;
        compressed: number;
    }[] = [];
    let r8 = false, d8 = false, classes = 0, short = 0, dexCount = 0;
    let analyzedDex = 0, appClasses = 0, appShort = 0, urlsTruncated = false;
    const urls = new Map<string, string[]>();
    for (const name of a.entries.keys()) {
        if (!/^classes(?:\d+)?\.dex$/.test(name))
            continue;
        dexCount++;
        const entry = a.entries.get(name)!;
        dexFiles.push({ name, size: entry.size, compressed: entry.compressed });
        try {
            const d = new Bin(a.read(name));
            const stats = inspectDex(d, m.package);
            mergeNames(names, stats.names);
            appClasses += stats.appClasses;
            appShort += stats.appShort;
            urlsTruncated ||= stats.urlsTruncated;
            for (const url of stats.urls) {
                const sources = urls.get(url);
                if (sources) {
                    if (sources.length < 100)
                        sources.push(name);
                }
                else if (urls.size < 2000)
                    urls.set(url, [name]);
                else
                    urlsTruncated = true;
            }
            classes += stats.classes;
            short += stats.short;
            analyzedDex++;
            for (const candidate of stats.candidates) {
                const bytes = new TextEncoder().encode(candidate);
                if (bytes.length > 4096)
                    continue;
                new Uint8Array(memory.buffer, 65536, bytes.length).set(bytes);
                const kind = marker(65536, bytes.length);
                if (!kind)
                    continue;
                const data = parseMarker(candidate);
                if (!data)
                    continue;
                markers.add(candidate);
                if (compilerEvidence.length < 4096)
                    compilerEvidence.push({ dex: name, ...data });
                r8 ||= kind === 1;
                d8 ||= kind === 2;
            }
        }
        catch (err) {
            warnings.push(`${name}: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    const resources = [...a.entries.keys()].filter(x => /^res\/[^/]+\/[a-zA-Z0-9_]{1,2}\.[^/]+$/.test(x)).length;
    self.postMessage({ result: { ...m, buildNames: names, buildAssessment: assess(names, dexCount > 0 && analyzedDex === dexCount), compilerEvidence, manifestXml, networkXml, networkReference, networkStatus, cleartext, networkPolicies, appClasses, appShort, urlsTruncated, urls: [...urls].map(([url, sources]) => ({ url, sources })), labelReference, composition, file: f.name, size: f.size, sha256: await hash(b.b), schemes: s.schemes, certificates, v1, r8, d8, classes, short, dexCount, dexFiles, markers: [...markers], resources, analyzedDex, warnings, entries: a.entries.size } });
}
catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : 'Analysis failed' });
} };
