# SmartPDF Office Suite — ONLYOFFICE integration

## What this provides

SmartPDF embeds the official ONLYOFFICE React editor component. The actual Word, spreadsheet, and presentation editing engine runs in a separate ONLYOFFICE Document Server. This is not a clone implemented in React.

The current integration scaffold supports:
- Create a blank DOCX or XLSX file in the browser and upload it to the Office API.
- Upload existing Office documents supported by the configured Document Server.
- Request a backend-signed editor configuration.
- Open the embedded editor in SmartPDF.
- Receive editor save callbacks and persist the updated file to the API's local Docker volume.

The first integration does not yet provide user authentication, multi-tenant authorization, file listing/version history UI, or production-grade storage.

## Architecture

- `frontend/`: React UI and `@onlyoffice/document-editor-react`.
- `office-server/`: Express API for upload, download, signed editor config, and save callbacks.
- `docker-compose.office.yml`: ONLYOFFICE Document Server and Office API on a shared private Docker network.
- `office_files`: named volume for the initial single-instance file store.

The browser accesses the API and Document Server using externally reachable URLs. The Document Server accesses the API through the internal Docker service name `office-api`.

## Local setup

1. Install Docker with Compose support.
2. Copy `.env.office.example` to the repository root as `.env`.
3. Replace `DOCUMENT_SERVER_JWT_SECRET` with a unique secret of at least 32 characters. Generate one with `openssl rand -hex 32`.
4. Start both services:

```bash
docker compose -f docker-compose.office.yml up -d --build
docker compose -f docker-compose.office.yml ps
```

5. Configure the frontend. Copy `frontend/.env.office.example` to `frontend/.env.local`.
6. Set `VITE_OFFICE_API_URL` to the browser-reachable URL for forwarded port 3001.
7. Set `VITE_DOCUMENT_SERVER_URL` to the browser-reachable URL for forwarded port 8080, ending with a slash.
8. Set the root `.env` `CORS_ORIGIN` to the exact frontend origin, then recreate the API service:

```bash
docker compose -f docker-compose.office.yml up -d --build office-api
```

9. Restart Vite after changing `.env.local`:

```bash
cd frontend
npm install
npm run build
npm run lint
npm run dev
```

In GitHub Codespaces, use the HTTPS forwarded URLs shown in the Ports panel for ports 3001 and 8080. Set port visibility to Private unless you have deliberately secured the service. The frontend origin in `CORS_ORIGIN` must match the browser origin exactly. Document Server must be reachable by the browser and the API must be reachable by Document Server through its internal Docker service name.

## API

- `GET /api/health`: API health.
- `POST /api/documents`: multipart upload; field name `file`.
- `GET /api/documents/:id/config`: signed ONLYOFFICE editor configuration.
- `GET /api/documents/:id/download`: source file download for Document Server.
- `POST /api/documents/:id/callback`: validates callback JWT and saves updated file.
- `GET /api/documents/:id`: basic document metadata.

## Security and production blockers

**Do not expose this initial scaffold publicly or upload real customer documents yet.** It is a development integration, not a production SaaS file service. It currently lacks:
- User authentication and authorization on every document endpoint.
- Tenant isolation and ownership checks.
- Malware scanning, quotas, rate limiting, audit logs, and retention controls.
- Per-user signed download URLs and robust callback replay/idempotency controls.
- Production object storage, database-backed metadata, backups, and version history.

Before production, add authentication and document ownership enforcement, move files to private S3/object storage, use short-lived scoped URLs, validate all callback claims and status transitions, restrict egress, and run security tests. Never place the Document Server JWT secret in a Vite variable or frontend bundle.

## Licensing

ONLYOFFICE Docs Community Edition is AGPLv3. ONLYOFFICE's licensing FAQ states that making a covered application available over a network can trigger source-disclosure obligations for the modified version and derivative works. Obtain legal review or a suitable commercial license before using it in a proprietary SaaS product. Confirm the exact edition and current licensing terms directly with ONLYOFFICE before launch.
