import { Check, Shield, Terminal } from 'lucide-react';
import { formatBytes } from '../lib/androidAnalyzer.ts';
import type { UserProfile, WorkerEnvironmentStatus } from '../types/droidforge.ts';
import { PLAN_LIMITS } from '../types/droidforge.ts';

interface SettingsViewProps {
  user: UserProfile;
  projectStorageBytes: number;
  buildCount: number;
  workerStatus: WorkerEnvironmentStatus | null;
}

export function SettingsView({
  user,
  projectStorageBytes,
  buildCount,
  workerStatus,
}: SettingsViewProps) {
  const activeLimits = PLAN_LIMITS[user.plan];

  return (
    <div className="max-w-[1040px] mx-auto flex flex-col gap-8">
      <div className="pb-5 border-b border-[#212A36]">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#E6EDF3]">
          Settings & Infrastructure
        </h1>
        <p className="text-sm text-[#9BA7B4] mt-1">
          Account usage quotas, subscription tiers, and dedicated Docker Android build worker setup.
        </p>
      </div>

      {/* Account & Usage */}
      <section className="bg-[#11161D] border border-[#212A36] rounded-xl p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#212A36]">
          <div>
            <h2 className="text-sm font-semibold text-[#E6EDF3]">{user.displayName}</h2>
            <p className="text-xs text-[#9BA7B4]">{user.email}</p>
          </div>
          <span className="text-xs font-medium text-emerald-400">
            Active plan: {activeLimits.label} ({activeLimits.monthlyPrice}/mo)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
          <div>
            <p className="text-[#7D8590]">Builds used</p>
            <p className="text-lg font-mono tabular-nums font-semibold text-[#E6EDF3] mt-1">
              {buildCount} / {activeLimits.maxBuilds}
            </p>
          </div>
          <div>
            <p className="text-[#7D8590]">Storage used</p>
            <p className="text-lg font-mono tabular-nums font-semibold text-[#E6EDF3] mt-1">
              {formatBytes(projectStorageBytes)} / {formatBytes(activeLimits.maxStorageBytes)}
            </p>
          </div>
          <div>
            <p className="text-[#7D8590]">Archive upload limit</p>
            <p className="text-lg font-mono tabular-nums font-semibold text-[#E6EDF3] mt-1">
              {formatBytes(activeLimits.maxUploadBytes)}
            </p>
          </div>
        </div>
      </section>

      {/* Plans Comparison Matrix */}
      <section className="bg-[#11161D] border border-[#212A36] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#212A36]">
          <h2 className="text-sm font-semibold text-[#E6EDF3]">Subscription Tiers</h2>
          <p className="text-xs text-[#7D8590] mt-0.5">
            Modular quota model ready for billing provider integration.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#212A36] text-[#7D8590]">
                <th className="py-3 px-6">Limit</th>
                <th className="py-3 px-6">Starter (Free)</th>
                <th className="py-3 px-6">Pro Builder ($19/mo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#212A36] text-[#C9D1D9]">
              <tr>
                <td className="py-3 px-6 text-[#9BA7B4]">Monthly builds</td>
                <td className="py-3 px-6 font-mono tabular-nums">{PLAN_LIMITS.free.maxBuilds}</td>
                <td className="py-3 px-6 font-mono tabular-nums">{PLAN_LIMITS.pro.maxBuilds}</td>
              </tr>
              <tr>
                <td className="py-3 px-6 text-[#9BA7B4]">Max ZIP upload size</td>
                <td className="py-3 px-6 font-mono tabular-nums">{formatBytes(PLAN_LIMITS.free.maxUploadBytes)}</td>
                <td className="py-3 px-6 font-mono tabular-nums">{formatBytes(PLAN_LIMITS.pro.maxUploadBytes)}</td>
              </tr>
              <tr>
                <td className="py-3 px-6 text-[#9BA7B4]">Workspace storage</td>
                <td className="py-3 px-6 font-mono tabular-nums">{formatBytes(PLAN_LIMITS.free.maxStorageBytes)}</td>
                <td className="py-3 px-6 font-mono tabular-nums">{formatBytes(PLAN_LIMITS.pro.maxStorageBytes)}</td>
              </tr>
              <tr>
                <td className="py-3 px-6 text-[#9BA7B4]">Build queue priority</td>
                <td className="py-3 px-6">{PLAN_LIMITS.free.queuePriority}</td>
                <td className="py-3 px-6">{PLAN_LIMITS.pro.queuePriority}</td>
              </tr>
              <tr>
                <td className="py-3 px-6 text-[#9BA7B4]">History retention</td>
                <td className="py-3 px-6 font-mono tabular-nums">{PLAN_LIMITS.free.retentionDays} days</td>
                <td className="py-3 px-6 font-mono tabular-nums">{PLAN_LIMITS.pro.retentionDays} days</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Cloud Compiler Setup */}
      <section className="bg-[#11161D] border border-[#212A36] rounded-xl p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-[#E6EDF3]">Real APK & AAB Cloud Compiler</h2>
          </div>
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-[#0B0F14] border border-[#212A36] flex flex-col gap-2">
            <p className="text-xs font-semibold text-[#E6EDF3]">
              Option A: GitHub Actions (Free, Zero Servers)
            </p>
            <p className="text-xs text-[#9BA7B4] leading-relaxed">
              Generate a classic GitHub Personal Access Token with <code className="font-mono text-[#E6EDF3]">repo</code> and <code className="font-mono text-[#E6EDF3]">workflow</code> scopes and add just one secret:
            </p>
            <pre className="p-3 rounded bg-[#11161D] border border-[#212A36] font-mono text-[11px] text-[#C9D1D9] overflow-x-auto">
{`GITHUB_BUILD_TOKEN=ghp_...
# Optional (auto-creates droidforge-builds if omitted):
# GITHUB_BUILD_REPO=yourname/droidforge-builds`}
            </pre>
            <p className="text-[11px] text-[#7D8590]">
              DROIDFORGE commits your project to an isolated branch, runs JDK 17 + Android SDK 35 on GitHub runners, and returns the real compiled `.apk` or `.aab` download.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#0B0F14] border border-[#212A36] flex flex-col gap-2">
            <p className="text-xs font-semibold text-[#E6EDF3]">
              Option B: Self-Hosted Docker Worker
            </p>
            <p className="text-xs text-[#9BA7B4] leading-relaxed">
              Deploy the included <code className="font-mono text-[#E6EDF3]">worker/</code> HTTP server (<code className="font-mono text-[#E6EDF3]">server.mjs</code> + <code className="font-mono text-[#E6EDF3]">Dockerfile</code>) to Cloud Run, Fly.io, Railway, or Render, then set:
            </p>
            <pre className="p-3 rounded bg-[#11161D] border border-[#212A36] font-mono text-[11px] text-[#C9D1D9] overflow-x-auto">
{`DROIDFORGE_WORKER_URL=https://your-worker.app
DROIDFORGE_WORKER_TOKEN=your-random-secret`}
            </pre>
            <p className="text-[11px] text-[#7D8590]">
              Exposes <code className="font-mono text-[#C9D1D9]">GET /health</code> and <code className="font-mono text-[#C9D1D9]">POST /build</code> for isolated Gradle compilation.
            </p>
          </div>
        </div>

        <pre className="p-4 rounded-lg bg-[#0B0F14] border border-[#212A36] font-mono text-xs text-[#C9D1D9] overflow-x-auto leading-relaxed">
{`# Build & run the standalone HTTP Android worker locally or in Docker
docker build -t droidforge-worker ./worker
docker run --rm -p 8080:8080 --cpus=2 --memory=4g \\
  -e DROIDFORGE_WORKER_TOKEN=your-random-secret \\
  droidforge-worker`}
        </pre>
      </section>

      {/* Security Safeguards */}
      <section className="bg-[#11161D] border border-[#212A36] rounded-xl p-6 flex flex-col gap-3">
        <div className="flex items-center gap-2 mb-1">
          <Shield className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-[#E6EDF3]">Active Security & Isolation Controls</h2>
        </div>
        {[
          'Archive extraction blocks directory traversal (zip-slip), oversized binaries, and non-project directories.',
          'GitHub repository imports are restricted strictly to HTTPS URLs on github.com.',
          'API build and import routes verify your signed Firebase session token on the server.',
          'Signing passwords and private keys are excluded from Firestore rules and automatically redacted from logs.',
        ].map((item, i) => (
          <div key={i} className="flex items-start gap-2.5 text-xs text-[#C9D1D9]">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            <span>{item}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
