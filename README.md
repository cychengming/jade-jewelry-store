# jade-jewelry-store

Bilingual (**English + Chinese**) **Fine Jewelry & Natural Jade** cross-border e-commerce monorepo (**YUEXI ATELIER**) — designed for a **Mainland China entity** serving **Southeast Asia (SEA)** and global collectors.

> See [docs/architecture-blueprint.md](docs/architecture-blueprint.md) for the complete system architecture, PostgreSQL/Flyway data model, Airwallex/Antom SEA payment design, hybrid inventory model, and security guardrails.

## Monorepo Layout

```text
jade-jewelry-store/
├── docs/               # Architecture blueprint, Airwallex sandbox, Cloudflare R2/Stream media, and GCP Cloud Run guides
├── frontend/           # Next.js 15 App Router, React 19, TypeScript 5.8, Tailwind CSS v4 (output: "standalone"; Storefront / + Hidden Admin /admin)
├── backend/            # Java 25, Spring Boot 4.1.2, PostgreSQL 16, Flyway (V1–V5), Airwallex payments, Cloudflare R2/Stream media, Resend email outbox
├── docker-compose.yml  # Local PostgreSQL 16 + optional full-stack Docker orchestration (--profile full)
└── .github/workflows/  # CI (backend-verify, frontend-verify), CodeQL, Release Please, and Cloud Run deployment (asia-southeast1)
```

## Quick Start

### Option 1: Local Dev (PostgreSQL in Docker + Local Backend & Frontend)

1. Start local PostgreSQL 16:
   ```bash
   docker compose up -d postgres
   ```
2. Start the Spring Boot API (requires Java 25; Flyway runs `V1`–`V5` automatically):
   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```
   On Windows PowerShell, use `.\mvnw.cmd spring-boot:run`.
3. Start the Next.js frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Option 2: Full-Stack Containers

```bash
docker compose --profile full up --build
```

### Key Local Endpoints

- **Customer Storefront (`EN / 中文`):** `http://localhost:3000`
- **Guest Order Lookup:** `http://localhost:3000/orders/lookup`
- **Admin Portal (Staff-only, hidden from customer UI):** `http://localhost:3000/admin`
  - Protected by Next.js middleware, HMAC-SHA256 `HttpOnly` cookie (`/admin/login`), BCrypt + optional TOTP 2FA, and DB-backed rate limiting.
  - In production, isolate `/admin` onto a dedicated subdomain (`ADMIN_ALLOWED_HOSTS=studio.yuexiatelier.com`) behind Cloudflare Access.
- **Backend API & Readiness Probe:** `http://localhost:8080/actuator/health/readiness`

## Documentation

- [Architecture & MVP Blueprint](docs/architecture-blueprint.md)
- [Backend Service README](backend/README.md)
- [Airwallex Sandbox Setup](docs/airwallex-sandbox-setup.md)
- [Cloudflare R2 & Stream Setup](docs/cloudflare-media-setup.md)
- [GCP Cloud Run Deployment Guide](docs/gcp-deployment-guide.md)
