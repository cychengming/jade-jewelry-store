# jade-jewelry-store

Bilingual (**English + Chinese**) **Fine Jewelry & Natural Jade** cross-border e-commerce monorepo — designed for a **Mainland China entity** serving **Southeast Asia (SEA)** and global collectors.

> See [docs/architecture-blueprint.md](docs/architecture-blueprint.md) for the complete system architecture, PostgreSQL/Flyway data model, Airwallex/Antom SEA payment design, hybrid inventory model, and security guardrails.

## Monorepo Layout

```text
jade-jewelry-store/
├── docs/              # Architecture & MVP blueprint
├── frontend/          # Next.js App Router, TypeScript, Tailwind CSS (Storefront / + Hidden Admin /admin)
├── backend/           # Spring Boot 3 + PostgreSQL + Flyway (Planned — Phase 1)
└── docker-compose.yml # Local PostgreSQL + full-stack orchestration (Phase 1)
```

## Quick Start (Frontend UI Prototype)

```bash
cd frontend
npm install
npm run dev
```

- **Customer Storefront (`EN / 中文`):** `http://localhost:3000`
- **Guest Order Lookup:** `http://localhost:3000/orders/lookup`
- **Admin Portal (Staff-only, hidden from customer UI):** `http://localhost:3000/admin`
  - Protected by Next.js middleware + HMAC-SHA256 signed `HttpOnly` cookie (`/admin/login`).
  - In production, isolate `/admin` onto a dedicated subdomain (`ADMIN_ALLOWED_HOSTS=studio.yuexiatelier.com`) behind Cloudflare Access.
