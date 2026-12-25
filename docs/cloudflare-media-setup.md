# Cloudflare R2 & Stream Media Setup Guide

`jade-jewelry-store` uses **direct-to-Cloudflare browser uploads**:
- **Cloudflare R2** stores 1:1 studio jade photos (`1024×1024`) and 4:3 authenticity certificates (`1200×900`) with zero egress fees.
- **Cloudflare Stream** receives `.mov` / `.mp4` / `.webm` videos directly via one-time creator upload URLs and serves adaptive `1080p` HLS (`.m3u8`) globally, updating PostgreSQL via signed webhooks (`/api/webhooks/cloudflare-stream`).

When Cloudflare credentials are omitted, the backend automatically operates in local/inline fallback mode so development and tests never break.

---

## 1. Configure Cloudflare R2 (Photos & Certificates)

1. In the **Cloudflare Dashboard → R2 Object Storage**, create a bucket named `yuexi-jade-media`.
2. In the bucket **Settings → Public Access**, attach either a custom domain (e.g. `https://media.yuexiatelier.com`) or enable the `r2.dev` public URL.
3. In the bucket **Settings → CORS Policy**, add your storefront / Cloud Run origin so browser `PUT` uploads succeed directly:
   ```json
   [
     {
       "AllowedOrigins": [
         "http://localhost:3000",
         "https://jade-store-frontend-g5vm3qll5q-uw.a.run.app",
         "https://yuexiatelier.com",
         "https://studio.yuexiatelier.com"
       ],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["Content-Type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
4. Under **R2 → Manage R2 API Tokens**, create an **Object Read & Write** token scoped to `yuexi-jade-media` and note:
   - `CF_ACCOUNT_ID` (from your Cloudflare dashboard URL / R2 S3 endpoint)
   - `CF_R2_ACCESS_KEY_ID`
   - `CF_R2_SECRET_ACCESS_KEY`

---

## 2. Configure Cloudflare Stream (Intro Videos + Signed Webhook)

1. Open **Cloudflare Dashboard → Stream** and copy your **Customer Subdomain** (e.g. `https://customer-abc123.cloudflarestream.com`).
2. Create an API Token under **My Profile → API Tokens** with **Account → Stream:Edit** permission (`CF_STREAM_API_TOKEN`).
3. Register the Cloudflare Stream Webhook:
   - URL: `https://<your-frontend-or-backend-domain>/api/webhooks/cloudflare-stream`
   - Copy the generated signing secret (`CF_STREAM_WEBHOOK_SECRET`).

---

## 3. Attach Credentials to Cloud Run (`jade-store-backend`)

Store the secrets in GCP Secret Manager and attach them in Google Cloud Shell:

```bash
export GCP_PROJECT_ID="project-3806d7a4-0bd7-416f-8c4"
export GCP_REGION="us-west1"
export RUN_SA="jade-store-run@${GCP_PROJECT_ID}.iam.gserviceaccount.com"

printf '%s' "YOUR_R2_ACCESS_KEY_ID"     | gcloud secrets create jade-cf-r2-access-key     --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' "YOUR_R2_SECRET_ACCESS_KEY" | gcloud secrets create jade-cf-r2-secret-key     --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' "YOUR_STREAM_API_TOKEN"     | gcloud secrets create jade-cf-stream-token     --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' "YOUR_STREAM_WH_SECRET"     | gcloud secrets create jade-cf-stream-wh-secret --data-file=- --project="$GCP_PROJECT_ID"

for SECRET in jade-cf-r2-access-key jade-cf-r2-secret-key jade-cf-stream-token jade-cf-stream-wh-secret; do
  gcloud secrets add-iam-policy-binding "$SECRET" \
    --project="$GCP_PROJECT_ID" \
    --member="serviceAccount:${RUN_SA}" \
    --role="roles/secretmanager.secretAccessor"
done

gcloud run services update jade-store-backend \
  --region="$GCP_REGION" \
  --project="$GCP_PROJECT_ID" \
  --update-secrets="CF_R2_ACCESS_KEY_ID=jade-cf-r2-access-key:latest,CF_R2_SECRET_ACCESS_KEY=jade-cf-r2-secret-key:latest,CF_STREAM_API_TOKEN=jade-cf-stream-token:latest,CF_STREAM_WEBHOOK_SECRET=jade-cf-stream-wh-secret:latest" \
  --update-env-vars="CF_ACCOUNT_ID=YOUR_CF_ACCOUNT_ID,CF_R2_BUCKET=yuexi-jade-media,CF_R2_PUBLIC_BASE_URL=https://media.yuexiatelier.com,CF_STREAM_SUBDOMAIN=https://customer-YOUR_CODE.cloudflarestream.com"
```
