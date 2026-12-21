import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Boxes,
  GitBranch,
  Network,
  Zap,
  ShieldAlert,
  CheckSquare,
  History,
  FileBarChart2,
  Settings,
  LogOut,
  Menu,
  X,
  Radar,
  Compass,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GuidedTour } from '../components/GuidedTour';

const navGroups = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/components', label: 'Components', icon: Boxes },
      { to: '/dependencies', label: 'Dependencies', icon: GitBranch },
      { to: '/graph', label: 'Dependency Graph', icon: Network },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/simulations', label: 'Failure Simulation', icon: Zap },
      { to: '/risks', label: 'Risk Analysis', icon: ShieldAlert },
      { to: '/mitigations', label: 'Mitigations', icon: CheckSquare },
      { to: '/history', label: 'Simulation History', icon: History },
    ],
  },
  {
    label: 'Organization',
    items: [
      { to: '/reports', label: 'Reports', icon: FileBarChart2 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const routeTitles: Record<string, string> = {
  '/': 'Overview',
  '/components': 'Components',
  '/dependencies': 'Dependencies',
  '/graph': 'Dependency Graph',
  '/simulations': 'Failure Simulation',
  '/risks': 'Risk Analysis',
  '/mitigations': 'Mitigations',
  '/history': 'Simulation History',
  '/reports': 'Reports',
  '/settings': 'Settings',
};

export function AppLayout() {
  const { user, organization, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  const currentTitle = routeTitles[location.pathname] || 'Workspace';

  // Show the guided tour automatically once on first entry into a demo workspace
  useEffect(() => {
    if (!organization?.isDemo || !organization._id) return;
    const key = `dr_tour_seen_${organization._id}`;
    try {
      if (!window.localStorage.getItem(key)) {
        setTourStep(0);
        setTourOpen(true);
      }
    } catch {
      setTourOpen(true);
    }
  }, [organization?._id, organization?.isDemo]);

  const handleCloseTour = () => {
    setTourOpen(false);
    if (organization?._id) {
      try {
        window.localStorage.setItem(`dr_tour_seen_${organization._id}`, 'true');
      } catch {
        // Ignore storage restrictions
      }
    }
  };

  const handleRestartTour = () => {
    setTourStep(0);
    setTourOpen(true);
    navigate('/');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#10182A] border-r border-[#1F2C44]">
      <div className="flex h-14 items-center gap-2.5 px-5 border-b border-[#1F2C44] shrink-0">
        <Radar className="h-5 w-5 text-[#22D3C5] shrink-0" />
        <span className="font-[Plus_Jakarta_Sans] text-base font-semibold tracking-tight text-[#F8FAFC] whitespace-nowrap">
          Dependency Radar
        </span>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="ml-auto lg:hidden text-[#94A3B8] hover:text-[#F8FAFC]"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-2 text-xs font-medium text-[#64748B]">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#17243B] text-[#22D3C5]'
                          : 'text-[#94A3B8] hover:bg-[#151F33] hover:text-[#F8FAFC]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#1F2C44] p-4 shrink-0">
        <div className="text-sm font-medium text-[#F8FAFC] truncate">{user?.name}</div>
        <div className="mt-0.5 text-xs text-[#94A3B8] truncate">{organization?.name}</div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-[#23304A] bg-[#151F33] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:bg-[#1A263E] hover:text-[#F8FAFC] transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0B1020] text-[#F8FAFC]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#050814]/80"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#1F2C44] bg-[#0B1020]/95 backdrop-blur px-4 sm:px-6 lg:px-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden rounded-md p-1.5 text-[#94A3B8] hover:bg-[#151F33] hover:text-[#F8FAFC]"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] truncate hidden sm:inline">
                {organization?.name || 'Workspace'}
              </span>
              <span className="text-[#475569] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#F8FAFC] truncate">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {organization?.isDemo && (
              <>
                <span className="hidden md:inline text-xs font-medium text-[#F59E0B] whitespace-nowrap">
                  Demo workspace
                </span>
                <button
                  type="button"
                  onClick={handleRestartTour}
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1] hover:text-[#22D3C5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>{tourOpen ? 'Tour active' : 'Start tour'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => navigate('/simulations')}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[#22D3C5] text-[#0B1020] hover:bg-[#19BFB1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run Simulation
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <GuidedTour
        open={tourOpen}
        stepIndex={tourStep}
        onStepChange={setTourStep}
        onClose={handleCloseTour}
      />
    </div>
  );
}
