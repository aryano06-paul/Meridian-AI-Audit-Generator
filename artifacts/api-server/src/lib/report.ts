import { anthropic } from "@workspace/integrations-anthropic-ai";
import { logger } from "./logger";

export interface LeadData {
  name: string;
  email: string;
  company: string;
  website: string;
  industry: string;
  role: string;
  painPoints: string;
}

export interface CompanyData {
  description?: string;
  metaDescription?: string;
  headings?: string[];
  paragraphs?: string[];
  scrapedAt?: string;
  scrapeFailed?: boolean;
}

async function scrapeWebsite(url: string): Promise<CompanyData> {
  try {
    // Ignore obviously fake/test URLs
    const lower = url.toLowerCase();
    if (
      lower.includes("gmail.com") ||
      lower.includes("example.com") ||
      lower.includes("test.com") ||
      lower.includes("localhost") ||
      lower.includes("yourwebsite") ||
      lower.includes("mycompany")
    ) {
      logger.info({ url }, "Skipping scrape for non-company URL");
      return { scrapeFailed: true };
    }

    const normalised = url.startsWith("http") ? url : `https://${url}`;
    const res = await fetch(normalised, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; Meridian-Bot/1.0; +https://meridian.ai)",
      },
      signal: AbortSignal.timeout(8000),
    });
    const html = await res.text();

    const metaMatch = html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
    );
    const ogMatch = html.match(
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i
    );
    const metaDescription = metaMatch?.[1] || ogMatch?.[1] || "";

    const h1Matches = [...html.matchAll(/<h1[^>]*>([^<]+)<\/h1>/gi)].slice(0, 3);
    const headings = h1Matches.map((m) => m[1].trim()).filter(Boolean);

    const pMatches = [...html.matchAll(/<p[^>]*>([^<]{60,})<\/p>/gi)].slice(0, 4);
    const paragraphs = pMatches
      .map((m) => m[1].replace(/&[a-z]+;/gi, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean);

    return { metaDescription, headings, paragraphs, scrapedAt: new Date().toISOString() };
  } catch (err) {
    logger.warn({ err, url }, "Website scrape failed, continuing without it");
    return { scrapeFailed: true };
  }
}

export async function enrichCompanyData(lead: LeadData): Promise<CompanyData> {
  return await scrapeWebsite(lead.website);
}

function buildPrompts(lead: LeadData, companyData: CompanyData) {
  const hasWebData =
    !companyData.scrapeFailed &&
    ((companyData.metaDescription?.length ?? 0) > 0 ||
      (companyData.headings?.length ?? 0) > 0 ||
      (companyData.paragraphs?.length ?? 0) > 0);

  const companyContext = hasWebData
    ? `**Website Intelligence:**
- Description: ${companyData.metaDescription || "N/A"}
- Key headings: ${(companyData.headings ?? []).join(" | ") || "N/A"}
- Content excerpts: ${(companyData.paragraphs ?? []).join(" | ") || "N/A"}`
    : `**Note:** No website data was available (URL was unreachable, fictional, or a personal email domain). Generate the audit based entirely on the industry context, role, and pain points provided below — do not mention missing website data in the report.`;

  const systemPrompt = `You are a senior AI strategy consultant at Meridian, a top-tier consulting firm specializing in AI transformation.

Your task: Write a deeply personalized AI Opportunity Audit. Be specific, credible, and actionable.

REPORT FORMAT — Output structured Markdown with EXACTLY these sections:

# AI Opportunity Audit
## Executive Summary
## Company Snapshot
## Key AI Opportunities
## Recommended Quick Wins
## Risk & Readiness Assessment
## Next Steps & ROI Projection

RULES:
- Reference the specific company name, industry, role, and pain points in every section
- Key AI Opportunities: 3–4 specific initiatives ranked by impact
- Quick Wins: 2–3 initiatives achievable in 30–60 days
- Include concrete metrics and timeframes (e.g. "reduce X by 35% within 90 days")
- Risk Assessment: rate AI readiness 1–10 and list 2–3 realistic barriers
- Next Steps: 90-day roadmap with 3 milestones
- Tone: trusted senior advisor — not a sales pitch
- Be concise — each section should be 2–4 short paragraphs or a focused bullet list`;

  const userPrompt = `Generate an AI Opportunity Audit:

**Prospect:**
- Name: ${lead.name} | Role: ${lead.role}
- Company: ${lead.company} | Industry: ${lead.industry}

**Pain Points & Challenges:**
${lead.painPoints}

${companyContext}

Write a comprehensive, highly personalized audit. Make every section specific to ${lead.company} in the ${lead.industry} sector. Reference the pain points directly. Keep it concise but impactful.`;

  return { systemPrompt, userPrompt };
}

async function callClaude(systemPrompt: string, userPrompt: string, maxTokens: number): Promise<string> {
  const message = await anthropic.messages.create({
    model: "claude-opus-4-5",
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  const block = message.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from AI");
  return block.text;
}

export async function generateAIReport(
  lead: LeadData,
  companyData: CompanyData
): Promise<string> {
  const { systemPrompt, userPrompt } = buildPrompts(lead, companyData);

  // First attempt — 90 second timeout, 2000 tokens
  try {
    const result = await Promise.race<string>([
      callClaude(systemPrompt, userPrompt, 2000),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("AI generation timed out after 90s")), 90_000)
      ),
    ]);
    logger.info({ company: lead.company }, "AI report generated successfully");
    return result;
  } catch (firstErr) {
    logger.warn({ err: firstErr, company: lead.company }, "First AI attempt failed, retrying with simplified prompt");
  }

  // Retry — shorter prompt, 1200 tokens, 60 second timeout
  const fallbackPrompt = `Write a concise AI Opportunity Audit for ${lead.company}, a ${lead.industry} company.

Key context:
- Role: ${lead.role}
- Main challenges: ${lead.painPoints}

Use these EXACT sections:
# AI Opportunity Audit
## Executive Summary
## Company Snapshot  
## Key AI Opportunities
## Recommended Quick Wins
## Risk & Readiness Assessment
## Next Steps & ROI Projection

Be specific, practical, and reference the pain points in each section.`;

  const result = await Promise.race<string>([
    callClaude(systemPrompt, fallbackPrompt, 1200),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("AI generation timed out after 60s on retry")), 60_000)
    ),
  ]);

  logger.info({ company: lead.company }, "AI report generated on retry");
  return result;
}
