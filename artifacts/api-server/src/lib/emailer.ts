import { Resend } from "resend";
import fs from "fs/promises";
import path from "path";
import { logger } from "./logger";

export async function sendReportEmail(
  lead: {
    name: string;
    email: string;
    company: string;
    role: string;
  },
  pdfPath: string
): Promise<void> {
  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.FROM_EMAIL;
  const fromName = process.env.FROM_NAME || "SimplifIQ AI";

  if (!resendKey || !fromEmail) {
    logger.warn(
      "RESEND_API_KEY or FROM_EMAIL not set — skipping email delivery"
    );
    return;
  }

  const resend = new Resend(resendKey);

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = Buffer.from(await fs.readFile(pdfPath));
  } catch (err) {
    logger.error({ err, pdfPath }, "Failed to read PDF for email attachment");
    throw new Error("PDF file not found for email attachment");
  }

  const pdfFilename = `${lead.company.replace(/[^a-zA-Z0-9]/g, "_")}_AI_Audit.pdf`;

  const htmlBody = `
<!DOCTYPE html>
<html>
<head>
<style>
  body { margin: 0; padding: 0; font-family: 'Inter', -apple-system, sans-serif; background: #f8f8fc; }
  .wrapper { max-width: 600px; margin: 0 auto; background: #ffffff; }
  .header {
    background: linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%);
    padding: 48px 40px;
    text-align: center;
  }
  .header-badge {
    display: inline-block;
    padding: 6px 16px;
    border: 1px solid rgba(139,92,246,0.4);
    border-radius: 100px;
    color: rgba(139,92,246,0.9);
    font-size: 11px;
    letter-spacing: 3px;
    text-transform: uppercase;
    margin-bottom: 20px;
  }
  .header-title {
    font-size: 28px;
    font-weight: 700;
    color: #ffffff;
    margin: 0 0 8px;
    line-height: 1.2;
  }
  .header-subtitle {
    font-size: 14px;
    color: rgba(255,255,255,0.4);
    margin: 0;
  }
  .body { padding: 48px 40px; }
  .greeting { font-size: 18px; font-weight: 600; color: #1a1a2e; margin-bottom: 16px; }
  .para { font-size: 14px; line-height: 1.7; color: rgba(26,26,46,0.7); margin-bottom: 16px; }
  .what-inside {
    background: rgba(139,92,246,0.04);
    border: 1px solid rgba(139,92,246,0.12);
    border-radius: 12px;
    padding: 24px 28px;
    margin: 28px 0;
  }
  .what-inside-title {
    font-size: 11px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: rgba(139,92,246,0.7);
    margin-bottom: 16px;
    font-weight: 500;
  }
  .what-inside ul { margin: 0; padding-left: 20px; }
  .what-inside li { font-size: 14px; color: rgba(26,26,46,0.75); margin-bottom: 8px; line-height: 1.5; }
  .cta-wrapper { text-align: center; margin: 36px 0; }
  .cta-button {
    display: inline-block;
    padding: 14px 36px;
    background: linear-gradient(135deg, rgba(139,92,246,1), rgba(168,85,247,1));
    color: #ffffff;
    text-decoration: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0.5px;
  }
  .footer {
    padding: 24px 40px;
    border-top: 1px solid rgba(139,92,246,0.08);
    text-align: center;
    color: rgba(26,26,46,0.3);
    font-size: 11px;
    letter-spacing: 1px;
  }
</style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <div class="header-badge">SimplifIQ · AI Audit</div>
    <div class="header-title">Your AI Opportunity Report is Ready</div>
    <div class="header-subtitle">${lead.company} · Personalized Audit</div>
  </div>
  <div class="body">
    <div class="greeting">Hi ${lead.name},</div>
    <p class="para">Thank you for your interest in SimplifIQ. Based on your submission, we've prepared a personalized AI Opportunity Audit for <strong>${lead.company}</strong> — tailored specifically to your industry, role, and challenges.</p>
    <div class="what-inside">
      <div class="what-inside-title">What's inside your report</div>
      <ul>
        <li><strong>Executive Summary</strong> — A high-level view of your AI opportunity landscape</li>
        <li><strong>Company Snapshot</strong> — Context-aware analysis of ${lead.company}</li>
        <li><strong>Key AI Opportunities</strong> — 3-5 specific, high-impact automation opportunities</li>
        <li><strong>Recommended Quick Wins</strong> — Achievable initiatives within 30-60 days</li>
        <li><strong>Risk & Readiness Assessment</strong> — Honest evaluation of your AI readiness</li>
        <li><strong>Next Steps & ROI Projection</strong> — A clear 90-day roadmap with milestones</li>
      </ul>
    </div>
    <p class="para">Your full report is attached to this email as a PDF. We recommend reviewing the Key AI Opportunities and Quick Wins sections first — those are where we see the most immediate value for businesses in your position.</p>
    <div class="cta-wrapper">
      <a class="cta-button" href="mailto:hello@simplifiq.ai?subject=Strategy Call — ${lead.company}">Book a Strategy Call</a>
    </div>
    <p class="para">If you have any questions about the findings, reply to this email and a member of our team will get back to you within one business day.</p>
  </div>
  <div class="footer">
    SimplifIQ AI &nbsp;·&nbsp; Confidential &nbsp;·&nbsp; Generated automatically
  </div>
</div>
</body>
</html>`;

  await resend.emails.send({
    from: `${fromName} <${fromEmail}>`,
    to: lead.email,
    subject: `Your AI Opportunity Audit — ${lead.company}`,
    html: htmlBody,
    attachments: [
      {
        filename: pdfFilename,
        content: pdfBuffer,
      },
    ],
  });

  logger.info({ to: lead.email, company: lead.company }, "Report email sent");
}
