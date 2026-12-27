import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  FolderPlus,
  Hammer,
  Server,
  Upload,
  XCircle,
} from 'lucide-react';
import { FRAMEWORK_LABELS, formatBytes, formatDuration } from '../lib/androidAnalyzer.ts';
import type {
  AndroidProject,
  BuildJob,
  NavSection,
  UserProfile,
  WorkerEnvironmentStatus,
} from '../types/droidforge.ts';
import { PLAN_LIMITS } from '../types/droidforge.ts';

interface DashboardViewProps {
  user: UserProfile;
  projects: AndroidProject[];
  builds: BuildJob[];
  workerStatus: WorkerEnvironmentStatus | null;
  onNavigate: (section: NavSection) => void;
  onOpenProject: (project: AndroidProject, section: 'editor' | 'build') => void;
  onStartUploadFlow: () => void;
}

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const sec = Number((ts as { seconds?: number }).seconds);
    if (!Number.isNaN(sec)) {
      return new Date(sec * 1000).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
    }
  }
  return 'Recent';
}

function statusMeta(status: BuildJob['status']): { label: string; className: string } {
  switch (status) {
    case 'completed':
      return { label: 'APK Ready', className: 'text-emerald-400' };
    case 'validation_ready':
      return { label: 'Bundle Ready', className: 'text-emerald-400' };
    case 'failed':
      return { label: 'Failed', className: 'text-red-400' };
    default:
      return { label: status.replace('_', ' '), className: 'text-amber-400' };
  }
}

