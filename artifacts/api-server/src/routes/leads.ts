import { Router, type IRouter } from "express";
import { db, leadsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import fs from "fs/promises";
import {
  SubmitLeadBody,
  GetLeadStatusParams,
  GetLeadReportParams,
} from "@workspace/api-zod";
import { runPipeline } from "../lib/pipeline";

const router: IRouter = Router();

// POST /leads — submit lead, start pipeline
router.post("/leads", async (req, res): Promise<void> => {
  const parsed = SubmitLeadBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;
  const jobId = randomUUID();

  await db.insert(leadsTable).values({
    jobId,
    name: data.name,
    email: data.email,
    company: data.company,
    website: data.website,
    industry: data.industry,
    role: data.role,
    painPoints: data.painPoints,
    status: "queued",
    step: "queued",
  });

  req.log.info({ jobId, company: data.company }, "Lead submitted, starting pipeline");

  // Fire and forget — don't await
  runPipeline(jobId).catch((err) => {
    req.log.error({ err, jobId }, "Pipeline crashed unexpectedly");
  });

  res.status(202).json({ jobId, status: "queued" });
});

// GET /leads/:jobId/status — poll job state
router.get("/leads/:jobId/status", async (req, res): Promise<void> => {
  const params = GetLeadStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select()
    .from(leadsTable)
    .where(eq(leadsTable.jobId, params.data.jobId));

  if (!row) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json({
    jobId: row.jobId,
    status: row.status,
    step: row.step,
    error: row.error ?? null,
  });
});

// GET /leads/:jobId/report — fetch PDF as base64
router.get("/leads/:jobId/report", async (req, res): Promise<void> => {
  const params = GetLeadReportParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select()
    .from(leadsTable)
    .where(eq(leadsTable.jobId, params.data.jobId));

  if (!row) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  if (row.status !== "done" || !row.pdfPath) {
    res.status(409).json({
      error:
        row.status === "error"
          ? `Pipeline failed at step '${row.step}': ${row.error}`
          : "Report not ready yet",
    });
    return;
  }

  let pdfBase64: string;
  try {
    const buf = await fs.readFile(row.pdfPath);
    pdfBase64 = buf.toString("base64");
  } catch {
    res.status(404).json({ error: "PDF file not found on server" });
    return;
  }

  const filename = `${row.company.replace(/[^a-zA-Z0-9]/g, "_")}_AI_Audit.pdf`;

  res.json({
    jobId: row.jobId,
    pdfBase64,
    filename,
    company: row.company,
  });
});

export default router;
