import { auth } from './firebase.ts';
import type {
  AndroidFramework,
  BuildType,
  LiveBuildSnapshot,
  OutputFormat,
  ProjectAnalysisResult,
  ScreenOrientation,
  WorkerEnvironmentStatus,
} from '../types/droidforge.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to perform this action.');
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function fetchWorkerStatus(): Promise<WorkerEnvironmentStatus> {
  const res = await fetch('/api/worker/status');
  if (!res.ok) throw new Error('Failed to check build worker availability.');
  return (await res.json()) as WorkerEnvironmentStatus;
}

export async function parseZipArchive(file: File): Promise<{
  files: Array<{ path: string; language: string; content: string; sizeBytes: number; isBinary: boolean }>;
  totalSizeBytes: number;
  skippedBinaryCount: number;
  analysis: ProjectAnalysisResult;
}> {
  const headers = await getAuthHeaders();
  const form = new FormData();
  form.append('archive', file);
  const res = await fetch('/api/projects/parse-zip', {
    method: 'POST',
    headers,
    body: form,
  });
  const data = (await res.json()) as { error?: string } & {
    files: Array<{ path: string; language: string; content: string; sizeBytes: number; isBinary: boolean }>;
    totalSizeBytes: number;
    skippedBinaryCount: number;
    analysis: ProjectAnalysisResult;
  };
  if (!res.ok) throw new Error(data.error || 'Could not extract ZIP archive.');
  return data;
}

export async function importGithubRepo(url: string): Promise<{
  repoName: string;
  githubRepoUrl: string;
  files: Array<{ path: string; language: string; content: string; sizeBytes: number; isBinary: boolean }>;
  totalSizeBytes: number;
  analysis: ProjectAnalysisResult;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/projects/import-github', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = (await res.json()) as { error?: string } & {
    repoName: string;
    githubRepoUrl: string;
    files: Array<{ path: string; language: string; content: string; sizeBytes: number; isBinary: boolean }>;
    totalSizeBytes: number;
    analysis: ProjectAnalysisResult;
  };
  if (!res.ok) throw new Error(data.error || 'Failed to import GitHub repository.');
  return data;
}

export async function analyzeProjectFiles(
  files: Array<{ path: string; content: string; isBinary?: boolean }>,
): Promise<ProjectAnalysisResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/projects/analyze', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  const data = (await res.json()) as { error?: string } & ProjectAnalysisResult;
  if (!res.ok) throw new Error(data.error || 'Failed to analyze project.');
  return data;
}

export async function startBuildJob(payload: {
  projectId: string;
  projectName: string;
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  orientation: ScreenOrientation;
  buildType: BuildType;
  outputFormat: OutputFormat;
  splashColor: string;
  framework: AndroidFramework;
  signingKeyLabel?: string;
  files: Array<{ path: string; content: string; isBinary?: boolean }>;
}): Promise<{ jobId: string; status: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/builds/start', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { error?: string; jobId: string; status: string };
  if (!res.ok) throw new Error(data.error || 'Could not start build job.');
  return data;
}

export async function pollBuildJob(jobId: string): Promise<LiveBuildSnapshot> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/builds/${encodeURIComponent(jobId)}`, { headers });
  const data = (await res.json()) as { error?: string } & LiveBuildSnapshot;
  if (!res.ok) throw new Error(data.error || 'Build job unavailable.');
  return data;
}

export async function downloadBuildArtifact(jobId: string, filename: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/builds/${encodeURIComponent(jobId)}/artifact`, { headers });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Artifact is no longer available.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadBuildLog(jobId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/builds/${encodeURIComponent(jobId)}/log`, { headers });
  if (!res.ok) throw new Error('Build log not available.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${jobId}.log`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function generateSigningFingerprint(payload: {
  alias: string;
  algorithm: 'RSA' | 'EC';
  keySize: 256 | 384 | 2048 | 3072 | 4096;
  validityYears: number;
  subjectCN: string;
  subjectO?: string;
  subjectC?: string;
}): Promise<{ fingerprintSha256: string; keytoolCommand: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/signing/generate-fingerprint', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { error?: string; fingerprintSha256: string; keytoolCommand: string };
  if (!res.ok) throw new Error(data.error || 'Could not generate signing specification.');
  return data;
}
