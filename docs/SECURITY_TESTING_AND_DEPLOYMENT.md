# Security, Testing & Deployment Runbook

> **Project:** AI-Powered Email Management Assistant  
> **Scope:** Security architecture (Section 10 compliance), Pytest/Playwright/Postman testing strategy, Docker local development setup, GitHub Actions CI/CD, and cloud production deployment (Vercel · Render · Neon · Upstash).

---

## 1. Security Architecture & Controls Checklist

Because the application accesses private email accounts via Google OAuth 2.0, security controls are enforced across transport, storage, authorization, AI boundaries, and destructive operations.

| Control Area | Implementation Detail | Verification Test |
|---|---|---|
| **Google OAuth 2.0 & Least-Privilege Scopes** | Request only `openid`, `email`, `profile`, `gmail.readonly`, `gmail.modify`, `gmail.compose`. Never request `https://mail.google.com/` (permanent delete). Validate Redis-backed `state` nonce on callback to block CSRF. | OAuth callback test rejects missing/expired `state` (`400`) |
| **OAuth Token Encryption at Rest** | Encrypt `access_token` and `refresh_token` using `cryptography.fernet.Fernet` (`TOKEN_ENCRYPTION_KEY`) before writing to `connected_accounts`. Support key rotation via `MultiFernet`. | DB inspection shows ciphertext `gAAAAAB...`, never raw `ya29.`/`1//` tokens |
| **App Authentication & Session Security** | Hash user passwords with Argon2id (`pwdlib` / `passlib[argon2]`). Issue short-lived JWT access tokens (15–30 min) + `HttpOnly; Secure; SameSite=Lax` refresh cookies. | Protected endpoints return `401` on expired/tampered JWT |
| **Per-User Authorization (IDOR Prevention)** | Every SQL query (`emails`, `categories`, `tasks`, `ai_replies`, `summaries`, `cleanup`) joins `connected_accounts` or filters strictly by `user_id == current_user.user_id`. | User B attempting `GET /emails/{user_a_email_id}` receives `404`/`403` |
| **Transport & Web Hardening** | Enforce HTTPS in production; configure strict `CORSMiddleware` allowlist (`FRONTEND_URL` only); attach `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`. | Security headers check in CI / smoke test |
| **HTML & XSS Sanitization** | Sanitize all `body_html` server-side (strip `<script>`, `<iframe>`, `<object>`, `on*` event handlers, `javascript:` URIs) and render inside an isolated/sandboxed container in React. | XSS payload `<img src=x onerror=alert(1)>` stripped before storage & render |
| **Prompt-Injection Defense** | Wrap email fields in `<untrusted_email_content>` delimiters, instruct Gemini never to follow embedded commands, validate outputs via Pydantic, and never give LLM direct send/delete capabilities. | Adversarial email test cannot alter reply recipient or trigger send/trash |
| **Mandatory Confirmation Gates** | `POST /replies/{id}/send` and `POST /emails/send` require `confirmed=true`. `POST /cleanup/trash` requires `confirmed=true` and only moves to Gmail `TRASH` (recoverable 30 days, never `messages.delete`). | Pytest verifies `confirmed=false` returns `400`; Gmail `delete` never called |
| **Input Validation & Rate Limiting** | Strict Pydantic v2 validation on all inputs (max query length, UUID types, bounds). Apply Redis-backed rate limiting (e.g., `slowapi`: 10/min on `/auth/*`, 20/min on AI generation). | Burst test triggers `429 Too Many Requests` |
| **Safe Logging (No Secret/PII Leaks)** | Configure structured JSON logging with explicit redaction filters; never log Authorization headers, OAuth tokens, passwords, or email subjects/bodies. | Log scan confirms zero `Bearer`, `ya29.`, or email body strings |

---

## 2. Testing Strategy (Pytest, Playwright, Postman & ESLint)

