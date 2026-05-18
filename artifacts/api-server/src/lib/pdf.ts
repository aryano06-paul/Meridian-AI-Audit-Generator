import puppeteer from "puppeteer";
import { execSync } from "child_process";
import { marked } from "marked";
import path from "path";
import fs from "fs/promises";
import { logger } from "./logger";

const OUTPUT_DIR = path.join(process.cwd(), "generated_pdfs");

function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
}

function formatDate(): string {
  return new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export async function generatePDF(
  company: string,
  name: string,
  role: string,
  markdownContent: string
): Promise<string> {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .slice(0, 19);
  const filename = `${sanitizeName(company)}_${timestamp}.pdf`;
  const outputPath = path.join(OUTPUT_DIR, filename);

  // Convert markdown to HTML
  const reportHtml = await marked(markdownContent);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  /* Using system fonts to avoid network dependency in PDF generation */

  * { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
    font-weight: 400;
    color: #1a1a2e;
    background: #ffffff;
  }

  /* COVER PAGE */
  .cover {
    width: 100%;
    height: 100vh;
    min-height: 800px;
    background: linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 60px;
    page-break-after: always;
    position: relative;
    overflow: hidden;
  }

  .cover::before {
    content: '';
    position: absolute;
    top: -100px;
    right: -100px;
    width: 500px;
    height: 500px;
    background: radial-gradient(circle, rgba(139,92,246,0.2) 0%, transparent 70%);
    border-radius: 50%;
  }

  .cover::after {
    content: '';
    position: absolute;
    bottom: -80px;
    left: -80px;
    width: 400px;
    height: 400px;
    background: radial-gradient(circle, rgba(236,72,153,0.15) 0%, transparent 70%);
    border-radius: 50%;
  }

  .cover-label {
    font-size: 11px;
    letter-spacing: 5px;
    text-transform: uppercase;
    color: rgba(139,92,246,0.9);
    font-weight: 500;
  }

  .cover-logo {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
  }

  .cover-logo-mark {
    width: 44px;
    height: 44px;
    border: 1px solid rgba(139,92,246,0.5);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 20px;
    color: rgba(139,92,246,0.9);
    font-weight: 700;
  }

  .cover-logo-text {
    font-size: 14px;
    color: rgba(255,255,255,0.5);
    letter-spacing: 2px;
    text-transform: uppercase;
  }

  .cover-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    position: relative;
    z-index: 1;
  }

  .cover-audit-label {
    font-size: 11px;
    letter-spacing: 6px;
    text-transform: uppercase;
    color: rgba(139,92,246,0.7);
    margin-bottom: 24px;
    font-weight: 500;
  }

  .cover-company {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 52px;
    font-weight: 700;
    color: #ffffff;
    line-height: 1.1;
    margin-bottom: 20px;
  }

  .cover-subtitle {
    font-size: 16px;
    color: rgba(255,255,255,0.45);
    font-weight: 300;
    margin-bottom: 40px;
  }

  .cover-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 20px;
    border: 1px solid rgba(139,92,246,0.3);
    border-radius: 100px;
    color: rgba(139,92,246,0.8);
    font-size: 12px;
    letter-spacing: 2px;
    text-transform: uppercase;
    width: fit-content;
  }

  .cover-footer {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    position: relative;
    z-index: 1;
  }

  .cover-date {
    font-size: 12px;
    color: rgba(255,255,255,0.25);
    letter-spacing: 1px;
  }

  .cover-confidential {
    font-size: 10px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: rgba(255,255,255,0.15);
  }

  /* REPORT BODY */
  .report-body {
    padding: 60px;
    max-width: 100%;
  }

  .report-header {
    border-bottom: 1px solid rgba(139,92,246,0.15);
    padding-bottom: 20px;
    margin-bottom: 48px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .report-header-brand {
    font-size: 11px;
    letter-spacing: 4px;
    text-transform: uppercase;
    color: rgba(139,92,246,0.6);
  }

  .report-header-company {
    font-size: 11px;
    color: rgba(26,26,46,0.35);
    letter-spacing: 1px;
  }

  h1 {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 36px;
    font-weight: 700;
    color: #1a1a2e;
    margin-bottom: 32px;
    line-height: 1.2;
    display: none;
  }

  h2 {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 22px;
    font-weight: 700;
    color: #302b63;
    margin-top: 52px;
    margin-bottom: 20px;
    padding-bottom: 10px;
    border-bottom: 2px solid rgba(139,92,246,0.12);
    position: relative;
  }

  h2::before {
    content: '';
    position: absolute;
    bottom: -2px;
    left: 0;
    width: 48px;
    height: 2px;
    background: linear-gradient(90deg, rgba(139,92,246,0.8), rgba(236,72,153,0.6));
  }

  h3 {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
    font-size: 15px;
    font-weight: 600;
    color: #302b63;
    margin-top: 28px;
    margin-bottom: 12px;
    letter-spacing: 0.5px;
  }

  p {
    font-size: 14px;
    line-height: 1.8;
    color: rgba(26,26,46,0.8);
    margin-bottom: 16px;
  }

  ul, ol {
    padding-left: 24px;
    margin-bottom: 20px;
  }

  li {
    font-size: 14px;
    line-height: 1.7;
    color: rgba(26,26,46,0.8);
    margin-bottom: 8px;
    padding-left: 4px;
  }

  li::marker {
    color: rgba(139,92,246,0.7);
  }

  strong {
    font-weight: 600;
    color: #1a1a2e;
  }

  em {
    color: rgba(139,92,246,0.8);
    font-style: italic;
  }

  blockquote {
    border-left: 3px solid rgba(139,92,246,0.5);
    padding: 12px 20px;
    background: rgba(139,92,246,0.04);
    border-radius: 0 8px 8px 0;
    margin: 20px 0;
    font-size: 14px;
    color: rgba(26,26,46,0.7);
    font-style: italic;
  }

  code {
    background: rgba(139,92,246,0.08);
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 13px;
    color: rgba(139,92,246,0.9);
    font-family: 'Menlo', monospace;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 24px 0;
    font-size: 13px;
  }

  th {
    background: rgba(48,43,99,0.06);
    padding: 10px 16px;
    text-align: left;
    font-weight: 600;
    color: #302b63;
    border-bottom: 1px solid rgba(139,92,246,0.15);
    letter-spacing: 0.5px;
    font-size: 12px;
    text-transform: uppercase;
  }

  td {
    padding: 10px 16px;
    border-bottom: 1px solid rgba(26,26,46,0.06);
    color: rgba(26,26,46,0.75);
    line-height: 1.5;
  }

  tr:last-child td {
    border-bottom: none;
  }

  /* FOOTER */
  .report-footer {
    margin-top: 72px;
    padding-top: 20px;
    border-top: 1px solid rgba(139,92,246,0.1);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .footer-brand {
    font-size: 10px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: rgba(26,26,46,0.2);
  }

  .footer-confidential {
    font-size: 10px;
    color: rgba(26,26,46,0.15);
    letter-spacing: 1px;
  }

  @media print {
    .cover { page-break-after: always; }
    h2 { page-break-before: auto; }
  }
</style>
</head>
<body>

<!-- COVER PAGE -->
<div class="cover">
  <div class="cover-logo">
    <div class="cover-logo-mark">S</div>
    <span class="cover-logo-text">Meridian</span>
  </div>

  <div class="cover-main">
    <div class="cover-audit-label">AI Opportunity Audit</div>
    <div class="cover-company">${company}</div>
    <div class="cover-subtitle">Prepared for ${name} &middot; ${role}</div>
    <div class="cover-badge">
      <span>&#10022;</span>
      <span>Powered by Meridian AI</span>
    </div>
  </div>

  <div class="cover-footer">
    <div class="cover-date">${formatDate()}</div>
    <div class="cover-confidential">Confidential &middot; Generated by Meridian AI</div>
  </div>
</div>

<!-- REPORT BODY -->
<div class="report-body">
  <div class="report-header">
    <div class="report-header-brand">Meridian · AI Strategy</div>
    <div class="report-header-company">${company} · Opportunity Audit</div>
  </div>

  <div class="report-content">
    ${reportHtml}
  </div>

  <div class="report-footer">
    <div class="footer-brand">Meridian AI</div>
    <div class="footer-confidential">Confidential · ${formatDate()}</div>
  </div>
</div>

</body>
</html>`;

  // Resolve Chrome executable — prefer the puppeteer-managed binary
  let executablePath: string | undefined;
  try {
    executablePath = puppeteer.executablePath();
  } catch {
    // Fall back to common system paths
    const candidates = [
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
    ];
    for (const p of candidates) {
      try {
        execSync(`test -x "${p}"`);
        executablePath = p;
        break;
      } catch { /* try next */ }
    }
  }

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      executablePath,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--disable-software-rasterizer",
      ],
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.pdf({
      path: outputPath,
      format: "A4",
      printBackground: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
    logger.info({ outputPath, company }, "PDF generated successfully");
    return outputPath;
  } finally {
    if (browser) await browser.close();
  }
}
