# Google Cloud Run Deployment Guide (`jade-jewelry-store`)

This guide walks through the one-time Google Cloud setup to deploy both **`jade-store-backend`** (Java 25 + Spring Boot 4.1.2) and **`jade-store-frontend`** (Next.js 15 standalone) via `.github/workflows/deploy-cloud-run.yml`.

## Do You Need a Separate GCP Project?

**No — reusing your existing GCP project is recommended for launch:**
- You can create a separate **`jade_store` database + `jade_user` role** inside your existing Cloud SQL PostgreSQL 16 instance (avoids paying for a second Cloud SQL instance).
- Billing, Cloud Run, Artifact Registry, Secret Manager, and Workload Identity Federation are already enabled.
- App isolation is still enforced via a dedicated runtime service account (`jade-store-run`), dedicated Secret Manager secrets (`jade-*`), and a dedicated Artifact Registry repository (`jade-jewelry-store`).

> [!TIP]
> **Region choice:** If you reuse your existing Cloud SQL instance in `us-west1`, set `GCP_REGION=us-west1` so Cloud Run and PostgreSQL stay in the same region (avoiding cross-region DB latency). When SEA traffic grows, you can provision a dedicated Cloud SQL instance in `asia-southeast1` (Singapore) and switch `GCP_REGION=asia-southeast1`.

---

## Step 1: Set Shell Variables

Replace the placeholder values with your GCP project details (PowerShell or bash):

```bash
export GCP_PROJECT_ID="your-gcp-project-id"
export GCP_PROJECT_NUMBER="$(gcloud projects describe "$GCP_PROJECT_ID" --format='value(projectNumber)')"
export GCP_REGION="us-west1"                       # Match your Cloud SQL region (or asia-southeast1)
export CLOUD_SQL_INSTANCE="your-sql-instance-name" # e.g. currency-analyzer
export AR_REPO="jade-jewelry-store"
export DEPLOY_SA="your-existing-deploy-sa@${GCP_PROJECT_ID}.iam.gserviceaccount.com"
export WIF_POOL_ID="your-existing-wif-pool-id"
```

---

## Step 2: Create Separate Database & User in Existing Cloud SQL

```bash
# 1. Create the dedicated database
gcloud sql databases create jade_store \
  --instance="$CLOUD_SQL_INSTANCE" \
  --project="$GCP_PROJECT_ID"

# 2. Generate a strong password and create the dedicated DB user
export JADE_DB_PASSWORD="$(openssl rand -base64 24)"
gcloud sql users create jade_user \
  --instance="$CLOUD_SQL_INSTANCE" \
  --password="$JADE_DB_PASSWORD" \
  --project="$GCP_PROJECT_ID"
```

---

## Step 3: Create Dedicated Artifact Registry Repo

```bash
gcloud artifacts repositories create "$AR_REPO" \
  --repository-format=docker \
  --location="$GCP_REGION" \
  --description="YUEXI ATELIER Jade & Fine Jewelry Store images" \
  --project="$GCP_PROJECT_ID"
```

---

## Step 4: Create Dedicated Runtime Service Account (`jade-store-run`)

```bash
gcloud iam service-accounts create jade-store-run \
  --display-name="Jade Store Cloud Run Runtime" \
  --project="$GCP_PROJECT_ID"

export RUN_SA="jade-store-run@${GCP_PROJECT_ID}.iam.gserviceaccount.com"

# Allow Cloud Run backend to connect to Cloud SQL
gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="serviceAccount:${RUN_SA}" \
  --role="roles/cloudsql.client"

# Allow deploy SA to impersonate jade-store-run during deployment
gcloud iam service-accounts add-iam-policy-binding "$RUN_SA" \
  --project="$GCP_PROJECT_ID" \
  --member="serviceAccount:${DEPLOY_SA}" \
  --role="roles/iam.serviceAccountUser"
```

---

