import { Link, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  Bell,
  Search,
  User,
  LogOut,
  Settings,
  ChevronDown,
  Flame,
  Star,
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';
import { ThemeToggle } from '@/components/common';
import { ExamModeSwitcher } from '@/components/exam';
import { StreakPopup, XPPopup, NotificationDropdown } from '@/components/header';
import { formatNumber } from '@/utils';
import { cn } from '@/utils';

interface HeaderProps {
  onMenuToggle: () => void;
  isSidebarOpen: boolean;
}

export function Header({ onMenuToggle, isSidebarOpen }: HeaderProps) {
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuthStore();
  const {
    unreadCount,
    isStreakPopupOpen,
    isXPPopupOpen,
    isNotificationPanelOpen,
    toggleStreakPopup,
    toggleXPPopup,
    toggleNotificationPanel,
    closeAllPopups,
    fetchUnreadCount,
  } = useNotificationStore();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchToggle = useRef<HTMLButtonElement>(null);
  const profileToggle = useRef<HTMLButtonElement>(null);

  // Fetch unread count on mount and periodically
  useEffect(() => {
    if (isAuthenticated) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000); // Every 30 seconds
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, fetchUnreadCount]);

  // Close popups when clicking profile dropdown
  const handleProfileToggle = () => {
    closeAllPopups();
    setIsProfileOpen(!isProfileOpen);
  };

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/') return 'Home';
    if (path === '/dashboard') return 'Dashboard';
    if (path.startsWith('/topics')) return 'Topics';
    if (path.startsWith('/practice')) return 'Practice';
    if (path.startsWith('/competition')) return 'Competition';
    if (path === '/leaderboard') return 'Leaderboard';
    if (path === '/profile') return 'Profile';
    return 'Brilla Prep';
  };

  return (
    <header
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        if (isProfileOpen) {
          setIsProfileOpen(false);
          profileToggle.current?.focus();
        } else if (isSearchOpen) {
          setIsSearchOpen(false);
          searchToggle.current?.focus();
        }
      }}
      className="sticky top-0 z-50 bg-white dark:bg-slate-900 border-b border-neutral-200 dark:border-slate-700 transition-colors duration-300"
    >
      <div className="flex items-center justify-between h-16 px-1 min-[360px]:px-2 sm:px-4 lg:px-6">
        {/* Left section */}
        <div className="flex min-w-0 items-center min-[360px]:gap-2 sm:gap-4">
          {/* Mobile menu button */}
          <button
            id="site-navigation-toggle"
            aria-expanded={isSidebarOpen}
            aria-controls="site-navigation"
            onClick={() => {
              setIsSearchOpen(false);
              setIsProfileOpen(false);
              closeAllPopups();
              onMenuToggle();
            }}
            className="lg:hidden shrink-0 p-3.5 rounded-lg text-neutral-600 dark:text-slate-400 hover:bg-neutral-100 dark:hover:bg-slate-800"
            aria-label={isSidebarOpen ? 'Close menu' : 'Open menu'}
          >
            {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Logo */}
          <Link to="/" aria-label="Brilla Prep home" className="flex shrink-0 min-w-12 min-h-12 justify-center items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-ghana flex items-center justify-center">
              <span className="text-white font-bold text-lg">B</span>
            </div>
            <span className="hidden sm:block font-display font-bold text-xl text-neutral-900 dark:text-white">
              Brilla Prep
            </span>
          </Link>

          {/* Page title (mobile) */}
          <span className="hidden min-[480px]:block lg:hidden truncate font-semibold text-neutral-900 dark:text-white">{getPageTitle()}</span>

          {/* Exam Mode Switcher */}
          <div className="hidden lg:block">
            <ExamModeSwitcher />
          </div>
        </div>

        {/* Center section - Search */}
        <div className="hidden md:flex min-w-0 flex-1 max-w-md mx-4">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 dark:text-slate-500" />
            <input
              type="text"
              placeholder="Search topics, questions..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-neutral-200 dark:border-slate-600 bg-neutral-50 dark:bg-slate-800 text-neutral-900 dark:text-slate-100 placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
        </div>

        {/* Right section */}
        <div className="flex shrink-0 items-center min-[360px]:gap-2">
          {/* Theme Toggle */}
          <ThemeToggle variant="switch" className="hidden sm:flex min-h-12" />
          <ThemeToggle variant="icon" className="sm:hidden min-w-12 min-h-12 grid place-items-center" />

          {/* Mobile search button */}
          <button
            ref={searchToggle}
            aria-expanded={isSearchOpen}
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className="md:hidden p-3.5 rounded-lg text-neutral-600 dark:text-slate-400 hover:bg-neutral-100 dark:hover:bg-slate-800"
            aria-label="Search"
          >
            <Search className="w-5 h-5" />
          </button>

          {isAuthenticated && user ? (
            <>
              {/* Stats - Now clickable */}
              <div className="hidden sm:flex items-center gap-2 mr-2">
                {/* Streak Button */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      toggleStreakPopup();
                    }}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all',
                      isStreakPopupOpen
                        ? 'bg-orange-100 text-orange-700'
                        : 'hover:bg-orange-50 text-neutral-700 hover:text-orange-600'
                    )}
                  >
                    <Flame className={cn('w-4 h-4', isStreakPopupOpen ? 'text-orange-500' : 'text-orange-500')} />
                    <span className="font-semibold">{user.streakDays}</span>
                  </button>
                  <StreakPopup
                    isOpen={isStreakPopupOpen}
                    onClose={closeAllPopups}
                  />
                </div>

                {/* XP Button */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      toggleXPPopup();
                    }}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all',
                      isXPPopupOpen
                        ? 'bg-amber-100 text-amber-700'
                        : 'hover:bg-amber-50 text-neutral-700 hover:text-amber-600'
                    )}
                  >
                    <Star className={cn('w-4 h-4', isXPPopupOpen ? 'text-amber-500' : 'text-amber-500')} />
                    <span className="font-semibold">{formatNumber(user.xpPoints)}</span>
                  </button>
                  <XPPopup
                    isOpen={isXPPopupOpen}
                    onClose={closeAllPopups}
                  />
                </div>
              </div>

              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={() => {
                    setIsProfileOpen(false);
                    toggleNotificationPanel();
                  }}
                  className={cn(
                    'relative p-3.5 rounded-lg transition-all',
                    isNotificationPanelOpen
                      ? 'bg-primary/10 text-primary'
                      : 'text-neutral-600 hover:bg-neutral-100'
                  )}
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-xs font-bold bg-red-500 text-white rounded-full">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
                <NotificationDropdown
                  isOpen={isNotificationPanelOpen}
                  onClose={closeAllPopups}
                />
              </div>

              {/* Profile dropdown */}
              <div className="relative">
                <button
                  onClick={handleProfileToggle}
                  ref={profileToggle}
                  aria-label="Profile menu"
                  aria-expanded={isProfileOpen}
                  className="flex items-center gap-2 p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800"
                >
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center overflow-hidden">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-white text-sm font-medium">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <ChevronDown className="w-4 h-4 text-neutral-500 dark:text-slate-400 hidden sm:block" />
                </button>

                {/* Dropdown menu */}
                {isProfileOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsProfileOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-neutral-200 dark:border-slate-700 z-20 py-2">
                      <div className="px-4 py-2 border-b border-neutral-100 dark:border-slate-700">
                        <p className="font-medium text-neutral-900 dark:text-white">{user.name}</p>
                        <p className="text-sm text-neutral-500 dark:text-slate-400">{user.email}</p>
                        <p className="text-xs text-primary dark:text-primary-light mt-1">Level {user.level}</p>
                      </div>
                      <Link
                        to="/profile"
                        className="flex items-center gap-2 px-4 py-2 text-neutral-700 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-700"
                        onClick={() => setIsProfileOpen(false)}
                      >
                        <User className="w-4 h-4" />
                        Profile
                      </Link>
                      <Link
                        to="/settings"
                        className="flex items-center gap-2 px-4 py-2 text-neutral-700 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-700"
                        onClick={() => setIsProfileOpen(false)}
                      >
                        <Settings className="w-4 h-4" />
                        Settings
                      </Link>
                      <hr className="my-2 border-neutral-100 dark:border-slate-700" />
                      <button
                        onClick={() => {
                          logout();
                          setIsProfileOpen(false);
                        }}
                        className="flex items-center gap-2 px-4 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 w-full"
                      >
                        <LogOut className="w-4 h-4" />
                        Logout
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center min-[360px]:gap-2 text-sm font-medium whitespace-nowrap">
              <Link to="/login" className="grid place-items-center min-w-12 min-h-12 rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800 dark:text-white">
                Login
              </Link>
              <Link to="/register" className="grid place-items-center min-h-12 px-1 sm:px-3 rounded-lg bg-primary text-white hover:bg-primary-dark">
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile search bar */}
      {isSearchOpen && (
        <div className="md:hidden px-4 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 dark:text-slate-500" />
            <input
              type="text"
              placeholder="Search topics, questions..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-neutral-200 dark:border-slate-600 bg-neutral-50 dark:bg-slate-800 text-neutral-900 dark:text-slate-100 placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
              aria-label="Search topics and questions"
              autoFocus
            />
          </div>
        </div>
      )}
    </header>
  );
}
