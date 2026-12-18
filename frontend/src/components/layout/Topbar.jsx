import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, LogOut, Moon, Sun, Settings } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { ConfirmModal } from '../common/ConfirmModal';
import { Badge } from '../common/Badge';

export const Topbar = ({ title, onMobileMenuToggle }) => {
  const navigate = useNavigate();
  const { user, role, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login');
    } finally {
      setLoggingOut(false);
      setConfirmLogout(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <>
      <header className="h-16 bg-surface border-b border-line flex items-center justify-between px-4 sm:px-6 z-10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onMobileMenuToggle}
            className="lg:hidden text-ink-secondary hover:text-ink p-2 rounded-lg hover:bg-subtle transition-colors"
            aria-label="Toggle navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="text-sm sm:text-base font-semibold text-ink truncate">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Theme Switcher */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-subtle border border-line transition-colors"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-brand" />
            )}
          </button>

          {/* Settings */}
          <button
            onClick={() => navigate('/settings')}
            className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-subtle border border-line transition-colors"
            title="Account & Settings"
            aria-label="Account & Settings"
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* User Profile */}
          <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-line">
            <div className="hidden md:flex flex-col text-right">
              <div className="flex items-center justify-end gap-1.5">
                <span className="text-xs font-semibold text-ink">
                  {user?.name || 'User'}
                </span>
                <Badge tone={role === 'admin' ? 'brand' : 'neutral'} className="text-[10px] py-0 px-1.5">
                  {role === 'admin' ? 'Admin' : 'Employee'}
                </Badge>
              </div>
              <span className="text-[11px] text-ink-muted">{user?.email || ''}</span>
            </div>

            <div className="w-8 h-8 rounded-full bg-brand-soft text-brand flex items-center justify-center border border-brand/20 font-semibold text-xs shrink-0">
              {getInitials(user?.name)}
            </div>

            <button
              onClick={() => setConfirmLogout(true)}
              title="Log out"
              aria-label="Log out"
              className="p-2 rounded-lg text-ink-secondary hover:text-red-500 hover:bg-red-500/10 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <ConfirmModal
        isOpen={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
        loading={loggingOut}
        title="Sign out"
        message="Are you sure you want to sign out of your Enterprise Knowledge Assistant session?"
        confirmLabel="Sign out"
        variant="danger"
      />
    </>
  );
};
