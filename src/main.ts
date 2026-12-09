import prevSvg from 'lucide-static/icons/chevron-left.svg?raw';
import nextSvg from 'lucide-static/icons/chevron-right.svg?raw';
import './style.css';
import '@fontsource-variable/geist-mono';
import sunSvg from 'lucide-static/icons/sun.svg?raw';
import moonSvg from 'lucide-static/icons/moon.svg?raw';
import copySvg from 'lucide-static/icons/copy.svg?raw';
import uploadSvg from 'lucide-static/icons/upload.svg?raw';
import downloadSvg from 'lucide-static/icons/download.svg?raw';
import checkSvg from 'lucide-static/icons/check.svg?raw';
import xSvg from 'lucide-static/icons/x.svg?raw';
import shieldSvg from 'lucide-static/icons/shield-check.svg?raw';
import alertSvg from 'lucide-static/icons/circle-alert.svg?raw';
const icons: Record<string, string> = { prev: prevSvg, next: nextSvg, sun: sunSvg, moon: moonSvg, copy: copySvg, upload: uploadSvg, download: downloadSvg, check: checkSvg, x: xSvg, shield: shieldSvg, alert: alertSvg };
function icon(name: string) { const svg = new DOMParser().parseFromString(icons[name] ?? shieldSvg, 'image/svg+xml').documentElement; svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('width', '20'); svg.setAttribute('height', '20'); return document.importNode(svg, true); }
let toastTimer: number | undefined;
let toast: HTMLElement | undefined;
function notify(message: string, error = false) { clearTimeout(toastTimer); toast?.remove(); toast = el('div', '', 'toast'); toast.setAttribute('role', error ? 'alert' : 'status'); toast.append(icon(error ? 'alert' : 'check'), el('span', message)); document.body.append(toast); toastTimer = window.setTimeout(() => { toast?.remove(); toast = undefined; }, 3000); }
const app = document.querySelector<HTMLElement>('#app')!;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') { const x = document.createElement(tag); x.textContent = text; x.className = cls; return x; }
function button(text: string, fn: () => void) { const b = el('button', text, 'btn'); b.type = 'button'; b.onclick = fn; const i = ({ 'Previous': 'prev', 'Next': 'next', 'Copy': 'copy', 'Choose APK': 'upload', 'Export JSON': 'download', 'Cancel analysis': 'x' } as Record<string, string>)[text]; if (i)
    b.prepend(icon(i)); return b; }
