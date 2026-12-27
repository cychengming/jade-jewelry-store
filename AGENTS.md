# YUEXI ATELIER (Jade & Fine Jewelry Store) — Agent & Engineering Rules

## Architecture & Stack
- **Monorepo:** `frontend/` (Next.js 15 App Router, TypeScript, Tailwind CSS v4, `output: "standalone"`) + `backend/` (Java 25, Spring Boot 4.1.2, Flyway, PostgreSQL 16).
- **Target Entity & Market:** Mainland China registered entity serving Southeast Asia (Singapore, Malaysia, Thailand, Indonesia) and global collectors.
- **Payments:** Provider-agnostic `PaymentGateway` with **Airwallex** primary (PayNow SG, SEA wallets, Alipay+, WeChat Pay, Cards) and **DAP** incoterms disclosure. Never assume Stripe is available.
- **Media:** Cloudflare R2 (1:1 studio photos & 4:3 certificates) + Cloudflare Stream (adaptive HLS intro videos).

## Security & Authorization Invariants
- Never expose `/admin` links in customer-facing storefront UI or `robots.txt`.
- Protect all `/api/admin/**` routes (except `/api/admin/auth/login` and `/api/admin/auth/logout`) with `ROLE_ADMIN` verified via HMAC-SHA256 `HttpOnly` cookie (`yuexi_admin_session`).
- Never trust client-supplied prices, shipping fees, or stock counts — always calculate totals server-side from PostgreSQL and lock variant rows with `SELECT ... FOR UPDATE`.
- Verify all incoming payment webhooks with constant-time HMAC-SHA256 signature verification and deduplicate via `processed_webhook_events`.
- Never commit secret keys, `.env` files, or GCP service account JSON files.

## Bilingual & UI Purity
- Customer-facing storefront views must be 100% pure single-language (`EN` or `中文`) with no mixed EN+ZH titles.
- Enforce the bilingual **Publish-Gate** (both EN & ZH copy + at least one `READY` 1:1 photo required for `PUBLISHED`; incomplete items stay `DRAFT`).
- Never run `next build` into `frontend/.next` while a user's `npm run dev` is running — always use `NEXT_DIST_DIR=.next-verify`, restore `frontend/tsconfig.json`, and clean up `.next-verify`.

## Database & Flyway Migrations
- Always use strictly increasing `V<n>__description.sql` filenames in `backend/src/main/resources/db/migration/`.
- Never modify an already-applied migration; create a new migration instead.

## Spring Boot Startup & Wiring Guardrails (Post-Incident `v0.1.2`)
- **Single-constructor `@ConfigurationProperties` records:** Never add overloaded convenience constructors to `@ConfigurationProperties` records (such as `AppProperties`) without `@ConstructorBinding`; use static factory methods (e.g., `AppProperties.of(...)`) instead. In `v0.1.2`, an extra 4-arg constructor on `AppProperties` caused Spring Boot 4 to fall back to no-arg instantiation and crash on Cloud Run (`NoSuchMethodException: AppProperties.<init>()`) while plain `new ...()` unit tests still passed.
- **Multi-constructor Spring beans:** Any `@Service`, `@Component`, or `@RestController` with more than one constructor (e.g., adding a `Clock` constructor for tests) MUST annotate the Spring-managed constructor with `@Autowired`.
- **Full context-boot test required:** Never rely solely on plain `new ...()` unit tests when adding or changing `@ConfigurationProperties`, Spring beans, or `application.yml`. Keep `JadeStoreApplicationContextTest` (`@SpringBootTest(webEnvironment = RANDOM_PORT)` verifying `/actuator/health/readiness`) passing in CI before merging.

## Commits, Pull Requests & CI/CD
- **Pull Requests Required (never push directly to `main`):** For every change targeting `main`, always create a dedicated branch (`feat/...`, `fix/...`, `docs/...`, `ci/...`, `refactor/...`), push the branch, and open a Pull Request into `main` so **CI** (`backend-verify`, `frontend-verify`) and **CodeQL** run and pass green before merging.
- **Conventional Commits (required for Release Please):** Format every git commit message and PR title as `<type>(<optional-scope>): <short imperative summary>`:
  - `feat:` — new user-facing capability (minor bump)
  - `fix:` — bug fix (patch bump)
  - `perf:` — performance improvement (patch bump)
  - `refactor:` — code refactoring (patch bump)
  - `chore:`, `docs:`, `test:`, `ci:` — maintenance, docs, tests, or CI changes
- **Red → Green bug fixes:** Reproduce bugs with a failing test before fixing production code; never delete `@Test` methods or weaken assertions to make CI pass.
- **Deployments:** Cloud Run deployments (`asia-southeast1`) are triggered via Release Please semver tags (`v*.*.*`) or manual `workflow_dispatch`, authenticated via keyless GCP Workload Identity Federation.
