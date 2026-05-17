import { db, leadsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { enrichCompanyData, generateAIReport } from "./report";
import { generatePDF } from "./pdf";
import { sendReportEmail } from "./emailer";
import { logger } from "./logger";

async function updateJob(
  jobId: string,
  step: string,
  status: string,
  extra: Record<string, unknown> = {}
) {
  await db
    .update(leadsTable)
    .set({ step, status, updatedAt: new Date(), ...extra })
    .where(eq(leadsTable.jobId, jobId));
}

export async function runPipeline(jobId: string): Promise<void> {
  let lead: {
    name: string;
    email: string;
    company: string;
    website: string;
    industry: string;
    role: string;
    painPoints: string;
  } | null = null;

  try {
    // Fetch lead from DB
    const [row] = await db
      .select()
      .from(leadsTable)
      .where(eq(leadsTable.jobId, jobId));

    if (!row) {
      logger.error({ jobId }, "Lead not found in DB for pipeline");
      return;
    }

    lead = {
      name: row.name,
      email: row.email,
      company: row.company,
      website: row.website,
      industry: row.industry,
      role: row.role,
      painPoints: row.painPoints,
    };

    // Stage 1: Scraping / enrichment
    await updateJob(jobId, "scraping", "running");
    logger.info({ jobId, company: lead.company }, "Pipeline: scraping");
    const companyData = await enrichCompanyData(lead);

    // Stage 2: AI report generation
    await updateJob(jobId, "generating", "running");
    logger.info({ jobId }, "Pipeline: generating AI report");
    const reportMarkdown = await generateAIReport(lead, companyData);

    // Stage 3: PDF generation
    await updateJob(jobId, "pdf", "running");
    logger.info({ jobId }, "Pipeline: generating PDF");
    const pdfPath = await generatePDF(
      lead.company,
      lead.name,
      lead.role,
      reportMarkdown
    );

    // Stage 4: Email delivery
    await updateJob(jobId, "email", "running");
    logger.info({ jobId }, "Pipeline: sending email");
    try {
      await sendReportEmail(lead, pdfPath);
    } catch (emailErr) {
      // Email failure is non-fatal — report is still available
      logger.warn({ err: emailErr, jobId }, "Email delivery failed, continuing");
    }

    // Mark complete
    await updateJob(jobId, "complete", "done", {
      pdfPath,
      reportMarkdown,
      error: null,
    });

    logger.info({ jobId, company: lead.company }, "Pipeline complete");
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    logger.error({ err, jobId }, "Pipeline failed");

    // Get current step for error context
    try {
      const [row] = await db
        .select({ step: leadsTable.step })
        .from(leadsTable)
        .where(eq(leadsTable.jobId, jobId));

      await updateJob(jobId, row?.step ?? "unknown", "error", {
        error: errorMsg,
      });
    } catch (dbErr) {
      logger.error({ err: dbErr, jobId }, "Failed to update job error state");
    }
  }
}
