import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { detectLanguageFromPath, pathToFileId } from './androidAnalyzer.ts';
import type {
  AndroidFramework,
  AndroidProject,
  BuildJob,
  BuildStatus,
  ProjectFile,
  ProjectSourceType,
  SigningKeyMetadata,
  UserProfile,
} from '../types/droidforge.ts';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = 'users';
  const ref = doc(db, path, user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: (user.displayName || user.email?.split('@')[0] || 'Developer').slice(0, 100),
      photoURL: user.photoURL ? user.photoURL.slice(0, 500) : '',
      plan: 'free',
      buildsUsed: 0,
      storageBytesUsed: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${user.uid}`);
  }
}

export async function listProjects(ownerId: string): Promise<AndroidProject[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as AndroidProject);
    return items.sort((a, b) => {
      const at = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
      const bt = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
      return bt - at;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProjectWithFiles(input: {
  ownerId: string;
  name: string;
  framework: AndroidFramework;
  packageName: string;
  appName: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  sourceType: ProjectSourceType;
  githubRepoUrl?: string;
  detectedEntry?: string;
  detectedGradleVersion?: string;
  detectedAgpVersion?: string;
  files: Array<{ path: string; content: string; isBinary?: boolean; language?: string }>;
  currentStorageBytes: number;
}): Promise<{ project: AndroidProject; files: ProjectFile[] }> {
  const projectId = generateId('prj');
  const clampedName = input.name.trim().slice(0, 80) || 'Android App';
  const clampedAppName = input.appName.trim().slice(0, 80) || clampedName;
  const clampedPkg = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(input.packageName)
    ? input.packageName
    : 'com.droidforge.app';

  const safeFiles = input.files.slice(0, 120).filter((f) => f.content.length <= 240_000);
  const totalSizeBytes = safeFiles.reduce((acc, f) => acc + new Blob([f.content]).size, 0);

  const projectData: Record<string, unknown> = {
    id: projectId,
    ownerId: input.ownerId,
    name: clampedName,
    framework: input.framework,
    packageName: clampedPkg,
    appName: clampedAppName,
    versionName: (input.versionName || '1.0.0').slice(0, 32),
    versionCode: Math.max(1, Math.min(2147483647, Math.floor(input.versionCode || 1))),
    minSdk: Math.max(21, Math.min(36, Math.floor(input.minSdk || 24))),
    targetSdk: Math.max(21, Math.min(36, Math.floor(input.targetSdk || 35))),
    orientation: 'portrait',
    buildType: 'debug',
    outputFormat: 'apk',
    splashColor: '#0B0F14',
    sourceType: input.sourceType,
    fileCount: safeFiles.length,
    totalSizeBytes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.githubRepoUrl) projectData.githubRepoUrl = input.githubRepoUrl.slice(0, 300);
  if (input.detectedEntry) projectData.detectedEntry = input.detectedEntry.slice(0, 200);
  if (input.detectedGradleVersion) projectData.detectedGradleVersion = input.detectedGradleVersion.slice(0, 40);
  if (input.detectedAgpVersion) projectData.detectedAgpVersion = input.detectedAgpVersion.slice(0, 40);

  // Ensure minSdk <= targetSdk
  if ((projectData.minSdk as number) > (projectData.targetSdk as number)) {
    projectData.minSdk = 24;
    projectData.targetSdk = 35;
  }

  try {
    await setDoc(doc(db, 'projects', projectId), projectData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}`);
  }

  // Write files in batches (<= 40 docs per batch to stay well under limits)
  const storedFiles: ProjectFile[] = [];
  for (let i = 0; i < safeFiles.length; i += 40) {
    const chunk = safeFiles.slice(i, i + 40);
    const batch = writeBatch(db);
    for (const f of chunk) {
      const fileId = pathToFileId(f.path);
      const sizeBytes = Math.min(250_000, new Blob([f.content]).size);
      const record: ProjectFile = {
        id: fileId,
        ownerId: input.ownerId,
        projectId,
        path: f.path.slice(0, 300),
        language: (f.language || detectLanguageFromPath(f.path)).slice(0, 32),
        content: f.content,
        sizeBytes,
        isBinary: Boolean(f.isBinary),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'projects', projectId, 'files', fileId), record);
      storedFiles.push(record);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/files`);
    }
  }

  try {
    await updateDoc(doc(db, 'users', input.ownerId), {
      storageBytesUsed: input.currentStorageBytes + totalSizeBytes,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal quota counter sync
  }

  return { project: projectData as unknown as AndroidProject, files: storedFiles };
}

export async function updateProjectConfig(
  projectId: string,
  updates: Partial<
    Pick<
      AndroidProject,
      | 'name'
      | 'framework'
      | 'packageName'
      | 'appName'
      | 'versionName'
      | 'versionCode'
      | 'minSdk'
      | 'targetSdk'
      | 'orientation'
      | 'buildType'
      | 'outputFormat'
      | 'splashColor'
      | 'fileCount'
      | 'totalSizeBytes'
      | 'signingKeyId'
    >
  >,
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProject(ownerId: string, projectId: string): Promise<void> {
  const filesPath = `projects/${projectId}/files`;
  try {
    const filesSnap = await getDocs(
      query(collection(db, 'projects', projectId, 'files'), where('ownerId', '==', ownerId), limit(200)),
    );
    const batch = writeBatch(db);
    filesSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'projects', projectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, filesPath);
  }
}

export async function listProjectFiles(ownerId: string, projectId: string): Promise<ProjectFile[]> {
  const path = `projects/${projectId}/files`;
  try {
    const q = query(collection(db, 'projects', projectId, 'files'), where('ownerId', '==', ownerId), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProjectFile).sort((a, b) => a.path.localeCompare(b.path));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProjectFile(input: {
  ownerId: string;
  projectId: string;
  path: string;
  content: string;
  isBinary?: boolean;
}): Promise<ProjectFile> {
  const fileId = pathToFileId(input.path);
  const sizeBytes = Math.min(250_000, new Blob([input.content]).size);
  const record: ProjectFile = {
    id: fileId,
    ownerId: input.ownerId,
    projectId: input.projectId,
    path: input.path.slice(0, 300),
    language: detectLanguageFromPath(input.path).slice(0, 32),
    content: input.content,
    sizeBytes,
    isBinary: Boolean(input.isBinary),
    updatedAt: serverTimestamp(),
  };
  const docPath = `projects/${input.projectId}/files/${fileId}`;
  try {
    const ref = doc(db, 'projects', input.projectId, 'files', fileId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        path: record.path,
        language: record.language,
        content: record.content,
        sizeBytes: record.sizeBytes,
        isBinary: record.isBinary,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, record);
    }
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteProjectFile(projectId: string, fileId: string): Promise<void> {
  const docPath = `projects/${projectId}/files/${fileId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'files', fileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function listBuilds(ownerId: string): Promise<BuildJob[]> {
  const path = 'builds';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BuildJob)
      .sort((a, b) => {
        const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        return bt - at;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBuildRecord(input: {
  id: string;
  ownerId: string;
  project: AndroidProject;
  signingKeyLabel?: string;
}): Promise<void> {
  const record: Record<string, unknown> = {
    id: input.id,
    ownerId: input.ownerId,
    projectId: input.project.id,
    projectName: input.project.name.slice(0, 80),
    packageName: input.project.packageName,
    versionName: input.project.versionName.slice(0, 32),
    versionCode: input.project.versionCode,
    framework: input.project.framework,
    outputFormat: input.project.outputFormat,
    buildType: input.project.buildType,
    status: 'queued' as BuildStatus,
    stage: 'Queued for worker',
    durationMs: 0,
    artifactSizeBytes: 0,
    artifactName: '',
    artifactKind: 'none',
    artifactAvailable: false,
    workerMode: 'validation_only',
    errorCount: 0,
    warningCount: 0,
    logPreview: `[queued] Build job ${input.id} created.`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.signingKeyLabel) {
    record.signingKeyLabel = input.signingKeyLabel.slice(0, 100);
  }
  try {
    await setDoc(doc(db, 'builds', input.id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `builds/${input.id}`);
  }
}

export async function updateBuildRecord(
  buildId: string,
  updates: Partial<
    Pick<
      BuildJob,
      | 'status'
      | 'stage'
      | 'durationMs'
      | 'artifactSizeBytes'
      | 'artifactName'
      | 'artifactKind'
      | 'artifactAvailable'
      | 'workerMode'
      | 'errorSummary'
      | 'errorCount'
      | 'warningCount'
      | 'logPreview'
    >
  >,
): Promise<void> {
  const safeUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      safeUpdates[key] = value;
    }
  }
  if (typeof safeUpdates.logPreview === 'string') {
    safeUpdates.logPreview = safeUpdates.logPreview.slice(0, 19500);
  }
  if (typeof safeUpdates.errorSummary === 'string') {
    safeUpdates.errorSummary = safeUpdates.errorSummary.slice(0, 490);
  }
  try {
    await updateDoc(doc(db, 'builds', buildId), safeUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `builds/${buildId}`);
  }
}

export async function incrementUserBuilds(uid: string, currentBuilds: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      buildsUsed: currentBuilds + 1,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

export async function deleteBuildRecord(buildId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'builds', buildId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `builds/${buildId}`);
  }
}

export async function listSigningKeys(ownerId: string): Promise<SigningKeyMetadata[]> {
  const path = 'signingKeys';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SigningKeyMetadata);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSigningKeyMetadata(input: {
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
}): Promise<SigningKeyMetadata> {
  const id = generateId('key');
  const record: Record<string, unknown> = {
    id,
    ownerId: input.ownerId,
    label: input.label.trim().slice(0, 80),
    alias: input.alias.trim().slice(0, 64),
    algorithm: input.algorithm,
    keySize: input.keySize,
    validityYears: Math.max(1, Math.min(50, input.validityYears)),
    subjectCN: input.subjectCN.trim().slice(0, 120),
    fingerprintSha256: input.fingerprintSha256.slice(0, 96),
    origin: input.origin,
    hasKeystoreFile: input.hasKeystoreFile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.subjectO?.trim()) record.subjectO = input.subjectO.trim().slice(0, 120);
  if (input.subjectC?.trim()) record.subjectC = input.subjectC.trim().slice(0, 2).toUpperCase();

  try {
    await setDoc(doc(db, 'signingKeys', id), record);
    return record as unknown as SigningKeyMetadata;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `signingKeys/${id}`);
  }
}

export async function deleteSigningKey(keyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'signingKeys', keyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `signingKeys/${keyId}`);
  }
}
