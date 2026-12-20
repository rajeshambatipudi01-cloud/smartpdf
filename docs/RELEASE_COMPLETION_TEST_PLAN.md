# SmartPDF release completion test plan

This branch adds a local-first document intelligence workspace. It does not add a hosted AI model or claim bank-statement parsing is authoritative.

## Implemented in this branch

- PDF text comparison between two versions. It reports added and removed selectable-text lines; it does not compare page geometry, images, signatures, or visual layout.
- Extractive sentence ranking from selectable PDF text. This is a local heuristic, not generative AI. Scanned PDFs require OCR first.
- Candidate bank transaction extraction using common date and amount patterns, basic keyword categories, source page number, and CSV export. Every row must be reviewed against the original statement. It is not bank-specific or balance-reconciled.
- Sequential multi-PDF text extraction with per-file success/failure, page and word counts, and a JSON manifest. Existing Bulk PDF Processing remains the richer OCR/batch workflow.
- Release acceptance checklist covering PDF integrity, OCR, redaction, privacy, and responsive/accessibility review.

## Required validation

Run from `frontend/`:

```bash
npm install
npm run build
npm run lint
```

Then test in the browser:

1. Compare two text PDFs with known added and removed sentences. Confirm identical documents show no differences. Repeat with reordered lines and page breaks; interpret results as text-line differences only.
2. Analyze a text PDF and compare the ranked summary with the source. Test a scanned PDF and confirm the UI tells the user to run OCR.
3. Test transaction extraction against at least two statement formats, including debit/credit markers and dates with different formats. Check every amount, direction, category, and source page against the original. Do not rely on totals until statement opening/closing balance reconciliation exists.
4. Batch a mix of valid, empty, corrupt, and password-protected PDFs. Confirm each file reports its own outcome and successful files remain available when another fails.
5. Test all workflows at narrow mobile widths and with keyboard-only navigation.
6. Re-test existing merge, split, rotate, crop, reorder, OCR, conversion, and redaction exports. For redaction, rendered-page review is mandatory; absence of selectable text alone does not prove sensitive content was covered.

## Known limitations / follow-up gates

- A true AI summary or semantic extraction requires an explicitly configured model/provider, consent UX, secure key handling, retention policy, and server-side controls. Do not put API keys in frontend code.
- Bank parser needs bank-specific fixtures, robust column/row reconstruction, debit-credit column detection, duplicate detection, and opening/closing balance reconciliation before production use.
- PDF comparison is text-only and currently treats each extracted text line as a comparison unit.
- The batch tab extracts selectable text only; use the existing Bulk PDF Processing workspace for OCR and its richer exports.
- Automated browser tests and cross-device verification are not claimed as complete by this branch.
