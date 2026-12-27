import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  FolderArchive,
  GitBranch,
  Layers,
  Loader2,
  Upload,
} from 'lucide-react';
import {
  FRAMEWORK_LABELS,
  analyzeAndroidProject,
  detectLanguageFromPath,
  formatBytes,
} from '../lib/androidAnalyzer.ts';
import { importGithubRepo, parseZipArchive } from '../lib/api.ts';
import { PROJECT_TEMPLATES } from '../lib/projectTemplates.ts';
import type {
  AndroidFramework,
  ProjectAnalysisResult,
  ProjectSourceType,
} from '../types/droidforge.ts';

type CreationTab = 'template' | 'zip' | 'files' | 'github';

interface PreparedImport {
  name: string;
  appName: string;
  packageName: string;
  framework: AndroidFramework;
  sourceType: ProjectSourceType;
  githubRepoUrl?: string;
  files: Array<{ path: string; content: string; language: string; isBinary: boolean }>;
  analysis: ProjectAnalysisResult;
  skippedBinaryCount?: number;
}

interface NewProjectViewProps {
  initialTab?: CreationTab;
  onCreate: (input: {
    name: string;
    appName: string;
    packageName: string;
    framework: AndroidFramework;
    versionName: string;
    versionCode: number;
    minSdk: number;
    targetSdk: number;
    sourceType: ProjectSourceType;
    githubRepoUrl?: string;
    detectedEntry?: string;
    detectedGradleVersion?: string;
    detectedAgpVersion?: string;
    files: Array<{ path: string; content: string; language: string; isBinary: boolean }>;
  }) => Promise<void>;
}

