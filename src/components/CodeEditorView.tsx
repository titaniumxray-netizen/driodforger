import { useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  FilePlus2,
  FolderOpen,
  Hammer,
  Loader2,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  FRAMEWORK_LABELS,
  analyzeAndroidProject,
  detectLanguageFromPath,
  formatBytes,
} from '../lib/androidAnalyzer.ts';
import type { AndroidProject, ProjectFile } from '../types/droidforge.ts';

interface CodeEditorViewProps {
  projects: AndroidProject[];
  activeProject: AndroidProject | null;
  files: ProjectFile[];
  loadingFiles: boolean;
  onSelectProject: (project: AndroidProject) => void;
  onSaveFile: (path: string, content: string) => Promise<void>;
  onCreateFile: (path: string) => Promise<void>;
  onDeleteFile: (file: ProjectFile) => Promise<void>;
  onGoToBuild: () => void;
}

export function CodeEditorView({
  projects,
  activeProject,
  files,
  loadingFiles,
  onSelectProject,
  onSaveFile,
  onCreateFile,
  onDeleteFile,
  onGoToBuild,
}: CodeEditorViewProps) {
  const [sidebarMode, setSidebarMode] = useState<'files' | 'search'>('files');
  const [openPaths, setOpenPaths] = useState<string[]>([]);
  const [activePath, setActivePath] = useState<string>('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [panelTab, setPanelTab] = useState<'problems' | 'info'>('problems');
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  // Sync open tabs when project files change
  useEffect(() => {
    setDrafts({});
    if (files.length === 0) {
      setOpenPaths([]);
      setActivePath('');
      return;
    }
    const preferred =
      files.find((f) => f.path.toLowerCase().includes('mainactivity')) ||
      files.find((f) => f.path.toLowerCase().endsWith('main.dart')) ||
      files.find((f) => f.path.toLowerCase().endsWith('androidmanifest.xml')) ||
      files[0];
    setOpenPaths([preferred.path]);
    setActivePath(preferred.path);
  }, [activeProject?.id, files.length > 0 ? files[0].projectId : '']);

  const fileMap = useMemo(() => {
    const map = new Map<string, ProjectFile>();
    files.forEach((f) => map.set(f.path, f));
    return map;
  }, [files]);

  const activeFile = activePath ? fileMap.get(activePath) : undefined;
  const activeContent = activePath
    ? drafts[activePath] !== undefined
      ? drafts[activePath]
      : activeFile?.content ?? ''
    : '';
  const isDirty = Boolean(
    activeFile && drafts[activeFile.path] !== undefined && drafts[activeFile.path] !== activeFile.content,
  );

  // Real-time static diagnostics computed on merged drafts + saved files
  const mergedFiles = useMemo(
    () =>
      files.map((f) => ({
        path: f.path,
        content: drafts[f.path] !== undefined ? drafts[f.path] : f.content,
        isBinary: f.isBinary,
      })),
    [files, drafts],
  );
  const analysis = useMemo(() => analyzeAndroidProject(mergedFiles), [mergedFiles]);

  // Cross-file search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: Array<{ path: string; line: number; preview: string }> = [];
    for (const f of mergedFiles) {
      if (f.isBinary) continue;
      const lines = f.content.split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        if (lines[i].toLowerCase().includes(q)) {
          hits.push({ path: f.path, line: i + 1, preview: lines[i].trim().slice(0, 120) });
          if (hits.length >= 60) return hits;
        }
      }
    }
    return hits;
  }, [mergedFiles, searchQuery]);

  const openFileTab = (filePath: string, line?: number) => {
    if (!openPaths.includes(filePath)) {
      setOpenPaths((prev) => [...prev, filePath]);
    }
    setActivePath(filePath);
    if (line && editorRef.current) {
      setTimeout(() => {
        editorRef.current?.revealLineInCenter(line);
        editorRef.current?.setPosition({ lineNumber: line, column: 1 });
        editorRef.current?.focus();
      }, 60);
    }
  };

  const closeTab = (filePath: string) => {
    const next = openPaths.filter((p) => p !== filePath);
    setOpenPaths(next);
    if (activePath === filePath) {
      setActivePath(next[next.length - 1] || '');
    }
  };

  const handleSave = async () => {
    if (!activeFile) return;
    setSaving(true);
    setSaveFeedback(null);
    try {
      const contentToSave = drafts[activeFile.path] !== undefined ? drafts[activeFile.path] : activeFile.content;
      await onSaveFile(activeFile.path, contentToSave);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[activeFile.path];
        return next;
      });
      setSaveFeedback('Saved');
      setTimeout(() => setSaveFeedback(null), 1800);
    } finally {
      setSaving(false);
    }
  };

  const handleFormat = () => {
    void editorRef.current?.getAction('editor.action.formatDocument')?.run();
  };

  const handleAddFile = async () => {
    const clean = newFilePath.trim().replace(/^\/+/, '');
    if (!clean || clean.includes('..')) return;
    await onCreateFile(clean);
    setNewFilePath('');
    setNewFileOpen(false);
    openFileTab(clean);
  };

  const errorCount = analysis.diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = analysis.diagnostics.filter((d) => d.severity === 'warning').length;

  if (!activeProject) {
    return (
      <div className="max-w-xl mx-auto mt-16 bg-[#11161D] border border-[#212A36] rounded-xl p-10 text-center">
        <FolderOpen className="w-8 h-8 text-[#6E7A89] mx-auto mb-3" />
        <h1 className="text-lg font-semibold text-[#E6EDF3] mb-2">No project selected</h1>
        <p className="text-sm text-[#9BA7B4]">
          Create or select an Android project to open it in the browser code editor.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-5.5rem)] min-h-[600px] bg-[#0E1319] border border-[#212A36] rounded-xl overflow-hidden">
      {/* Editor Toolbar */}
      <div className="h-12 px-4 border-b border-[#212A36] bg-[#11161D] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <select
            value={activeProject.id}
            onChange={(e) => {
              const found = projects.find((p) => p.id === e.target.value);
              if (found) onSelectProject(found);
            }}
            aria-label="Select project"
            className="bg-[#0B0F14] border border-[#2A3442] text-xs font-medium text-[#E6EDF3] rounded-md px-2.5 py-1.5 max-w-[200px] focus:outline-none focus:border-emerald-500"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <span className="hidden sm:inline text-xs text-[#7D8590] whitespace-nowrap">
            {FRAMEWORK_LABELS[analysis.framework]} · Gradle {analysis.detectedGradleVersion}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {saveFeedback && (
            <span className="text-xs text-emerald-400 whitespace-nowrap">{saveFeedback}</span>
          )}
          <button
            type="button"
            onClick={handleFormat}
            disabled={!activeFile}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#C9D1D9] hover:text-white bg-[#18202B] hover:bg-[#222C3B] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Format
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!activeFile || saving || !isDirty}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E6EDF3] bg-[#18202B] hover:bg-[#222C3B] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save
          </button>
          <button
            type="button"
            onClick={onGoToBuild}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors whitespace-nowrap"
          >
            <Hammer className="w-3.5 h-3.5" />
            Build APK
          </button>
        </div>
      </div>

      {/* Main Split: Explorer + Monaco */}
      <div className="flex-1 flex min-h-0">
        {/* Explorer / Search Sidebar */}
        <div className="hidden md:flex w-[250px] shrink-0 border-r border-[#212A36] bg-[#0D1218] flex-col">
          <div className="flex items-center justify-between px-2 py-2 border-b border-[#212A36]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSidebarMode('files')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  sidebarMode === 'files' ? 'bg-[#1C2430] text-[#E6EDF3]' : 'text-[#7D8590] hover:text-[#E6EDF3]'
                }`}
              >
                Files
              </button>
              <button
                type="button"
                onClick={() => setSidebarMode('search')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors inline-flex items-center gap-1 ${
                  sidebarMode === 'search' ? 'bg-[#1C2430] text-[#E6EDF3]' : 'text-[#7D8590] hover:text-[#E6EDF3]'
                }`}
              >
                <Search className="w-3 h-3" />
                Search
              </button>
            </div>
            {sidebarMode === 'files' && (
              <button
                type="button"
                onClick={() => setNewFileOpen((v) => !v)}
                className="p-1 text-[#9BA7B4] hover:text-white rounded"
                title="New file"
                aria-label="New file"
              >
                <FilePlus2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {sidebarMode === 'files' ? (
            <div className="flex-1 overflow-y-auto py-1">
              {newFileOpen && (
                <div className="px-2 py-2 border-b border-[#212A36] flex flex-col gap-1.5">
                  <input
                    type="text"
                    value={newFilePath}
                    onChange={(e) => setNewFilePath(e.target.value)}
                    placeholder="app/src/main/java/Helper.kt"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleAddFile();
                    }}
                    className="w-full px-2 py-1 text-xs font-mono bg-[#0B0F14] border border-[#2A3442] rounded text-[#E6EDF3] focus:outline-none focus:border-emerald-500"
                  />
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setNewFileOpen(false)}
                      className="px-2 py-0.5 text-[11px] text-[#9BA7B4]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAddFile()}
                      className="px-2 py-0.5 text-[11px] font-medium bg-emerald-600 text-white rounded"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}

              {loadingFiles ? (
                <div className="p-4 text-xs text-[#7D8590] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Loading files...
                </div>
              ) : files.length === 0 ? (
                <p className="p-4 text-xs text-[#7D8590]">No files in project.</p>
              ) : (
                files.map((f) => {
                  const selected = f.path === activePath;
                  const dirty = drafts[f.path] !== undefined && drafts[f.path] !== f.content;
                  const fileName = f.path.split('/').pop() || f.path;
                  return (
                    <div
                      key={f.id}
                      className={`group flex items-center justify-between gap-2 px-3 py-1.5 cursor-pointer text-xs ${
                        selected ? 'bg-[#18212C] text-[#E6EDF3]' : 'text-[#9BA7B4] hover:bg-[#141B24] hover:text-[#E6EDF3]'
                      }`}
                      onClick={() => openFileTab(f.path)}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#6E7A89]" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {fileName}
                            {dirty ? ' *' : ''}
                          </p>
                          <p className="truncate text-[10px] text-[#6E7A89] font-mono">
                            {f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : 'root'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteFile(f);
                          closeTab(f.path);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-[#6E7A89] hover:text-red-400 rounded transition-opacity"
                        aria-label={`Delete ${fileName}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="p-2 border-b border-[#212A36]">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search across files..."
                  className="w-full px-2.5 py-1.5 text-xs bg-[#0B0F14] border border-[#2A3442] rounded text-[#E6EDF3] placeholder:text-[#6E7A89] focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex-1 overflow-y-auto py-1">
                {searchQuery.trim().length < 2 ? (
                  <p className="p-3 text-xs text-[#7D8590]">Type at least 2 characters to search project source code.</p>
                ) : searchResults.length === 0 ? (
                  <p className="p-3 text-xs text-[#7D8590]">No matches found.</p>
                ) : (
                  searchResults.map((hit, idx) => (
                    <button
                      key={`${hit.path}-${hit.line}-${idx}`}
                      type="button"
                      onClick={() => openFileTab(hit.path, hit.line)}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#141B24] transition-colors border-b border-[#18202B]"
                    >
                      <p className="text-[11px] font-medium text-[#C9D1D9] truncate">
                        {hit.path.split('/').pop()} <span className="text-[#6E7A89] font-mono">:{hit.line}</span>
                      </p>
                      <p className="text-[11px] font-mono text-[#7D8590] truncate">{hit.preview}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Code Canvas + Tabs + Bottom Diagnostics */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Open Tabs */}
          <div className="h-9 bg-[#0E1319] border-b border-[#212A36] flex items-center overflow-x-auto shrink-0">
            {openPaths.map((p) => {
              const selected = p === activePath;
              const f = fileMap.get(p);
              const dirty = Boolean(f && drafts[p] !== undefined && drafts[p] !== f.content);
              return (
                <div
                  key={p}
                  onClick={() => setActivePath(p)}
                  className={`h-full px-3 flex items-center gap-2 text-xs border-r border-[#212A36] cursor-pointer whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-[#161C25] text-[#E6EDF3]'
                      : 'text-[#7D8590] hover:text-[#C9D1D9] hover:bg-[#121820]'
                  }`}
                >
                  <span className="font-mono">
                    {p.split('/').pop()}
                    {dirty ? ' *' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(p);
                    }}
                    className="p-0.5 hover:text-white rounded"
                    aria-label={`Close ${p}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Monaco Editor */}
          <div className="flex-1 min-h-0 bg-[#0B0F14]">
            {activeFile ? (
              <Editor
                height="100%"
                theme="vs-dark"
                path={activeFile.path}
                language={detectLanguageFromPath(activeFile.path)}
                value={activeContent}
                onChange={(val) => {
                  if (val === undefined) return;
                  setDrafts((prev) => ({ ...prev, [activeFile.path]: val }));
                }}
                onMount={(ed) => {
                  editorRef.current = ed;
                }}
                options={{
                  fontSize: 13,
                  fontFamily: 'JetBrains Mono, monospace',
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  wordWrap: 'on',
                  tabSize: 2,
                  automaticLayout: true,
                  padding: { top: 12 },
                }}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#7D8590]">
                Select a file from the explorer to begin editing.
              </div>
            )}
          </div>

          {/* Bottom Problems & File Info Panel */}
          <div className="h-[168px] shrink-0 border-t border-[#212A36] bg-[#0D1218] flex flex-col">
            <div className="h-8 px-3 border-b border-[#212A36] flex items-center justify-between text-xs shrink-0">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setPanelTab('problems')}
                  className={`h-8 font-medium transition-colors ${
                    panelTab === 'problems' ? 'text-[#E6EDF3]' : 'text-[#7D8590] hover:text-[#C9D1D9]'
                  }`}
                >
                  Problems ({errorCount} errors, {warningCount} warnings)
                </button>
                <button
                  type="button"
                  onClick={() => setPanelTab('info')}
                  className={`h-8 font-medium transition-colors ${
                    panelTab === 'info' ? 'text-[#E6EDF3]' : 'text-[#7D8590] hover:text-[#C9D1D9]'
                  }`}
                >
                  Project Summary
                </button>
              </div>
              {activeFile && (
                <span className="hidden sm:inline font-mono text-[11px] text-[#6E7A89] truncate max-w-[300px]">
                  {activeFile.path} · {formatBytes(activeContent.length)}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2 text-xs">
              {panelTab === 'problems' ? (
                analysis.diagnostics.length === 0 ? (
                  <p className="text-emerald-400 inline-flex items-center gap-1.5 py-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    No manifest, Gradle, or syntax errors detected across {files.length} project files.
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {analysis.diagnostics.map((d, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => d.file && openFileTab(d.file, d.line)}
                        className="text-left flex items-start gap-2 py-1 px-2 rounded hover:bg-[#161C25] transition-colors"
                      >
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            d.severity === 'error' ? 'text-red-400' : 'text-amber-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="text-[#E6EDF3]">{d.message}</span>
                          {d.file && (
                            <span className="ml-2 font-mono text-[#7D8590]">
                              {d.file}
                              {d.line ? `:${d.line}` : ''}
                            </span>
                          )}
                          <p className="text-[#7D8590] mt-0.5">{d.suggestion}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-1 text-xs">
                  <div>
                    <p className="text-[#7D8590]">Framework</p>
                    <p className="text-[#E6EDF3] font-medium mt-0.5">{FRAMEWORK_LABELS[analysis.framework]}</p>
                  </div>
                  <div>
                    <p className="text-[#7D8590]">Package ID</p>
                    <p className="text-[#E6EDF3] font-mono mt-0.5 truncate">{analysis.packageName}</p>
                  </div>
                  <div>
                    <p className="text-[#7D8590]">Detected Entry</p>
                    <p className="text-[#E6EDF3] font-mono mt-0.5 truncate">
                      {analysis.detectedEntry.split('/').pop() || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7D8590]">Dependencies</p>
                    <p className="text-[#E6EDF3] font-mono mt-0.5 tabular-nums">{analysis.dependencies.length}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
