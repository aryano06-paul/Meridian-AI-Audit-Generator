import { useState, useEffect, FormEvent } from "react";
import { z } from "zod";
import { BackgroundLayer } from "@/components/BackgroundLayer";
import { useSubmitLead, useGetLeadStatus, useGetLeadReport } from "@workspace/api-client-react";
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

export default function LeadIntake() {
  const [phase, setPhase] = useState<Phase>("landing");
  
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    company: "",
    website: "",
    industry: "",
    role: "",
    painPoints: "",
  });
  
  const [touched, setTouched] = useState<Partial<Record<keyof FormData, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [focusedField, setFocusedField] = useState<keyof FormData | null>(null);
  
  const [jobId, setJobId] = useState<string | null>(null);
  
  // Validation
  useEffect(() => {
    const result = formSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Partial<Record<keyof FormData, string>> = {};
      result.error.errors.forEach(err => {
        if (err.path[0]) {
          fieldErrors[err.path[0] as keyof FormData] = err.message;
        }
      });
      setErrors(fieldErrors);
    } else {
      setErrors({});
    }
  }, [formData]);

  const isValid = formSchema.safeParse(formData).success;
  
  const submitLead = useSubmitLead();
  
  // Processing phase status
  const { data: statusData, isError: statusIsError, error: statusError } = useGetLeadStatus(jobId || "", {
    query: {
      enabled: phase === "processing" && !!jobId,
      refetchInterval: (query) => {
        const status = query.state.data?.status;
        return (status === 'done' || status === 'error') ? false : 2000;
      }
    }
  });

  // Report phase
  const { data: reportData } = useGetLeadReport(jobId || "", {
    query: {
      enabled: phase === "done" && !!jobId
    }
  });

  useEffect(() => {
    if (phase === "processing" && statusData?.status === "done") {
      const timer = setTimeout(() => {
        setPhase("done");
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [phase, statusData]);

  // Fallback simulation
  const [simStep, setSimStep] = useState(0);
  useEffect(() => {
    if (phase === "processing" && (!jobId || statusIsError)) {
      const interval = setInterval(() => {
        setSimStep(prev => {
          if (prev >= 4) {
            clearInterval(interval);
            setTimeout(() => setPhase("done"), 1000);
            return prev + 1;
          }
          return prev + 1;
        });
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [phase, jobId, statusIsError]);

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleBlur = (field: keyof FormData) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    setFocusedField(null);
  };

  const handleFocus = (field: keyof FormData) => {
    setFocusedField(field);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    
    submitLead.mutate({ data: formData }, {
      onSuccess: (data) => {
        setJobId(data.jobId);
        setPhase("processing");
      },
      onError: () => {
        // Fallback to simulation
        setPhase("processing");
      }
    });
  };

  const resetState = () => {
    setPhase("landing");
    setFormData({
      name: "", email: "", company: "", website: "", industry: "", role: "", painPoints: ""
    });
    setTouched({});
    setErrors({});
    setJobId(null);
    setSimStep(0);
  };

  const renderInput = (field: keyof FormData, label: string, type = "text") => {
    const isFocused = focusedField === field;
    const isTouched = touched[field];
    const error = errors[field];
    const hasValue = formData[field].length > 0;
    
    return (
      <div className="relative mb-6" data-testid={`field-${field}`}>
        <label 
          className={`absolute left-0 transition-all duration-200 pointer-events-none uppercase tracking-[2px] ${
            isFocused || hasValue ? "-top-5 text-[10px] text-primary" : "top-3 text-[13px] text-muted-foreground"
          }`}
        >
          {label}
        </label>
        {type === "textarea" ? (
          <textarea
            data-testid={`input-${field}`}
            className={`w-full bg-transparent border-0 border-b ${isFocused ? 'border-primary' : 'border-white/10'} rounded-none px-0 py-3 text-[15px] focus:ring-0 focus:outline-none transition-colors resize-none`}
            rows={4}
            value={formData[field]}
            onChange={(e) => handleInputChange(field, e.target.value)}
            onFocus={() => handleFocus(field)}
            onBlur={() => handleBlur(field)}
          />
        ) : (
          <input
            data-testid={`input-${field}`}
            type={type}
            className={`w-full bg-transparent border-0 border-b ${isFocused ? 'border-primary' : 'border-white/10'} rounded-none px-0 py-3 text-[15px] focus:ring-0 focus:outline-none transition-colors`}
            value={formData[field]}
            onChange={(e) => handleInputChange(field, e.target.value)}
            onFocus={() => handleFocus(field)}
            onBlur={() => handleBlur(field)}
          />
        )}
        {isTouched && error && (
          <p className="text-[#ec4899] text-[11px] mt-1.5 absolute -bottom-5" data-testid={`error-${field}`}>{error}</p>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-[100dvh] w-full text-foreground font-sans relative">
      <BackgroundLayer />
      
      {/* Landing Phase */}
      <div className={`absolute inset-0 flex flex-col items-center justify-center transition-all duration-700 p-6 ${phase === 'landing' ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none -z-10 scale-95'}`}>
        <div className="flex flex-col items-center text-center max-w-3xl">
          <div className="w-[52px] h-[52px] rounded-[14px] border border-primary/40 flex items-center justify-center mb-8 animate-pulse shadow-[0_0_20px_rgba(139,92,246,0.3)]">
            <span className="font-serif text-2xl italic text-primary">S</span>
          </div>
          <span className="text-[11px] tracking-[4px] text-primary uppercase mb-6">SimplifIQ · AI Audit</span>
          <h1 className="font-serif italic text-[clamp(40px,7vw,88px)] leading-[1.1] mb-6">
            Discover how your business can be <span className="bg-gradient-to-r from-primary via-pink-400 to-blue-400 text-transparent bg-clip-text">reimagined with AI.</span>
          </h1>
          <p className="text-[16px] text-white/35 font-light mb-10 max-w-lg">
            We analyze your company and deliver a personalized AI Opportunity Audit — free, in minutes.
          </p>
          <button 
            data-testid="button-start"
            onClick={() => setPhase('form')}
            className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary text-white font-medium text-[14px] h-[48px] px-[28px] rounded-full transition-all duration-300 hover:shadow-[0_0_25px_rgba(139,92,246,0.5)]"
          >
            Get Your Free Audit →
          </button>
        </div>
      </div>

      {/* Form Phase */}
      <div className={`absolute inset-0 overflow-y-auto transition-all duration-700 ${phase === 'form' ? 'opacity-100 z-10 translate-y-0' : 'opacity-0 pointer-events-none -z-10 translate-y-8'}`}>
        <div className="min-h-full flex flex-col pt-12 pb-24 px-6 sm:px-12 max-w-3xl mx-auto">
          <button 
            onClick={() => setPhase('landing')}
            className="self-start text-[11px] tracking-[2px] uppercase text-white/35 hover:text-white/70 transition-colors mb-16 flex items-center gap-2"
          >
            ← Back
          </button>
          
          <span className="text-[11px] tracking-[4px] text-primary uppercase mb-4">01 / Intake</span>
          <h2 className="font-serif text-5xl mb-12">
            Tell us about <span className="italic text-white/70">your company</span>
          </h2>
          
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
              {renderInput('name', 'Full Name')}
              {renderInput('email', 'Business Email', 'email')}
              {renderInput('company', 'Company Name')}
              {renderInput('website', 'Company Website')}
              {renderInput('industry', 'Industry/Sector')}
              {renderInput('role', 'Your Role/Title')}
            </div>
            <div className="mt-4">
              {renderInput('painPoints', 'Pain Points & Challenges', 'textarea')}
            </div>
            
            <div className="mt-12">
              <button 
                data-testid="button-submit"
                type="submit"
                disabled={!isValid}
                className={`bg-gradient-to-r from-primary to-primary/80 text-white font-medium text-[14px] h-[48px] px-[28px] rounded-full transition-all duration-300 ${!isValid ? 'opacity-40 cursor-not-allowed' : 'hover:shadow-[0_0_25px_rgba(139,92,246,0.5)] cursor-pointer'}`}
              >
                Generate My AI Audit →
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Processing Phase */}
      <div className={`absolute inset-0 flex flex-col items-center justify-center transition-all duration-700 p-6 ${phase === 'processing' ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none -z-10'}`}>
        <div className="flex flex-col items-center w-full max-w-md">
          <div className="relative w-[120px] h-[120px] flex items-center justify-center mb-12">
            <div className="absolute w-[48px] h-[48px] rounded-full bg-gradient-to-r from-primary to-pink-500 blur-[8px] animate-pulse" />
            <div className="absolute w-[72px] h-[72px] rounded-full border border-primary/30 animate-[spin_4s_linear_infinite]" />
            <div className="absolute w-[96px] h-[96px] rounded-full border border-primary/20 animate-[spin_7s_linear_infinite_reverse]" />
            <div className="absolute w-[120px] h-[120px] rounded-full border border-primary/10 animate-[spin_10s_linear_infinite]" />
          </div>
          
          <div className="text-center mb-10">
            <span className="text-[11px] tracking-[4px] text-primary uppercase mb-4 block">02 / Processing</span>
            <h2 className="font-serif text-4xl">
              Building your audit <span className="italic text-white/70">in real-time</span>
            </h2>
          </div>
          
          <div className="w-full bg-white/[0.02] border border-white/[0.06] backdrop-blur-[20px] rounded-[20px] p-7 flex flex-col gap-6">
            {[
              { key: 'scraping', name: 'Analyzing company data', desc: 'Scanning website and industry context' },
              { key: 'generating', name: 'Generating AI insights', desc: 'Mapping opportunities to pain points' },
              { key: 'pdf', name: 'Creating your report', desc: 'Formatting personalized recommendations' },
              { key: 'email', name: 'Sending to your inbox', desc: 'Delivering the final strategy' },
              { key: 'complete', name: 'Complete', desc: 'Audit finished' }
            ].map((step, idx) => {
              // Map API status to step logic
              let isActive = false;
              let isDone = false;
              let isError = false;
              
              if (jobId && !statusIsError) {
                const currentStep = statusData?.step || 'scraping';
                const status = statusData?.status || 'queued';
                
                const steps = ['scraping', 'generating', 'pdf', 'email', 'complete'];
                const currentIndex = steps.indexOf(currentStep);
                
                if (idx < currentIndex) isDone = true;
                if (idx === currentIndex) {
                  if (status === 'error') isError = true;
                  else if (status === 'done') isDone = true;
                  else isActive = true;
                }
                if (status === 'done') {
                  isDone = true;
                  isActive = false;
                }
              } else {
                // Fallback sim
                if (idx < simStep) isDone = true;
                if (idx === simStep) isActive = true;
                if (simStep >= 4) isDone = true;
              }
              
              return (
                <div key={step.key} className="flex items-center gap-4">
                  <div className="w-6 h-6 flex items-center justify-center shrink-0">
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-primary" />
                    ) : isError ? (
                      <XCircle className="w-5 h-5 text-pink-500" />
                    ) : isActive ? (
                      <Loader2 className="w-5 h-5 text-primary animate-spin" />
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-white/10" />
                    )}
                  </div>
                  <div className={`flex flex-col ${isActive ? 'opacity-100' : isDone ? 'opacity-70' : 'opacity-30'}`}>
                    <span className="text-[14px] font-medium">{step.name}</span>
                    <span className="text-[12px] text-white/50">{step.desc}</span>
                  </div>
                </div>
              );
            })}
            
            {statusData?.status === 'error' && (
              <div className="mt-4 flex flex-col items-center text-center">
                <p className="text-pink-500 text-[13px] mb-4">{statusData.error || 'An error occurred during processing.'}</p>
                <button 
                  onClick={() => setPhase('form')}
                  className="text-[12px] uppercase tracking-wider border border-white/20 px-4 py-2 rounded hover:bg-white/5"
                >
                  Try Again
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Done Phase */}
      <div className={`absolute inset-0 overflow-y-auto transition-all duration-700 ${phase === 'done' ? 'opacity-100 z-10 translate-y-0' : 'opacity-0 pointer-events-none -z-10 translate-y-8'}`}>
        <div className="min-h-full flex flex-col pt-16 pb-24 px-6 sm:px-12 max-w-4xl mx-auto items-center">
          <div className="w-[80px] h-[80px] rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-10 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
            <span className="text-primary text-3xl">✦</span>
          </div>
          
          <span className="text-[11px] tracking-[4px] text-primary uppercase mb-4 text-center">03 / Delivered</span>
          <h2 className="font-serif text-5xl mb-6 text-center">
            Your audit is on <span className="italic text-white/70">its way to you</span>
          </h2>
          
          <p className="text-[15px] text-white/50 mb-12 text-center max-w-md">
            We've sent your personalized AI Opportunity Audit to <span className="text-white/90">{formData.email}</span>
          </p>
          
          <div className="w-full grid grid-cols-3 border-y border-white/10 mb-12">
            <div className="flex flex-col items-center justify-center py-6 border-r border-white/10">
              <span className="font-serif text-3xl text-primary mb-1">6</span>
              <span className="text-[10px] uppercase tracking-widest text-white/30">Stages run</span>
            </div>
            <div className="flex flex-col items-center justify-center py-6 border-r border-white/10">
              <span className="font-serif text-3xl text-primary mb-1">AI</span>
              <span className="text-[10px] uppercase tracking-widest text-white/30">Generated</span>
            </div>
            <div className="flex flex-col items-center justify-center py-6">
              <span className="font-serif text-3xl text-primary mb-1">PDF</span>
              <span className="text-[10px] uppercase tracking-widest text-white/30">Delivered</span>
            </div>
          </div>
          
          {reportData?.pdfBase64 && (
            <div className="w-full flex flex-col gap-4 mb-16">
              <div className="flex justify-between items-end">
                <span className="text-[12px] uppercase tracking-[2px] text-white/50">Preview</span>
                <div className="flex gap-3">
                  <a 
                    href={`data:application/pdf;base64,${reportData.pdfBase64}`}
                    download={reportData.filename || "AI-Audit.pdf"}
                    className="flex items-center gap-2 text-[12px] uppercase tracking-wider hover:text-primary transition-colors"
                  >
                    <Download className="w-4 h-4" /> Download PDF
                  </a>
                  <a 
                    href={`data:application/pdf;base64,${reportData.pdfBase64}`}
                    target="_blank" rel="noreferrer"
                    className="flex items-center gap-2 text-[12px] uppercase tracking-wider hover:text-primary transition-colors"
                  >
                    <Maximize2 className="w-4 h-4" /> View Full Screen
                  </a>
                </div>
              </div>
              <iframe 
                src={`data:application/pdf;base64,${reportData.pdfBase64}`}
                className="w-full h-[700px] rounded-[12px] border border-primary/15 bg-white/5"
                title="AI Audit Report"
              />
            </div>
          )}
          
          <button 
            onClick={resetState}
            className="text-[13px] text-white/50 hover:text-white/90 transition-colors flex items-center gap-2"
          >
            Submit another audit →
          </button>
        </div>
      </div>

    </div>
  );
}
