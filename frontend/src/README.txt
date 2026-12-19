StatementAI Privacy Tools - first implementation

Files:
- App.tsx: adds a local text-pattern scan page to the existing dashboard.
- App.css: current stylesheet, unchanged.
- sessionStorage.ts: supplied current IndexedDB module, unchanged.
- redactionExport.ts: supplied redaction export helper, included for reference; this first privacy scan does not invoke it.

Install:
1. Back up your current frontend/src/App.tsx.
2. Replace frontend/src/App.tsx with the supplied App.tsx.
3. Do not replace sessionStorage.ts or App.css; they are included for reference only.
4. Run npm run build from the frontend directory.

Privacy scan:
- Runs in the browser using PDF.js.
- Checks text extracted from PDFs for common patterns: PAN-like identifiers, Aadhaar-like number strings, IFSC codes, email addresses, Indian mobile numbers, and long numeric identifiers.
- Masks detected values in the result list.
- Does not alter, save, upload, or redact the source PDF.
- Detection is heuristic. False positives and false negatives are possible. Scanned/image-only PDFs without a text layer may not be detected.
- Use synthetic PDFs for testing. Browser storage is not encrypted.
