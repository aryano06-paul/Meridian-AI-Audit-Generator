import { useListLeads } from "@workspace/api-client-react";
import type { LeadSummary } from "@workspace/api-client-react";
import { useEffect, useState } from "react";

const STATUS_STYLES: Record<string, string> = {
  done: "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
  running: "bg-violet-500/15 text-violet-300 border border-violet-500/30",
  queued: "bg-slate-500/15 text-slate-300 border border-slate-500/30",
  error: "bg-red-500/15 text-red-300 border border-red-500/30",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[status] ?? STATUS_STYLES.queued}`}
    >
      {status === "running" && (
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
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
    "Name",
    "Email",
    "Company",
    "Website",
    "Industry",
    "Role",
    "Status",
    "Step",
    "Submitted At",
    "Error",
  ];
  const rows = leads.map((l) => [
    l.name,
    l.email,
    l.company,
    l.website ?? "",
    l.industry,
    l.role,
    l.status,
    l.step,
    l.createdAt,
    l.error ?? "",
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `simplifiq_leads_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminDashboard() {
  const [page, setPage] = useState(1);
  const limit = 50;

  const { data, isLoading, error, refetch } = useListLeads(
    { page, limit },
    { query: { refetchInterval: 8000 } }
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
  }, [hasActive, refetch]);

  return (
    <div className="min-h-screen bg-[#080810] text-slate-200">
      {/* Header */}
      <header className="border-b border-white/8 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center text-sm font-bold text-white">
            S
          </div>
          <div>
            <h1 className="text-sm font-semibold text-white">SimplifIQ</h1>
            <p className="text-xs text-slate-400">Leads Dashboard</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">
            {total} lead{total !== 1 ? "s" : ""} total
          </span>
          <button
            onClick={() => leads.length > 0 && exportCsv(leads)}
            disabled={leads.length === 0}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </button>
          <a
            href="/"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/30 text-violet-300 transition-colors"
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
                  className="rounded-xl border border-white/8 bg-white/3 px-4 py-3"
                >
                  <div className="text-2xl font-bold text-white">{count}</div>
                  <div className="text-xs text-slate-400 capitalize mt-0.5">{s}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Table */}
        <div className="rounded-xl border border-white/8 overflow-hidden">
          {isLoading && !data && (
            <div className="flex items-center justify-center py-20 text-slate-400 text-sm">
              <svg className="w-4 h-4 animate-spin mr-2" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Loading leads…
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center py-20 text-red-400 text-sm gap-2">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              Failed to load leads. Make sure the API server is running.
            </div>
          )}

          {!isLoading && !error && leads.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400 text-sm gap-2">
              <svg className="w-8 h-8 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0119 9.414V19a2 2 0 01-2 2z" />
              </svg>
              No leads yet. Submit the first one from the form.
            </div>
          )}

          {leads.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/8 bg-white/3">
                    {["Name", "Email", "Company", "Industry", "Role", "Status", "Step", "Submitted"].map((h) => (
                      <th key={h} className="text-left text-xs font-medium text-slate-400 px-4 py-3 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead, i) => (
                    <tr
                      key={lead.jobId}
                      className={`border-b border-white/5 hover:bg-white/3 transition-colors ${i % 2 === 0 ? "" : "bg-white/[0.015]"}`}
                    >
                      <td className="px-4 py-3 font-medium text-white whitespace-nowrap">{lead.name}</td>
                      <td className="px-4 py-3 text-slate-300 whitespace-nowrap">{lead.email}</td>
                      <td className="px-4 py-3 text-slate-300 whitespace-nowrap">{lead.company}</td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{lead.industry}</td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{lead.role}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={lead.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap text-xs">
                        {lead.error ? (
                          <span className="text-red-400" title={lead.error}>
                            {lead.step} ✕
                          </span>
                        ) : (
                          lead.step
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap text-xs">
                        {formatDate(lead.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 text-xs text-slate-400">
            <span>
              Page {page} of {totalPages} · {total} total
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ← Prev
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
