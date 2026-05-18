import { useListLeads, useGetLeadReport, getGetLeadReportQueryKey } from "@workspace/api-client-react";
import type { LeadSummary } from "@workspace/api-client-react";
import { useEffect, useState, useCallback, Fragment } from "react";

const STATUS_STYLES: Record<string, string> = {
  done: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  running: "bg-[#FDF8EE] text-[#8B6914] border border-[#C9A96E]/40",
  queued: "bg-gray-100 text-gray-500 border border-gray-200",
  error: "bg-red-50 text-red-600 border border-red-200",
};

const STEP_ICONS: Record<string, string> = {
  scraping: "Web enrichment",
  generating: "AI report",
  pdf: "PDF generation",
  email: "Email delivery",
  complete: "Complete",
  queued: "Queued",
  unknown: "Unknown",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${STATUS_STYLES[status] ?? STATUS_STYLES.queued}`}
    >
      {status === "running" && (
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#C9A96E] animate-pulse" />
      )}
      {status}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function exportCsv(leads: LeadSummary[]) {
  const headers = [
    "Name", "Email", "Company", "Website", "Industry",
    "Role", "Pain Points", "Status", "Step", "Submitted At", "Error",
  ];
  const rows = leads.map((l) => [
    l.name, l.email, l.company, l.website ?? "", l.industry,
    l.role, l.painPoints ?? "", l.status, l.step, l.createdAt, l.error ?? "",
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `meridian_leads_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function PdfViewerModal({ jobId, company, onClose }: { jobId: string; company: string; onClose: () => void }) {
  const { data, isLoading, error } = useGetLeadReport(jobId, {
    query: { queryKey: getGetLeadReportQueryKey(jobId), enabled: !!jobId, retry: false },
  });

  useEffect(() => {
    if (!data) return;
    const binary = atob(data.pdfBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) {
      // Close modal once new tab opens
      setTimeout(onClose, 300);
    } else {
      // Popup blocked — show inline viewer
      const iframe = document.getElementById("pdf-iframe") as HTMLIFrameElement | null;
      if (iframe) iframe.src = url;
    }
    return () => URL.revokeObjectURL(url);
  }, [data, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[80vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06]">
          <h3 className="text-sm font-semibold text-gray-900 font-serif">
            {company} — AI Opportunity Audit
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center p-6 bg-[#FAFAF8] min-h-[300px]">
          {isLoading && (
            <div className="flex items-center gap-2 text-gray-400 text-sm">
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Loading PDF…
            </div>
          )}
          {error && (
            <div className="text-red-500 text-sm text-center">
              {error instanceof Error ? error.message : "Could not load PDF"}
            </div>
          )}
          <iframe id="pdf-iframe" className="w-full h-full min-h-[400px] rounded-lg border border-black/[0.08]" title="PDF Viewer" />
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [page, setPage] = useState(1);
  const limit = 50;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pdfJob, setPdfJob] = useState<{ jobId: string; company: string } | null>(null);

  const { data, isLoading, error, refetch } = useListLeads(
    { page, limit },
    { query: { refetchInterval: 8000, queryKey: ["admin-leads", page, limit] } }
  );

  const leads = data?.leads ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const hasActive = leads.some((l) => l.status === "queued" || l.status === "running");

  useEffect(() => {
    if (hasActive) {
      const id = setInterval(() => void refetch(), 3000);
      return () => clearInterval(id);
    }
    return undefined;
  }, [hasActive, refetch]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-gray-900 font-sans">
      {/* Header */}
      <header className="border-b border-black/[0.06] bg-white px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#1E293B] flex items-center justify-center text-sm font-bold text-white font-serif italic">
            M
          </div>
          <div>
            <h1 className="text-sm font-semibold text-gray-900">Meridian</h1>
            <p className="text-xs text-gray-400">Leads Dashboard</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400">
            {total} lead{total !== 1 ? "s" : ""} total
          </span>
          <button
            onClick={() => leads.length > 0 && exportCsv(leads)}
            disabled={leads.length === 0}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-black/[0.04] hover:bg-black/[0.08] border border-black/[0.08] transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-gray-600"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </button>
          <a
            href="/"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition-colors"
          >
            ← Back to Form
          </a>
        </div>
      </header>

      <main className="p-6 max-w-[1400px] mx-auto">
        {/* Stats row */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {(["done", "running", "queued", "error"] as const).map((s) => {
              const count = leads.filter((l) => l.status === s).length;
              return (
                <div
                  key={s}
                  className="rounded-xl border border-black/[0.06] bg-white px-4 py-3 shadow-sm"
                >
                  <div className="text-2xl font-bold text-gray-900">{count}</div>
                  <div className="text-xs text-gray-400 capitalize mt-0.5">{s}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Table */}
        <div className="rounded-xl border border-black/[0.06] overflow-hidden bg-white shadow-sm">
          {isLoading && !data && (
            <div className="flex items-center justify-center py-20 text-gray-400 text-sm">
              <svg className="w-4 h-4 animate-spin mr-2" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Loading leads…
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center py-20 text-red-500 text-sm gap-2">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              Failed to load leads. Make sure the API server is running.
            </div>
          )}

          {!isLoading && !error && leads.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400 text-sm gap-2">
              <svg className="w-8 h-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0119 9.414V19a2 2 0 01-2 2z" />
              </svg>
              No leads yet. Submit the first one from the form.
            </div>
          )}

          {leads.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-[#FAFAF8]">
                    {["", "Name", "Company", "Industry", "Role", "Status", "Step", "Submitted", ""].map((h) => (
                      <th key={h} className="text-left text-xs font-medium text-gray-400 px-4 py-3 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => {
                    const isExpanded = expandedId === lead.jobId;
                    const stepLabel = STEP_ICONS[lead.step] ?? lead.step;
                    return (
                      <Fragment key={lead.jobId}>
                        <tr
                          key={`${lead.jobId}-row`}
                          onClick={() => toggleExpand(lead.jobId)}
                          className={`border-b border-black/[0.04] hover:bg-slate-50 transition-colors cursor-pointer ${isExpanded ? "bg-slate-50" : ""}`}
                        >
                          <td className="px-4 py-3 w-8">
                            <svg
                              className={`w-3.5 h-3.5 text-gray-400 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                            </svg>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900 whitespace-nowrap">{lead.name}</div>
                            <div className="text-[11px] text-gray-400">{lead.email}</div>
                          </td>
                          <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{lead.company}</td>
                          <td className="px-4 py-3 text-gray-500 whitespace-nowrap text-xs">{lead.industry}</td>
                          <td className="px-4 py-3 text-gray-500 whitespace-nowrap text-xs">{lead.role}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusBadge status={lead.status} />
                          </td>
                          <td className="px-4 py-3 text-gray-500 whitespace-nowrap text-xs">
                            {lead.error ? (
                              <span className="text-red-500" title={lead.error}>
                                {lead.step} ✕
                              </span>
                            ) : (
                              <span className="flex items-center gap-1">
                                <span className="w-1 h-1 rounded-full bg-gray-300" />
                                {stepLabel}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-gray-400 whitespace-nowrap text-xs">
                            {formatDate(lead.createdAt)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-right">
                            {lead.status === "done" && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPdfJob({ jobId: lead.jobId, company: lead.company });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700 transition-colors"
                              >
                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                                View
                              </button>
                            )}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr key={`${lead.jobId}-detail`} className="border-b border-black/[0.04] bg-[#FAFAF8]">
                            <td colSpan={9} className="px-4 py-4">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                  <div className="text-[10px] uppercase tracking-wider text-gray-400 font-medium mb-1">Website</div>
                                  <a
                                    href={lead.website?.startsWith("http") ? lead.website : `https://${lead.website}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-[#1E293B] hover:text-[#C9A96E] transition-colors underline underline-offset-2 break-all"
                                  >
                                    {lead.website}
                                  </a>
                                </div>
                                <div className="md:col-span-2">
                                  <div className="text-[10px] uppercase tracking-wider text-gray-400 font-medium mb-1">Pain Points & Challenges</div>
                                  <p className="text-xs text-gray-600 leading-relaxed">{lead.painPoints}</p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 text-xs text-gray-400">
            <span>
              Page {page} of {totalPages} · {total} total
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-lg border border-black/[0.08] bg-white hover:bg-black/[0.04] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ← Prev
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 rounded-lg border border-black/[0.08] bg-white hover:bg-black/[0.04] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </main>

      {/* PDF Modal */}
      {pdfJob && (
        <PdfViewerModal
          jobId={pdfJob.jobId}
          company={pdfJob.company}
          onClose={() => setPdfJob(null)}
        />
      )}
    </div>
  );
}
