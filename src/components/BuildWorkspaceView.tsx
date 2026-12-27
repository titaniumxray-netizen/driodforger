import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Hammer,
  Loader2,
  Package,
  Save,
  Upload,
  XCircle,
} from 'lucide-react';
import { FRAMEWORK_LABELS, formatBytes, formatDuration } from '../lib/androidAnalyzer.ts';
import {
  downloadBuildArtifact,
  downloadBuildLog,
  pollBuildJob,
  startBuildJob,
} from '../lib/api.ts';
import type {
  AndroidProject,
  BuildType,
  LiveBuildSnapshot,
  OutputFormat,
  ProjectFile,
  ScreenOrientation,
  SigningKeyMetadata,
  WorkerEnvironmentStatus,
} from '../types/droidforge.ts';

interface BuildWorkspaceViewProps {
  projects: AndroidProject[];
  activeProject: AndroidProject | null;
  files: ProjectFile[];
  signingKeys: SigningKeyMetadata[];
  workerStatus: WorkerEnvironmentStatus | null;
  onSelectProject: (project: AndroidProject) => void;
  onSaveConfig: (
    projectId: string,
    updates: Partial<AndroidProject>,
  ) => Promise<void>;
  onBuildStarted: (jobId: string, project: AndroidProject, signingKeyLabel?: string) => Promise<void>;
  onBuildFinished: (snapshot: LiveBuildSnapshot) => Promise<void>;
}

const PIPELINE_STEPS: Array<{ id: string; label: string }> = [
  { id: 'queued', label: 'Queued' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'installing', label: 'Dependencies' },
  { id: 'compiling', label: 'Checking' },
  { id: 'packaging', label: 'Packaging' },
  { id: 'signing', label: 'Signing' },
];

