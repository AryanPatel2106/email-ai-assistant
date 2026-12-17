# System Architecture & Database Design Specification

> **Project:** AI-Powered Email Management Assistant  
> **Scope:** End-to-end component architecture, data flows, BullMQ/Redis asynchronous queues, PostgreSQL + `pgvector` relational/vector schema, indexing strategy, and Prisma migration plan.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
    U["User (Browser)"] -->|HTTPS| FE["Next.js Frontend (Vercel)\nTypeScript · Tailwind · shadcn/ui\nZustand · TanStack Query · Recharts"]
    FE -->|REST JSON + JWT| BE["Express Backend (Render)\nTypeScript · Zod · Prisma"]

    BE -->|Read/Write| DB[("PostgreSQL + pgvector (Neon)\nRelational Data & 768-d Embeddings")]
    BE -->|Enqueue Jobs| RD[("Redis (Upstash)\nBullMQ Broker · Cache · Rate Limit")]
    RD -->|Consume Jobs| CW["BullMQ Workers (Render)\nSync · AI Pipeline · Embeddings · Rollups"]
    CW -->|Read/Write| DB

    BE -->|OAuth 2.0 / Send / Drafts / Trash| GMAIL["Google Gmail API\n& OAuth 2.0 (googleapis)"]
    CW -->|Fetch / History Sync| GMAIL
    GMAIL -.->|Optional Push Notification| BE

    BE -->|Sync/On-Demand AI| GEMINI["Google Gemini API\n(@google/genai · LangChain.js)\nLLM + gemini-embedding-001"]
    CW -->|Background AI & Embeddings| GEMINI
```

### Component Responsibilities
| Layer | Technology | Primary Responsibilities |
|---|---|---|
| **Presentation Layer** | Next.js (App Router, TypeScript), Tailwind CSS, `shadcn/ui`, Recharts | Responsive 3-pane inbox, AI summary/reply panels, task board, semantic search Q&A, smart cleanup preview, analytics charts |
| **Client State & Caching** | Zustand, TanStack Query | Server-state caching/invalidation, optimistic read/task updates, UI panel state, multi-select cleanup state |
| **API Gateway & Logic** | Node.js 22+, Express, TypeScript, Zod, Prisma | JWT authentication, RBAC/ownership enforcement, OAuth flow, synchronous endpoints (search, confirmed send, confirmed trash), job dispatch |
| **Background Orchestration** | BullMQ + ioredis (Redis) | Non-blocking initial backfill, 5-minute incremental Gmail `historyId` sync, AI classification/task extraction/embedding, nightly analytics rollup |
| **Data & Vector Persistence** | PostgreSQL 16 + `pgvector` (Neon) | ACID transactional storage for accounts, emails, categories, summaries, replies, tasks, analytics + HNSW cosine similarity search |
| **External Integrations** | Gmail API (`googleapis`), Google OAuth 2.0, Google Cloud Pub/Sub (optional), Gemini API (`@google/genai`) | Secure mailbox access/modification, LLM reasoning, structured extraction, vector embeddings |

---

## 2. Core Data Flow Sequences

### 2.1 Google OAuth 2.0 Connection Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Next.js Frontend
    participant BE as Express Backend
    participant Redis as Redis Cache
    participant Google as Google OAuth 2.0
    participant DB as PostgreSQL

    User->>FE: Click "Connect Gmail"
    FE->>BE: GET /api/v1/gmail/oauth/url (JWT)
    BE->>Redis: Store state + user_id (TTL 10 min)
    BE-->>FE: Return Google consent URL
    FE->>Google: Redirect user to consent screen
    User->>Google: Approve Gmail scopes
    Google-->>BE: GET /api/v1/gmail/oauth/callback?code=...&state=...
    BE->>Redis: Verify & consume state -> user_id
    BE->>Google: Exchange code for access_token + refresh_token
    BE->>Google: Fetch user's Gmail email address
    BE->>BE: Encrypt tokens with AES-256-GCM (Node crypto)
    BE->>DB: Upsert ConnectedAccounts
    BE->>Redis: Enqueue syncMailbox job (account_id, initial=true)
    BE-->>FE: Redirect to /inbox?gmail=connected
```

