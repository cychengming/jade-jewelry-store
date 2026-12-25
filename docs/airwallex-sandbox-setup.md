# Airwallex Sandbox Setup Guide (Hong Kong SAR / Cross-Border Payments)

`jade-jewelry-store` integrates with **Airwallex Hosted Payment Page (HPP)** via `AirwallexPaymentGateway` (`POST /api/v1/authentication/login`, `POST /api/v1/pa/payment_intents/create`, `POST /api/v1/pa/refunds/create`) and verifies webhooks using HMAC-SHA256 (`x-timestamp` + raw payload, 5-minute replay window).

> [!IMPORTANT]
> **Why Hong Kong SAR Sandbox for Testing:**
> Airwallex Mainland China accounts may restrict certain Payments sandbox capabilities before full KYB underwriting completes. Registering a **Hong Kong SAR** Airwallex sandbox account unlocks the **Payments** API scope (`PaymentIntents`, Hosted Payment Page, Refunds, and signed webhooks) immediately for end-to-end checkout verification without changing any code in the repository.

---

## 1. Local Development Environment Variables (Never Commit)

Set these environment variables in your local shell (or untracked local `.env` outside git) before starting `backend`:

```powershell
$env:AIRWALLEX_SANDBOX_MODE = "true"
$env:AIRWALLEX_API_BASE_URL = "https://api-demo.airwallex.com"
$env:AIRWALLEX_CHECKOUT_BASE_URL = "https://checkout-demo.airwallex.com"
$env:AIRWALLEX_CLIENT_ID = "<YOUR_SANDBOX_CLIENT_ID>"
$env:AIRWALLEX_API_KEY = "<YOUR_SANDBOX_API_KEY>"
$env:AIRWALLEX_WEBHOOK_SECRET = "<YOUR_SANDBOX_WEBHOOK_SECRET>"
$env:FRONTEND_BASE_URL = "http://localhost:3000"
```

When `AIRWALLEX_CLIENT_ID` and `AIRWALLEX_API_KEY` are left empty, the backend automatically operates in `LOCAL_SANDBOX` mode. Once both are populated, checkout switches to `AIRWALLEX_LIVE` (pointing to `checkout-demo.airwallex.com` while `AIRWALLEX_SANDBOX_MODE=true`).

---

## 2. Configure GCP Secret Manager (Cloud Run)

Never paste API keys into GitHub Actions YAML or git. Store them directly in Google Cloud Secret Manager:

```bash
export GCP_PROJECT_ID="your-gcp-project-id"

printf '%s' "YOUR_SANDBOX_CLIENT_ID"      | gcloud secrets versions add jade-airwallex-client-id     --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' "YOUR_SANDBOX_API_KEY"        | gcloud secrets versions add jade-airwallex-api-key       --data-file=- --project="$GCP_PROJECT_ID"
printf '%s' "YOUR_SANDBOX_WEBHOOK_SECRET" | gcloud secrets versions add jade-airwallex-webhook-secret --data-file=- --project="$GCP_PROJECT_ID"
```

---

## 3. Register the Webhook Endpoint in Airwallex Sandbox

In **Airwallex Web App (Sandbox) → Developer → Webhooks**:

1. **Notification URL:**
   - Cloud Run / Public Domain: `https://<your-frontend-or-backend-domain>/api/webhooks/airwallex`
   - *(Note: `/api/webhooks/payments/airwallex` is also accepted as an alias.)*
2. **Events to subscribe:**
   - `payment_intent.succeeded`
   - `payment_intent.cancelled`
   - `payment_intent.payment_failed`
3. Copy the generated **Webhook Secret** (`whsec_...`) into `AIRWALLEX_WEBHOOK_SECRET` / `jade-airwallex-webhook-secret`.

---

## 4. End-to-End Verification Checklist

1. Add a published jade piece to your bag and submit guest checkout at `/checkout`.
2. Confirm `POST /api/v1/checkout/sessions` returns `mode: "AIRWALLEX_LIVE"` and redirects to `https://checkout-demo.airwallex.com/#/standalone/checkout?...`.
3. Complete a sandbox test payment on Airwallex HPP.
4. Verify:
   - Browser redirects back to `/orders/lookup?orderNumber=...&token=...&fresh=1`.
   - Airwallex delivers `payment_intent.succeeded` with valid `x-signature` and `x-timestamp`.
   - `orders.status` transitions `PENDING_PAYMENT -> PAID`, `inventory_reservations` transitions `ACTIVE -> COMMITTED`, and an `ORDER_CONFIRMED` row is written to `email_outbox` (and sent if `RESEND_API_KEY` is configured).
5. Test `/admin/orders` **Ship** (enqueues `ORDER_SHIPPED`) and **Refund** (calls Airwallex `/api/v1/pa/refunds/create` and enqueues `ORDER_REFUNDED`).