export function DashboardView({
  user,
  projects,
  builds,
  workerStatus,
  onNavigate,
  onOpenProject,
  onStartUploadFlow,
}: DashboardViewProps) {
  const [rackFailed, setRackFailed] = useState(false);
  const limits = PLAN_LIMITS[user.plan];
  const passedBuilds = builds.filter(
    (b) => b.status === 'completed' || b.status === 'validation_ready',
  ).length;
  const totalProjectBytes = projects.reduce((sum, p) => sum + (p.totalSizeBytes || 0), 0);
  const storagePct = Math.min(100, Math.round((totalProjectBytes / limits.maxStorageBytes) * 100));

  return (
    <div className="max-w-[1200px] mx-auto flex flex-col gap-8">
      {/* Welcome header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#212A36]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#E6EDF3]">
            Welcome back, {user.displayName.split(' ')[0]}
          </h1>
          <p className="text-sm text-[#9BA7B4] mt-1">
            Manage Android source projects, edit files in the browser, and orchestrate cloud APK and AAB builds.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartUploadFlow}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#161C25] hover:bg-[#1E2633] text-[#E6EDF3] border border-[#2A3442] rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Upload Project
          </button>
          <button
            type="button"
            onClick={() => onNavigate('new-project')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4" />
            Create New Project
          </button>
        </div>
      </div>

      {/* 4-column metric strip (single hairline band, no nested boxes) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#212A36] bg-[#11161D] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#212A36]">
        <div className="p-5">
          <p className="text-xs text-[#7D8590] mb-1">Active Projects</p>
          <p className="text-2xl font-semibold text-[#E6EDF3] font-mono tabular-nums">
            {projects.length}
          </p>
          <p className="text-xs text-[#7D8590] mt-1">Kotlin, Java, Flutter & hybrid</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#7D8590] mb-1">Total Builds</p>
          <p className="text-2xl font-semibold text-[#E6EDF3] font-mono tabular-nums">
            {builds.length}
          </p>
          <p className="text-xs text-[#7D8590] mt-1 tabular-nums">
            {limits.maxBuilds} monthly limit on {limits.label}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#7D8590] mb-1">Verified / Completed</p>
          <p className="text-2xl font-semibold text-emerald-400 font-mono tabular-nums">
            {passedBuilds}
          </p>
          <p className="text-xs text-[#7D8590] mt-1 tabular-nums">
            {builds.filter((b) => b.status === 'failed').length} failed with diagnostics
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#7D8590] mb-1">Cloud Storage</p>
          <p className="text-2xl font-semibold text-[#E6EDF3] font-mono tabular-nums">
            {formatBytes(totalProjectBytes)}
          </p>
          <div className="mt-2 h-1.5 w-full bg-[#1C2430] rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${Math.max(2, storagePct)}%` }}
            />
          </div>
          <p className="text-xs text-[#7D8590] mt-1 tabular-nums">
            of {formatBytes(limits.maxStorageBytes)}
          </p>
        </div>
      </div>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 flex flex-col gap-8">
          {/* Recent Projects */}
          <section className="bg-[#11161D] border border-[#212A36] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#212A36] flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-[#E6EDF3]">Recent Projects</h2>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap"
              >
                View all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {projects.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-[#9BA7B4] mb-4">
                  No Android projects in your workspace yet. Upload a ZIP archive, import from GitHub, or scaffold a starter app.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('new-project')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors"
                >
                  <FolderPlus className="w-4 h-4" />
                  Create your first project
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#212A36]">
                {projects.slice(0, 5).map((project) => (
                  <div
                    key={project.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#151B24] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#E6EDF3] truncate">{project.name}</p>
                      <p className="text-xs text-[#7D8590] mt-0.5 truncate">
                        {FRAMEWORK_LABELS[project.framework]} · {project.packageName} · {project.fileCount} files · {formatBytes(project.totalSizeBytes)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project, 'editor')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C9D1D9] hover:text-white bg-[#18202B] hover:bg-[#222C3B] rounded-md transition-colors whitespace-nowrap"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProject(project, 'build')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:text-white bg-emerald-600/20 hover:bg-emerald-600 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Hammer className="w-3.5 h-3.5" />
                        Build
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Builds */}
          <section className="bg-[#11161D] border border-[#212A36] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#212A36] flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-[#E6EDF3]">Recent Builds</h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap"
              >
                Build history
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {builds.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#9BA7B4]">
                No builds executed yet. Open a project and run a validation or APK/AAB build.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#212A36] text-xs font-medium text-[#7D8590]">
                      <th className="py-2.5 px-5">Project</th>
                      <th className="py-2.5 px-4">Target</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Duration</th>
                      <th className="py-2.5 px-5 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#212A36] text-xs">
                    {builds.slice(0, 5).map((b) => {
                      const meta = statusMeta(b.status);
                      return (
                        <tr key={b.id} className="hover:bg-[#151B24] transition-colors">
                          <td className="py-3 px-5 font-medium text-[#E6EDF3] whitespace-nowrap">
                            {b.projectName}
                          </td>
                          <td className="py-3 px-4 text-[#9BA7B4] whitespace-nowrap">
                            {b.outputFormat.toUpperCase()} · {b.buildType}
                          </td>
                          <td className={`py-3 px-4 font-medium whitespace-nowrap ${meta.className}`}>
                            {b.status === 'failed' ? (
                              <span className="inline-flex items-center gap-1">
                                <XCircle className="w-3.5 h-3.5" />
                                {meta.label}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {meta.label}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#9BA7B4] whitespace-nowrap">
                            {formatDuration(b.durationMs)}
                          </td>
                          <td className="py-3 px-5 text-right tabular-nums text-[#7D8590] whitespace-nowrap">
                            {formatTimestamp(b.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Build Infrastructure Card */}
        <aside className="lg:col-span-4 bg-[#11161D] border border-[#212A36] rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] w-full bg-[#0E1319] overflow-hidden relative">
            {!rackFailed ? (
              <img
                src="/src/assets/images/cloud_worker_rack_1798381478138.jpg"
                alt="Modular dark matte cloud compute server blades"
                referrerPolicy="no-referrer"
                onError={() => setRackFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Server className="w-10 h-10 text-[#6E7A89]" />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#11161D] to-transparent" />
          </div>
          <div className="p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#E6EDF3]">Cloud Build Engine</h2>
              <span
                className={`text-xs font-medium ${
                  workerStatus?.mode === 'remote_worker' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {workerStatus?.compilerType === 'docker_worker'
                  ? 'Docker Worker Active'
                  : workerStatus?.compilerType === 'github_actions'
                    ? 'GitHub Actions Active'
                    : 'Not Connected'}
              </span>
            </div>
            <p className="text-xs text-[#9BA7B4] leading-relaxed">
              {workerStatus?.message ||
                'Checking build worker environment availability...'}
            </p>
            <div className="pt-3 border-t border-[#212A36] grid grid-cols-2 gap-y-2 text-xs">
              <span className="text-[#7D8590]">Java JDK</span>
              <span className="text-right font-mono text-[#C9D1D9]">
                {workerStatus?.localTools.java ? 'Detected' : 'External Worker'}
              </span>
              <span className="text-[#7D8590]">Gradle</span>
              <span className="text-right font-mono text-[#C9D1D9]">
                {workerStatus?.localTools.gradle ? 'Detected' : 'External Worker'}
              </span>
              <span className="text-[#7D8590]">Android SDK</span>
              <span className="text-right font-mono text-[#C9D1D9]">
                {workerStatus?.localTools.androidSdk ? 'Detected' : 'External Worker'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="mt-2 w-full py-2 text-xs font-medium text-[#E6EDF3] bg-[#18202B] hover:bg-[#222C3B] rounded-lg transition-colors"
            >
              View Docker worker setup
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
