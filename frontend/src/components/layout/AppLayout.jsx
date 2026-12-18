import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { X } from 'lucide-react';

export const AppLayout = () => {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.startsWith('/admin/employees')) return 'Employee Management';
    if (path.startsWith('/admin/documents')) return 'Document Management';
    if (path.startsWith('/admin/knowledge-base')) return 'Knowledge Base';
    if (path.startsWith('/admin/statistics')) return 'Analytics & System Health';
    if (path.startsWith('/admin')) return 'Admin Overview';
    if (path.startsWith('/dashboard')) return 'Chat Assistance';
    if (path.startsWith('/history')) return 'Chat History';
    if (path.startsWith('/saved-answers')) return 'Saved Answers';
    if (path.startsWith('/documents')) return 'Document Details';
    if (path.startsWith('/settings')) return 'Settings';
    return 'Enterprise Knowledge Assistant';
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-app text-ink">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-full shrink-0">
        <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      </div>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer Sidebar */}
      <div
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-surface transition-transform duration-200 transform lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex justify-end p-3 border-b border-line bg-surface">
          <button
            onClick={() => setMobileOpen(false)}
            className="text-ink-muted hover:text-ink p-1.5 rounded-lg hover:bg-subtle"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="h-[calc(100%-57px)]">
          <Sidebar
            collapsed={false}
            setCollapsed={() => {}}
            onMobileClose={() => setMobileOpen(false)}
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Topbar
          title={getPageTitle()}
          onMobileMenuToggle={() => setMobileOpen(true)}
        />
        <main className="flex-1 overflow-hidden relative bg-app">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