export function BuildWorkspaceView({
  projects,
  activeProject,
  files,
  signingKeys,
  workerStatus,
  onSelectProject,
  onSaveConfig,
  onBuildStarted,
  onBuildFinished,
}: BuildWorkspaceViewProps) {
  const [appName, setAppName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState(1);
  const [minSdk, setMinSdk] = useState(24);
  const [targetSdk, setTargetSdk] = useState(35);
  const [orientation, setOrientation] = useState<ScreenOrientation>('portrait');
  const [splashColor, setSplashColor] = useState('#0B0F14');
  const [buildType, setBuildType] = useState<BuildType>('debug');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('apk');
  const [signingKeyId, setSigningKeyId] = useState('');
  const [iconPreview, setIconPreview] = useState('/src/assets/images/app_icon_default_1798381477380.jpg');
  const [iconError, setIconError] = useState(false);

  const [savingConfig, setSavingConfig] = useState(false);
  const [building, setBuilding] = useState(false);
  const [snapshot, setSnapshot] = useState<LiveBuildSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeProject) return;
    setAppName(activeProject.appName);
    setPackageName(activeProject.packageName);
    setVersionName(activeProject.versionName);
    setVersionCode(activeProject.versionCode);
    setMinSdk(activeProject.minSdk);
    setTargetSdk(activeProject.targetSdk);
    setOrientation(activeProject.orientation);
    setSplashColor(activeProject.splashColor);
    setBuildType(activeProject.buildType);
    setOutputFormat(activeProject.outputFormat);
    setSigningKeyId(activeProject.signingKeyId || '');
  }, [activeProject]);

  // Poll live backend job while active
  useEffect(() => {
    if (!snapshot) return;
    const isTerminal =
      snapshot.status === 'completed' ||
      snapshot.status === 'validation_ready' ||
      snapshot.status === 'failed';
    if (isTerminal) return;

    const timer = window.setInterval(async () => {
      try {
        const next = await pollBuildJob(snapshot.jobId);
        setSnapshot(next);
        if (
          next.status === 'completed' ||
          next.status === 'validation_ready' ||
          next.status === 'failed'
        ) {
          setBuilding(false);
          await onBuildFinished(next);
        }
      } catch {
        // Keep last snapshot until next poll
      }
    }, 650);

    return () => window.clearInterval(timer);
  }, [snapshot?.jobId, snapshot?.status, onBuildFinished]);

  const handleIconUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setIconError(false);
        setIconPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!activeProject) return;
    setError(null);
    setSavedMsg(null);
    if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(packageName.trim())) {
      setError('Package ID must look like com.example.myapp');
      return;
    }
    if (minSdk > targetSdk) {
      setError('Minimum SDK cannot be greater than Target SDK.');
      return;
    }
    setSavingConfig(true);
    try {
      await onSaveConfig(activeProject.id, {
        appName: appName.trim(),
        packageName: packageName.trim(),
        versionName: versionName.trim(),
        versionCode: Math.max(1, Number(versionCode) || 1),
        minSdk,
        targetSdk,
        orientation,
        splashColor,
        buildType,
        outputFormat,
        signingKeyId,
      });
      setSavedMsg('Configuration saved.');
      setTimeout(() => setSavedMsg(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTriggerBuild = async (format: OutputFormat) => {
    if (!activeProject) return;
    setError(null);
    if (files.length === 0) {
      setError('This project has no source files to build.');
      return;
    }
    if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(packageName.trim())) {
      setError('Fix the Package ID before starting a build.');
      return;
    }

    setOutputFormat(format);
    setBuilding(true);
    setSnapshot(null);

    const selectedKey = signingKeys.find((k) => k.id === signingKeyId);
    try {
      await onSaveConfig(activeProject.id, {
        appName: appName.trim(),
        packageName: packageName.trim(),
        versionName: versionName.trim(),
        versionCode: Math.max(1, Number(versionCode) || 1),
        minSdk,
        targetSdk,
        orientation,
        splashColor,
        buildType,
        outputFormat: format,
        signingKeyId,
      });

      const { jobId } = await startBuildJob({
        projectId: activeProject.id,
        projectName: activeProject.name,
        appName: appName.trim(),
        packageName: packageName.trim(),
        versionName: versionName.trim(),
        versionCode: Math.max(1, Number(versionCode) || 1),
        minSdk,
        targetSdk,
        orientation,
        buildType,
        outputFormat: format,
        splashColor,
        framework: activeProject.framework,
        signingKeyLabel: selectedKey?.label,
        files: files.map((f) => ({ path: f.path, content: f.content, isBinary: f.isBinary })),
      });

      await onBuildStarted(
        jobId,
        { ...activeProject, outputFormat: format, buildType, appName, packageName, versionName, versionCode },
        selectedKey?.label,
      );

      const initial = await pollBuildJob(jobId);
      setSnapshot(initial);
    } catch (err) {
      setBuilding(false);
      setError(err instanceof Error ? err.message : 'Failed to start build job.');
    }
  };

  if (!activeProject) {
    return (
      <div className="max-w-xl mx-auto mt-16 bg-[#11161D] border border-[#212A36] rounded-xl p-10 text-center">
        <Package className="w-8 h-8 text-[#6E7A89] mx-auto mb-3" />
        <h1 className="text-lg font-semibold text-[#E6EDF3] mb-2">Select a project to build</h1>
        <p className="text-sm text-[#9BA7B4]">
          Create or upload an Android project to configure APK/AAB generation and inspect real build logs.
        </p>
      </div>
    );
  }

  const activeStageIndex = snapshot
    ? PIPELINE_STEPS.findIndex((s) => s.id === snapshot.status)
    : -1;
  const isFinished =
    snapshot?.status === 'completed' ||
    snapshot?.status === 'validation_ready' ||
    snapshot?.status === 'failed';

  return (
    <div className="max-w-[1200px] mx-auto flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#212A36]">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#2A3442] bg-[#11161D] shrink-0">
            {!iconError ? (
              <img
                src={iconPreview}
                alt={`${appName} launcher icon preview`}
                referrerPolicy="no-referrer"
                onError={() => setIconError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-emerald-400">
                <Package className="w-6 h-6" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <select
                value={activeProject.id}
                onChange={(e) => {
                  const found = projects.find((p) => p.id === e.target.value);
                  if (found) onSelectProject(found);
                }}
                aria-label="Choose project to build"
                className="bg-transparent font-display text-xl font-bold text-[#E6EDF3] focus:outline-none cursor-pointer"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#11161D]">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-[#9BA7B4] mt-0.5 truncate">
              {FRAMEWORK_LABELS[activeProject.framework]} · {files.length} files ·{' '}
              {workerStatus?.compilerType === 'docker_worker'
                ? 'Docker Android SDK worker connected'
                : workerStatus?.compilerType === 'github_actions'
                  ? 'GitHub Actions APK compiler connected'
                  : 'No APK compiler connected (validation & bundle export only)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleTriggerBuild('apk')}
            disabled={building}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            {building && outputFormat === 'apk' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Hammer className="w-4 h-4" />
            )}
            {workerStatus?.mode === 'remote_worker' ? 'Build APK' : 'Validate & Export Bundle'}
          </button>
          <button
            type="button"
            onClick={() => void handleTriggerBuild('aab')}
            disabled={building}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#18202B] hover:bg-[#222C3B] disabled:opacity-60 text-[#E6EDF3] border border-[#2A3442] rounded-lg transition-colors whitespace-nowrap"
          >
            {building && outputFormat === 'aab' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Package className="w-4 h-4" />
            )}
            {workerStatus?.mode === 'remote_worker' ? 'Build AAB' : 'Export AAB Bundle'}
          </button>
        </div>
      </div>

      {workerStatus && workerStatus.mode !== 'remote_worker' && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-100">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <p className="font-semibold text-amber-200 mb-1">
              Real APK/AAB compilation needs a connected cloud compiler
            </p>
            <p className="text-amber-100/85">
              This app server does not have Java, Gradle, or the Android SDK installed, so exporting creates a validated project ZIP rather than a compiled `.apk`. To turn on automatic real APK/AAB builds, simply add <code className="font-mono text-amber-200">GITHUB_BUILD_TOKEN</code> in Secrets (scopes: <code className="font-mono text-amber-200">repo</code> and <code className="font-mono text-amber-200">workflow</code>)—DROIDFORGE will create your private <code className="font-mono text-amber-200">droidforge-builds</code> repo automatically.
            </p>
          </div>
        </div>
      )}

      {error && (
        <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3" role="alert">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Build Configuration */}
        <section className="lg:col-span-5 bg-[#11161D] border border-[#212A36] rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-[#212A36] pb-3">
            <h2 className="text-sm font-semibold text-[#E6EDF3]">Build Configuration</h2>
            <div className="flex items-center gap-2">
              {savedMsg && <span className="text-xs text-emerald-400">{savedMsg}</span>}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={savingConfig}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#C9D1D9] hover:text-white bg-[#18202B] rounded-md transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block text-[#9BA7B4] mb-1">Application Name</label>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[#9BA7B4] mb-1">Package ID (applicationId)</label>
              <input
                type="text"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              />
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Version Name</label>
              <input
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              />
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Version Code</label>
              <input
                type="number"
                min={1}
                value={versionCode}
                onChange={(e) => setVersionCode(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono tabular-nums bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              />
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Min SDK (API)</label>
              <select
                value={minSdk}
                onChange={(e) => setMinSdk(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              >
                {[21, 23, 24, 26, 28, 29, 30, 31, 33, 34].map((v) => (
                  <option key={v} value={v}>
                    API {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Target SDK (API)</label>
              <select
                value={targetSdk}
                onChange={(e) => setTargetSdk(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              >
                {[33, 34, 35, 36].map((v) => (
                  <option key={v} value={v}>
                    API {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Build Type</label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0F14] border border-[#2A3442] rounded-lg">
                {(['debug', 'release'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setBuildType(t)}
                    className={`py-1.5 rounded text-xs font-medium capitalize transition-colors ${
                      buildType === t ? 'bg-[#1F2835] text-[#E6EDF3]' : 'text-[#7D8590]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Orientation</label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as ScreenOrientation)}
                className="w-full px-3 py-2 bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
                <option value="unspecified">Auto / Unspecified</option>
              </select>
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Splash Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={splashColor}
                  onChange={(e) => setSplashColor(e.target.value)}
                  className="w-9 h-9 bg-transparent border border-[#2A3442] rounded cursor-pointer"
                />
                <input
                  type="text"
                  value={splashColor}
                  onChange={(e) => setSplashColor(e.target.value)}
                  className="flex-1 px-2.5 py-2 font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">App Icon</label>
              <label className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-2 bg-[#0B0F14] border border-[#2A3442] hover:border-[#3A485B] rounded-lg text-[#C9D1D9] cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                Upload PNG
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => handleIconUpload(e.target.files?.[0])}
                />
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[#9BA7B4] mb-1">Signing Configuration</label>
              <select
                value={signingKeyId}
                onChange={(e) => setSigningKeyId(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              >
                <option value="">Unsigned / Debug Keystore</option>
                {signingKeys.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label} (alias: {k.alias})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Right: Real-time Build Console, Diagnostics & Artifact */}
        <section className="lg:col-span-7 flex flex-col gap-5">
          {/* Pipeline Progress */}
          <div className="bg-[#11161D] border border-[#212A36] rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#E6EDF3]">Build Pipeline</h2>
                <p className="text-xs text-[#9BA7B4] mt-0.5">
                  {snapshot ? snapshot.stage : 'Ready to validate and package your project.'}
                </p>
              </div>
              {snapshot && (
                <span className="text-xs font-mono tabular-nums text-[#9BA7B4]">
                  {formatDuration(snapshot.durationMs)} · {snapshot.progress}%
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
              {PIPELINE_STEPS.map((step, idx) => {
                const done =
                  snapshot &&
                  (isFinished || (activeStageIndex >= 0 && idx < activeStageIndex));
                const active = snapshot && !isFinished && idx === activeStageIndex;
                return (
                  <div
                    key={step.id}
                    className={`py-2 px-2 rounded-md border text-center text-[11px] font-medium ${
                      done && snapshot?.status === 'failed'
                        ? 'border-red-500/30 bg-red-500/10 text-red-300'
                        : done
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : active
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                            : 'border-[#212A36] bg-[#0B0F14] text-[#6E7A89]'
                    }`}
                  >
                    {step.label}
                  </div>
                );
              })}
            </div>

            {/* Artifact Result Banner */}
            {snapshot && isFinished && (
              <div
                className={`p-4 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  snapshot.status === 'failed'
                    ? 'bg-red-500/10 border-red-500/30'
                    : 'bg-emerald-500/10 border-emerald-500/30'
                }`}
              >
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold flex items-center gap-2 ${
                      snapshot.status === 'failed' ? 'text-red-300' : 'text-emerald-300'
                    }`}
                  >
                    {snapshot.status === 'failed' ? (
                      <>
                        <XCircle className="w-4 h-4 shrink-0" />
                        Build Failed
                      </>
                    ) : snapshot.artifactKind === 'build_bundle' ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        Validation Passed · Build-Ready Bundle Generated
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        {snapshot.artifactKind.toUpperCase()} Compiled Successfully
                      </>
                    )}
                  </p>
                  <p className="text-xs text-[#C9D1D9] mt-1">
                    {snapshot.status === 'failed'
                      ? snapshot.errorSummary
                      : snapshot.artifactKind === 'build_bundle'
                        ? `${snapshot.artifactName} (${formatBytes(snapshot.artifactSizeBytes)}) — Contains patched source, Dockerfile, and GitHub Actions workflow. Attach DROIDFORGE_WORKER_URL for direct binary APK/AAB compilation.`
                        : `${snapshot.artifactName} (${formatBytes(snapshot.artifactSizeBytes)})`}
                  </p>
                </div>
                {snapshot.artifactAvailable && (
                  <button
                    type="button"
                    onClick={() => void downloadBuildArtifact(snapshot.jobId, snapshot.artifactName)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    {snapshot.artifactKind === 'build_bundle'
                      ? 'Download Bundle'
                      : `Download ${snapshot.artifactKind.toUpperCase()}`}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Live Console Output */}
          <div className="bg-[#0B0F14] border border-[#212A36] rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 bg-[#11161D] border-b border-[#212A36] flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E6EDF3]">Console Output</span>
              {snapshot && (
                <button
                  type="button"
                  onClick={() => void downloadBuildLog(snapshot.jobId)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#9BA7B4] hover:text-white"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Download log
                </button>
              )}
            </div>
            <div className="p-4 font-mono text-xs leading-relaxed h-[260px] overflow-y-auto flex flex-col gap-1">
              {!snapshot ? (
                <p className="text-[#6E7A89]">
                  Click Build APK or Build AAB to execute project validation, dependency inspection, and packaging.
                </p>
              ) : (
                snapshot.logs.map((line, i) => (
                  <div key={i} className="flex gap-2.5">
                    <span className="text-[#566373] shrink-0 tabular-nums">{line.ts}</span>
                    <span
                      className={
                        line.level === 'error'
                          ? 'text-red-400'
                          : line.level === 'warn'
                            ? 'text-amber-300'
                            : line.level === 'step'
                              ? 'text-emerald-400 font-medium'
                              : 'text-[#C9D1D9]'
                      }
                    >
                      {line.text}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Diagnostics Breakdown */}
          {snapshot && snapshot.diagnostics.length > 0 && (
            <div className="bg-[#11161D] border border-[#212A36] rounded-xl p-5 flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">
                Error & Warning Diagnostics ({snapshot.diagnostics.length})
              </h3>
              <div className="flex flex-col divide-y divide-[#212A36]">
                {snapshot.diagnostics.map((d, i) => (
                  <div key={i} className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5 text-xs">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        d.severity === 'error' ? 'text-red-400' : 'text-amber-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-[#E6EDF3]">
                        {d.message}
                        <span className="ml-2 font-mono text-[#7D8590]">stage: {d.stage}</span>
                      </p>
                      {d.file && (
                        <p className="font-mono text-[#9BA7B4] mt-0.5">
                          {d.file}
                          {d.line ? `:${d.line}` : ''}
                        </p>
                      )}
                      <p className="text-[#9BA7B4] mt-1">Cause: {d.cause}</p>
                      <p className="text-emerald-300 mt-0.5">Fix: {d.suggestion}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
