# Documentation Index — AI-Powered Email Management Assistant

Welcome to the engineering and project planning documentation for the **AI-Powered Email Management Assistant** (Final-Year Major Project).

## Document Map

| Document | Purpose | Key Contents |
|---|---|---|
| **[PROJECT_PLAN.md](./PROJECT_PLAN.md)** | **Master Project Plan** | Executive summary, problem statement, FR/NFRs, Modules 1–8 engineering specs, monorepo layout, `.env` setup, detailed **Week 1–14 execution plan**, milestone gates, and risk register |
| **[ARCHITECTURE_AND_DATABASE.md](./ARCHITECTURE_AND_DATABASE.md)** | **Architecture & Schema** | Mermaid system architecture, OAuth/sync/RAG sequence diagrams, ER diagram, complete PostgreSQL + `pgvector` table specs & indexes, BullMQ + Redis queue design |
| **[API_AND_FRONTEND_SPEC.md](./API_AND_FRONTEND_SPEC.md)** | **API & UI Specification** | All `/api/v1/*` Express endpoints, request/response schemas, Next.js App Router pages, component hierarchy, Zustand stores, TanStack Query keys, and design tokens |
| **[AI_IMPLEMENTATION_SPEC.md](./AI_IMPLEMENTATION_SPEC.md)** | **AI & RAG Pipelines** | Gemini model allocation, HTML/prompt-injection sanitization, Zod schemas for classification, summarization, reply tones, task extraction, `pgvector` RAG search, and NL cleanup parsing |
| **[SECURITY_TESTING_AND_DEPLOYMENT.md](./SECURITY_TESTING_AND_DEPLOYMENT.md)** | **Security, QA & Ops** | Security controls checklist, Vitest + Playwright + Postman strategy, Docker Compose local setup, GitHub Actions CI/CD, and Neon/Upstash/Render/Vercel deployment runbook |

## Suggested Reading Order
1. Start with [PROJECT_PLAN.md](./PROJECT_PLAN.md) for scope, module details, and the 14-week schedule.
2. Review [ARCHITECTURE_AND_DATABASE.md](./ARCHITECTURE_AND_DATABASE.md) before scaffolding Prisma models and BullMQ queues.
3. Use [API_AND_FRONTEND_SPEC.md](./API_AND_FRONTEND_SPEC.md) and [AI_IMPLEMENTATION_SPEC.md](./AI_IMPLEMENTATION_SPEC.md) during feature implementation (Weeks 5–12).
4. Follow [SECURITY_TESTING_AND_DEPLOYMENT.md](./SECURITY_TESTING_AND_DEPLOYMENT.md) throughout testing and final cloud deployment (Weeks 13–14).
