import { Terminal, ShieldCheck, ArrowLeft, AlertTriangle } from "lucide-react";

interface KaliTerminalProps {
  onBack: () => void;
}

export default function KaliTerminal({ onBack }: KaliTerminalProps) {
  const gatewayUrl = import.meta.env.VITE_KALI_WORKSPACE_URL?.trim();

  return (
    <section className="recent-section" style={{ maxWidth: 1000 }}>
      <div className="section-heading">
        <div>
          <h1><Terminal size={25} /> Kali Terminal</h1>
          <p>Secure Kali Linux terminal workspace.</p>
        </div>
        <button className="nav-item" onClick={onBack}>
          <ArrowLeft size={18} /> Back
        </button>
      </div>

      <div className="tool-card" style={{ padding: 24 }}>
        <ShieldCheck size={30} />
        <h2>Secure terminal connection</h2>

        {gatewayUrl ? (
          <>
            <p>Gateway URL is configured. Authentication and session availability must still be verified by the gateway.</p>
            <a href={gatewayUrl} target="_blank" rel="noopener noreferrer">
              Open Kali gateway
            </a>
          </>
        ) : (
          <>
            <AlertTriangle size={24} />
            <p>Kali terminal gateway is not configured.</p>
            <p>Connect a protected HTTPS gateway before starting a terminal session.</p>
          </>
        )}
      </div>
    </section>
  );
}
