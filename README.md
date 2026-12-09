# 🔍 SanAPK Analyzer

A lightweight, privacy-first Android APK analyzer built with **Vite, TypeScript, WebAssembly and Tailwind CSS 4**.

Inspect APK metadata, signing certificates, permissions, DEX files, compiler markers, obfuscation patterns, embedded URLs and network security configurations directly in your browser.

**100% client-side processing. No backend. No APK uploads. No tracking.**

## ✨ Features

### 📱 Application Information

- Application name with Android resource resolution
- Package name
- Version name and version code
- APK file size
- APK SHA-256 fingerprint
- Minimum, target and maximum SDK versions
- Android version compatibility information

### 🔐 Signing & Certificate Analysis

- APK signing scheme detection
- Signing certificate extraction
- Certificate SHA-256 fingerprint
- Multiple signer information where supported
- Copyable fingerprints

### 🛡️ Permission Analysis

- Extract declared Android permissions
- Search and filter permissions
- Permission declaration types
- Maximum SDK restrictions
- Pagination with five permissions per page
- Responsive navigation controls

### ⚙️ Build Analysis

- Structured R8 compiler marker detection
- Structured D8 compiler marker detection
- Compiler version extraction
- Compilation mode detection
- Compiler minimum API information
- Per-DEX compiler analysis
- ProGuard/R8 obfuscation pattern analysis
- Short class and package name detection
- Application namespace analysis
- Generated class filtering
- Common library namespace filtering
- Evidence-based obfuscation classification
- DEX analysis coverage and warnings

### 📦 APK Composition

- Visual APK size distribution chart
- Individual DEX file sizes
- Compressed and uncompressed sizes
- Native library sizes
- Resource and asset sizes
- Manifest size
- META-INF size
- Archive overhead
- Percentage contribution of each category

### 🌐 Network Analysis

- HTTP and HTTPS URLs extracted from DEX string tables
- Multi-DEX URL extraction
- Duplicate URL filtering
- Source DEX identification
- URL search and validation
- Network Security Config detection
- Cleartext traffic declaration
- Domain and base configurations
- Trust anchor declarations
- Certificate pinning declarations
- Debug overrides

Extracted URLs are displayed as plain text. The analyzer does not automatically visit or send requests to discovered URLs.

### 📄 AndroidManifest.xml

- Android Binary XML decoding
- Human-readable XML output
- Namespace and attribute handling
- Responsive code viewer
- Collapsible code section
- Clipboard support

### 🎨 User Interface

- Clean and responsive design
- Tailwind CSS 4
- Geist Mono typography
- Lucide icons
- Light and dark themes
- System theme detection
- Persistent theme preference
- Drag-and-drop APK selection
- Search and pagination
- Three-second clipboard notifications
- JSON report export
- Mobile and desktop support
- Reduced-motion accessibility support

## 🚀 Technology Stack

| Technology | Purpose |
|---|---|
| Vite | Development and production bundling |
| TypeScript | Application logic and binary parsing |
| WebAssembly | Compiler marker validation |
| C | Lightweight WASM engine |
| Tailwind CSS 4 | Responsive styling |
| Web Workers | Background APK processing |
| Web Crypto API | SHA-256 fingerprint calculation |
| Lucide | SVG icons |
| Geist Mono | Typography |
| pnpm | Package management |

## 🔒 Privacy & Security

SanAPK Analyzer processes APK files locally inside your browser.

- No backend server required
- No APK uploads
- No external analysis APIs
- No analytics or tracking
- No automatic external URL requests
- No execution of APK code
- Safe DOM rendering to mitigate XSS
- Content Security Policy
- Strict binary offset and boundary validation
- ZIP decompression limits
- Archive path validation
- Duplicate archive entry detection
- Malformed APK handling
- Bounded XML and DEX processing
- WebAssembly memory and pointer validation
- Structured error handling
- Analysis timeout and cancellation

APK files are treated as untrusted binary input.

These safeguards reduce common parsing and browser security risks but do not constitute an independent security audit.

## ⚡ Performance

Designed to minimize unnecessary CPU and memory usage.

- Dedicated Web Worker for APK analysis
- Selective archive decompression
- Lightweight WebAssembly marker validation
- Native cryptographic hashing
- Bounded DEX string scanning
- Efficient URL deduplication
- Lazy code viewer rendering
- Debounced search
- Paginated permission rendering
- Lightweight CSS-based composition chart
- No continuous background polling
- No heavy frontend framework

## 📋 Requirements

- Node.js 22.12 or newer
- pnpm
- Modern browser with WebAssembly, Web Workers and Web Crypto API support

Recommended browsers:

- Google Chrome
- Mozilla Firefox
- Microsoft Edge
- Brave
- Chromium

Use HTTPS or localhost for secure-context browser APIs.

## 🛠️ Installation

Clone the repository or download the source code.

Install dependencies:

```bash
pnpm install
```

Start the development server:

```bash
pnpm dev
```

Open the application:

```text
http://localhost:5173
```

## 📦 Production Build

Generate the production build:

```bash
pnpm build
```

Preview the production build locally:

```bash
pnpm preview
```

The generated static website will be available in:

```text
dist/
```

For reproducible dependency installations, commit `pnpm-lock.yaml` and use:

```bash
pnpm install --frozen-lockfile
```

## 🔍 Usage

