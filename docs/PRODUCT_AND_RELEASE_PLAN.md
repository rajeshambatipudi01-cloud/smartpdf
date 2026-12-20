# SmartPDF — Product and Release Plan

## Product goal

SmartPDF is a free-first, local-first PDF and document productivity workspace. The initial release should help people organize, convert, inspect, annotate, protect, and understand documents without requiring a paid account.

The product must not claim that a document is authentic or bank-issued. Editing tools should be clearly described as tools for working on copies, adding annotations, correcting OCR output, and protecting private information.

## Launch principles

1. **Free during launch:** no payment gateway, subscription wall, or credit deductions.
2. **Local-first by default:** process documents in the browser where practical. Do not upload document contents to a server unless a future feature clearly requires it and the user explicitly consents.
3. **No silent data loss:** preserve the source file, make export explicit, and warn before destructive operations.
4. **Honest capability labels:** distinguish searchable text from OCR text, annotations from edits to original PDF text, and visual masking from verified permanent redaction.
5. **Accessible and understandable:** keyboard-operable controls, readable contrast, clear progress, actionable errors, and mobile-friendly layouts.
6. **Monetization-ready, not monetized:** future plan checks may be added behind a server-side feature entitlement service. Do not add payment code until the product owner approves it.

## Feature areas

### PDF workspace
- Open and preview PDFs.
- Page navigation, zoom, fit-to-page, and fit-to-width.
- Search selectable text.
- Add notes, highlights, shapes, and replacement-style visual annotations.
- Undo and redo supported editing actions.
- Save workspace state locally and reopen recent documents.
- Export a new output file without overwriting the original.

### PDF utilities
- Merge, split, rotate, reorder, crop, and add page numbers.
- Add or remove supported PDF protection.
- Edit metadata.
- Convert PDF pages to images and images to PDF.
- OCR scanned documents and expose extracted text for review.
- Convert supported office and image formats.

### AI and analysis (future capability gates)
- Document summaries and structured extraction.
- Compare two document versions and show changed regions or text.
- Batch processing with per-file status and downloadable results.
- Transaction extraction and categorization from user-provided statements, with source references and an explicit review step.

### Privacy and security
- Redaction must remove the underlying text and image content, not merely paint a rectangle over it.
- Do not describe a redaction as permanent until text extraction, copy/paste, search, and rendered-page checks confirm the sensitive content is absent.
- Avoid logging document contents, extracted personal data, passwords, or access tokens.
- Clear temporary object URLs, workers, and large buffers when a document is closed.
- Explain local browser storage limits and provide a way to remove saved documents.

## Reliability requirements

Every processing tool should provide:

- File type and size validation before processing.
- A clear error for corrupt, encrypted, unsupported, or empty input.
- A visible processing state and prevention of duplicate submissions.
- Cancellation where the underlying operation supports it.
- A clear success state with the output filename and size.
- A failure state that preserves the original input and gives a next step.
- No false success message if output generation or download fails.

## Release acceptance checklist

### Build and code quality
- [ ] `npm run build` passes with no TypeScript errors.
- [ ] Lint passes or remaining warnings are documented and triaged.
- [ ] No secrets, API keys, or private sample documents are committed.
- [ ] Lazy-loaded tools render a useful error state if a chunk fails to load.

### PDF integrity
- [ ] Valid single-page and multi-page PDFs open.
- [ ] Corrupt, empty, and password-protected PDFs fail with clear messages.
- [ ] Merge, split, rotate, crop, and reorder produce files that reopen.
- [ ] Exported page count and page dimensions match the selected operation.
- [ ] Source files remain unchanged.
- [ ] Annotation export is visually checked at different zoom levels.

### OCR and conversion
- [ ] OCR output is marked as machine-recognized and reviewable.
- [ ] Low-confidence or unsupported input is not presented as verified data.
- [ ] Converted files open in their target applications.
- [ ] Unsupported layouts and fonts are disclosed rather than silently misrepresented.

### Security and privacy
- [ ] Redaction is tested by rendering, text extraction, search, and copy/paste.
- [ ] Passwords and document contents are not written to application logs.
- [ ] Local saved documents can be deleted by the user.
- [ ] External processing, if introduced later, requires explicit consent and a retention policy.

### User experience
- [ ] Every tool has an empty, loading, success, and failure state.
- [ ] Controls have accessible labels and keyboard focus.
- [ ] Narrow-screen layouts remain usable.
- [ ] Destructive actions have confirmation or a reversible workflow.

## Suggested delivery sequence

1. Stabilize the existing editor and utility tools; resolve build and runtime errors.
2. Standardize file validation, progress, error, and export feedback across tools.
3. Add automated tests for core document operations and output integrity.
4. Verify redaction semantics and clearly separate secure redaction from visual masking.
5. Improve OCR and conversion quality with representative test files.
6. Add document comparison, batch processing, and AI extraction after the core reliability gates pass.
7. Launch free; measure successful processing, failure rate, repeat use, and support issues.
8. Consider payment only after usage and reliability data justify it.

## Product metrics to track before monetization

- Processing success rate by tool.
- Export validation failure rate.
- Median processing time by file size and page count.
- Crash and unhandled-error rate.
- Repeat usage and tool adoption.
- User-reported defects and time to resolution.

Do not set arbitrary success targets without collecting a baseline from real usage.