### 2.1 Backend Testing (`Pytest`)
Organize `backend/tests/` cleanly:
```text
backend/tests/
├── conftest.py                  # Test DB fixtures (transaction rollback), test user, JWT headers
├── unit/
│   ├── test_security.py         # Argon2 hashing, JWT expiry, Fernet encrypt/decrypt roundtrip
│   ├── test_email_parser.py     # MIME multipart decoding, base64url, HTML XSS stripping
│   ├── test_prompt_sanitizer.py # Delimiter escaping & zero-width char stripping
│   └── test_date_parsing.py     # Relative deadline normalization
├── integration/
│   ├── test_auth_api.py         # Register (seeds 8 categories), login, refresh, /me
│   ├── test_gmail_sync.py       # Mocked Gmail API initial sync, incremental historyId, 404 fallback, token refresh
│   ├── test_categories_api.py   # Custom category CRUD, system delete block, manual override lock
│   ├── test_ai_workflows.py     # Mocked Gemini: classify, summarize cache hit/miss, reply confirmation gate, task extract
│   ├── test_search_cleanup.py   # pgvector retrieval order, NL cleanup parser, Trash confirmation gate
│   └── test_analytics_api.py    # KPI & rollup reconciliation against inserted test emails
└── fixtures/
    └── eval_emails.json         # Labeled test dataset for AI accuracy & RAG recall evaluation
```

**Target Coverage:** `pytest --cov=app --cov-report=term-missing` ≥ 80% on `app/services` and `app/api`.

### 2.2 Frontend & End-to-End Testing (`ESLint` + `Playwright`)
- **Static Checks:** `npm run lint` (ESLint) + `npx tsc --noEmit` + `npm run build`.
- **Playwright E2E Scenarios (`frontend/tests/e2e/`):**
  1. **Auth & Navigation:** Register new user → redirected to Inbox → sidebar displays 8 seeded default categories.
  2. **Inbox & Classification Filter:** Filter emails by `Work` / `High Priority` → open thread → verify suspicious warning banner renders on flagged email.
  3. **Summarization & Reply Safety Gate:** Click "Summarize Thread" → view decisions/deadlines → click "Generate Reply" → select `Formal` → click "Send" → verify Confirmation Modal appears → cancel does not send; confirm sends.
  4. **Tasks & Reminders:** View `/tasks` → toggle extracted task from `pending` to `completed` → reload page and confirm persistence.
  5. **Semantic Search:** Submit *"Find emails related to my upcoming interviews"* on `/search` → verify RAG answer card and clickable source citations render.
  6. **Smart Cleanup Safety Gate:** Run cleanup preview → uncheck 1 email → click "Move to Trash" → verify modal displays exact adjusted count before confirming.
  7. **Analytics Dashboard:** Navigate to `/analytics` → switch `7d` / `30d` → verify Recharts SVGs and KPI cards render without console errors.

### 2.3 Postman API Verification Suite
Maintain an exported Postman Collection (`docs/postman_collection.json` or repo root `postman/`) grouped into 10 folders matching `/api/v1/*` modules, with collection variables `{{base_url}}`, `{{access_token}}`, `{{email_id}}`, and `{{reply_id}}` for quick demonstration during project evaluations.

---

## 3. Local Development Environment (Docker Compose)

### 3.1 `docker-compose.yml` Blueprint
Services orchestrated for one-command local startup:
1. **`postgres`:** Image `pgvector/pgvector:pg16`, port `5432`, persistent volume `pgdata`, healthcheck `pg_isready`.
2. **`redis`:** Image `redis:7-alpine`, port `6379`, healthcheck `redis-cli ping`.
3. **`backend`:** Builds `./backend/Dockerfile`, runs `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload`, depends on healthy `postgres` and `redis`.
4. **`celery_worker`:** Same image as `backend`, command `celery -A app.workers.celery_app worker -Q sync_queue,ai_queue,maintenance_queue --loglevel=info --concurrency=2`.
5. **`celery_beat`:** Same image as `backend`, command `celery -A app.workers.celery_app beat --loglevel=info`.
6. **`frontend`:** Builds `./frontend/Dockerfile`, port `3000`, `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`.

### 3.2 Quick Local Commands
```bash
# 1. Copy environment template and fill Google OAuth + Gemini keys
cp .env.example .env

# 2. Boot all services
docker compose up --build -d

# 3. Run database migrations & verify
docker compose exec backend alembic upgrade head

# 4. Run backend tests
docker compose exec backend pytest --cov=app

# 5. Run frontend lint & typecheck
docker compose exec frontend npm run lint && docker compose exec frontend npx tsc --noEmit
```

