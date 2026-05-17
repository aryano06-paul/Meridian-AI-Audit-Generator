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
    const normalised = url.startsWith("http") ? url : `https://${url}`;
    const res = await fetch(normalised, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; SimplifIQ-Bot/1.0; +https://simplifiq.ai)",
      },
      signal: AbortSignal.timeout(8000),
    });
    const html = await res.text();

    // Extract meta description
    const metaMatch = html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
    );
    const ogMatch = html.match(
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i
    );
    const metaDescription = metaMatch?.[1] || ogMatch?.[1] || "";

    // Extract H1s (first 3)
    const h1Matches = [...html.matchAll(/<h1[^>]*>([^<]+)<\/h1>/gi)].slice(
      0,
      3
    );
    const headings = h1Matches.map((m) => m[1].trim()).filter(Boolean);

    // Extract paragraphs > 60 chars (first 4)
    const pMatches = [...html.matchAll(/<p[^>]*>([^<]{60,})<\/p>/gi)].slice(
      0,
      4
    );
    const paragraphs = pMatches
      .map((m) =>
        m[1]
          .replace(/&[a-z]+;/gi, " ")
          .replace(/\s+/g, " ")
          .trim()
      )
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

export async function generateAIReport(
  lead: LeadData,
  companyData: CompanyData
): Promise<string> {
  const systemPrompt = `You are a senior business analyst and AI strategy consultant at a top-tier consulting firm specializing in AI transformation for mid-market and enterprise businesses. 

Your task: Write a deeply personalized AI Opportunity Audit for a specific company and prospect. This report will be the very first impression they receive from SimplifIQ — it must be exceptionally polished, credible, and specific.

REPORT FORMAT — Output structured Markdown with EXACTLY these sections (use the exact headers below):

# AI Opportunity Audit
## Executive Summary
## Company Snapshot
## Key AI Opportunities
## Recommended Quick Wins
## Risk & Readiness Assessment
## Next Steps & ROI Projection

QUALITY STANDARDS:
- Every section must reference the specific company, industry, role, and pain points provided
- Use concrete metrics, percentages, and timeframes (e.g., "reduce X by 40% within 90 days")
- Key AI Opportunities: provide 3-5 specific, actionable opportunities ranked by impact
- Quick Wins: list 3-4 initiatives achievable in 30-60 days with clear implementation steps
- Risk Assessment: be honest — rate AI readiness on a scale, cite realistic barriers
- Next Steps: provide a clear 90-day roadmap with milestone dates
- Do NOT use generic AI buzzwords without specifics. Tie every point to the company's actual context.
- Tone: authoritative but approachable, like a trusted senior advisor — not a sales pitch`;

  const userPrompt = `Generate an AI Opportunity Audit for the following lead:

**Lead Information:**
- Name: ${lead.name}
- Role: ${lead.role}
- Company: ${lead.company}
- Industry: ${lead.industry}
- Website: ${lead.website}
- Email: ${lead.email}

**Key Pain Points & Challenges:**
${lead.painPoints}

**Enriched Company Data (from public sources):**
${JSON.stringify(companyData, null, 2)}

Write a comprehensive, highly personalized audit report in Markdown. Make every section specific to ${lead.company} in the ${lead.industry} industry. Reference the pain points directly. Provide actionable, credible recommendations that demonstrate deep understanding of their business context. Include specific metrics and a clear ROI projection in the Next Steps section.`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 3000,
    messages: [
      {
        role: "user",
        content: userPrompt,
      },
    ],
    system: systemPrompt,
  });

  const block = message.content[0];
  if (block.type !== "text") {
    throw new Error("Unexpected response type from AI");
  }
  return block.text;
}