### 2.2 Asynchronous Email Sync & AI Processing Pipeline

```mermaid
sequenceDiagram
    participant Scheduler as BullMQ Scheduler / Webhook / User
    participant Worker as BullMQ Worker
    participant Gmail as Gmail API
    participant DB as PostgreSQL + pgvector
    participant Gemini as Gemini API

    Scheduler->>Worker: Trigger syncMailbox(account_id)
    Worker->>DB: Load ConnectedAccounts + decrypt tokens
    alt Access token expired or < 5 min left
        Worker->>Gmail: Refresh OAuth access token
        Worker->>DB: Save encrypted refreshed token + expiry
    end
    alt Initial Sync (history_id is NULL)
        Worker->>Gmail: users.messages.list(maxResults=100)
        Worker->>Gmail: Fetch message metadata + MIME payload
    else Incremental Sync
        Worker->>Gmail: users.history.list(startHistoryId)
        Worker->>Gmail: Fetch newly added messages & update label changes
    end
    Worker->>DB: Upsert Emails + update history_id
    loop For each newly ingested non-trashed email
        Worker->>Gemini: Classify (Category, Priority, Suspicious flag)
        Worker->>DB: Upsert EmailCategories & update Emails.priority/is_suspicious
        alt Category in [Work, Education, Career, Finance, Personal]
            Worker->>Gemini: Extract Tasks & Meeting Events
            Worker->>DB: Insert deduplicated rows into Tasks
        end
        Worker->>Gemini: Generate 768-d embedding (Subject + Sender + Body)
        Worker->>DB: Store embedding vector on Emails
    end
```