---

## 4. CI/CD Pipeline (GitHub Actions)

`.github/workflows/ci.yml` runs automatically on every `push` to `main`/`dev` and on every `pull_request`:
1. **`backend-ci` job:**
   - Spins up `pgvector/pgvector:pg16` and `redis:7-alpine` service containers.
   - Installs Python 3.11 dependencies.
   - Runs `ruff check .` and `black --check .`.
   - Runs `alembic upgrade head` against test Postgres.
   - Runs `pytest --cov=app` (with mocked Gmail & Gemini clients).
2. **`frontend-ci` job:**
   - Installs Node 20 dependencies (`npm ci`).
   - Runs `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
3. **`e2e-smoke` job (on `main` PRs):**
   - Boots stack and runs Playwright smoke suite.

---

## 5. Production Deployment Runbook

### Step 1: Neon PostgreSQL Setup
1. Create a Neon project (PostgreSQL 16).
2. Connect via Neon SQL Editor or DBeaver and verify `pgvector` support:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
3. Copy the pooled/direct `DATABASE_URL` (`postgresql+psycopg://...?sslmode=require`).
4. Run migrations from local/CI against Neon: `DATABASE_URL=<neon_url> alembic upgrade head`.

### Step 2: Upstash Redis Setup
1. Create an Upstash Redis database in the same cloud region as Render (for low latency).
2. Copy the TLS connection string (`rediss://default:<password>@<host>:<port>`).
3. Ensure Celery broker/backend config sets `ssl_cert_reqs=ssl.CERT_REQUIRED` when `REDIS_URL` starts with `rediss://`.

### Step 3: Google Cloud Console Production OAuth Setup
1. In **Google Cloud Console → APIs & Services → Credentials**, update your Web OAuth Client:
   - Authorized JavaScript origins: `https://<your-app>.vercel.app`
   - Authorized redirect URIs: `https://<your-api>.onrender.com/api/v1/gmail/oauth/callback`
2. Under **OAuth Consent Screen**, keep in Testing mode (unless completing Google verification) and add all team members + project guide/evaluator Gmail accounts under **Test users**.

### Step 4: Render Backend & Worker Deployment
Create two Render services connected to the GitHub repository (`rootDir: backend`):
1. **Web Service (`email-ai-backend`):**
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Health Check Path: `/api/v1/health`
2. **Background Worker (`email-ai-worker`):**
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `celery -A app.workers.celery_app worker -B -Q sync_queue,ai_queue,maintenance_queue --loglevel=info --concurrency=2` *(combines Beat + Worker in `-B` for cost-efficient single-worker hosting)*
3. Set all production secrets (`SECRET_KEY`, `TOKEN_ENCRYPTION_KEY`, `DATABASE_URL`, `REDIS_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GEMINI_API_KEY`, `FRONTEND_URL`).

### Step 5: Vercel Frontend Deployment
1. Import GitHub repository into **Vercel** with Root Directory set to `frontend`.
2. Add Environment Variable: `NEXT_PUBLIC_API_URL=https://<your-api>.onrender.com/api/v1`.
3. Deploy and verify `https://<your-app>.vercel.app`.

### Step 6: Post-Deployment Live Verification Checklist
- [ ] `GET https://<render-api>/api/v1/health` returns `{"status":"ok","db":"ok","redis":"ok"}`.
- [ ] User registration creates user + 8 default categories in Neon.
- [ ] "Connect Gmail" OAuth flow completes cleanly and redirects back to Vercel `/inbox`.
- [ ] Initial sync imports emails and Celery worker assigns categories, priority, tasks, and embeddings.
- [ ] Single & thread summarization returns structured summary + caches on repeat call.
- [ ] AI Reply saves to Gmail Drafts and sends only after confirmation dialog.
- [ ] Natural-language search returns ranked citations + grounded answer.
- [ ] Smart Cleanup preview & confirmation moves selected emails to Gmail Trash.
- [ ] Analytics page renders Recharts charts matching DB counts.
- [ ] Zero tokens or email contents appear in Render logs.
