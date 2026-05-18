import { useState, useEffect, useRef, FormEvent } from "react";
import { z } from "zod";
import { BackgroundLayer } from "@/components/BackgroundLayer";
import { useSubmitLead, useGetLeadStatus, useGetLeadReport, getGetLeadStatusQueryKey, getGetLeadReportQueryKey } from "@workspace/api-client-react";
import { Loader2, CheckCircle2, XCircle, Download, Maximize2 } from "lucide-react";

type Phase = "landing" | "form" | "processing" | "done";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  company: z.string().min(1, "Company name is required"),
  website: z.string().url("Please enter a valid URL (e.g. https://example.com)"),
  industry: z.string().min(1, "Industry is required"),
  role: z.string().min(1, "Role is required"),
  painPoints: z.string().min(10, "Please provide more detail (min 10 chars)"),
});

type FormData = z.infer<typeof formSchema>;

// ── Scroll-reveal hook ───────────────────────────────────────────────────────
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return { ref, visible };
}

// ── Animated counter ─────────────────────────────────────────────────────────
function Counter({ to, suffix = "" }: { to: number; suffix?: string }) {
  const { ref, visible } = useReveal<HTMLSpanElement>();
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!visible) return;
    let start = 0;
    const step = Math.ceil(to / 60);
    const id = setInterval(() => {
      start = Math.min(start + step, to);
      setVal(start);
      if (start >= to) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [visible, to]);
  return <span ref={ref}>{val}{suffix}</span>;
}

// ── Pipeline steps ───────────────────────────────────────────────────────────
const STEPS = [
  { key: "scraping",   label: "Analyzing company data",       desc: "Scanning website and industry context",      pct: 20 },
  { key: "generating", label: "Generating AI insights",        desc: "Mapping opportunities to pain points",       pct: 45 },
  { key: "pdf",        label: "Creating your report",          desc: "Formatting personalized recommendations",    pct: 70 },
  { key: "email",      label: "Sending to your inbox",         desc: "Delivering the final strategy",             pct: 90 },
  { key: "complete",   label: "Complete",                      desc: "Audit finished",                            pct: 100 },
];

function getProgress(step: string, status: string): number {
  if (status === "done") return 100;
  const idx = STEPS.findIndex(s => s.key === step);
  return idx >= 0 ? STEPS[idx].pct : 5;
}

