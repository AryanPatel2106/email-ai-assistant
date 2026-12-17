# REST API & Frontend UI Specification

> **Project:** AI-Powered Email Management Assistant  
> **Backend Base Path:** `/api/v1` (Node.js + Express + TypeScript + Zod)  
> **Frontend Framework:** Next.js App Router (TypeScript) + Tailwind CSS + `shadcn/ui` + Zustand + TanStack Query + Recharts

---

## Part A: Express REST API Specification

### Common Conventions
- **Authentication:** Bearer JWT (`Authorization: Bearer <access_token>`) on all protected routes; HTTP-only refresh cookie or `/auth/refresh` endpoint for rotation.
- **Error Envelope:**
  ```json
  {
    "error": {
      "code": "RESOURCE_NOT_FOUND",
      "message": "Email not found or access denied.",
      "details": null
    }
  }
  ```
- **Pagination Envelope:**
  ```json
  {
    "items": [],
    "total": 142,
    "page": 1,
    "page_size": 25,
    "has_next": true
  }
  ```

---

### 1. Health & Job Status
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/health` | Public | Verifies API liveness, PostgreSQL connectivity, and Redis ping |
| `GET` | `/jobs/{task_id}` | JWT | Returns BullMQ background job state (`waiting`, `active`, `completed`, `failed`) and progress |

---

### 2. Authentication (`/auth`) — Module 1
| Method | Endpoint | Auth | Request Body / Params | Response / Notes |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public | `{ name, email, password }` | Creates user, seeds 8 default categories, returns `{ user, access_token }` (`201`) |
| `POST` | `/auth/login` | Public | `{ email, password }` | Validates Argon2 hash, returns `{ user, access_token }` + sets refresh cookie (`200`) |
| `POST` | `/auth/refresh` | Cookie | Refresh cookie | Issues new short-lived access token (`200`) |
| `POST` | `/auth/logout` | JWT | — | Clears refresh cookie / revokes token (`204`) |
| `GET` | `/auth/me` | JWT | — | Returns current user profile (`is_verified` included) & connected Gmail accounts (`200`) |
| `POST` | `/auth/resend-verification` | JWT | — | *(Week 13)* Generates 6-digit OTP in Redis (10-min TTL) and emails verification code (`200`) |
| `POST` | `/auth/verify-email` | JWT | `{ otp: string }` | *(Week 13)* Validates 6-digit OTP and marks `users.is_verified = true` (`200`) |

---

### 3. Gmail OAuth & Sync (`/gmail`) — Module 1 (Multi-Gmail Ready)
| Method | Endpoint | Auth | Request / Params | Response / Notes |
|---|---|---|---|---|
| `GET` | `/gmail/oauth/url` | JWT | — | Generates Google OAuth 2.0 URL with Redis-backed `state` (`{ auth_url }`) |
| `GET` | `/gmail/oauth/callback` | State | `?code=...&state=...` | Exchanges code, encrypts tokens, upserts `ConnectedAccounts` (supports multiple Gmail accounts per user), triggers initial sync, redirects to frontend |
| `GET` | `/gmail/status` | JWT | — | Returns `{ connected: boolean, accounts: [{ account_id, google_account_email, sync_status, last_synced_at, total_synced }] }` |
| `POST` | `/gmail/sync` | JWT | `{ account_id?: uuid, mode?: "incremental" \| "initial" }` | Enqueues `syncMailbox` BullMQ job for specified account (or all linked accounts if omitted) (`202`) |
| `POST` | `/gmail/disconnect` | JWT | `{ account_id: uuid, wipe_synced_data?: boolean }` | Revokes Google token (best-effort), deletes specified `ConnectedAccounts` row (`200`) |
| `POST` | `/gmail/webhook` | Pub/Sub | Google Cloud Pub/Sub push payload | *(Optional)* Decodes `emailAddress` + `historyId`, verifies token, queues incremental sync (`204`) |

---

### 4. Emails & Direct Messaging (`/emails`) — Module 1 & 2
| Method | Endpoint | Auth | Request / Query Params | Response / Notes |
|---|---|---|---|---|
| `GET` | `/emails` | JWT | `page`, `page_size`, `account_id?`, `category_id`, `priority`, `is_read`, `is_suspicious`, `q` (keyword), `sort_by=received_at` | Paginated unified inbox (or filtered to one `account_id`) joined with assigned category & task count |
| `GET` | `/emails/{email_id}` | JWT | — | Full email details (`body_text`, `body_html_sanitized`), `account_id`, category, summary (if cached), extracted tasks, and sibling messages in same `gmail_thread_id` |
| `PATCH` | `/emails/{email_id}/read` | JWT | `{ is_read: boolean }` | Updates Gmail `UNREAD` label via `messages.modify` and local DB |
| `PATCH` | `/emails/{email_id}/category` | JWT | `{ category_id: uuid }` | Manual category override (`is_manual=true`, `confidence_score=1.0`) |
| `POST` | `/emails/send` | JWT | `{ account_id?, to, subject, body, thread_id?, in_reply_to?, confirmed: true }` | Compose & send fresh email via specified Gmail account (requires `confirmed=true`) |
| `POST` | `/emails/drafts` | JWT | `{ account_id?, to, subject, body, thread_id? }` | Save composed email as Gmail Draft (`users.drafts.create`) |

---

### 5. Categories (`/categories`) — Module 2
| Method | Endpoint | Auth | Request Body | Response / Notes |
|---|---|---|---|---|
| `GET` | `/categories` | JWT | — | Lists all user categories (8 system + custom) with `email_count` and `unread_count` |
| `POST` | `/categories` | JWT | `{ category_name, description, color_hex? }` | Creates custom category (`is_system=false`) (`201`) |
| `PATCH` | `/categories/{category_id}` | JWT | `{ category_name?, description?, color_hex? }` | Updates custom category (system category names locked) |
| `DELETE` | `/categories/{category_id}` | JWT | — | Deletes custom category (`400` if `is_system=true`) |
| `POST` | `/categories/reclassify/{email_id}` | JWT | — | Re-runs AI classification on a specific email |

---

### 6. AI Summarization (`/summaries`) — Module 3
| Method | Endpoint | Auth | Request Body | Response Schema |
|---|---|---|---|---|
| `GET` | `/summaries/email/{email_id}` | JWT | `?scope=single\|thread` | Returns cached summary if available (`404` or `null` if not yet generated) |
| `POST` | `/summaries/email/{email_id}` | JWT | `{ force_refresh?: boolean }` | Generates/returns cached single-email summary (`200`) |
| `POST` | `/summaries/thread/{gmail_thread_id}` | JWT | `{ force_refresh?: boolean }` | Aggregates all emails in thread chronologically and generates/returns cached thread summary (`200`) |

**Summary Response Shape:**
```json
{
  "summary_id": "uuid",
  "scope_type": "thread",
  "summary_text": "The project progress has been discussed. The manager requested some modifications, and the developer agreed to complete them by Friday.",
  "structured_details": {
    "key_points": ["Developer shared backend API milestone progress."],
    "decisions": ["Proceed with requested modifications."],
    "deadlines": ["Friday"],
    "important_instructions": ["Complete modifications before Friday review."]
  },
  "cached": false,
  "generated_at": "2026-12-13T08:30:00Z"
}
```

---

### 7. AI Reply Generator (`/replies`) — Module 4
| Method | Endpoint | Auth | Request Body | Response / Safety Rule |
|---|---|---|---|---|
| `POST` | `/replies/generate` | JWT | `{ email_id, tone, length_mode, custom_instruction? }` | Generates reply with Gemini, stores in `ai_replies` (`status='generated'`), returns `reply_id`, `generated_subject`, `generated_content` |
| `GET` | `/replies/email/{email_id}` | JWT | — | Lists previously generated drafts for an email |
| `PATCH` | `/replies/{reply_id}` | JWT | `{ generated_subject?, generated_content? }` | Persists user edits to draft |
| `POST` | `/replies/{reply_id}/save-draft` | JWT | `{ final_subject, final_body }` | Calls Gmail `users.drafts.create` with thread headers, updates `status='saved_to_gmail_draft'` |
| `POST` | `/replies/{reply_id}/send` | JWT | `{ final_subject, final_body, confirmed: true }` | **Strictly rejects with `400` unless `confirmed === true`**. Sends via Gmail `users.messages.send`, sets `status='sent'`, `sent_at=now()` |
| `DELETE` | `/replies/{reply_id}` | JWT | — | Discards local generated reply |

---

### 8. Tasks & Event Extraction (`/tasks`) — Module 5
| Method | Endpoint | Auth | Request / Params | Response / Notes |
|---|---|---|---|---|
| `POST` | `/tasks/extract/{email_id}` | JWT | — | Runs AI extraction on email and inserts deduplicated tasks & events (`200`) |
| `GET` | `/tasks` | JWT | `status?`, `item_type?` (`task`\|`event`), `due_window?` (`overdue`\|`today`\|`week`) | Returns tasks/events joined with source email subject & sender |
| `GET` | `/tasks/reminders` | JWT | `?hours=48` | Returns pending tasks/events due within next 48 hours + overdue count |
| `POST` | `/tasks` | JWT | `{ task_description, item_type, deadline?, event_date?, event_time?, priority? }` | Creates manual task (`201`) |
| `PATCH` | `/tasks/{task_id}` | JWT | `{ status?, task_description?, deadline?, priority? }` | Updates status (`pending` → `in_progress` → `completed`) |
| `DELETE` | `/tasks/{task_id}` | JWT | — | Deletes task (`204`) |

---

### 9. AI Semantic Search & Q&A (`/search`) — Module 6
| Method | Endpoint | Auth | Request Body | Response Schema |
|---|---|---|---|---|
| `POST` | `/search/semantic` | JWT | `{ query, limit?: 10, category_id?, date_from?, date_to? }` | Vector similarity + keyword boost ranked email results |
| `POST` | `/search/ask` | JWT | `{ query, limit?: 6, category_id? }` | Grounded RAG natural-language answer + cited source emails |

**RAG Response Shape:**
```json
{
  "query": "Find the email where my professor mentioned the assignment deadline.",
  "answer": "Your professor (Dr. Rao) stated in the email \"DBMS Assignment 3\" (Dec 10) that the database assignment must be submitted before December 20.",
  "citations": [
    {
      "email_id": "uuid",
      "subject": "DBMS Assignment 3 & Project Review",
      "sender": "prof.rao@college.edu",
      "received_at": "2026-12-10T10:15:00Z",
      "similarity_score": 0.91,
      "snippet": "Please submit the database assignment before December 20..."
    }
  ]
}
```

---

### 10. AI Smart Inbox Cleanup (`/cleanup`) — Module 7
| Method | Endpoint | Auth | Request Body | Response / Safety Rule |
|---|---|---|---|---|
| `POST` | `/cleanup/parse-query` | JWT | `{ nl_query: string }` | Parses NL request (e.g., *"Delete all promotional emails older than three months"*) into structured filter JSON (`category_name`, `older_than_days`, `is_read`, `sender_contains`) |
| `POST` | `/cleanup/preview` | JWT | `{ category_id?, category_name?, older_than_days?, is_read?, sender_contains? }` | Returns `{ total_matched, emails: [...preview_rows] }` without modifying anything |
| `POST` | `/cleanup/trash` | JWT | `{ email_ids: uuid[], confirmed: true, nl_query?, parsed_filter? }` | **Strictly requires `confirmed === true` and `len(email_ids) > 0`**. Moves emails to Gmail `TRASH` (never permanent delete), sets `is_trashed=true`, logs to `cleanup_logs` |
| `GET` | `/cleanup/history` | JWT | — | Lists past cleanup audit logs |

---

### 11. Email Analytics Dashboard (`/analytics`) — Module 8
| Method | Endpoint | Auth | Query Params | Response Payload |
|---|---|---|---|---|
| `GET` | `/analytics/overview` | JWT | `?range=7d\|30d\|90d\|all` | `{ kpis: { total_emails, unread_emails, important_emails, suspicious_emails, open_tasks }, trends: [...], categories: [...], top_senders: [...], reply_stats: { generated, drafts_saved, sent, by_tone } }` |

---

## Part B: Frontend Next.js Architecture & UI Specification

### 1. App Router Page Map
| Route | Layout | Primary Features |
|---|---|---|
| `/login` | Auth Layout | Email/password login form, link to register |
| `/register` | Auth Layout | Registration form + automatic category initialization |
| `/oauth/callback` | Auth Layout | Handles Gmail OAuth return status & triggers initial sync toast |
| `/inbox` | Dashboard 3-Pane | Category sidebar, filter bar, email list, thread reader, AI Summary, Reply Studio, Extracted Tasks |
| `/tasks` | Dashboard Layout | Task & Meeting dashboard, status tabs, overdue/upcoming reminders, quick-jump to source email |
| `/search` | Dashboard Layout | Natural-language search bar, example query chips, RAG AI Answer card, ranked email citations |
| `/cleanup` | Dashboard Layout | Preset cleanup cards, NL prompt box, preview table with checkboxes, Trash confirmation modal |
| `/analytics` | Dashboard Layout | Timeframe selector, KPI cards, Recharts Volume Trends, Category Distribution, Top Senders, Reply Stats |
| `/settings` | Dashboard Layout | Gmail connection status / Connect & Disconnect / Sync Now, Custom Category CRUD manager, Profile |

### 2. Core UI Component Hierarchy
```text
DashboardLayout
├── Sidebar
│   ├── BrandHeader
│   ├── PrimaryNav (Inbox, Tasks, AI Search, Smart Cleanup, Analytics, Settings)
│   └── CategoryList (8 Defaults + Custom Categories + Unread/Total Badges + "+ New Category")
├── Topbar
│   ├── QuickSearchTrigger (Cmd+K -> navigates to /search)
│   ├── SyncStatusButton ("Sync Now" + last synced timestamp + spinning state)
│   ├── ReminderBell (popover listing tasks/meetings due in 48h)
│   └── UserMenu (Profile + Logout)
└── MainContent
    ├── InboxWorkspace (/inbox)
    │   ├── EmailFilterBar (All / Unread / High Priority / Suspicious)
    │   ├── EmailListPane (Virtualized/paginated rows with CategoryBadge, PriorityDot, SuspiciousIcon)
    │   └── EmailDetailPane
    │       ├── SuspiciousWarningBanner (if is_suspicious)
    │       ├── ThreadHeader (Subject, Category Selector dropdown, Mark Read/Unread, Extract Tasks)
    │       ├── AISummaryCard (Single vs Full Thread toggle + Decisions/Deadlines/Instructions chips)
    │       ├── MessageThreadAccordion (Chronological sanitized HTML/plain-text messages)
    │       ├── ExtractedTasksInlineList (Checkboxes + Meeting date/time chips)
    │       └── AIReplyStudio (Tone pills, Length toggle, Custom prompt, Editor, Save Draft, Send + ConfirmModal)
