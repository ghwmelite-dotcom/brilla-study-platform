import { NavLink, useLocation } from 'react-router-dom';
import { Home, BookOpen, Brain, Trophy, Library } from 'lucide-react';
import { cn } from '@/utils';
import { useAuthStore } from '@/stores/authStore';

interface NavItem {
  path: string;
  label: string;
  icon: React.ElementType;
  auth?: boolean;
}

const navItems: NavItem[] = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/topics', label: 'Topics', icon: BookOpen },
  { path: '/practice', label: 'Practice', icon: Brain, auth: true },
  { path: '/library', label: 'Library', icon: Library },
  { path: '/leaderboard', label: 'Ranks', icon: Trophy },
];

export function MobileBottomNav() {
  const { isAuthenticated } = useAuthStore();
  const location = useLocation();

  // Hide on landing page for guests
  if (!isAuthenticated && location.pathname === '/') {
    return null;
  }

  // Hide on auth pages
  if (['/login', '/register', '/set-password'].includes(location.pathname)) {
    return null;
  }

  const visibleItems = navItems.filter(
    (item) => !item.auth || (item.auth && isAuthenticated)
  );

  return (
    <nav aria-label="Quick navigation" className="fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-slate-900 border-t border-neutral-200 dark:border-slate-700 lg:hidden safe-area-bottom">
      <div className="flex items-center h-16 px-2">
        {visibleItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => cn(
                'relative flex flex-1 min-w-0 h-14 flex-col items-center justify-center gap-0.5 rounded-lg motion-safe:transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-current',
                isActive
                  ? 'text-primary dark:text-primary-300 font-semibold'
                  : 'text-neutral-600 dark:text-slate-300 font-medium active:bg-neutral-100 dark:active:bg-slate-800'
              )}
            >
              {({ isActive }) => (
                <>
                  <item.icon aria-hidden="true" className="w-6 h-6" strokeWidth={isActive ? 2.5 : 2} />
                  <span className="text-xs">{item.label}</span>
                  {isActive && <span className="absolute bottom-0 w-1 h-1 rounded-full bg-current" />}
                </>
              )}
            </NavLink>
        ))}
      </div>
    </nav>
  );
}
