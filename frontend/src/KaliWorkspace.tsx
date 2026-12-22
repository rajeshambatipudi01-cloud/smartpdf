import React from "react";
import { ArrowLeft, ExternalLink, LockKeyhole, Monitor, ShieldAlert, Terminal } from "lucide-react";
import "./KaliWorkspace.css";

type Props = { onBack: () => void };

const workspaceUrl = import.meta.env.VITE_KALI_WORKSPACE_URL?.trim();

export default function KaliWorkspace({ onBack }: Props) {
  const configured = Boolean(workspaceUrl);

  return (
    <section className="kali-page">
      <header className="kali-header">
        <button type="button" className="secondary-button" onClick={onBack}>
          <ArrowLeft size={16} /> Back to SmartPDF
        </button>
        <div className="kali-brand">
          <span className="kali-brand-icon"><Terminal size={21} /></span>
          <div><h1>Kali Workspace</h1><p>Isolated browser-based security lab</p></div>
        </div>
        <span className={`kali-status ${configured ? "configured" : "offline"}`}>
          {configured ? "Gateway configured" : "Not connected"}
        </span>
      </header>

      <main className="kali-content">
        <div className="kali-intro">
          <span className="kali-eyebrow">SMARTPDF · SECURITY WORKSPACE</span>
          <h2>Run security tools in an isolated environment.</h2>
          <p>Use a separately hosted Kali runtime. SmartPDF does not run security tools inside the document server.</p>
        </div>

        {configured ? (
          <section className="kali-connect-card">
            <div className="kali-card-icon"><Monitor size={25} /></div>
            <h3>Workspace gateway configured</h3>
            <p>The gateway URL is present. A secure session broker must authenticate the user and issue a short-lived, session-scoped access URL before the desktop can be opened.</p>
            <a className="primary-button" href={workspaceUrl} target="_blank" rel="noreferrer">
              Open workspace gateway <ExternalLink size={15} />
            </a>
          </section>
        ) : (
          <section className="kali-connect-card">
            <div className="kali-card-icon"><LockKeyhole size={25} /></div>
            <h3>Runtime is not configured</h3>
            <p>Connect a separately deployed, authenticated workspace gateway by setting <code>VITE_KALI_WORKSPACE_URL</code> in the frontend environment.</p>
            <span className="kali-muted">No VNC port or unauthenticated desktop endpoint is exposed by this frontend.</span>
          </section>
        )}

        <div className="kali-security-grid">
          <article><ShieldAlert size={19} /><strong>Isolation first</strong><p>Run each user session in a dedicated container or VM with resource limits and a disposable filesystem.</p></article>
          <article><LockKeyhole size={19} /><strong>Authenticated access</strong><p>Put noVNC behind a session gateway. Never publish raw VNC or an unauthenticated WebSocket.</p></article>
          <article><Terminal size={19} /><strong>Static APK analysis</strong><p>Start with file inspection and static analysis. Do not execute uploaded APKs in the shared workspace.</p></article>
        </div>
      </main>
    </section>
  );
}