## Step 5: Create Secret Manager Secrets (`jade-*`)

Never reuse DB passwords, session secrets, or payment keys across repositories.

```bash
export JADE_SESSION_SECRET="$(openssl rand -hex 32)"

# Create secrets
printf '%s' "$JADE_DB_PASSWORD"      | gcloud secrets create jade-db-password           --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' "$JADE_SESSION_SECRET"   | gcloud secrets create jade-admin-session-secret  --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' "whsec_change_me_later"  | gcloud secrets create jade-airwallex-webhook-secret --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' ""                       | gcloud secrets create jade-airwallex-client-id   --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' ""                       | gcloud secrets create jade-airwallex-api-key     --data-file=- --project="$GCP_PROJECT_ID"

# Grant jade-store-run access ONLY to jade-* secrets
for SECRET in jade-db-password jade-admin-session-secret jade-airwallex-webhook-secret jade-airwallex-client-id jade-airwallex-api-key; do
  gcloud secrets add-iam-policy-binding "$SECRET" \
    --project="$GCP_PROJECT_ID" \
    --member="serviceAccount:${RUN_SA}" \
    --role="roles/secretmanager.secretAccessor"
done
```

> [!NOTE]
> Leave `jade-airwallex-client-id` and `jade-airwallex-api-key` empty until your Airwallex Sandbox/Production account is approved — the backend automatically runs in local-sandbox payment mode until both are populated. Update them anytime with `gcloud secrets versions add <secret-name> --data-file=-`.

---

## Step 6: Allow `jade-jewelry-store` on Your Existing Workload Identity Federation

```bash
gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" \
  --project="$GCP_PROJECT_ID" \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/${GCP_PROJECT_NUMBER}/locations/global/workloadIdentityPools/${WIF_POOL_ID}/attribute.repository/cychengming/jade-jewelry-store"
```

*(If your WIF Provider has an `attribute-condition` restricted to a single repository, update it to `assertion.repository_owner == 'cychengming'` so both repositories can authenticate via OIDC.)*

---

## Step 7: Configure GitHub Repository Variables & Secrets

In **GitHub → `cychengming/jade-jewelry-store` → Settings → Secrets and variables → Actions**:

### Repository Secrets
| Name | Value |
|---|---|
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | Same WIF provider resource path from your other repo |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | Same `$DEPLOY_SA` email |
| `RELEASE_PLEASE_TOKEN` | Fine-grained GitHub PAT scoped to `jade-jewelry-store` with **Contents: Read and write** and **Pull requests: Read and write** (so Release Please PRs automatically trigger `CI` / `verify` and `CodeQL` under `main` branch protection) |

### Repository Variables
| Name | Value |
|---|---|
| `GCP_CLOUD_RUN_DEPLOY_ENABLED` | `true` |
| `GCP_PROJECT_ID` | Your `$GCP_PROJECT_ID` |
| `GCP_REGION` | `us-west1` *(match Cloud SQL)* or `asia-southeast1` |
| `AR_REPO` | `jade-jewelry-store` |
| `CLOUD_SQL_CONNECTION_NAME` | `<project>:<region>:<instance>` |
| `FRONTEND_PUBLIC_URL` | Your Cloud Run frontend URL (or custom domain `https://yuexiatelier.com`) |

---

## Step 8: Trigger Your First Deployment

1. Go to **GitHub → Actions → Deploy to Cloud Run → Run workflow** (`workflow_dispatch`).
2. The workflow will:
   - Run backend `./mvnw verify` and frontend `tsc --noEmit` + `next build`.
   - Build & push `backend` image → deploy `jade-store-backend` → poll `/actuator/health/readiness`.
   - Build & push `frontend` image (wired to the live backend URL) → deploy `jade-store-frontend` → verify HTTP 200.
3. Going forward, merging any **Release Please** PR automatically tags `vX.Y.Z` and deploys both services.

---

