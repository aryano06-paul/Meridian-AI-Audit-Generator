# 🚀 Meridian

An AI-powered lead automation platform that transforms lead form submissions into personalized business intelligence reports and delivers them instantly via email.

---

# 📌 Overview

Modern businesses receive hundreds of leads through online forms, yet follow-up workflows are still largely manual. Sales and consulting teams often spend significant time researching prospects, preparing audit notes, generating outreach material, and sending personalized emails.

**Meridian** automates that entire pipeline.

The system captures lead information, enriches company data using publicly available sources, generates AI-powered business insights, creates professional PDF reports, and delivers them automatically to prospects — without human intervention.

The objective is to create highly personalized and context-aware first interactions that immediately demonstrate understanding of a prospect’s business.

---

# ✨ Core Features

### Automated Lead Processing

* Capture and validate prospect submissions
* Structured lead intake workflow

### Company Intelligence & Enrichment

* Research companies using public sources and APIs
* Extract contextual business information

### AI-Powered Insight Generation

* Generate personalized business recommendations
* Produce contextual audit observations and summaries

### Professional PDF Reports

* Dynamically generated branded reports
* Clean formatting optimized for client delivery

### Automated Email Delivery

* Instant report delivery via email
* Fully automated workflow execution

### Reliability & Error Handling

* Fallback handling for incomplete data
* Graceful API failure management
* Validation and processing safeguards

---

# 🏗️ System Architecture

```text id="7c6gkl"
Lead Submission
       ↓
Input Validation
       ↓
Company Enrichment Layer
       ↓
AI Insight Generation
       ↓
PDF Report Rendering
       ↓
Email Dispatch Service
       ↓
Workflow Completion
```

---

# 🛠️ Technology Stack

## Frontend

* React / Next.js
* TypeScript
* Tailwind CSS

## Backend

* Node.js
* Express.js

## AI & Automation

* OpenAI API / LLM Integration
* Prompt Engineering Pipelines

## Reporting & Communication

* PDF Generation Libraries
* Email Automation Services

## Deployment

* Replit

---

# 📂 Project Structure

```bash id="6b2p53"
├── frontend/
├── backend/
├── services/
│   ├── enrichment/
│   ├── ai/
│   ├── pdf/
│   └── email/
├── utils/
├── public/
└── README.md
```

---

# ⚙️ Installation & Setup

## Clone the Repository

```bash id="p4l6u9"
git clone <repository-url>
cd meridian
```

---

## Install Dependencies

```bash id="ly6tma"
npm install
```

---

## Configure Environment Variables

Create a `.env` file in the root directory:

```env id="u9rqjlwm"
OPENAI_API_KEY=your_api_key
EMAIL_USER=your_email
EMAIL_PASS=your_password
```

Add any additional API credentials required for enrichment or deployment services.

---

## Run the Development Server

```bash id="s8pj0c"
npm run dev
```

---

# 📄 Generated Report Includes

* Company overview
* AI-generated business insights
* Personalized recommendations
* Contextual audit observations
* Potential growth opportunities
* Professionally formatted PDF output

---

# 🧠 Engineering Approach

## Personalized AI Generation

The report generation pipeline prioritizes contextual personalization over generic templated output, ensuring each report aligns closely with the prospect’s domain and business profile.

## Modular Service Architecture

The application follows a modular architecture separating:

* enrichment logic
* AI generation
* PDF rendering
* email services

This improves maintainability, scalability, and extensibility.

## Real-World Reliability

The workflow accounts for:

* incomplete company information
* failed enrichment requests
* unavailable APIs
* email delivery failures

Fallback handling and validation mechanisms ensure stable execution across different scenarios.

---

# 🚀 Future Enhancements

* Google Sheets lead tracking integration
* Google Drive PDF archival
* CRM integrations
* Queue-based background processing
* Multi-template report customization
* Advanced analytics dashboard
* Enhanced enrichment intelligence

---

# 🌐 Live Application

[Meridian Live Demo](https://interactive-report-sender--aryan300606.replit.app/?utm_source=chatgpt.com)

---

# 👨‍💻 Author

**Aryan Paul**
AI & Full-Stack Developer

GitHub:
[Aryan Paul GitHub](https://github.com/aryano06-paul?utm_source=chatgpt.com)

---

# 📜 License

This project is licensed for personal, educational, and demonstration purposes.