const header = el('header', '', 'flex items-center justify-between gap-4');
const brand = el('div');
brand.append(el('h1', 'SanAPK', 'text-2xl font-bold tracking-tight'), el('p', 'LOCAL ANDROID PACKAGE INSPECTOR', 'muted text-xs'));
const theme = button('', () => { document.documentElement.classList.toggle('dark'); try {
    localStorage.setItem('theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
}
catch { } syncTheme(); });
function syncTheme() { const dark = document.documentElement.classList.contains('dark'); theme.replaceChildren(icon(dark ? 'sun' : 'moon')); theme.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme'); theme.title = theme.getAttribute('aria-label')!; }
try {
    document.documentElement.classList.toggle('dark', (localStorage.getItem('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark');
}
catch { }
syncTheme();
header.append(brand, theme);
const intro = el('section', '', 'hero');
intro.append(el('h2', 'Inspect your APK.', 'text-3xl font-bold'), el('p', 'Metadata, signing evidence and DEX analysis — entirely on your device.', 'muted'));
const input = el('input');
input.type = 'file';
input.accept = '.apk';
input.hidden = true;
const drop = el('div', '', 'drop');
drop.append(icon('upload'), el('p', 'Drop a single APK here', 'font-semibold'), el('p', 'Maximum 256 MiB · No uploads', 'muted text-sm'), button('Choose APK', () => input.click()));
const status = el('p', '', 'muted break-all');
status.setAttribute('role', 'status');
const output = el('div', '', 'report-grid');
let worker: Worker | undefined;
let timer: number | undefined;
const cancel = button('Cancel analysis', () => { stop(); status.textContent = 'Analysis cancelled.'; });
cancel.hidden = true;
function stop() { worker?.terminate(); worker = undefined; clearTimeout(timer); cancel.hidden = true; }
function run(f: File) { stop(); output.replaceChildren(); if (!/\.apk$/i.test(f.name) || f.size > 256 * 1024 * 1024 || f.size < 22) {
    status.textContent = 'Choose a valid .apk file under 256 MiB.';
    return;
} status.textContent = 'Reading ' + f.name; cancel.hidden = false; worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = e => { if (e.data.progress)
    status.textContent = e.data.progress;
else {
    stop();
    if (e.data.error)
        status.textContent = e.data.error;
    else {
        status.textContent = 'Analysis complete';
        render(e.data.result);
    }
} }; worker.onerror = () => { stop(); status.textContent = 'Worker failed. Try a smaller APK or a modern browser.'; }; timer = window.setTimeout(() => { stop(); status.textContent = 'Analysis timed out after 90 seconds.'; }, 90000); worker.postMessage(f); }
input.onchange = () => { if (input.files?.[0])
    run(input.files[0]); input.value = ''; };
drop.ondragover = e => { e.preventDefault(); drop.classList.add('active'); };
drop.ondragleave = () => drop.classList.remove('active');
drop.ondrop = e => { e.preventDefault(); drop.classList.remove('active'); if (e.dataTransfer?.files.length === 1)
    run(e.dataTransfer.files[0]);
else
    status.textContent = 'Select exactly one APK.'; };
app.append(header, intro, input, drop, status, cancel, output, el('footer', 'Private by design · APKs are never uploaded · Signature presence is not verification.', 'muted text-xs py-6'));
type Result = {
    buildNames: import("./build").Names;
    buildAssessment: ReturnType<typeof import("./build").assess>;
    compilerEvidence: {
        dex: string;
        compiler: string;
        version: string;
        minApi: number | null;
        compilationMode: string | null;
    }[];
    manifestXml: string;
    networkXml: string;
    networkReference: string;
    networkStatus: string;
    cleartext: string;
    networkPolicies: {
        tag: string;
        attributes: Record<string, string>;
    }[];
    appClasses: number;
    appShort: number;
    urlsTruncated: boolean;
    urls: {
        url: string;
        sources: string[];
    }[];
    labelReference: string;
    composition: {
        name: string;
        compressed: number;
        size: number;
        count: number;
    }[];
    warnings: string[];
    analyzedDex: number;
    name: string;
    package: string;
    version: string;
    versionCode: string;
    minSdk: string;
    targetSdk: string;
    maxSdk: string;
    permissions: {
        name: string;
        maxSdk: string;
        kind: string;
    }[];
    file: string;
    size: number;
    sha256: string;
    schemes: string[];
    certificates: {
        scheme: string;
        sha256: string;
        derBase64: string;
    }[];
    v1: string[];
    r8: boolean;
    d8: boolean;
    classes: number;
    short: number;
    dexCount: number;
    dexFiles: {
        name: string;
        size: number;
        compressed: number;
    }[];
    markers: string[];
    resources: number;
    entries: number;
};
const versions: Record<string, string> = { '21': '5.0', '22': '5.1', '23': '6', '24': '7', '25': '7.1', '26': '8', '27': '8.1', '28': '9', '29': '10', '30': '11', '31': '12', '32': '12L', '33': '13', '34': '14', '35': '15', '36': '16', '37': '17' };
const sdk = (v: string) => v ? `API ${v}${versions[v] ? ' · Android ' + versions[v] : ''}` : 'Not declared';
function section(title: string) { const s = el('section', '', 'panel'); s.append(el('h2', title, 'font-bold text-lg mb-3')); output.append(s); return s; }
function field(s: HTMLElement, k: string, v: string, copy = false) { const row = el('div', '', 'field'); row.append(el('span', k, 'muted text-sm'), el('span', v || 'Not available', 'break-all')); if (copy)
    row.append(button('Copy', () => { Promise.resolve().then(() => navigator.clipboard.writeText(v)).then(() => notify('Copied to clipboard')).catch(() => notify('Clipboard unavailable', true)); })); s.append(row); }
function render(r: Result) { if (r.warnings.length) {
    status.textContent = 'Analysis complete with warnings';
    const w = section('Analysis warnings');
    w.classList.add('wide');
    for (const message of r.warnings)
        w.append(el('p', message, 'break-all muted text-sm'));
} const a = section('Application'); a.classList.add('wide'); field(a, 'App name', r.name.startsWith('@') ? 'Unresolved resource ' + r.name : r.name); field(a, 'Package', r.package, true); field(a, 'Version', r.version); field(a, 'Version code', r.versionCode); field(a, 'APK size', (r.size / 1048576).toFixed(2) + ' MiB'); field(a, 'APK SHA-256', r.sha256, true); const s = section('Android compatibility'); field(s, 'Minimum', sdk(r.minSdk)); field(s, 'Target', sdk(r.targetSdk)); field(s, 'Maximum', sdk(r.maxSdk)); const c = section('Signing evidence'); field(c, 'Schemes present', [...r.schemes, ...(r.v1.length ? ['V1 candidate'] : [])].join(', ') || 'None detected'); field(c, 'Cryptographic verification', 'Not implemented — use apksigner'); for (const cert of r.certificates) {
    field(c, cert.scheme + ' certificate SHA-256', cert.sha256, true);
} const d = section('Build analysis'); d.classList.add('wide'); field(d, 'R8 marker', r.r8 ? 'Detected (DEX string marker)' : (!r.dexCount || r.analyzedDex < r.dexCount) ? 'Unknown — incomplete DEX analysis' : 'Not detected'); field(d, 'D8 marker', r.d8 ? 'Detected' : (!r.dexCount || r.analyzedDex < r.dexCount) ? 'Unknown — incomplete DEX analysis' : 'Not detected'); field(d, 'Minification', 'Indeterminate from APK alone'); field(d, 'Obfuscation', r.buildAssessment.status); field(d, 'Eligible short class names', `${r.buildNames.short} / ${r.buildNames.eligible} (${(r.buildAssessment.ratio * 100).toFixed(1)}%)`); field(d, 'Short / root package evidence', `${r.buildNames.shortPackages + r.buildNames.root} / ${r.buildNames.eligible}`); d.append(el('p', r.buildAssessment.note, 'muted text-sm')); for (const evidence of r.compilerEvidence.slice(0, 100))
    field(d, evidence.dex, `${evidence.compiler} ${evidence.version}${evidence.minApi === null ? '' : ' · min API ' + evidence.minApi}${evidence.compilationMode ? ' · ' + evidence.compilationMode : ''}`); field(d, 'App namespace short classes', `${r.appShort} / ${r.appClasses}`); field(d, 'ProGuard / R8 attribution', 'Class names alone cannot identify the compiler'); field(d, 'Short class names', `${r.short} / ${r.classes}`); field(d, 'Short resource paths', String(r.resources)); field(d, 'DEX files', `${r.analyzedDex} / ${r.dexCount} analyzed`); for (const marker of r.markers)
    field(d, 'Compiler marker', marker); for (const dex of r.dexFiles)
    field(d, dex.name, `${(dex.size / 1048576).toFixed(2)} MiB · ${(dex.compressed / 1048576).toFixed(2)} MiB compressed`); field(d, 'Total DEX size', (r.dexFiles.reduce((n, x) => n + x.size, 0) / 1048576).toFixed(2) + ' MiB'); field(d, 'Archive entries', String(r.entries)); const chart = section('APK composition'); chart.classList.add('wide'); drawComposition(chart, r); const p = section(`Permissions (${r.permissions.length})`); p.classList.add('wide'); const search = el('input'); search.placeholder = 'Filter permissions'; search.className = 'search'; search.setAttribute('aria-label', 'Filter permissions'); const list = el('div'); const info = el('p', '', 'muted text-sm'); let page = 1; const nav = el('div', '', 'pagination'); const prev = button('Previous', () => { page--; draw(); }); const next = button('Next', () => { page++; draw(); }); const counter = el('span', '', 'muted text-sm'); counter.setAttribute('aria-live', 'polite'); nav.append(prev, counter, next); function draw() { const q = search.value.trim().toLowerCase(); const items = r.permissions.filter(x => x.name.toLowerCase().includes(q)); const pages = Math.max(1, Math.ceil(items.length / 5)); page = Math.max(1, Math.min(page, pages)); const fragment = document.createDocumentFragment(); for (const x of items.slice((page - 1) * 5, page * 5)) {
    const row = el('div', '', 'permission');
    row.append(el('span', x.name, 'break-all'), el('small', x.kind + (x.maxSdk ? ' · max API ' + x.maxSdk : ''), 'muted'));
    fragment.append(row);
} list.replaceChildren(fragment); info.textContent = items.length ? `${(page - 1) * 5 + 1}–${Math.min(page * 5, items.length)} of ${items.length} matching permissions` : '0 matching permissions'; counter.textContent = `${page} / ${pages}`; prev.disabled = page <= 1; next.disabled = page >= pages; nav.hidden = !items.length; if (!items.length)
    list.append(el('p', 'No matching permissions', 'muted')); } search.oninput = () => { page = 1; draw(); }; p.append(search, info, list, nav); draw(); const urls = section(`URLs found in DEX (${r.urls.length})`); urls.classList.add('wide'); urls.append(el('p', 'Static string evidence only. URLs are not contacted. ' + (r.urlsTruncated ? 'Scan limits reached; results may be incomplete.' : ''), 'muted text-sm')); const urlSearch = el('input'); urlSearch.className = 'search'; urlSearch.placeholder = 'Filter URLs'; urlSearch.setAttribute('aria-label', 'Filter URLs'); const urlList = el('div', '', 'url-list'); function drawUrls() { const q = urlSearch.value.toLowerCase(); const matches = r.urls.filter(x => x.url.toLowerCase().includes(q)); const fragment = document.createDocumentFragment(); for (const x of matches.slice(0, 200)) {
    const row = el('div', '', 'permission');
    row.append(el('span', x.url, 'break-all'), el('small', x.sources.join(', '), 'muted'));
    fragment.append(row);
} if (!matches.length)
    fragment.append(el('p', 'No matching URLs', 'muted')); if (matches.length > 200)
    fragment.append(el('p', 'Showing first 200 matches. Filter or export JSON for all collected URLs.', 'muted')); urlList.replaceChildren(fragment); } urlSearch.oninput = drawUrls; urls.append(urlSearch, urlList); drawUrls(); const net = section('Network security configuration'); net.classList.add('wide'); field(net, 'Configuration', r.networkStatus); field(net, 'Resource reference', r.networkReference); field(net, 'Manifest cleartext flag', r.cleartext); net.append(el('p', 'Declared policy only; effective behavior depends on Android version, inheritance and application networking code.', 'muted text-sm')); if (r.networkXml)
    codeView(net, r.networkXml); const xml = section('AndroidManifest.xml'); xml.classList.add('wide'); xml.append(el('p', 'Decoded binary XML — reconstructed, not original source formatting.', 'muted text-sm')); if (r.manifestXml)
    codeView(xml, r.manifestXml);
else
    xml.append(el('p', 'Manifest decoding unavailable', 'muted')); const exportRow = el('div', '', 'export-row'); output.append(exportRow); exportRow.append(button('Export JSON', () => { const url = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' })); const a = el('a'); a.href = url; a.download = 'sanapk-report.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); })); }
function drawComposition(panel: HTMLElement, r: Result) { const colors = ['#16866b', '#4379c7', '#a66ac2', '#d18b37', '#cf6262', '#668d42', '#64748b', '#9ca3af']; const format = (n: number) => n >= 1048576 ? (n / 1048576).toFixed(2) + ' MiB' : n >= 1024 ? (n / 1024).toFixed(2) + ' KiB' : n + ' B'; panel.append(el('p', format(r.size) + ' total · compressed bytes on disk', 'muted text-sm')); const bar = el('div', '', 'composition-bar'); bar.setAttribute('aria-hidden', 'true'); const legend = el('div', '', 'composition-legend'); r.composition.forEach((g, i) => { const pct = g.compressed / r.size * 100; const color = colors[i % colors.length]; if (g.compressed) {
    const segment = el('div');
    segment.style.flexGrow = String(g.compressed);
    segment.style.backgroundColor = color;
    bar.append(segment);
} const row = el('div', '', 'composition-item'); const name = el('div', '', 'composition-name'); const swatch = el('span', '', 'swatch'); swatch.style.backgroundColor = color; name.append(swatch, el('span', g.name)); row.append(name, el('strong', format(g.compressed)), el('span', pct.toFixed(2) + '%', 'muted'), el('small', g.count ? `${g.count} entries · ${format(g.size)} uncompressed` : 'ZIP headers, signing block and other non-payload bytes', 'muted composition-detail')); legend.append(row); }); panel.append(bar, legend); }
function codeView(panel: HTMLElement, value: string) { const details = el('details', '', 'code-details'); const summary = el('summary', 'View decoded XML'); const pre = el('pre', '', 'code-view'); pre.tabIndex = 0; pre.setAttribute('aria-label', 'Decoded XML source'); details.append(summary); details.ontoggle = () => { if (details.open && !pre.isConnected) {
    pre.append(el('code', value));
    details.append(pre);
} }; panel.append(button('Copy', () => { navigator.clipboard.writeText(value).then(() => notify('Copied to clipboard')).catch(() => notify('Clipboard unavailable', true)); }), details); }