## Step 9: Bootstrap Your First Admin Account (One-Time)

The application fails closed when `admin_users` is empty — no default credentials exist in source code. On first deploy, set the temporary bootstrap environment variables on `jade-store-backend` in Cloud Shell so `AdminBootstrapRunner` inserts your BCrypt-12 account into Cloud SQL `admin_users`:

```bash
gcloud run services update jade-store-backend \
  --region="$GCP_REGION" \
  --project="$GCP_PROJECT_ID" \
  --update-env-vars="ADMIN_BOOTSTRAP_EMAIL=your-real-email@example.com,ADMIN_BOOTSTRAP_PASSWORD=YourStrong12PlusCharPassword!"
```

Then immediately:
1. Sign in at `/admin/login` with your new email and password.
2. Open **Security & 2FA** (`/admin/security`) and enroll **TOTP Two-Factor Authentication** (Google Authenticator / 1Password / Authy).
3. Remove the temporary bootstrap environment variables from Cloud Run (your account is now permanently stored in PostgreSQL):

```bash
gcloud run services update jade-store-backend \
  --region="$GCP_REGION" \
  --project="$GCP_PROJECT_ID" \
  --remove-env-vars="ADMIN_BOOTSTRAP_EMAIL,ADMIN_BOOTSTRAP_PASSWORD"
```

---

## Step 10: Cloud-Native Operations (Email Outbox, Cloud Scheduler & Admin Host Isolation)

### A. Optional Production Secrets (`deploy-cloud-run.yml` auto-attaches when present)

`.github/workflows/deploy-cloud-run.yml` automatically checks which optional Secret Manager secrets exist in your GCP project and binds them on deploy without failing if some are not yet provisioned:

```bash
# 1. Transactional Email (Resend)
printf '%s' "re_your_resend_api_key" | gcloud secrets create jade-resend-api-key --data-file=- --project="$GCP_PROJECT_ID"

# 2. Internal Maintenance Token (shared with Cloud Scheduler)
export JADE_MAINT_TOKEN="$(openssl rand -hex 32)"
printf '%s' "$JADE_MAINT_TOKEN" | gcloud secrets create jade-internal-maintenance-token --data-file=- --project="$GCP_PROJECT_ID"

for SECRET in jade-resend-api-key jade-internal-maintenance-token; do
  gcloud secrets add-iam-policy-binding "$SECRET" \
    --project="$GCP_PROJECT_ID" \
    --member="serviceAccount:${RUN_SA}" \
    --role="roles/secretmanager.secretAccessor"
done
```

### B. Cloud Scheduler Job for Scale-to-Zero Lock Expiry & Outbox Retries

Because `jade-store-backend` runs with `--min-instances=0` and `--cpu-throttling`, configure a Cloud Scheduler HTTP job every 5 minutes so expired 30-minute checkout locks, email retries, and rate-limiter pruning run reliably even with zero idle traffic:

```bash
export BACKEND_URL="$(gcloud run services describe jade-store-backend --region="$GCP_REGION" --project="$GCP_PROJECT_ID" --format='value(status.url)')"

gcloud scheduler jobs create http jade-store-maintenance \
  --location="$GCP_REGION" \
  --project="$GCP_PROJECT_ID" \
  --schedule="*/5 * * * *" \
  --uri="${BACKEND_URL}/api/internal/maintenance/run" \
  --http-method=POST \
  --headers="X-Maintenance-Token=${JADE_MAINT_TOKEN}"
```

### C. Admin Subdomain Isolation (`ADMIN_ALLOWED_HOSTS`)

Once your custom domains (`yuexiatelier.com` and `studio.yuexiatelier.com` behind Cloudflare Access) are mapped, set the GitHub repository variable:

- `ADMIN_ALLOWED_HOSTS=studio.yuexiatelier.com`

Requests to `/admin/**` or `/api/admin/**` on the public storefront domain will immediately return `404 Not Found`.
