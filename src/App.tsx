import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { Loader2, Menu } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase.ts';
import { fetchWorkerStatus } from './lib/api.ts';
import {
  createBuildRecord,
  createProjectWithFiles,
  createSigningKeyMetadata,
  deleteBuildRecord,
  deleteProject,
  deleteProjectFile,
  deleteSigningKey,
  ensureUserProfile,
  incrementUserBuilds,
  listBuilds,
  listProjectFiles,
  listProjects,
  listSigningKeys,
  saveProjectFile,
  updateBuildRecord,
  updateProjectConfig,
} from './lib/firestoreRepo.ts';
import { AuthGate } from './components/AuthGate.tsx';
import { BuildHistoryView } from './components/BuildHistoryView.tsx';
import { BuildWorkspaceView } from './components/BuildWorkspaceView.tsx';
import { CodeEditorView } from './components/CodeEditorView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { NewProjectView } from './components/NewProjectView.tsx';
import { ProjectsView } from './components/ProjectsView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { SigningKeysView } from './components/SigningKeysView.tsx';
import type {
  AndroidFramework,
  AndroidProject,
  BuildJob,
  LiveBuildSnapshot,
  NavSection,
  ProjectFile,
  ProjectSourceType,
  SigningKeyMetadata,
  UserProfile,
  WorkerEnvironmentStatus,
} from './types/droidforge.ts';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [section, setSection] = useState<NavSection>('dashboard');
  const [newProjectInitialTab, setNewProjectInitialTab] = useState<'template' | 'zip' | 'files' | 'github'>('template');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [projects, setProjects] = useState<AndroidProject[]>([]);
  const [activeProject, setActiveProject] = useState<AndroidProject | null>(null);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [builds, setBuilds] = useState<BuildJob[]>([]);
  const [signingKeys, setSigningKeys] = useState<SigningKeyMetadata[]>([]);
  const [workerStatus, setWorkerStatus] = useState<WorkerEnvironmentStatus | null>(null);

  // Fetch non-sensitive worker capabilities once
  useEffect(() => {
    void fetchWorkerStatus()
      .then(setWorkerStatus)
      .catch(() => setWorkerStatus(null));
  }, []);

  // Auth listener & initial Firestore data load
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setProjects([]);
        setActiveProject(null);
        setFiles([]);
        setBuilds([]);
        setSigningKeys([]);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile(fbUser);
        setUserProfile(profile);
        const [projList, buildList, keyList] = await Promise.all([
          listProjects(fbUser.uid),
          listBuilds(fbUser.uid),
          listSigningKeys(fbUser.uid),
        ]);
        setProjects(projList);
        setBuilds(buildList);
        setSigningKeys(keyList);
        if (projList.length > 0) {
          setActiveProject(projList[0]);
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load your workspace.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Load files when active project changes
  useEffect(() => {
    if (!userProfile || !activeProject) {
      setFiles([]);
      return;
    }
    let cancelled = false;
    setLoadingFiles(true);
    void listProjectFiles(userProfile.uid, activeProject.id)
      .then((loaded) => {
        if (!cancelled) setFiles(loaded);
      })
      .catch(() => {
        if (!cancelled) setFiles([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingFiles(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userProfile?.uid, activeProject?.id]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleCreateProject = async (input: {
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
  }) => {
    if (!userProfile) return;
    const currentStorageBytes = projects.reduce((sum, p) => sum + (p.totalSizeBytes || 0), 0);
    const { project, files: createdFiles } = await createProjectWithFiles({
      ownerId: userProfile.uid,
      ...input,
      currentStorageBytes,
    });
    setProjects((prev) => [project, ...prev]);
    setActiveProject(project);
    setFiles(createdFiles);
    setSection('editor');
  };

  const handleDeleteProject = async (project: AndroidProject) => {
    if (!userProfile) return;
    await deleteProject(userProfile.uid, project.id);
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== project.id);
      if (activeProject?.id === project.id) {
        setActiveProject(next[0] || null);
      }
      return next;
    });
  };

  const handleSaveFile = async (path: string, content: string) => {
    if (!userProfile || !activeProject) return;
    const saved = await saveProjectFile({
      ownerId: userProfile.uid,
      projectId: activeProject.id,
      path,
      content,
    });
    setFiles((prev) => {
      const exists = prev.some((f) => f.id === saved.id);
      const next = exists ? prev.map((f) => (f.id === saved.id ? saved : f)) : [...prev, saved];
      return next.sort((a, b) => a.path.localeCompare(b.path));
    });
  };

  const handleCreateFile = async (path: string) => {
    await handleSaveFile(path, '');
    if (activeProject) {
      await updateProjectConfig(activeProject.id, { fileCount: files.length + 1 });
      setProjects((prev) =>
        prev.map((p) => (p.id === activeProject.id ? { ...p, fileCount: files.length + 1 } : p)),
      );
    }
  };

  const handleDeleteFile = async (file: ProjectFile) => {
    if (!activeProject) return;
    await deleteProjectFile(activeProject.id, file.id);
    setFiles((prev) => prev.filter((f) => f.id !== file.id));
  };

  const handleSaveProjectConfig = async (
    projectId: string,
    updates: Partial<AndroidProject>,
  ) => {
    await updateProjectConfig(projectId, updates);
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, ...updates } : p)),
    );
    if (activeProject?.id === projectId) {
      setActiveProject({ ...activeProject, ...updates });
    }
  };

  const handleBuildStarted = async (
    jobId: string,
    project: AndroidProject,
    signingKeyLabel?: string,
  ) => {
    if (!userProfile) return;
    await createBuildRecord({
      id: jobId,
      ownerId: userProfile.uid,
      project,
      signingKeyLabel,
    });
    await incrementUserBuilds(userProfile.uid, userProfile.buildsUsed);
    setUserProfile({ ...userProfile, buildsUsed: userProfile.buildsUsed + 1 });
    const refreshed = await listBuilds(userProfile.uid);
    setBuilds(refreshed);
  };

  const handleBuildFinished = useCallback(
    async (snapshot: LiveBuildSnapshot) => {
      const logPreview = snapshot.logs
        .map((l) => `[${l.ts}] [${l.level.toUpperCase()}] ${l.text}`)
        .join('\n')
        .slice(-19000);
      await updateBuildRecord(snapshot.jobId, {
        status: snapshot.status,
        stage: snapshot.stage,
        durationMs: snapshot.durationMs,
        artifactSizeBytes: snapshot.artifactSizeBytes,
        artifactName: snapshot.artifactName,
        artifactKind: snapshot.artifactKind,
        artifactAvailable: snapshot.artifactAvailable,
        workerMode: snapshot.workerMode,
        errorSummary: snapshot.errorSummary,
        errorCount: snapshot.diagnostics.filter((d) => d.severity === 'error').length,
        warningCount: snapshot.diagnostics.filter((d) => d.severity === 'warning').length,
        logPreview,
      });
      if (userProfile) {
        const refreshed = await listBuilds(userProfile.uid);
        setBuilds(refreshed);
      }
    },
    [userProfile],
  );

  const handleCreateSigningKey = async (input: {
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
  }) => {
    if (!userProfile) return;
    const created = await createSigningKeyMetadata({ ownerId: userProfile.uid, ...input });
    setSigningKeys((prev) => [created, ...prev]);
  };

  const handleDeleteSigningKey = async (keyId: string) => {
    await deleteSigningKey(keyId);
    setSigningKeys((prev) => prev.filter((k) => k.id !== keyId));
  };

  const handleDeleteBuild = async (buildId: string) => {
    await deleteBuildRecord(buildId);
    setBuilds((prev) => prev.filter((b) => b.id !== buildId));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0F14] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!userProfile) {
    return <AuthGate onSignIn={handleSignIn} error={authError} />;
  }

  const totalStorage = projects.reduce((sum, p) => sum + (p.totalSizeBytes || 0), 0);

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#E6EDF3] flex">
      <Sidebar
        active={section}
        onSelect={(next) => {
          if (next === 'new-project') setNewProjectInitialTab('template');
          setSection(next);
        }}
        user={userProfile}
        onSignOut={() => void handleSignOut()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact mobile top bar (hidden on lg+) */}
        <header className="lg:hidden h-14 px-4 border-b border-[#212A36] bg-[#0E1319] flex items-center justify-between gap-4 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 text-[#C9D1D9] hover:text-white rounded-md"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-sm font-bold tracking-tight text-[#E6EDF3]">
            DROIDFORGE
          </span>
          <div className="w-9" />
        </header>

        <main className="flex-1 p-5 sm:p-7 lg:p-8 overflow-y-auto">
          {section === 'dashboard' && (
            <DashboardView
              user={userProfile}
              projects={projects}
              builds={builds}
              workerStatus={workerStatus}
              onNavigate={(next) => {
                if (next === 'new-project') setNewProjectInitialTab('template');
                setSection(next);
              }}
              onOpenProject={(proj, target) => {
                setActiveProject(proj);
                setSection(target);
              }}
              onStartUploadFlow={() => {
                setNewProjectInitialTab('zip');
                setSection('new-project');
              }}
            />
          )}

          {section === 'projects' && (
            <ProjectsView
              projects={projects}
              onNewProject={() => {
                setNewProjectInitialTab('template');
                setSection('new-project');
              }}
              onOpenProject={(proj, target) => {
                setActiveProject(proj);
                setSection(target);
              }}
              onDeleteProject={handleDeleteProject}
            />
          )}

          {section === 'new-project' && (
            <NewProjectView
              key={newProjectInitialTab}
              initialTab={newProjectInitialTab}
              onCreate={handleCreateProject}
            />
          )}

          {section === 'editor' && (
            <CodeEditorView
              projects={projects}
              activeProject={activeProject}
              files={files}
              loadingFiles={loadingFiles}
              onSelectProject={setActiveProject}
              onSaveFile={handleSaveFile}
              onCreateFile={handleCreateFile}
              onDeleteFile={handleDeleteFile}
              onGoToBuild={() => setSection('build')}
            />
          )}

          {section === 'build' && (
            <BuildWorkspaceView
              projects={projects}
              activeProject={activeProject}
              files={files}
              signingKeys={signingKeys}
              workerStatus={workerStatus}
              onSelectProject={setActiveProject}
              onSaveConfig={handleSaveProjectConfig}
              onBuildStarted={handleBuildStarted}
              onBuildFinished={handleBuildFinished}
            />
          )}

          {section === 'history' && (
            <BuildHistoryView
              builds={builds}
              onRebuild={(build) => {
                const proj = projects.find((p) => p.id === build.projectId);
                if (proj) {
                  setActiveProject(proj);
                  setSection('build');
                }
              }}
              onDelete={handleDeleteBuild}
            />
          )}

          {section === 'signing' && (
            <SigningKeysView
              keys={signingKeys}
              onCreateKey={handleCreateSigningKey}
              onDeleteKey={handleDeleteSigningKey}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              user={userProfile}
              projectStorageBytes={totalStorage}
              buildCount={builds.length}
              workerStatus={workerStatus}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