// ── Main component ───────────────────────────────────────────────────────────
export default function LeadIntake() {
  const [phase, setPhase] = useState<Phase>("landing");
  const [formData, setFormData] = useState<FormData>({ name: "", email: "", company: "", website: "", industry: "", role: "", painPoints: "" });
  const [touched, setTouched] = useState<Partial<Record<keyof FormData, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [focusedField, setFocusedField] = useState<keyof FormData | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [simStep, setSimStep] = useState(0);

  useEffect(() => {
    const r = formSchema.safeParse(formData);
    if (!r.success) {
      const fe: Partial<Record<keyof FormData, string>> = {};
      r.error.errors.forEach(e => { if (e.path[0]) fe[e.path[0] as keyof FormData] = e.message; });
      setErrors(fe);
    } else setErrors({});
  }, [formData]);

  const isValid = formSchema.safeParse(formData).success;
  const submitLead = useSubmitLead();

  const { data: statusData, isError: statusIsError } = useGetLeadStatus(jobId || "", {
    query: {
      queryKey: getGetLeadStatusQueryKey(jobId || ""),
      enabled: phase === "processing" && !!jobId,
      refetchInterval: q => {
        const s = q.state.data?.status;
        return s === "done" || s === "error" ? false : 2000;
      },
    },
  });

  const { data: reportData } = useGetLeadReport(jobId || "", {
    query: { queryKey: getGetLeadReportQueryKey(jobId || ""), enabled: phase === "done" && !!jobId },
  });

  useEffect(() => {
    if (phase === "processing" && statusData?.status === "done") {
      const t = setTimeout(() => setPhase("done"), 1000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [phase, statusData]);

  useEffect(() => {
    if (phase === "processing" && (!jobId || statusIsError)) {
      const iv = setInterval(() => {
        setSimStep(prev => {
          if (prev >= 4) { clearInterval(iv); setTimeout(() => setPhase("done"), 1000); return prev + 1; }
          return prev + 1;
        });
      }, 2000);
      return () => clearInterval(iv);
    }
    return undefined;
  }, [phase, jobId, statusIsError]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    submitLead.mutate({ data: formData }, {
      onSuccess: d => { setJobId(d.jobId); setPhase("processing"); },
      onError: () => setPhase("processing"),
    });
  };

  const resetState = () => {
    setPhase("landing"); setFormData({ name: "", email: "", company: "", website: "", industry: "", role: "", painPoints: "" });
    setTouched({}); setErrors({}); setJobId(null); setSimStep(0);
  };

  const renderInput = (field: keyof FormData, label: string, type = "text") => {
    const isFocused = focusedField === field;
    const isTouched = touched[field];
    const error = errors[field];
    const hasValue = formData[field].length > 0;
    return (
      <div className="relative mb-6">
        <label className={`absolute left-0 transition-all duration-200 pointer-events-none uppercase tracking-[2px] ${isFocused || hasValue ? "-top-5 text-[10px] text-primary" : "top-3 text-[13px] text-muted-foreground"}`}>
          {label}
        </label>
        {type === "textarea" ? (
          <textarea
            className={`w-full bg-transparent border-0 border-b ${isFocused ? "border-primary" : "border-black/10"} rounded-none px-0 py-3 text-[15px] focus:ring-0 focus:outline-none transition-colors resize-none`}
            rows={4} value={formData[field]}
            onChange={e => setFormData(p => ({ ...p, [field]: e.target.value }))}
            onFocus={() => setFocusedField(field)} onBlur={() => { setTouched(p => ({ ...p, [field]: true })); setFocusedField(null); }}
          />
        ) : (
          <input
            type={type}
            className={`w-full bg-transparent border-0 border-b ${isFocused ? "border-primary" : "border-black/10"} rounded-none px-0 py-3 text-[15px] focus:ring-0 focus:outline-none transition-colors`}
            value={formData[field]}
            onChange={e => setFormData(p => ({ ...p, [field]: e.target.value }))}
            onFocus={() => setFocusedField(field)} onBlur={() => { setTouched(p => ({ ...p, [field]: true })); setFocusedField(null); }}
          />
        )}
        {isTouched && error && <p className="text-red-500 text-[11px] mt-1.5 absolute -bottom-5">{error}</p>}
      </div>
    );
  };

  // ── Determine progress for processing bar ──
  const currentStep = statusData?.step || (simStep < STEPS.length ? STEPS[simStep].key : "complete");
  const currentStatus = statusData?.status || (simStep >= 4 ? "done" : "running");
  const progressPct = jobId && !statusIsError
    ? getProgress(statusData?.step || "scraping", statusData?.status || "running")
    : Math.min(simStep * 22 + 5, 95);

  return (
    <div className="min-h-[100dvh] w-full text-foreground font-sans relative">
      <BackgroundLayer />

      {/* ── LANDING PHASE (scrollable) ── */}
      <div className={`transition-all duration-700 ${phase === "landing" ? "opacity-100 z-10 relative" : "opacity-0 pointer-events-none fixed inset-0 -z-10"}`}>

        {/* HERO */}
        <section className="min-h-[100dvh] flex flex-col items-center justify-center px-6 text-center relative">
          <div className="w-[52px] h-[52px] rounded-[14px] border border-primary/40 flex items-center justify-center mb-8 shadow-[0_0_30px_rgba(201,169,110,0.35)]"
            style={{ animation: "float 4s ease-in-out infinite" }}>
            <span className="font-serif text-2xl italic text-primary">M</span>
          </div>
          <span className="text-[11px] tracking-[4px] text-primary uppercase mb-6">Meridian · AI Audit</span>

          <h1 className="font-serif italic text-[clamp(38px,6.5vw,88px)] leading-[1.1] mb-6 max-w-4xl"
            style={{ animation: "fadeUp 0.9s ease both" }}>
            Discover how your business can be{" "}
            <span className="bg-gradient-to-r from-primary to-[#C9A96E] text-transparent bg-clip-text">
              reimagined with AI.
            </span>
          </h1>
          <p className="text-[16px] text-black/40 font-light mb-10 max-w-lg" style={{ animation: "fadeUp 0.9s 0.15s ease both" }}>
            We analyze your company and deliver a personalized AI Opportunity Audit — free, in minutes.
          </p>
          <div className="flex items-center gap-4 flex-wrap justify-center" style={{ animation: "fadeUp 0.9s 0.25s ease both" }}>
            <button
              onClick={() => setPhase("form")}
              className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary text-white font-medium text-[14px] h-[48px] px-[28px] rounded-full transition-all duration-300 hover:shadow-[0_0_30px_rgba(30,41,59,0.20)] hover:scale-105"
            >
              Get Your Free Audit →
            </button>
            <a href="/admin" className="text-[13px] text-black/30 hover:text-black/70 transition-colors">
              View Dashboard ↗
            </a>
          </div>
          {/* Scroll cue */}
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-black/20"
            style={{ animation: "bounce 2s ease-in-out infinite" }}>
            <span className="text-[10px] tracking-[3px] uppercase">Scroll</span>
            <svg width="16" height="20" viewBox="0 0 16 20" fill="none">
              <path d="M8 0v16M2 10l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </section>

        {/* MARQUEE STRIP */}
        <section className="border-y border-black/[0.06] py-4 overflow-hidden">
          <div className="flex gap-12 whitespace-nowrap" style={{ animation: "marquee 28s linear infinite" }}>
            {[
              "Executive Summary", "Company Snapshot", "AI Opportunities", "Quick Wins",
              "Risk Assessment", "ROI Projection", "90-Day Roadmap", "Implementation Plan",
              "Executive Summary", "Company Snapshot", "AI Opportunities", "Quick Wins",
              "Risk Assessment", "ROI Projection", "90-Day Roadmap", "Implementation Plan",
            ].map((t, i) => (
              <span key={i} className="text-[11px] tracking-[3px] uppercase text-black/20 flex items-center gap-12">
                {t}
                <span className="text-primary/40">✦</span>
              </span>
            ))}
          </div>
        </section>

        {/* WHAT YOU GET */}
        <WhatYouGetSection onStart={() => setPhase("form")} />

        {/* HOW IT WORKS */}
        <HowItWorksSection />

        {/* STATS */}
        <StatsSection />

        {/* BOTTOM CTA */}
        <BottomCTA onStart={() => setPhase("form")} />
      </div>

      {/* ── FORM PHASE ── */}
      <div className={`absolute inset-0 overflow-y-auto transition-all duration-700 ${phase === "form" ? "opacity-100 z-10 translate-y-0" : "opacity-0 pointer-events-none -z-10 translate-y-8"}`}>
        <div className="min-h-full flex flex-col pt-12 pb-24 px-6 sm:px-12 max-w-3xl mx-auto">
          <button onClick={() => setPhase("landing")}
            className="self-start text-[11px] tracking-[2px] uppercase text-black/40 hover:text-black/55 transition-colors mb-16 flex items-center gap-2">
            ← Back
          </button>
          <span className="text-[11px] tracking-[4px] text-primary uppercase mb-4">01 / Intake</span>
          <h2 className="font-serif text-5xl mb-12">
            Tell us about <span className="italic text-black/55">your company</span>
          </h2>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
              {renderInput("name", "Full Name")}
              {renderInput("email", "Business Email", "email")}
              {renderInput("company", "Company Name")}
              {renderInput("website", "Company Website")}
              {renderInput("industry", "Industry/Sector")}
              {renderInput("role", "Your Role/Title")}
            </div>
            <div className="mt-4">{renderInput("painPoints", "Pain Points & Challenges", "textarea")}</div>
            <div className="mt-12">
              <div className="relative inline-block group">
                <button
                  type="submit" disabled={!isValid}
                  className={`bg-gradient-to-r from-primary to-primary/80 text-white font-medium text-[14px] h-[48px] px-[28px] rounded-full transition-all duration-300 ${!isValid ? "opacity-40 cursor-not-allowed" : "hover:shadow-[0_0_25px_rgba(30,41,59,0.18)] hover:scale-105 cursor-pointer"}`}
                >
                  Generate My AI Audit →
                </button>
                {!isValid && (
                  <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-3 px-4 py-2 rounded-lg bg-[#1E293B] text-white text-[12px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg">
                    Please fill in the required details to move ahead
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#1E293B]" />
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* ── PROCESSING PHASE ── */}
      <div className={`absolute inset-0 flex flex-col items-center justify-center transition-all duration-700 p-6 ${phase === "processing" ? "opacity-100 z-10" : "opacity-0 pointer-events-none -z-10"}`}>
        <div className="flex flex-col items-center w-full max-w-md">
          {/* Spinning rings */}
          <div className="relative w-[120px] h-[120px] flex items-center justify-center mb-10">
            <div className="absolute w-[48px] h-[48px] rounded-full bg-gradient-to-r from-primary to-[#C9A96E] blur-[10px] animate-pulse" />
            <div className="absolute w-[72px] h-[72px] rounded-full border border-primary/30" style={{ animation: "spin 4s linear infinite" }} />
            <div className="absolute w-[96px] h-[96px] rounded-full border border-primary/20" style={{ animation: "spin 7s linear infinite reverse" }} />
            <div className="absolute w-[120px] h-[120px] rounded-full border border-primary/10" style={{ animation: "spin 11s linear infinite" }} />
            <div className="absolute w-[8px] h-[8px] rounded-full bg-primary shadow-[0_0_12px_rgba(201,169,110,0.80)]" />
          </div>

          <div className="text-center mb-8">
            <span className="text-[11px] tracking-[4px] text-primary uppercase mb-4 block">02 / Processing</span>
            <h2 className="font-serif text-4xl">
              Building your audit <span className="italic text-black/55">in real-time</span>
            </h2>
          </div>

          {/* Progress bar */}
          <div className="w-full mb-8">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] tracking-[2px] text-black/30 uppercase">Progress</span>
              <span className="text-[11px] text-primary font-medium tabular-nums">{Math.round(progressPct)}%</span>
            </div>
            <div className="w-full h-[3px] bg-black/[0.06] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-1000 ease-out"
                style={{
                  width: `${progressPct}%`,
                  background: "linear-gradient(90deg, #1E293B, #C9A96E)",
                  boxShadow: "0 0 10px rgba(30,41,59,0.35)",
                }}
              />
            </div>
          </div>

          {/* Steps list */}
          <div className="w-full bg-black/[0.02] border border-black/[0.06] backdrop-blur-[20px] rounded-[20px] p-7 flex flex-col gap-5">
            {STEPS.map((step, idx) => {
              let isActive = false, isDone = false, isError = false;
              if (jobId && !statusIsError) {
                const curIdx = STEPS.findIndex(s => s.key === currentStep);
                if (idx < curIdx) isDone = true;
                if (idx === curIdx) {
                  if (currentStatus === "error") isError = true;
                  else if (currentStatus === "done") isDone = true;
                  else isActive = true;
                }
                if (currentStatus === "done") { isDone = true; isActive = false; }
              } else {
                if (idx < simStep) isDone = true;
                if (idx === simStep) isActive = true;
                if (simStep >= 4) isDone = true;
              }

              return (
                <div key={step.key} className="flex items-center gap-4">
                  <div className="w-6 h-6 flex items-center justify-center shrink-0">
                    {isDone ? <CheckCircle2 className="w-5 h-5 text-primary" />
                      : isError ? <XCircle className="w-5 h-5 text-red-500" />
                      : isActive ? <Loader2 className="w-5 h-5 text-primary animate-spin" />
                      : <div className="w-2 h-2 rounded-full bg-black/[0.06]" />}
                  </div>
                  <div className={`flex flex-col transition-opacity duration-500 ${isActive ? "opacity-100" : isDone ? "opacity-60" : "opacity-25"}`}>
                    <span className="text-[14px] font-medium">{step.label}</span>
                    <span className="text-[12px] text-black/50">{step.desc}</span>
                  </div>
                  {isActive && (
                    <div className="ml-auto flex gap-[3px] items-end">
                      {[0, 1, 2].map(i => (
                        <div key={i} className="w-[3px] bg-primary rounded-full"
                          style={{ height: `${8 + i * 4}px`, animation: `pulse 0.8s ${i * 0.15}s ease-in-out infinite alternate` }} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {statusData?.status === "error" && (
              <div className="mt-4 flex flex-col items-center text-center">
                <p className="text-red-500 text-[13px] mb-4">{statusData.error || "An error occurred during processing."}</p>
                <button onClick={() => setPhase("form")}
                  className="text-[12px] uppercase tracking-wider border border-white/20 px-4 py-2 rounded hover:bg-black/[0.04]">
                  Try Again
                </button>
              </div>
            )}
          </div>

          <p className="text-[11px] text-black/20 mt-6 text-center">
            This usually takes 20–30 seconds · Please keep this tab open
          </p>
        </div>
      </div>

      {/* ── DONE PHASE ── */}
      <div className={`absolute inset-0 overflow-y-auto transition-all duration-700 ${phase === "done" ? "opacity-100 z-10 translate-y-0" : "opacity-0 pointer-events-none -z-10 translate-y-8"}`}>
        <div className="min-h-full flex flex-col pt-16 pb-24 px-6 sm:px-12 max-w-4xl mx-auto items-center">
          <div className="w-[80px] h-[80px] rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-10 shadow-[0_0_40px_rgba(201,169,110,0.20)]"
            style={{ animation: "float 4s ease-in-out infinite" }}>
            <span className="text-primary text-3xl">✦</span>
          </div>
          <span className="text-[11px] tracking-[4px] text-primary uppercase mb-4 text-center">03 / Delivered</span>
          <h2 className="font-serif text-5xl mb-6 text-center">
            Your audit is on <span className="italic text-black/55">its way to you</span>
          </h2>
          <p className="text-[15px] text-black/50 mb-12 text-center max-w-md">
            We've sent your personalized AI Opportunity Audit to{" "}
            <span className="text-gray-900">{formData.email}</span>
          </p>
          <div className="w-full grid grid-cols-3 border-y border-black/10 mb-12">
            {[
              { val: "6", label: "Stages run" },
              { val: "AI", label: "Generated" },
              { val: "PDF", label: "Delivered" },
            ].map(({ val, label }) => (
              <div key={label} className="flex flex-col items-center justify-center py-6 [&:not(:last-child)]:border-r border-black/10">
                <span className="font-serif text-3xl text-primary mb-1">{val}</span>
                <span className="text-[10px] uppercase tracking-widest text-black/30">{label}</span>
              </div>
            ))}
          </div>
          {reportData?.pdfBase64 && (
            <div className="w-full flex flex-col gap-4 mb-16">
              <div className="flex justify-between items-end">
                <span className="text-[12px] uppercase tracking-[2px] text-black/50">Preview</span>
                <div className="flex gap-4">
                  <a href={`data:application/pdf;base64,${reportData.pdfBase64}`}
                    download={reportData.filename || "AI-Audit.pdf"}
                    className="flex items-center gap-2 text-[12px] uppercase tracking-wider hover:text-primary transition-colors">
                    <Download className="w-4 h-4" /> Download
                  </a>
                  <a href={`data:application/pdf;base64,${reportData.pdfBase64}`}
                    target="_blank" rel="noreferrer"
                    className="flex items-center gap-2 text-[12px] uppercase tracking-wider hover:text-primary transition-colors">
                    <Maximize2 className="w-4 h-4" /> Full Screen
                  </a>
                </div>
              </div>
              <iframe src={`data:application/pdf;base64,${reportData.pdfBase64}`}
                className="w-full h-[700px] rounded-[12px] border border-primary/15 bg-black/[0.04]"
                title="AI Audit Report" />
            </div>
          )}
          <button onClick={resetState} className="text-[13px] text-black/50 hover:text-gray-900 transition-colors">
            Submit another audit →
          </button>
        </div>
      </div>

      {/* Global keyframes */}
      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(24px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-8px); }
        }
        @keyframes bounce {
          0%, 100% { transform: translateX(-50%) translateY(0); }
          50%       { transform: translateX(-50%) translateY(6px); }
        }
        @keyframes marquee {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
        @keyframes revealUp {
          from { opacity: 0; transform: translateY(40px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes revealLeft {
          from { opacity: 0; transform: translateX(-40px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes revealRight {
          from { opacity: 0; transform: translateX(40px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes glowPulse {
          0%, 100% { box-shadow: 0 0 20px rgba(201,169,110,0.12); }
          50%       { box-shadow: 0 0 40px rgba(201,169,110,0.35); }
        }
        @keyframes lineGrow {
          from { transform: scaleX(0); }
          to   { transform: scaleX(1); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

// ── Section: What You Get ────────────────────────────────────────────────────
const FEATURES = [
  { icon: "◎", title: "Executive Summary", desc: "High-level overview of your AI transformation potential with key findings and recommended priorities.", color: "rgba(30,41,59,0.80)" },
  { icon: "◉", title: "Company Snapshot", desc: "Deep analysis of your current digital maturity, tech stack assessment, and competitive positioning.", color: "rgba(30,41,59,0.80)" },
  { icon: "⬡", title: "AI Opportunities", desc: "3–5 ranked, high-impact AI initiatives specific to your industry, role, and stated pain points.", color: "rgba(30,41,59,0.70)" },
  { icon: "◈", title: "Quick Wins", desc: "30–60 day implementation roadmap with concrete steps your team can execute immediately.", color: "rgba(201,169,110,0.80)" },
  { icon: "◫", title: "Risk Assessment", desc: "Honest readiness rating covering infrastructure gaps, data quality, and adoption barriers.", color: "rgba(30,41,59,0.80)" },
  { icon: "◬", title: "ROI Projection", desc: "Clear 90-day milestone plan with quantified ROI estimates and measurable success metrics.", color: "rgba(180,30,30,0.80)" },
];

function WhatYouGetSection({ onStart }: { onStart: () => void }) {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section ref={ref} className="py-28 px-6 max-w-6xl mx-auto">
      <div className={`text-center mb-16 transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
        <span className="text-[10px] tracking-[4px] text-primary uppercase mb-4 block">What's Inside</span>
        <h2 className="font-serif italic text-[clamp(32px,4vw,56px)] leading-[1.15]">
          Your complete AI intelligence<br />
          <span className="bg-gradient-to-r from-primary to-[#C9A96E] text-transparent bg-clip-text">report — six sections deep.</span>
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {FEATURES.map((f, i) => (
          <FeatureCard key={f.title} feature={f} delay={i * 80} visible={visible} />
        ))}
      </div>
      <div className={`flex justify-center mt-16 transition-all duration-700 delay-500 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
        <button onClick={onStart}
          className="border border-primary/40 hover:border-primary/70 text-primary hover:text-white text-[13px] uppercase tracking-[2px] h-[44px] px-[24px] rounded-full transition-all duration-300 hover:bg-primary hover:shadow-[0_0_20px_rgba(30,41,59,0.12)]">
          Generate Mine Now →
        </button>
      </div>
    </section>
  );
}

function FeatureCard({ feature, delay, visible }: { feature: typeof FEATURES[0]; delay: number; visible: boolean }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative rounded-[18px] border border-black/[0.07] bg-black/[0.025] p-7 cursor-default transition-all duration-500 overflow-hidden group"
      style={{
        transitionDelay: `${delay}ms`,
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(32px)",
        boxShadow: hovered ? `0 0 40px ${feature.color}22, inset 0 0 40px ${feature.color}08` : "none",
        borderColor: hovered ? `${feature.color}40` : undefined,
      }}
    >
      {/* Animated corner glow */}
      <div className="absolute top-0 right-0 w-[120px] h-[120px] rounded-bl-full opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{ background: `radial-gradient(circle at top right, ${feature.color}18, transparent 70%)` }} />

      <div className="text-3xl mb-5 transition-transform duration-300 group-hover:scale-110 inline-block"
        style={{ color: feature.color, textShadow: hovered ? `0 0 20px ${feature.color}` : "none" }}>
        {feature.icon}
      </div>
      <h3 className="text-[15px] font-semibold text-gray-900 mb-2">{feature.title}</h3>
      <p className="text-[13px] text-black/45 leading-relaxed">{feature.desc}</p>
    </div>
  );
}

// ── Section: How It Works ────────────────────────────────────────────────────
const HOW_STEPS = [
  { num: "01", icon: "✦", title: "Fill the form", sub: "30 seconds", desc: "Tell us about your company, industry, role, and biggest challenges. Seven quick fields." },
  { num: "02", icon: "◎", title: "AI analyzes", sub: "~25 seconds", desc: "Our system scrapes your website, generates a personalized report using Claude, and renders a PDF." },
  { num: "03", icon: "◉", title: "Read your audit", sub: "Instantly", desc: "View your branded PDF in-browser, download it, or find it in your inbox." },
];

function HowItWorksSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section ref={ref} className="py-28 px-6 border-t border-black/[0.05]">
      <div className="max-w-5xl mx-auto">
        <div className={`text-center mb-20 transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
          <span className="text-[10px] tracking-[4px] text-primary uppercase mb-4 block">The Process</span>
          <h2 className="font-serif italic text-[clamp(32px,4vw,56px)]">Done in three steps.</h2>
        </div>

        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-4">
          {/* Connecting line */}
          <div className="hidden md:block absolute top-[28px] left-[calc(16.67%+24px)] right-[calc(16.67%+24px)] h-[1px]"
            style={{
              background: "linear-gradient(90deg, rgba(30,41,59,0.18), rgba(201,169,110,0.40), rgba(0,0,0,0.3))",
              transformOrigin: "left",
              animation: visible ? "lineGrow 1.2s 0.4s ease both" : "none",
              transform: visible ? "scaleX(1)" : "scaleX(0)",
            }} />

          {HOW_STEPS.map((s, i) => (
            <div key={s.num}
              className="flex flex-col items-center text-center md:items-start md:text-left transition-all duration-700"
              style={{ transitionDelay: `${i * 150}ms`, opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(32px)" }}>
              <div className="w-[56px] h-[56px] rounded-full border border-primary/30 bg-primary/5 flex items-center justify-center mb-6 text-primary text-xl shadow-[0_0_20px_rgba(201,169,110,0.20)] shrink-0"
                style={{ animation: visible ? `glowPulse 3s ${i * 0.5}s ease-in-out infinite` : "none" }}>
                {s.icon}
              </div>
              <span className="text-[10px] tracking-[3px] text-primary/60 uppercase mb-2">{s.num}</span>
              <h3 className="font-serif text-2xl text-gray-900 mb-1">{s.title}</h3>
              <span className="text-[11px] tracking-[2px] text-primary/70 uppercase mb-4">{s.sub}</span>
              <p className="text-[13px] text-black/40 leading-relaxed max-w-[240px]">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Section: Stats ───────────────────────────────────────────────────────────
const STATS = [
  { to: 40, suffix: "%", label: "Avg. cost reduction identified" },
  { to: 3,  suffix: "×", label: "Faster than manual audit" },
  { to: 90, suffix: "s", label: "End-to-end generation time" },
  { to: 6,  suffix: "",  label: "Report sections delivered" },
];

function StatsSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section ref={ref} className="py-24 px-6 border-t border-black/[0.05]"
      style={{ background: "radial-gradient(ellipse at center, rgba(30,41,59,0.03) 0%, transparent 70%)" }}>
      <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
        {STATS.map((s, i) => (
          <div key={s.label}
            className="flex flex-col items-center text-center transition-all duration-700"
            style={{ transitionDelay: `${i * 100}ms`, opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(24px)" }}>
            <div className="font-serif text-[clamp(36px,5vw,56px)] text-transparent bg-clip-text mb-2"
              style={{ backgroundImage: "linear-gradient(135deg, #1E293B, #C9A96E)" }}>
              {visible ? <Counter to={s.to} suffix={s.suffix} /> : `0${s.suffix}`}
            </div>
            <span className="text-[11px] text-black/40 tracking-wider leading-snug">{s.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Section: Bottom CTA ──────────────────────────────────────────────────────
function BottomCTA({ onStart }: { onStart: () => void }) {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section ref={ref} className="py-32 px-6 border-t border-black/[0.05]">
      <div className="max-w-3xl mx-auto flex flex-col items-center text-center"
        style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(40px)", transition: "all 0.8s ease" }}>
        <div className="w-[64px] h-[64px] rounded-[18px] border border-primary/30 bg-primary/5 flex items-center justify-center mb-8 shadow-[0_0_30px_rgba(201,169,110,0.20)]"
          style={{ animation: "float 5s ease-in-out infinite" }}>
          <span className="font-serif text-2xl italic text-primary">M</span>
        </div>
        <h2 className="font-serif italic text-[clamp(32px,4.5vw,60px)] leading-[1.1] mb-6">
          Your AI opportunity<br />
          <span className="bg-gradient-to-r from-primary to-[#C9A96E] text-transparent bg-clip-text">
            is waiting.
          </span>
        </h2>
        <p className="text-[15px] text-black/40 mb-10 max-w-md">
          No credit card. No commitment. Just a free, personalized AI audit delivered in under 60 seconds.
        </p>
        <button
          onClick={onStart}
          className="bg-gradient-to-r from-primary to-[#C9A96E] hover:from-primary/90 hover:to-[#C9A96E] text-white font-medium text-[15px] h-[54px] px-[36px] rounded-full transition-all duration-300 hover:shadow-[0_0_40px_rgba(30,41,59,0.20)] hover:scale-105"
        >
          Get Your Free Audit →
        </button>
        <span className="text-[11px] text-black/20 mt-5">Takes about 30 seconds to fill out</span>
      </div>
    </section>
  );
}
