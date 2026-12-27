import { useMemo, useState } from 'react';
import { Code2, FolderPlus, Hammer, Search, Trash2 } from 'lucide-react';
import { FRAMEWORK_LABELS, formatBytes } from '../lib/androidAnalyzer.ts';
import type { AndroidFramework, AndroidProject } from '../types/droidforge.ts';

interface ProjectsViewProps {
  projects: AndroidProject[];
  onNewProject: () => void;
  onOpenProject: (project: AndroidProject, section: 'editor' | 'build') => void;
  onDeleteProject: (project: AndroidProject) => Promise<void>;
}

const FILTER_OPTIONS: Array<{ id: 'all' | AndroidFramework; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'kotlin', label: 'Kotlin' },
  { id: 'java', label: 'Java' },
  { id: 'flutter', label: 'Flutter' },
  { id: 'capacitor', label: 'Capacitor' },
  { id: 'react-native', label: 'React Native' },
];

export function ProjectsView({
  projects,
  onNewProject,
  onOpenProject,
  onDeleteProject,
}: ProjectsViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | AndroidFramework>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter !== 'all' && p.framework !== filter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.packageName.toLowerCase().includes(q) ||
        p.framework.toLowerCase().includes(q)
      );
    });
  }, [projects, query, filter]);

  const handleDelete = async (project: AndroidProject) => {
    setDeletingId(project.id);
    try {
      await onDeleteProject(project);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#212A36]">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#E6EDF3]">
            My Projects
          </h1>
          <p className="text-sm text-[#9BA7B4] mt-1">
            All Android workspaces synced to your account.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FolderPlus className="w-4 h-4" />
          New Project
        </button>
      </div>

      {/* Toolbar: Search + interactive segmented filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full md:max-w-sm">
          <Search className="w-4 h-4 text-[#6E7A89] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or package ID..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#11161D] border border-[#212A36] rounded-lg text-[#E6EDF3] placeholder:text-[#6E7A89] focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#11161D] border border-[#212A36] rounded-lg overflow-x-auto">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === opt.id
                  ? 'bg-[#1F2835] text-[#E6EDF3]'
                  : 'text-[#9BA7B4] hover:text-[#E6EDF3]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Project table */}
      <div className="bg-[#11161D] border border-[#212A36] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#9BA7B4] mb-4">
              {projects.length === 0
                ? 'You have not created or uploaded any projects yet.'
                : 'No projects match your current search or framework filter.'}
            </p>
            {projects.length === 0 && (
              <button
                type="button"
                onClick={onNewProject}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
              >
                <FolderPlus className="w-4 h-4" />
                Create Project
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#212A36] text-xs font-medium text-[#7D8590]">
                  <th className="py-3 px-5">Project</th>
                  <th className="py-3 px-4">Framework</th>
                  <th className="py-3 px-4">Version</th>
                  <th className="py-3 px-4 text-right">Files</th>
                  <th className="py-3 px-4 text-right">Size</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#212A36] text-sm">
                {filtered.map((project) => (
                  <tr key={project.id} className="hover:bg-[#151B24] transition-colors">
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-[#E6EDF3]">{project.name}</p>
                      <p className="text-xs font-mono text-[#7D8590]">{project.packageName}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#C9D1D9] whitespace-nowrap">
                      {FRAMEWORK_LABELS[project.framework]}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-[#9BA7B4] whitespace-nowrap">
                      {project.versionName} ({project.versionCode})
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-mono tabular-nums text-[#9BA7B4]">
                      {project.fileCount}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-mono tabular-nums text-[#9BA7B4] whitespace-nowrap">
                      {formatBytes(project.totalSizeBytes)}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProject(project, 'editor')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C9D1D9] hover:text-white bg-[#18202B] hover:bg-[#222C3B] rounded-md transition-colors whitespace-nowrap"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          Editor
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenProject(project, 'build')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:text-white bg-emerald-600/20 hover:bg-emerald-600 rounded-md transition-colors whitespace-nowrap"
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          Build
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(project)}
                          disabled={deletingId === project.id}
                          className="p-1.5 text-[#7D8590] hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors disabled:opacity-50"
                          aria-label={`Delete ${project.name}`}
                          title={`Delete ${project.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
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
    </div>
  );
}
