import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  RotateCcw,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { formatBytes, formatDuration } from '../lib/androidAnalyzer.ts';
import { downloadBuildArtifact } from '../lib/api.ts';
import type { BuildJob, BuildStatus } from '../types/droidforge.ts';

interface BuildHistoryViewProps {
  builds: BuildJob[];
  onRebuild: (build: BuildJob) => void;
  onDelete: (buildId: string) => Promise<void>;
}

function formatDateTime(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const sec = Number((ts as { seconds?: number }).seconds);
    if (!Number.isNaN(sec)) {
      return new Date(sec * 1000).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  return 'Recent';
}

function renderStatus(status: BuildStatus) {
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 text-red-400 font-medium">
        <XCircle className="w-3.5 h-3.5" />
        Failed
      </span>
    );
  }
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Completed
      </span>
    );
  }
  if (status === 'validation_ready') {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Bundle Ready
      </span>
    );
  }
  return <span className="text-amber-400 capitalize">{status.replace('_', ' ')}</span>;
}

export function BuildHistoryView({ builds, onRebuild, onDelete }: BuildHistoryViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'failed'>('all');
  const [selectedLog, setSelectedLog] = useState<BuildJob | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return builds.filter((b) => {
      if (statusFilter === 'passed' && b.status !== 'completed' && b.status !== 'validation_ready') {
        return false;
      }
      if (statusFilter === 'failed' && b.status !== 'failed') return false;
      if (!q) return true;
      return (
        b.projectName.toLowerCase().includes(q) ||
        b.packageName.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q)
      );
    });
  }, [builds, query, statusFilter]);

  const handleDownload = async (build: BuildJob) => {
    setDlError(null);
    try {
      await downloadBuildArtifact(build.id, build.artifactName || `${build.id}.zip`);
    } catch (err) {
      setDlError(err instanceof Error ? err.message : 'Artifact is no longer cached in worker memory. Trigger a rebuild.');
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto flex flex-col gap-6">
      <div className="pb-5 border-b border-[#212A36]">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#E6EDF3]">
          Build History
        </h1>
        <p className="text-sm text-[#9BA7B4] mt-1">
          Inspect past build reports, redacted logs, failure diagnostics, and downloadable artifacts.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-sm">
          <Search className="w-4 h-4 text-[#6E7A89] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by project, package, or job ID..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#11161D] border border-[#212A36] rounded-lg text-[#E6EDF3] placeholder:text-[#6E7A89] focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#11161D] border border-[#212A36] rounded-lg w-fit">
          {[
            { id: 'all' as const, label: 'All' },
            { id: 'passed' as const, label: 'Passed' },
            { id: 'failed' as const, label: 'Failed' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                statusFilter === opt.id ? 'bg-[#1F2835] text-[#E6EDF3]' : 'text-[#9BA7B4] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {dlError && (
        <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2.5">
          {dlError}
        </p>
      )}

      <div className="bg-[#11161D] border border-[#212A36] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#9BA7B4]">
            No builds match your filters yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#212A36] text-xs font-medium text-[#7D8590]">
                  <th className="py-3 px-5">Project</th>
                  <th className="py-3 px-4">Target</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Size</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#212A36] text-xs">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-[#151B24] transition-colors">
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-[#E6EDF3]">{b.projectName}</p>
                      <p className="font-mono text-[#7D8590]">
                        {b.packageName} · v{b.versionName} ({b.versionCode})
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#C9D1D9] whitespace-nowrap">
                      {b.outputFormat.toUpperCase()} · {b.buildType}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{renderStatus(b.status)}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#9BA7B4] whitespace-nowrap">
                      {b.artifactSizeBytes > 0 ? formatBytes(b.artifactSizeBytes) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#9BA7B4] whitespace-nowrap">
                      {formatDuration(b.durationMs)}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-[#7D8590] whitespace-nowrap">
                      {formatDateTime(b.createdAt)}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(b)}
                          className="p-1.5 text-[#9BA7B4] hover:text-white hover:bg-[#222C3B] rounded"
                          title="Inspect log"
                          aria-label="Inspect build log"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        {b.artifactAvailable && (
                          <button
                            type="button"
                            onClick={() => void handleDownload(b)}
                            className="p-1.5 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 rounded"
                            title="Download artifact"
                            aria-label="Download build artifact"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRebuild(b)}
                          className="p-1.5 text-[#9BA7B4] hover:text-white hover:bg-[#222C3B] rounded"
                          title="Rebuild project"
                          aria-label="Rebuild project"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDelete(b.id)}
                          className="p-1.5 text-[#7D8590] hover:text-red-400 hover:bg-red-500/10 rounded"
                          title="Delete build record"
                          aria-label="Delete build record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Build Log Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full bg-[#11161D] border border-[#212A36] rounded-xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-5 py-3.5 border-b border-[#212A36] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#E6EDF3]">
                  Build Log · {selectedLog.projectName}
                </h2>
                <p className="text-xs font-mono text-[#7D8590]">{selectedLog.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1.5 text-[#9BA7B4] hover:text-white rounded"
                aria-label="Close log viewer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {selectedLog.errorSummary && (
              <div className="px-5 py-3 bg-red-500/10 border-b border-red-500/20 text-xs text-red-300">
                {selectedLog.errorSummary}
              </div>
            )}
            <pre className="p-5 font-mono text-xs text-[#C9D1D9] overflow-y-auto whitespace-pre-wrap leading-relaxed bg-[#0B0F14] flex-1">
              {selectedLog.logPreview || 'No log output captured.'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
