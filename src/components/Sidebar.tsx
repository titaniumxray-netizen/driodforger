import {
  Code2,
  FolderKanban,
  Hammer,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  PlusSquare,
  Settings,
  X,
} from 'lucide-react';
import type { NavSection, UserProfile } from '../types/droidforge.ts';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  user: UserProfile;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'new-project', label: 'New Project', icon: PlusSquare },
  { id: 'editor', label: 'Code Editor', icon: Code2 },
  { id: 'build', label: 'Build APK', icon: Hammer },
  { id: 'history', label: 'Build History', icon: History },
  { id: 'signing', label: 'Signing Keys', icon: KeyRound },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  active,
  onSelect,
  user,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handlePick = (id: NavSection) => {
    onSelect(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[248px] shrink-0 bg-[#0E1319] border-r border-[#212A36] flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#212A36]">
          <button
            type="button"
            onClick={() => handlePick('dashboard')}
            className="font-display text-base font-bold tracking-tight text-[#E6EDF3] whitespace-nowrap"
          >
            DROIDFORGE
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-[#9BA7B4] hover:text-white rounded-md"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 flex flex-col gap-0.5 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap text-left ${
                  isActive
                    ? 'bg-[#18212C] text-[#E6EDF3]'
                    : 'text-[#9BA7B4] hover:text-[#E6EDF3] hover:bg-[#141B24]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-[#6E7A89]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#212A36] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#E6EDF3] truncate">{user.displayName}</p>
            <p className="text-xs text-[#7D8590] truncate">
              {user.plan === 'pro' ? 'Pro Builder' : 'Starter Plan'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="p-2 text-[#9BA7B4] hover:text-[#E6EDF3] hover:bg-[#18212C] rounded-lg transition-colors shrink-0"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </>
  );
}
