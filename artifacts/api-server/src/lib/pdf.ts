import PDFDocument from "pdfkit";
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

// Simple markdown stripper for plain-text PDF output
function stripMarkdown(md: string): string {
  return md
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/^\s*[-*]\s+/gm, "\u2022 ")
    .replace(/^\s*\d+\.\s+/gm, "\u2022 ")
    .replace(/^\s*>\s+/gm, "")
    .trim();
}

// Parse markdown into structured blocks for PDF rendering
interface PdfBlock {
  type: "heading1" | "heading2" | "heading3" | "paragraph" | "bullet" | "numbered" | "quote";
  text: string;
}

function parseBlocks(md: string): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  const lines = md.split("\n");

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;

    if (line.startsWith("# ")) {
      blocks.push({ type: "heading1", text: line.replace("# ", "") });
    } else if (line.startsWith("## ")) {
      blocks.push({ type: "heading2", text: line.replace("## ", "") });
    } else if (line.startsWith("### ")) {
      blocks.push({ type: "heading3", text: line.replace("### ", "") });
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      blocks.push({ type: "bullet", text: line.replace(/^[-*]\s+/, "") });
    } else if (/^\d+\.\s+/.test(line)) {
      blocks.push({ type: "numbered", text: line.replace(/^\d+\.\s+/, "") });
    } else if (line.startsWith("> ")) {
      blocks.push({ type: "quote", text: line.replace("> ", "") });
    } else {
      blocks.push({ type: "paragraph", text: line });
    }
  }
  return blocks;
}

function renderBlocks(doc: PDFDocument, blocks: PdfBlock[]) {
  let lastWasList = false;

  for (const block of blocks) {
    switch (block.type) {
      case "heading1":
        doc.moveDown(1.5);
        doc.fontSize(24).font("Helvetica-Bold").fillColor("#1E293B");
        doc.text(block.text, { align: "left" });
        lastWasList = false;
        break;
      case "heading2":
        doc.moveDown(1.2);
        doc.fontSize(16).font("Helvetica-Bold").fillColor("#1E293B");
        doc.text(block.text, { align: "left" });
        doc.moveDown(0.3);
        lastWasList = false;
        break;
      case "heading3":
        doc.moveDown(0.8);
        doc.fontSize(13).font("Helvetica-Bold").fillColor("#334155");
        doc.text(block.text, { align: "left" });
        doc.moveDown(0.2);
        lastWasList = false;
        break;
      case "paragraph":
        if (lastWasList) doc.moveDown(0.5);
        doc.fontSize(11).font("Helvetica").fillColor("#334155");
        doc.text(block.text, { align: "left", lineGap: 3 });
        lastWasList = false;
        break;
      case "bullet":
        doc.fontSize(11).font("Helvetica").fillColor("#334155");
        doc.text(`\u2022  ${block.text}`, { indent: 16, lineGap: 2 });
        lastWasList = true;
        break;
      case "numbered":
        doc.fontSize(11).font("Helvetica").fillColor("#334155");
        doc.text(`\u2022  ${block.text}`, { indent: 16, lineGap: 2 });
        lastWasList = true;
        break;
      case "quote":
        doc.moveDown(0.3);
        doc.fontSize(11).font("Helvetica-Oblique").fillColor("#64748B");
        doc.text(block.text, { indent: 16, lineGap: 2 });
        doc.moveDown(0.3);
        lastWasList = false;
        break;
    }
  }
}

export async function generatePDF(
  company: string,
  name: string,
  role: string,
  markdownContent: string
): Promise<string> {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `${sanitizeName(company)}_${timestamp}.pdf`;
  const outputPath = path.join(OUTPUT_DIR, filename);

  const blocks = parseBlocks(markdownContent);

  return new Promise<string>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", async () => {
      const buf = Buffer.concat(chunks);
      await fs.writeFile(outputPath, buf);
      logger.info({ outputPath, company, bytes: buf.length }, "PDF generated successfully");
      resolve(outputPath);
    });
    doc.on("error", (err: Error) => {
      logger.error({ err, company }, "PDF generation failed");
      reject(err);
    });

    // ===== COVER PAGE =====
    // Dark background
    doc.rect(0, 0, doc.page.width, doc.page.height).fill("#1E293B");

    // Brand
    doc.fontSize(10).font("Helvetica-Bold").fillColor("#C9A96E");
    doc.text("MERIDIAN", 48, 48);

    // Audit label
    doc.fontSize(11).font("Helvetica").fillColor("#94A3B8");
    doc.text("AI Opportunity Audit", 48, 80);

    // Company name
    doc.fontSize(32).font("Helvetica-Bold").fillColor("#FFFFFF");
    doc.text(company, 48, 280, { width: doc.page.width - 96 });

    // Prepared for
    doc.fontSize(13).font("Helvetica").fillColor("#94A3B8");
    doc.text(`Prepared for ${name} \u00b7 ${role}`, 48, 340);

    // Badge
    doc.fontSize(10).font("Helvetica").fillColor("#C9A96E");
    doc.text("\u2726  Powered by Meridian AI", 48, 390);

    // Footer
    doc.fontSize(10).font("Helvetica").fillColor("#64748B");
    doc.text(formatDate(), 48, doc.page.height - 72);
    doc.fontSize(9).font("Helvetica").fillColor("#475569");
    doc.text("Confidential \u00b7 Generated by Meridian AI", 48, doc.page.height - 56, {
      align: "right",
    });

    // ===== PAGE BREAK =====
    doc.addPage();

    // Header bar
    doc.fontSize(9).font("Helvetica-Bold").fillColor("#C9A96E");
    doc.text("MERIDIAN \u00b7 AI STRATEGY", 48, 36);
    doc.fontSize(9).font("Helvetica").fillColor("#94A3B8");
    doc.text(`${company} \u00b7 Opportunity Audit`, 48, 36, { align: "right" });

    doc.moveTo(48, 56).lineTo(doc.page.width - 48, 56).lineWidth(0.5).stroke("#E2E8F0");

    // Content
    doc.y = 72;
    renderBlocks(doc, blocks);

    // Footer
    const footerY = doc.page.height - 48;
    doc.moveTo(48, footerY - 12).lineTo(doc.page.width - 48, footerY - 12).lineWidth(0.5).stroke("#E2E8F0");
    doc.fontSize(9).font("Helvetica").fillColor("#94A3B8");
    doc.text("Meridian AI", 48, footerY);
    doc.text(`Confidential \u00b7 ${formatDate()}`, 48, footerY, { align: "right" });

    doc.end();
  });
}