```

### 3. State Management Strategy
- **TanStack Query (Server State):**
  - Query keys: `['emails', filters]`, `['email', emailId]`, `['categories']`, `['summary', scope, id]`, `['tasks', filters]`, `['reminders']`, `['analytics', range]`, `['gmail-status']`.
  - Mutations automatically invalidate dependent keys (e.g., `useTrashCleanupMutation` invalidates `['emails']`, `['categories']`, and `['analytics']`).
  - Active sync jobs poll `['job', jobId]` every 2 seconds until `completed`/`failed`, then invalidate `['emails']` and `['categories']`.
- **Zustand (Client UI State):**
  - `authStore`: in-memory access token, user summary, logout action.
  - `uiStore`: active `selectedEmailId`, `activeCategoryFilter`, `priorityFilter`, `sidebarCollapsed`, `summaryScope` (`single` | `thread`).
  - `cleanupStore`: `selectedEmailIds` (`Set<string>`), `activePreviewQuery`, toggle/selectAll/clear actions.

### 4. Design System & Accessibility Guidelines
- **Color Tokens (Category Badges):**
  - `Career`: `#2563EB` (Blue) · `Education`: `#7C3AED` (Violet) · `Work`: `#0D9488` (Teal) · `Finance`: `#16A34A` (Green)
  - `Promotions`: `#EA580C` (Orange) · `Social`: `#DB2777` (Pink) · `Personal`: `#4F46E5` (Indigo) · `Security`: `#DC2626` (Red)
- **Safety UX Rules:**
  - Suspicious emails render an unmissable amber/red alert banner explaining *why* it was flagged before links or attachments are interacted with.
  - **Send Reply** and **Move to Trash** buttons always open an explicit confirmation modal (`AlertDialog`) summarizing the exact recipients or email count before executing the backend mutation.
