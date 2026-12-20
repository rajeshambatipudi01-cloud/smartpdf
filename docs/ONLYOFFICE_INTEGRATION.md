# SmartPDF Office Suite — ONLYOFFICE integration

## Architecture

- React frontend embeds ONLYOFFICE Docs using the official React component.
- `office-server/` owns uploads, file downloads, editor configuration signing, and save callbacks.
- ONLYOFFICE Document Server runs as a separate Docker service.
- The backend stores Office files on local disk for the initial single-instance development deployment.

## Required environment

Copy `office-server/.env.example` to `office-server/.env` and configure:

- `APP_PUBLIC_URL`: backend URL reachable by the Document Server.
- `DOCUMENT_SERVER_URL`: Document Server URL reachable by the browser and backend.
- `DOCUMENT_SERVER_JWT_SECRET`: the same high-entropy secret configured in Document Server. Never expose it to Vite or commit it.
- `CORS_ORIGIN`: exact frontend origin.

For local Docker development, the Document Server container must reach the backend through a Docker-network address, not its own `localhost`. Configure `APP_PUBLIC_URL` accordingly and place both services on a shared Docker network before testing callbacks.

## Start Document Server

Set `DOCUMENT_SERVER_JWT_SECRET` in the environment, then run:

```bash
docker compose -f docker-compose.office.yml up -d
```

The image is large and needs adequate memory and disk. Do not attempt this on a low-resource Codespaces instance without checking available resources.

## Start API

```bash
cd office-server
npm install
cp .env.example .env
# Edit .env with reachable service URLs and the shared JWT secret.
npm run dev
```

## Integration contract

- `POST /api/documents` multipart field `file` uploads supported Office files.
- `GET /api/documents/:id/config` returns signed editor configuration.
- `GET /api/documents/:id/download` serves the source file to Document Server.
- `POST /api/documents/:id/callback` validates the callback JWT and persists the saved file.

## Security and production blockers

This initial API is a local development scaffold, not a public SaaS deployment. It has no user authentication, tenant isolation, authorization model, malware scanning, quota enforcement, or durable object storage. Do not expose it to the public internet or store real customer documents until those controls are implemented. Use private S3/object storage and authenticated, short-lived download URLs for production.

ONLYOFFICE Docs Community Edition is AGPLv3. Network use in a SaaS product can trigger source-disclosure obligations for the covered application/derivative works. Obtain legal review or a suitable commercial license before proprietary commercial deployment. Developer Edition and Community Edition feature/licensing terms differ; verify current terms with ONLYOFFICE.
