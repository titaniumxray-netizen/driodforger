export type AndroidFramework =
  | 'kotlin'
  | 'java'
  | 'flutter'
  | 'react-native'
  | 'capacitor'
  | 'ionic'
  | 'gradle';

export type ScreenOrientation = 'unspecified' | 'portrait' | 'landscape';
export type BuildType = 'debug' | 'release';
export type OutputFormat = 'apk' | 'aab';
export type ProjectSourceType = 'template' | 'zip' | 'github' | 'files';

export type BuildStatus =
  | 'queued'
  | 'preparing'
  | 'installing'
  | 'compiling'
  | 'packaging'
  | 'signing'
  | 'completed'
  | 'validation_ready'
  | 'failed';

export type ArtifactKind = 'apk' | 'aab' | 'build_bundle' | 'none';
export type WorkerMode = 'remote_worker' | 'validation_only';

export type NavSection =
  | 'dashboard'
  | 'projects'
  | 'new-project'
  | 'editor'
  | 'build'
  | 'history'
  | 'signing'
  | 'settings';

export interface PlanLimits {
  id: 'free' | 'pro';
  label: string;
  monthlyPrice: string;
  maxBuilds: number;
  maxUploadBytes: number;
  maxStorageBytes: number;
  queuePriority: string;
  retentionDays: number;
}

export const PLAN_LIMITS: Record<'free' | 'pro', PlanLimits> = {
  free: {
    id: 'free',
    label: 'Starter',
    monthlyPrice: '$0',
    maxBuilds: 25,
    maxUploadBytes: 50 * 1024 * 1024,
    maxStorageBytes: 250 * 1024 * 1024,
    queuePriority: 'Standard queue',
    retentionDays: 14,
  },
  pro: {
    id: 'pro',
    label: 'Pro Builder',
    monthlyPrice: '$19',
    maxBuilds: 500,
    maxUploadBytes: 250 * 1024 * 1024,
    maxStorageBytes: 5 * 1024 * 1024 * 1024,
    queuePriority: 'Dedicated priority worker',
    retentionDays: 180,
  },
};

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  plan: 'free' | 'pro';
  buildsUsed: number;
  storageBytesUsed: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AndroidProject {
  id: string;
  ownerId: string;
  name: string;
  framework: AndroidFramework;
  packageName: string;
  appName: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  orientation: ScreenOrientation;
  buildType: BuildType;
  outputFormat: OutputFormat;
  splashColor: string;
  sourceType: ProjectSourceType;
  githubRepoUrl?: string;
  fileCount: number;
  totalSizeBytes: number;
  detectedEntry?: string;
  detectedGradleVersion?: string;
  detectedAgpVersion?: string;
  signingKeyId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectFile {
  id: string;
  ownerId: string;
  projectId: string;
  path: string;
  language: string;
  content: string;
  sizeBytes: number;
  isBinary: boolean;
  updatedAt?: unknown;
}

export interface BuildJob {
  id: string;
  ownerId: string;
  projectId: string;
  projectName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  framework: AndroidFramework;
  outputFormat: OutputFormat;
  buildType: BuildType;
  status: BuildStatus;
  stage: string;
  durationMs: number;
  artifactSizeBytes: number;
  artifactName: string;
  artifactKind: ArtifactKind;
  artifactAvailable: boolean;
  workerMode: WorkerMode;
  errorSummary?: string;
  errorCount: number;
  warningCount: number;
  logPreview: string;
  signingKeyLabel?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SigningKeyMetadata {
  id: string;
  ownerId: string;
  label: string;
  alias: string;
  algorithm: 'RSA' | 'EC';
  keySize: 256 | 384 | 2048 | 3072 | 4096;
  validityYears: number;
  subjectCN: string;
  subjectO?: string;
  subjectC?: string;
  fingerprintSha256: string;
  origin: 'generated_spec' | 'uploaded_metadata';
  hasKeystoreFile: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BuildDiagnostic {
  severity: 'error' | 'warning' | 'info';
  stage: string;
  file?: string;
  line?: number;
  message: string;
  cause: string;
  suggestion: string;
}

export interface ProjectAnalysisResult {
  framework: AndroidFramework;
  confidence: number;
  packageName: string;
  appName: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  detectedEntry: string;
  detectedGradleVersion: string;
  detectedAgpVersion: string;
  dependencies: string[];
  diagnostics: BuildDiagnostic[];
}

export interface WorkerEnvironmentStatus {
  mode: WorkerMode;
  compilerType: 'docker_worker' | 'github_actions' | 'none';
  remoteWorkerConfigured: boolean;
  remoteWorkerReachable: boolean;
  githubCompilerConfigured: boolean;
  localTools: {
    java: boolean;
    gradle: boolean;
    androidSdk: boolean;
    keytool: boolean;
  };
  message: string;
}

export interface LiveBuildSnapshot {
  jobId: string;
  status: BuildStatus;
  stage: string;
  progress: number;
  workerMode: WorkerMode;
  startedAt: string;
  finishedAt?: string;
  durationMs: number;
  logs: Array<{ ts: string; level: 'info' | 'warn' | 'error' | 'step'; text: string }>;
  diagnostics: BuildDiagnostic[];
  artifactAvailable: boolean;
  artifactName: string;
  artifactKind: ArtifactKind;
  artifactSizeBytes: number;
  errorSummary?: string;
}