### 2.3 Semantic Search & RAG Q&A Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Next.js (/search)
    participant BE as Express Backend
    participant Gemini as Gemini API
    participant DB as PostgreSQL (pgvector)

    User->>FE: Enter NL query ("What did my manager say about the project?")
    FE->>BE: POST /api/v1/search/ask { query, filters }
    BE->>Gemini: Generate query embedding (gemini-embedding-001, 768-d)
    Gemini-->>BE: 768-d float vector
    BE->>DB: Cosine similarity search (<=>) scoped by user_id + optional filters (Top 6)
    DB-->>BE: Ranked matching Emails + snippets + similarity scores
    BE->>Gemini: Grounded RAG prompt with delimited email contexts + citation rules
    Gemini-->>BE: Synthesized answer citing [Email #1], [Email #2]...
    BE-->>FE: Return { answer, citations: [...emails with scores] }
```

---

## 3. Database Design (PostgreSQL + pgvector)

The schema implements all 9 core tables specified in Section 7 of the project specification (`Users`, `ConnectedAccounts`, `Emails`, `Categories`, `EmailCategories`, `EmailSummaries`, `Tasks`, `AIReplies`, `EmailAnalytics`), enriched with implementation-grade columns, constraints, and `pgvector` support.

### 3.1 Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ CONNECTED_ACCOUNTS : owns
    USERS ||--o{ CATEGORIES : defines
    USERS ||--o{ TASKS : tracks
    USERS ||--o{ EMAIL_ANALYTICS : views
    USERS ||--o{ CLEANUP_LOGS : audits

    CONNECTED_ACCOUNTS ||--o{ EMAILS : syncs

    EMAILS ||--o{ EMAIL_CATEGORIES : assigned
    CATEGORIES ||--o{ EMAIL_CATEGORIES : groups
    EMAILS ||--o{ EMAIL_SUMMARIES : summarized_by
    EMAILS ||--o{ TASKS : generates
    EMAILS ||--o{ AI_REPLIES : answered_by

    USERS {
        uuid user_id PK
        varchar name
        varchar email UK
        varchar password_hash
        boolean is_verified
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    CONNECTED_ACCOUNTS {
        uuid account_id PK
        uuid user_id FK
        varchar provider
        varchar google_account_email
        text encrypted_access_token
        text encrypted_refresh_token
        timestamptz token_expiry
        varchar last_history_id
        varchar sync_status
        timestamptz last_synced_at
    }

    EMAILS {
        uuid email_id PK
        uuid account_id FK
        varchar gmail_message_id
        varchar gmail_thread_id
        varchar sender
        varchar sender_name
        text recipient
        text subject
        text snippet
        text body_text
        text body_html_sanitized
        timestamptz received_at
        boolean is_read
        boolean is_trashed
        varchar priority
        boolean is_suspicious
        text suspicious_reason
        vector embedding
    }

    CATEGORIES {
        uuid category_id PK
        uuid user_id FK
        varchar category_name
        text description
        varchar color_hex
        boolean is_system
    }

    EMAIL_CATEGORIES {
        uuid id PK
        uuid email_id FK
        uuid category_id FK
        float confidence_score
        boolean is_manual
    }

    EMAIL_SUMMARIES {
        uuid summary_id PK
        uuid email_id FK
        varchar scope_type
        varchar gmail_thread_id
        varchar content_hash
        text summary_text
        jsonb structured_details
        timestamptz generated_at
    }

    TASKS {
        uuid task_id PK
        uuid user_id FK
        uuid email_id FK
        varchar item_type
        text task_description
        timestamptz deadline
        varchar deadline_text
        varchar event_date
        varchar event_time
        text meeting_link
        varchar status
        boolean reminder_sent
    }

    AI_REPLIES {
        uuid reply_id PK
        uuid email_id FK
        varchar tone
        varchar length_mode
        text custom_instruction
        text generated_content
        varchar status
        varchar gmail_draft_id
        varchar gmail_sent_message_id
        timestamptz created_at
        timestamptz sent_at
    }

    EMAIL_ANALYTICS {
        uuid analytics_id PK
        uuid user_id FK
        uuid category_id FK
        date date
        int email_count
        int unread_count
        int sent_reply_count
    }

    CLEANUP_LOGS {
        uuid log_id PK
        uuid user_id FK
        text nl_query
        jsonb parsed_filter
        int affected_count
        timestamptz executed_at
    }
```

### 3.2 Detailed Table Specifications & SQL DDL Reference

#### 1. `users`
Stores registered application users.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `user_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique user identifier |
| `name` | `VARCHAR(120)` | `NOT NULL` | Display name used in AI reply sign-offs |
| `email` | `VARCHAR(255)` | `NOT NULL UNIQUE` | Normalized lowercase login email |
| `password_hash` | `VARCHAR(255)` | `NULLABLE` | Argon2id hash (nullable if future Google Sign-In added) |
| `is_verified` | `BOOLEAN` | `NOT NULL DEFAULT false` | True after 6-digit email OTP verification (enforced in Week 13) |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` | Account activation flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Account creation time |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Auto-updated on profile change |

#### 2. `connected_accounts`
Stores OAuth 2.0 Gmail connections and encrypted tokens.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `account_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Unique connected mailbox ID |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | Owning user |
| `provider` | `VARCHAR(30)` | `NOT NULL DEFAULT 'gmail'` | Extensible for future providers |
| `google_account_email` | `VARCHAR(255)` | `NOT NULL` | Connected Gmail address |
| `encrypted_access_token` | `TEXT` | `NOT NULL` | AES-256-GCM encrypted OAuth access token (`iv:tag:ciphertext`) |
| `encrypted_refresh_token` | `TEXT` | `NOT NULL` | AES-256-GCM encrypted OAuth refresh token (`iv:tag:ciphertext`) |
| `token_expiry` | `TIMESTAMPTZ` | `NOT NULL` | Access token expiration UTC timestamp |
| `granted_scopes` | `TEXT` | `NOT NULL` | Space-delimited scopes approved by user |
| `last_history_id` | `VARCHAR(64)` | `NULLABLE` | Gmail `historyId` cursor for incremental sync |
| `sync_status` | `VARCHAR(30)` | `NOT NULL DEFAULT 'idle'` | `idle` \| `syncing` \| `error` \| `disconnected` |
| `last_synced_at` | `TIMESTAMPTZ` | `NULLABLE` | Timestamp of last successful sync |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Link timestamp |

*Unique Constraint:* `UNIQUE(user_id, google_account_email)`

#### 3. `emails`
Stores synced email metadata, sanitized content, AI flags, and semantic embedding vector.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `email_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Internal email ID |
| `account_id` | `UUID` | `NOT NULL REFERENCES connected_accounts(account_id) ON DELETE CASCADE` | Connected account |
| `gmail_message_id` | `VARCHAR(128)` | `NOT NULL` | Gmail immutable message ID |
| `gmail_thread_id` | `VARCHAR(128)` | `NOT NULL` | Gmail thread ID for conversation grouping |
| `internet_message_id` | `VARCHAR(255)` | `NULLABLE` | RFC 2822 `Message-ID` header for reply threading |
| `sender` | `VARCHAR(320)` | `NOT NULL` | Normalized sender email address |
| `sender_name` | `VARCHAR(255)` | `NULLABLE` | Display name parsed from `From` header |
| `recipient` | `TEXT` | `NOT NULL` | `To` header value(s) |
| `subject` | `TEXT` | `NOT NULL DEFAULT '(No Subject)'` | Email subject |
| `snippet` | `TEXT` | `NULLABLE` | Short preview snippet from Gmail |
| `body_text` | `TEXT` | `NULLABLE` | Decoded plain-text body (used for AI & search) |
| `body_html_sanitized` | `TEXT` | `NULLABLE` | Script-free sanitized HTML for safe UI rendering |
| `gmail_labels` | `JSONB` | `NOT NULL DEFAULT '[]'` | Raw Gmail label IDs (`INBOX`, `UNREAD`, `SENT`, etc.) |
| `received_at` | `TIMESTAMPTZ` | `NOT NULL` | Original `Date` / `internalDate` |
| `is_read` | `BOOLEAN` | `NOT NULL DEFAULT false` | Synced with `UNREAD` Gmail label |
| `is_sent_by_user` | `BOOLEAN` | `NOT NULL DEFAULT false` | True if `SENT` label present |
| `is_trashed` | `BOOLEAN` | `NOT NULL DEFAULT false` | True if moved to Trash |
| `priority` | `VARCHAR(16)` | `NOT NULL DEFAULT 'medium'` | `high` \| `medium` \| `low` |
| `is_suspicious` | `BOOLEAN` | `NOT NULL DEFAULT false` | Phishing/spoof alert flag |
| `suspicious_reason` | `TEXT` | `NULLABLE` | Human-readable warning reason |
| `ai_processed_at` | `TIMESTAMPTZ` | `NULLABLE` | Null until AI classification runs |
| `embedding` | `VECTOR(768)` | `NULLABLE` | `pgvector` embedding (`gemini-embedding-001`, 768-d) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | DB insert timestamp |

*Constraints & Indexes:*
- `UNIQUE(account_id, gmail_message_id)`
- `INDEX idx_emails_account_received ON emails(account_id, received_at DESC) WHERE is_trashed = false;`
- `INDEX idx_emails_thread ON emails(account_id, gmail_thread_id, received_at ASC);`
- `INDEX idx_emails_sender ON emails(account_id, sender);`
- `INDEX idx_emails_embedding_hnsw ON emails USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);`

#### 4. `categories`
Stores the 8 system default categories plus user-created custom categories.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `category_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Category ID |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | Owning user |
| `category_name` | `VARCHAR(60)` | `NOT NULL` | E.g., `Career`, `Education`, `Work`, `Finance`, `Promotions`, `Social`, `Personal`, `Security`, or custom |
| `description` | `TEXT` | `NOT NULL` | Semantic definition used in AI classification prompt |
| `color_hex` | `VARCHAR(7)` | `NOT NULL DEFAULT '#6366F1'` | UI badge accent color |
| `is_system` | `BOOLEAN` | `NOT NULL DEFAULT false` | Prevents deleting the 8 core categories |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Creation time |

*Unique Constraint:* `UNIQUE(user_id, lower(category_name))`

#### 5. `email_categories`
Maps emails to assigned categories with confidence score and manual override flag.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Mapping ID |
| `email_id` | `UUID` | `NOT NULL REFERENCES emails(email_id) ON DELETE CASCADE` | Target email |
| `category_id` | `UUID` | `NOT NULL REFERENCES categories(category_id) ON DELETE CASCADE` | Assigned category |
| `confidence_score` | `FLOAT` | `NOT NULL DEFAULT 1.0` | `0.0` to `1.0` (1.0 when manually assigned) |
| `is_manual` | `BOOLEAN` | `NOT NULL DEFAULT false` | Protects manual override from AI re-run |
| `assigned_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Assignment time |

*Unique Constraint:* `UNIQUE(email_id)` (1 primary category per email; can be extended to many-to-many if multi-label tags are desired).

#### 6. `email_summaries`
Caches single-email and full-conversation AI summaries.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `summary_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Summary ID |
| `email_id` | `UUID` | `NOT NULL REFERENCES emails(email_id) ON DELETE CASCADE` | Primary or latest email in thread |
| `scope_type` | `VARCHAR(16)` | `NOT NULL DEFAULT 'single'` | `single` \| `thread` |
| `gmail_thread_id` | `VARCHAR(128)` | `NULLABLE` | Populated for thread-wide summaries |
| `content_hash` | `VARCHAR(64)` | `NOT NULL` | SHA-256 hash of source text(s) for cache invalidation |
| `summary_text` | `TEXT` | `NOT NULL` | Concise prose summary |
| `structured_details` | `JSONB` | `NOT NULL DEFAULT '{}'` | `{ "key_points": [], "decisions": [], "deadlines": [], "important_instructions": [] }` |
| `generated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Generation timestamp |

*Indexes:* `INDEX idx_summaries_lookup ON email_summaries(email_id, scope_type, content_hash);`

#### 7. `tasks`
Stores extracted actionable tasks, deadlines, and meeting/event details.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `task_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Task/Event ID |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | Owning user |
| `email_id` | `UUID` | `NULLABLE REFERENCES emails(email_id) ON DELETE SET NULL` | Source email (nullable for manual tasks) |
| `item_type` | `VARCHAR(16)` | `NOT NULL DEFAULT 'task'` | `task` \| `event` |
| `task_description` | `TEXT` | `NOT NULL` | Action item or event title |
| `deadline` | `TIMESTAMPTZ` | `NULLABLE` | Normalized deadline or event start timestamp |
| `deadline_text` | `VARCHAR(120)` | `NULLABLE` | Original phrase e.g., `"December 20"` |
| `event_date` | `VARCHAR(64)` | `NULLABLE` | For meetings e.g., `"December 18"` |
| `event_time` | `VARCHAR(64)` | `NULLABLE` | For meetings e.g., `"2 PM"` |
| `meeting_link` | `TEXT` | `NULLABLE` | Extracted Zoom / Google Meet / Teams URL |
| `priority` | `VARCHAR(16)` | `NOT NULL DEFAULT 'medium'` | `high` \| `medium` \| `low` |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'pending'` | `pending` \| `in_progress` \| `completed` |
| `reminder_sent` | `BOOLEAN` | `NOT NULL DEFAULT false` | Tracks in-app/email reminder state |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `completed_at` | `TIMESTAMPTZ` | `NULLABLE` | Completion timestamp |

*Indexes:* `INDEX idx_tasks_user_status_deadline ON tasks(user_id, status, deadline ASC NULLS LAST);`

#### 8. `ai_replies`
Stores AI-generated email reply drafts, edits, Gmail draft IDs, and final sent records.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `reply_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Reply ID |
| `email_id` | `UUID` | `NOT NULL REFERENCES emails(email_id) ON DELETE CASCADE` | Email being replied to |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | Owning user |
| `tone` | `VARCHAR(30)` | `NOT NULL` | `professional` \| `friendly` \| `formal` \| `short_concise` |
| `length_mode` | `VARCHAR(16)` | `NOT NULL DEFAULT 'short'` | `short` \| `detailed` |
| `custom_instruction` | `TEXT` | `NULLABLE` | Optional user guidance |
| `generated_subject` | `TEXT` | `NOT NULL` | Suggested `Re: ...` subject |
| `generated_content` | `TEXT` | `NOT NULL` | Generated (or user-edited) body |
| `status` | `VARCHAR(24)` | `NOT NULL DEFAULT 'generated'` | `generated` \| `saved_to_gmail_draft` \| `sent` \| `discarded` |
| `gmail_draft_id` | `VARCHAR(128)` | `NULLABLE` | Returned by `users.drafts.create` |
| `gmail_sent_message_id` | `VARCHAR(128)` | `NULLABLE` | Returned by `users.messages.send` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Generation time |
| `sent_at` | `TIMESTAMPTZ` | `NULLABLE` | Explicit user-confirmed send timestamp |

#### 9. `email_analytics`
Stores pre-aggregated daily statistics per user and category for fast dashboard rendering.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `analytics_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Row ID |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | Owning user |
| `category_id` | `UUID` | `NULLABLE REFERENCES categories(category_id) ON DELETE SET NULL` | Category (null for uncategorized) |
| `date` | `DATE` | `NOT NULL` | Calendar day (UTC or user timezone) |
| `email_count` | `INTEGER` | `NOT NULL DEFAULT 0` | Emails received that day in category |
| `unread_count` | `INTEGER` | `NOT NULL DEFAULT 0` | Unread snapshot count |
| `important_count` | `INTEGER` | `NOT NULL DEFAULT 0` | High-priority email count |
| `sent_reply_count` | `INTEGER` | `NOT NULL DEFAULT 0` | Replies sent that day |

*Unique Constraint:* `UNIQUE(user_id, category_id, date)`

#### 10. `cleanup_logs` *(Audit & Safety Extension)*
Records every Smart Inbox Cleanup action (moving emails to Trash) for auditability and undo guidance.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `log_id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Audit log ID |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | Acting user |
| `nl_query` | `TEXT` | `NULLABLE` | Natural-language cleanup prompt if used |
| `parsed_filter` | `JSONB` | `NOT NULL` | Structured filter parameters applied |
| `affected_email_ids` | `JSONB` | `NOT NULL` | List of moved `email_id`s |
| `affected_count` | `INTEGER` | `NOT NULL` | Total emails moved to Trash |
| `executed_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Execution timestamp |

---

## 4. BullMQ & Redis Architecture

### 4.1 Queues & Job Routing
Using separate logical BullMQ queues prevents large backfill jobs from starving interactive user actions:
- `sync-queue`: `syncMailbox`, `incrementalSyncAllAccounts`
- `ai-queue`: `processEmailAi` (classification + task extraction), `embedEmail`, `backfillEmbeddings`
- `maintenance-queue`: `rollupDailyAnalytics`, `cleanupExpiredOauthStates`

### 4.2 BullMQ Repeatable Job Schedule
| Job Name | Schedule | Description |
|---|---|---|
| `incrementalSyncAllAccounts` | Every 5 minutes (`*/5 * * * *`) | Polls `users.history.list` for active connected accounts |
| `rollupDailyAnalytics` | Every 1 hour & `5 0 * * *` UTC | Refreshes `email_analytics` daily rollups |
| `refreshExpiringTokens` | Every 30 minutes | Proactively refreshes OAuth tokens expiring soon for active syncs |

### 4.3 Idempotency & Failure Handling
- **Idempotency:** Email ingestion uses `INSERT ... ON CONFLICT (account_id, gmail_message_id) DO UPDATE` (via Prisma `upsert` or parameterized SQL). AI classification skips emails where `email_categories.is_manual = true`.
- **Retries:** Transient HTTP 429 / 503 errors from Gmail or Gemini use BullMQ `attempts: 4` with `backoff: { type: 'exponential', delay: 2000 }`.
- **Dead-letter visibility:** Exhausted job failures (`failed` event listener) mark `sync_status='error'` (for sync) or log sanitized error codes without crashing the Node worker process.