1. Open SanAPK Analyzer.
2. Select or drag and drop an APK file.
3. Wait for the local analysis to complete.
4. Explore application metadata, certificates, permissions and build information.
5. Inspect DEX files, embedded URLs and network security configurations.
6. View the decoded AndroidManifest.xml.
7. Copy individual values or export the complete JSON report.

No account or API key is required.

## 🌍 Deployment

SanAPK Analyzer can be deployed to any static hosting platform.

- GitHub Pages
- Cloudflare Pages
- Netlify
- Vercel
- Nginx
- Caddy
- Apache

### Build Configuration

| Setting | Value |
|---|---|
| Install command | `pnpm install` |
| Build command | `pnpm build` |
| Output directory | `dist` |
| Backend required | No |
| Environment variables | None required |

For deployments under a subdirectory, configure the appropriate Vite base path.

Ensure the hosting server serves WebAssembly files with the correct MIME type:

```text
application/wasm
```

## 🧠 How It Works

```text
APK File
   │
   ▼
File Validation
   │
   ▼
Web Worker
   │
   ├── ZIP Archive Analysis
   ├── AndroidManifest.xml Decoder
   ├── Android Resource Resolution
   ├── DEX Analysis
   ├── Certificate Extraction
   ├── SHA-256 Calculation
   ├── WASM Compiler Marker Validation
   ├── URL Extraction
   └── Network Security Config Analysis
   │
   ▼
Structured Analysis Report
   │
   ▼
Responsive Dashboard
   │
   ▼
JSON Export
```

## 🎯 Analysis Accuracy

SanAPK Analyzer distinguishes directly extracted metadata from heuristic findings.

| Analysis | Detection method |
|---|---|
| Package name | Manifest extraction |
| Application name | Manifest and resource resolution |
| Version information | Manifest extraction |
| APK SHA-256 | Cryptographic hashing |
| Certificate fingerprint | Certificate extraction and hashing |
| Permissions | Manifest extraction |
| SDK versions | Manifest extraction |
| DEX sizes | ZIP archive metadata |
| R8 compiler | Structured compiler markers |
| D8 compiler | Structured compiler markers |
| Obfuscation | Class and package naming heuristics |
| Minification | Indeterminate without additional build evidence |
| Embedded URLs | DEX string table analysis |
| Network security | Declared XML configuration |

### R8, D8 and Obfuscation

Compiler detection and obfuscation analysis are separate operations.

The analyzer examines structured compiler markers, class identifiers, package naming patterns, application namespaces and generated classes.

Obfuscation results may be classified as:

- Strong naming-pattern evidence
- Possible naming-pattern evidence
- No strong naming-pattern evidence
- Insufficient class sample
- Incomplete analysis

The absence of an R8 marker does not prove that R8 was not used. Similarly, short class names do not conclusively prove that ProGuard or R8 performed obfuscation.

## ⚠️ Limitations

- Full cryptographic APK signature verification is not currently implemented.
- Extracted signing certificates do not establish APK authenticity.
- R8 and D8 compiler markers may be removed or modified.
- Code shrinking and minification cannot always be conclusively verified from a compiled APK.
- Obfuscation detection is heuristic.
- Some uncommon Android resource configurations may remain unresolved.
- Embedded URLs do not necessarily represent active network connections.
- Network security analysis reflects declared configurations, not actual runtime behavior.
- Decoded XML is reconstructed from compiled binary XML and may differ from the original source formatting.
- Analysis is subject to browser memory and configured processing limits.
- SanAPK Analyzer is not a malware scanner, vulnerability scanner or full APK decompiler.

Exported reports may contain sensitive URLs, application metadata and configuration details. Review reports before sharing them publicly.

## 🧪 Security & Dependency Checks

Check dependencies for known security vulnerabilities:

```bash
pnpm audit
```

Check outdated dependencies:

```bash
pnpm outdated
```

Verify the production build:

```bash
pnpm build
```

For authoritative APK signature verification, use the official Android SDK `apksigner` tool:

```bash
apksigner verify --verbose --print-certs app.apk
```

Calculate an independent APK SHA-256 fingerprint:

```bash
sha256sum app.apk
```

## 🤝 Contributing

Contributions, bug reports and feature suggestions are welcome.

When reporting an issue, include:

- Browser and operating system
- Analyzer version
- APK size
- Relevant error messages
- Steps to reproduce the issue

Avoid publicly sharing private APK files, signing keys, credentials or sensitive application data.

## 📚 References

- [Android DEX File Format](https://source.android.com/docs/core/runtime/dex-format)
- [Android APK Signing](https://source.android.com/docs/security/features/apksigning)
- [Android App Manifest](https://developer.android.com/guide/topics/manifest/manifest-intro)
- [Android Network Security Configuration](https://developer.android.com/privacy-and-security/security-config)
- [Android R8 Optimization](https://developer.android.com/build/shrink-code)
- [APK Auditor](https://github.com/thecybersandeep/apkauditor)
- [Vibe Coded Apps](https://github.com/mskian/vibe-coded-apps)
- [WebAssembly](https://webassembly.org/)
- [Vite](https://vite.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Lucide](https://lucide.dev/)

## 👨‍💻 Author

**Santhosh Veer**

- GitHub: [@mskian](https://github.com/mskian)
- Website: [santhoshveer.com](https://santhoshveer.com/)

## 📜 License

MIT

---

**SanAPK Analyzer — Inspect locally. Understand deeply. Stay private.**