export function NewProjectView({ initialTab = 'template', onCreate }: NewProjectViewProps) {
  const [tab, setTab] = useState<CreationTab>(initialTab);
  const [selectedTemplateId, setSelectedTemplateId] = useState(PROJECT_TEMPLATES[0].id);
  const [projectName, setProjectName] = useState('Droid Starter');
  const [packageName, setPackageName] = useState('com.droidforge.starter');
  const [githubUrl, setGithubUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prepared, setPrepared] = useState<PreparedImport | null>(null);

  const selectedTemplate =
    PROJECT_TEMPLATES.find((t) => t.id === selectedTemplateId) || PROJECT_TEMPLATES[0];

  const handleZipChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setPrepared(null);
    setLoading(true);
    try {
      const result = await parseZipArchive(file);
      const baseName = file.name.replace(/\.zip$/i, '').slice(0, 60) || 'Imported Android App';
      setPrepared({
        name: baseName,
        appName: result.analysis.appName || baseName,
        packageName: result.analysis.packageName,
        framework: result.analysis.framework,
        sourceType: 'zip',
        files: result.files.map((f) => ({
          path: f.path,
          content: f.content,
          language: f.language,
          isBinary: f.isBinary,
        })),
        analysis: result.analysis,
        skippedBinaryCount: result.skippedBinaryCount,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse ZIP archive.');
    } finally {
      setLoading(false);
    }
  };

  const handleIndividualFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setPrepared(null);
    setLoading(true);
    try {
      const files: Array<{ path: string; content: string; language: string; isBinary: boolean }> = [];
      for (const file of Array.from(fileList).slice(0, 80)) {
        if (file.size > 240_000) continue;
        const content = await file.text();
        const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        files.push({
          path: rel.replace(/^\/+/, ''),
          content,
          language: detectLanguageFromPath(rel),
          isBinary: false,
        });
      }
      if (files.length === 0) {
        throw new Error('No readable text source files selected (max 240 KB per file).');
      }
      const analysis = analyzeAndroidProject(files);
      setPrepared({
        name: analysis.appName || 'Uploaded Files Project',
        appName: analysis.appName || 'Uploaded Files Project',
        packageName: analysis.packageName,
        framework: analysis.framework,
        sourceType: 'files',
        files,
        analysis,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read selected files.');
    } finally {
      setLoading(false);
    }
  };

  const handleGithubImport = async () => {
    if (!githubUrl.trim()) {
      setError('Enter a public GitHub repository URL.');
      return;
    }
    setError(null);
    setPrepared(null);
    setLoading(true);
    try {
      const result = await importGithubRepo(githubUrl.trim());
      setPrepared({
        name: result.repoName,
        appName: result.analysis.appName || result.repoName,
        packageName: result.analysis.packageName,
        framework: result.analysis.framework,
        sourceType: 'github',
        githubRepoUrl: result.githubRepoUrl,
        files: result.files.map((f) => ({
          path: f.path,
          content: f.content,
          language: f.language,
          isBinary: f.isBinary,
        })),
        analysis: result.analysis,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'GitHub import failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmCreate = async () => {
    setError(null);
    setCreating(true);
    try {
      if (tab === 'template') {
        if (!projectName.trim()) throw new Error('Enter a project name.');
        if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(packageName.trim())) {
          throw new Error('Package ID must look like com.example.myapp');
        }
        const rawFiles = selectedTemplate.files(projectName.trim(), packageName.trim());
        const mapped = rawFiles.map((f) => ({
          path: f.path,
          content: f.content,
          language: detectLanguageFromPath(f.path),
          isBinary: false,
        }));
        const analysis = analyzeAndroidProject(mapped);
        await onCreate({
          name: projectName.trim(),
          appName: projectName.trim(),
          packageName: packageName.trim(),
          framework: selectedTemplate.framework,
          versionName: analysis.versionName,
          versionCode: analysis.versionCode,
          minSdk: analysis.minSdk,
          targetSdk: analysis.targetSdk,
          sourceType: 'template',
          detectedEntry: analysis.detectedEntry,
          detectedGradleVersion: analysis.detectedGradleVersion,
          detectedAgpVersion: analysis.detectedAgpVersion,
          files: mapped,
        });
      } else if (prepared) {
        await onCreate({
          name: prepared.name,
          appName: prepared.appName,
          packageName: prepared.packageName,
          framework: prepared.framework,
          versionName: prepared.analysis.versionName,
          versionCode: prepared.analysis.versionCode,
          minSdk: prepared.analysis.minSdk,
          targetSdk: prepared.analysis.targetSdk,
          sourceType: prepared.sourceType,
          githubRepoUrl: prepared.githubRepoUrl,
          detectedEntry: prepared.analysis.detectedEntry,
          detectedGradleVersion: prepared.analysis.detectedGradleVersion,
          detectedAgpVersion: prepared.analysis.detectedAgpVersion,
          files: prepared.files,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create project.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto flex flex-col gap-6">
      <div className="pb-5 border-b border-[#212A36]">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#E6EDF3]">
          New Project
        </h1>
        <p className="text-sm text-[#9BA7B4] mt-1">
          Start from a verified starter template, upload an Android Studio ZIP archive, select source files, or import a public GitHub repository.
        </p>
      </div>

      {/* Mode selector */}
      <div className="flex items-center gap-1 p-1 bg-[#11161D] border border-[#212A36] rounded-lg w-fit max-w-full overflow-x-auto">
        {[
          { id: 'template' as const, label: 'Starter Template', icon: Layers },
          { id: 'zip' as const, label: 'Upload ZIP', icon: FolderArchive },
          { id: 'files' as const, label: 'Upload Files', icon: FileCode2 },
          { id: 'github' as const, label: 'Import GitHub', icon: GitBranch },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setError(null);
                setPrepared(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-[#1F2835] text-[#E6EDF3]'
                  : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'template' && (
        <div className="bg-[#11161D] border border-[#212A36] rounded-xl p-6 flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PROJECT_TEMPLATES.map((tpl) => {
              const selected = tpl.id === selectedTemplateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSelectedTemplateId(tpl.id);
                    setPackageName(tpl.defaultPackage);
                  }}
                  className={`text-left p-4 rounded-lg border transition-colors ${
                    selected
                      ? 'bg-[#18212C] border-emerald-500/70'
                      : 'bg-[#0E1319] border-[#212A36] hover:border-[#334155]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#E6EDF3]">{tpl.name}</p>
                  <p className="text-xs text-[#9BA7B4] mt-1 leading-relaxed">{tpl.description}</p>
                  <p className="text-xs font-mono text-[#7D8590] mt-2">
                    {FRAMEWORK_LABELS[tpl.framework]} · {tpl.defaultPackage}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#212A36]">
            <div>
              <label className="block text-xs font-medium text-[#9BA7B4] mb-1.5">
                Application name
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                maxLength={80}
                className="w-full px-3 py-2 text-sm bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3] focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9BA7B4] mb-1.5">
                Package ID (applicationId)
              </label>
              <input
                type="text"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                maxLength={150}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3] focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleConfirmCreate}
              disabled={creating}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Workspace
            </button>
          </div>
        </div>
      )}

      {tab === 'zip' && (
        <div className="bg-[#11161D] border border-[#212A36] rounded-xl p-6 flex flex-col gap-5">
          <label className="flex flex-col items-center justify-center border border-dashed border-[#334155] hover:border-emerald-500/70 bg-[#0E1319] rounded-xl p-10 cursor-pointer transition-colors text-center">
            <Upload className="w-8 h-8 text-emerald-400 mb-3" />
            <span className="text-sm font-medium text-[#E6EDF3]">
              Drop or select an Android project .zip archive
            </span>
            <span className="text-xs text-[#7D8590] mt-1">
              Supports Android Studio (Kotlin/Java), Flutter, React Native, Capacitor & Ionic · Max 50 MB
            </span>
            <input
              type="file"
              accept=".zip,application/zip"
              className="sr-only"
              onChange={(e) => void handleZipChange(e.target.files?.[0])}
            />
          </label>
          {loading && (
            <div className="flex items-center gap-2 text-sm text-[#9BA7B4]">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              Safely extracting archive and detecting framework...
            </div>
          )}
        </div>
      )}

      {tab === 'files' && (
        <div className="bg-[#11161D] border border-[#212A36] rounded-xl p-6 flex flex-col gap-5">
          <label className="flex flex-col items-center justify-center border border-dashed border-[#334155] hover:border-emerald-500/70 bg-[#0E1319] rounded-xl p-10 cursor-pointer transition-colors text-center">
            <FileCode2 className="w-8 h-8 text-emerald-400 mb-3" />
            <span className="text-sm font-medium text-[#E6EDF3]">
              Choose individual source or config files
            </span>
            <span className="text-xs text-[#7D8590] mt-1">
              Select .kt, .java, .xml, .gradle, .kts, .dart, .json, or .yaml files (up to 80 files)
            </span>
            <input
              type="file"
              multiple
              className="sr-only"
              onChange={(e) => void handleIndividualFiles(e.target.files)}
            />
          </label>
          {loading && (
            <div className="flex items-center gap-2 text-sm text-[#9BA7B4]">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              Reading and inspecting selected source files...
            </div>
          )}
        </div>
      )}

      {tab === 'github' && (
        <div className="bg-[#11161D] border border-[#212A36] rounded-xl p-6 flex flex-col gap-4">
          <label className="text-xs font-medium text-[#9BA7B4]">
            Public GitHub repository URL
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/owner/android-app"
              className="flex-1 px-3 py-2 text-sm font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3] placeholder:text-[#6E7A89] focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleGithubImport}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Fetch Repository
            </button>
          </div>
          <p className="text-xs text-[#7D8590]">
            Imports up to 35 prioritized manifest, Gradle, and source files from public GitHub repositories.
          </p>
        </div>
      )}

      {error && (
        <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3" role="alert">
          {error}
        </p>
      )}

      {/* Detected project summary */}
      {prepared && (
        <div className="bg-[#11161D] border border-[#212A36] rounded-xl p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#212A36]">
            <div>
              <p className="text-xs text-emerald-400 font-medium inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Detected {FRAMEWORK_LABELS[prepared.framework]} ({prepared.analysis.confidence}% match)
              </p>
              <h2 className="text-lg font-semibold text-[#E6EDF3] mt-1">{prepared.name}</h2>
            </div>
            <p className="text-xs font-mono text-[#9BA7B4] tabular-nums">
              {prepared.files.length} files · {formatBytes(prepared.files.reduce((s, f) => s + f.content.length, 0))}
              {prepared.skippedBinaryCount ? ` · ${prepared.skippedBinaryCount} binary skipped` : ''}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block text-[#7D8590] mb-1">Project name</label>
              <input
                type="text"
                value={prepared.name}
                onChange={(e) => setPrepared({ ...prepared, name: e.target.value, appName: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-[#0B0F14] border border-[#2A3442] rounded text-[#E6EDF3]"
              />
            </div>
            <div>
              <label className="block text-[#7D8590] mb-1">Package ID</label>
              <input
                type="text"
                value={prepared.packageName}
                onChange={(e) => setPrepared({ ...prepared, packageName: e.target.value })}
                className="w-full px-2.5 py-1.5 font-mono bg-[#0B0F14] border border-[#2A3442] rounded text-[#E6EDF3]"
              />
            </div>
            <div>
              <p className="text-[#7D8590] mb-1">SDK Range</p>
              <p className="py-1.5 font-mono text-[#E6EDF3] tabular-nums">
                min {prepared.analysis.minSdk} / target {prepared.analysis.targetSdk}
              </p>
            </div>
            <div>
              <p className="text-[#7D8590] mb-1">Toolchain</p>
              <p className="py-1.5 font-mono text-[#E6EDF3]">
                Gradle {prepared.analysis.detectedGradleVersion} · AGP {prepared.analysis.detectedAgpVersion}
              </p>
            </div>
          </div>

          {prepared.analysis.diagnostics.length > 0 && (
            <div className="pt-3 border-t border-[#212A36] flex flex-col gap-2">
              <p className="text-xs font-medium text-[#9BA7B4]">
                Initial analysis ({prepared.analysis.diagnostics.length} findings)
              </p>
              {prepared.analysis.diagnostics.slice(0, 4).map((d, i) => (
                <div key={i} className="flex items-start gap-2 text-xs text-[#C9D1D9]">
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      d.severity === 'error' ? 'text-red-400' : 'text-amber-400'
                    }`}
                  />
                  <span>
                    {d.message}
                    {d.file ? <span className="text-[#7D8590] font-mono"> ({d.file})</span> : null}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleConfirmCreate}
              disabled={creating}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              Import into Workspace
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
