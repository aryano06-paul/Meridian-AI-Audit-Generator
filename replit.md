# SimplifIQ Lead Intake Automation

An end-to-end automated lead intake pipeline for SimplifIQ AI. When a prospect submits the form, the system automatically enriches their company data, generates a personalized AI audit report using Claude, converts it to a branded PDF, and emails it to the prospect — all without human intervention.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/lead-intake run dev` — run the frontend (port varies)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provisioned)

## Required Secrets

- `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` + `AI_INTEGRATIONS_ANTHROPIC_API_KEY` — auto-provisioned by Replit AI Integration (free, no user key needed)
- `RESEND_API_KEY` — Resend email API key (free tier at resend.com, 3000 emails/month)
- `FROM_EMAIL` — Verified sender email address in Resend
- `FROM_NAME` — (optional) Sender display name, defaults to "SimplifIQ AI"

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite (cinematic dark UI with particle system, 4-phase flow)
- API: Express 5 (Node.js, NOT Python — adapted for Replit environment)
- DB: PostgreSQL + Drizzle ORM
- AI: Anthropic Claude (claude-sonnet-4-6) via Replit AI Integration (free)
- PDF: Puppeteer (headless Chrome → PDF)
- Email: Resend API
- Validation: Zod (zod/v4), drizzle-zod
- API codegen: Orval (from OpenAPI spec)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/leads.ts` — leads table schema
- `artifacts/api-server/src/routes/leads.ts` — lead submission, status poll, report fetch
- `artifacts/api-server/src/lib/pipeline.ts` — async pipeline orchestrator
- `artifacts/api-server/src/lib/report.ts` — web scraping + Claude AI report generation
- `artifacts/api-server/src/lib/pdf.ts` — Puppeteer PDF generation with branded HTML
- `artifacts/api-server/src/lib/emailer.ts` — Resend email delivery
- `artifacts/lead-intake/src/pages/LeadIntake.tsx` — cinematic 4-phase frontend
- `generated_pdfs/` — generated PDF files (created at runtime)

## Architecture decisions

- **Node.js instead of Python**: The original spec called for Python FastAPI + WeasyPrint, but this Replit monorepo uses Node.js/TypeScript throughout. Adapted to Express + Puppeteer for PDF generation, which produces equally high-quality output.
- **Free Anthropic via Replit**: Uses Replit AI Integrations for Anthropic (no user API key required), billed to Replit credits. 
- **Puppeteer for PDF**: Renders a full branded HTML page (Playfair Display + Inter fonts, dark gradient cover, section styling) through headless Chrome to PDF. More reliable than WeasyPrint in Node environments.
- **Pipeline is async**: Lead submission returns immediately with a jobId. The pipeline runs in the background. Frontend polls /leads/:jobId/status every 2 seconds.
- **Email is non-fatal**: If Resend keys aren't set or email fails, the report is still generated and accessible via the in-browser PDF viewer.
- **In-browser PDF viewer**: The done phase fetches the PDF as base64, decodes it to a Blob URL, and embeds it in an iframe so the prospect can view and download it right there.

## Product

- 4-phase cinematic UI: Landing → Form → Processing → Done
- Interactive form with full validation — can't submit until all 7 fields are valid
- Real-time pipeline progress view with step-by-step status polling
- AI-generated personalized audit report (Executive Summary, Company Snapshot, Key AI Opportunities, Quick Wins, Risk & Readiness, Next Steps & ROI)
- Branded PDF with dark gradient cover page, company name, date, and SimplifIQ branding
- In-browser PDF viewer + download button on completion screen
- Email delivery of the PDF to the prospect (when Resend is configured)

## User preferences

- Use free/Replit-provided APIs where possible (Anthropic via Replit AI Integration)
- Interactive validation: never allow form submission with invalid/missing required fields

## Gotchas

- The `generated_pdfs/` directory is created at runtime by `pdf.ts`. It's not committed to git.
- Puppeteer requires `--no-sandbox` flags for the Replit environment (already set in `pdf.ts`).
- After OpenAPI spec changes, always run `pnpm --filter @workspace/api-spec run codegen` before typechecking.
- The Anthropic AI Integration env vars are auto-provisioned by `setupReplitAIIntegrations` — don't manually set them.
- Email delivery is gracefully skipped if `RESEND_API_KEY` or `FROM_EMAIL` are not set.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- SimplifIQ Assessment PDF is at `attached_assets/SimplifIQ_Assessment_1779057650015.pdf`
