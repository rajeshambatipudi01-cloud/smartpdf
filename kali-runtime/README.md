# SmartPDF Kali runtime

This directory defines the deployment boundary for the Kali workspace. The browser UI is only a client; it does not start containers or grant desktop access.

## Required production topology

`SmartPDF frontend -> authenticated session gateway -> private runtime network -> per-session Kali container/VM`

- Keep the runtime on infrastructure separate from GitHub Pages and the SmartPDF office-server process.
- The gateway authenticates the SmartPDF user, creates a session, verifies ownership on every request, and proxies WebSocket traffic to that session only.
- Issue short-lived, single-use session credentials. Do not put long-lived VNC passwords or container identifiers in browser storage.
- Do not expose TCP 5900 or an unauthenticated noVNC/WebSocket endpoint to the public internet.
- Do not mount the Docker socket, SmartPDF source tree, production storage, or host credentials into the Kali runtime.
- Apply per-session CPU, memory, process, storage, and lifetime limits; destroy idle/expired sessions and their temporary volumes.
- Restrict outbound network access by default and log session lifecycle events without recording secrets or terminal contents.
- Prefer disposable per-session storage. Any file export to SmartPDF must pass through a separately authenticated, size-limited upload endpoint.

## Initial scope

The first integration is a connection screen and deployment contract. It does not claim to provision sessions until a gateway with authentication and lifecycle enforcement is deployed.

Set `VITE_KALI_WORKSPACE_URL` to the HTTPS gateway landing URL only after the gateway is protected by the authentication and session controls above.

## APK analysis boundary

Begin with static inspection only (for example, metadata and decompilation). Treat every uploaded APK as untrusted. Dynamic execution/emulation requires a stronger disposable VM boundary, explicit network policy, and a separate security review.

## Deployment decision still required

Choose the runtime host (for example, a dedicated AWS EC2 host or a managed container/VM platform), identity integration, concurrency limits, and allowed egress before implementing the session broker. GitHub Pages cannot host a persistent Kali desktop.
