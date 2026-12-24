import { useRef, useState } from "react";
import { ArrowLeft, FileLock2, ShieldCheck, UploadCloud } from "lucide-react";

import wasmUrl from "@soulehshaikh99/qpdf-wasm/dist/qpdf.wasm?url";

type Props = { onBack: () => void };

export default function PDFUnlock({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function chooseFile(next?: File) {
    if (busy) return;
    setError("");
    setMessage("");
    if (!next) return;
    if (next.type !== "application/pdf" && !next.name.toLowerCase().endsWith(".pdf")) {
      setError("Choose a valid PDF file.");
      return;
    }
    if (next.size === 0) { setError("The selected PDF is empty."); return; }
    if (next.size > 50 * 1024 * 1024) { setError("PDF security tools are limited to 50 MB per file."); return; }
    setFile(next);
  }

  async function unlockPdf() {
    if (!file) {
      setError("Choose a PDF file first.");
      return;
    }
    if (!password) {
      setError("Enter the PDF's existing password.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    let qpdf: Awaited<ReturnType<(typeof import("@soulehshaikh99/qpdf-wasm"))["default"]>> | undefined;
    try {
      const { default: createQpdf } = await import("@soulehshaikh99/qpdf-wasm");
      qpdf = await createQpdf({ locateFile: () => wasmUrl });
      const inputPath = "/smartpdf-locked-input.pdf";
      const outputPath = "/smartpdf-unlocked-output.pdf";
      qpdf.FS.writeFile(inputPath, new Uint8Array(await file.arrayBuffer()));

      const exitCode = qpdf.callMain([
        `--password=${password}`,
        "--decrypt",
        inputPath,
        outputPath,
      ]);
      if (exitCode !== 0 && exitCode !== 3) {
        throw new Error("Could not unlock this PDF. Check the password and make sure the file is valid.");
      }

      const output = qpdf.FS.readFile(outputPath);
      if (output.length < 8 || new TextDecoder().decode(output.subarray(0, 5)) !== "%PDF-") {
        throw new Error("The PDF security operation did not produce a valid PDF file.");
      }
      const safeBytes = output.slice().buffer as ArrayBuffer;
      const blob = new Blob([safeBytes], { type: "application/pdf" });
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `${file.name.replace(/\.pdf$/i, "")}-unlocked.pdf`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);
      setMessage("Unlocked PDF downloaded. Open it to verify it no longer asks for a password.");
      setPassword("");
    } catch (err) {
      const detail = err instanceof Error ? err.message : "";
      setError(detail && !/password|encrypt|qpdf/i.test(detail)
        ? detail
        : "Could not unlock this PDF. The password may be incorrect, or the file may use unsupported encryption.");
    } finally {
      try {
        qpdf?.FS.unlink("/smartpdf-locked-input.pdf");
        qpdf?.FS.unlink("/smartpdf-unlocked-output.pdf");
      } catch {
        // A failed operation may not have created both virtual files.
      }
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "28px 24px", color: "var(--text, #172033)" }}>
      <button className="converter-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
      <header style={{ display: "flex", alignItems: "center", gap: 14, margin: "24px 0" }}>
        <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: 14, background: "#e9eaff", color: "#5145cd" }}><FileLock2 size={26} /></span>
        <div>
          <h1 style={{ margin: 0 }}>Unlock PDF</h1>
          <p style={{ margin: "6px 0 0", color: "#778198" }}>Remove PDF password encryption when you know the existing password.</p>
        </div>
      </header>

      <section style={{ padding: 24, border: "1px solid var(--border, #dce2ec)", borderRadius: 16, background: "var(--card, #fff)", display: "grid", gap: 18 }}>
        <input ref={inputRef} hidden type="file" accept="application/pdf,.pdf" onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = ""; }} />
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} style={{ width: "100%", minHeight: 115, border: "2px dashed #b9c4d8", borderRadius: 14, background: "#f8faff", color: "#334155", cursor: "pointer", display: "grid", placeContent: "center", gap: 8 }}>
          <UploadCloud size={29} />
          <strong>{file ? file.name : "Choose a password-protected PDF"}</strong>
          <span style={{ color: "#78849a" }}>Select the PDF you want to unlock · Maximum 50 MB</span>
        </button>

        <label style={{ display: "grid", gap: 7, fontWeight: 600, fontSize: 14 }}>
          Existing PDF password
          <input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter the current password" style={{ width: "100%", minHeight: 44, boxSizing: "border-box", padding: "10px 12px", border: "1px solid var(--border, #cbd5e1)", borderRadius: 9, background: "var(--card, #fff)", color: "inherit" }} />
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#64748b" }}>
          <input type="checkbox" checked={showPassword} onChange={event => setShowPassword(event.target.checked)} />
          Show password
        </label>

        <button className="converter-run" onClick={unlockPdf} disabled={busy || !file || !password}>
          <ShieldCheck size={18} /> {busy ? "Unlocking PDF..." : "Unlock PDF"}
        </button>
        {error && <p role="alert" style={{ color: "#dc2626", margin: 0 }}>{error}</p>}
        {message && <p role="status" style={{ color: "#15803d", margin: 0 }}>{message}</p>}
        <p style={{ margin: 0, color: "#778198", fontSize: 13, lineHeight: 1.6 }}>
          This tool only removes encryption when you provide a valid password. It does not crack or bypass passwords. Processing happens locally in your browser; your PDF and password are not uploaded.
        </p>
      </section>
    </main>
  );
}
