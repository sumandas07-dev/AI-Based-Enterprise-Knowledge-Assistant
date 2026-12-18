import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  MessageSquare,
  History,
  Bookmark,
  Database,
  LayoutDashboard,
  FileText,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Plus,
  Users,
} from 'lucide-react';
import { documentApi } from '../../api/api';
import { useAuth } from '../../context/AuthContext';

export const Sidebar = ({ collapsed, setCollapsed, onMobileClose }) => {
  const { role } = useAuth();
  const [stats, setStats] = useState({ total: 0, indexed: 0 });

  useEffect(() => {
    if (role !== 'admin') return;
    const fetchStats = async () => {
      try {
        const docs = await documentApi.getDocuments();
        const indexedDocs = docs.filter((d) => d.status === 'completed');
        setStats({
          total: docs.length,
          indexed: indexedDocs.length,
        });
      } catch {
        // Ignore transient polling error in sidebar
      }
    };
    fetchStats();
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, [role]);

  const navItems =
    role === 'admin'
      ? [
          { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
          { to: '/admin/employees', label: 'Employees', icon: Users },
          { to: '/admin/documents', label: 'Documents', icon: FileText },
          { to: '/admin/knowledge-base', label: 'Knowledge Base', icon: Database },
          { to: '/admin/statistics', label: 'Analytics', icon: BarChart3 },
          { to: '/dashboard', label: 'Chat Assistance', icon: MessageSquare },
        ]
      : [
          { to: '/dashboard', label: 'Chat Assistance', icon: MessageSquare },
          { to: '/history', label: 'Chat History', icon: History },
          { to: '/saved-answers', label: 'View Saved Answers', icon: Bookmark },
        ];

  return (
    <aside
      className={`h-full bg-surface border-r border-line flex flex-col justify-between transition-all duration-200 ${
        collapsed ? 'w-[68px]' : 'w-64'
      }`}
    >
      <div>
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-line">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-8 w-8 rounded-lg bg-brand text-white flex items-center justify-center shrink-0 shadow-sm">
              <BookOpen className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-sm tracking-tight text-ink truncate">
                  Knowledge AI
                </span>
                <span className="text-[11px] text-ink-muted truncate">
                  {role === 'admin' ? 'Admin Workspace' : 'Enterprise Portal'}
                </span>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex text-ink-muted hover:text-ink p-1.5 rounded-md hover:bg-subtle transition-colors"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* New Chat Action */}
        <div className="p-3">
          <NavLink
            to="/dashboard"
            onClick={onMobileClose}
            className={`flex items-center gap-2 px-3 py-2 bg-brand hover:bg-brand-hover text-white rounded-lg text-xs font-medium shadow-sm transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
            title="New Chat"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!collapsed && <span>New Conversation</span>}
          </NavLink>
        </div>

        {/* Navigation Links */}
        <nav className="flex flex-col gap-1 px-2.5 py-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onMobileClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-soft text-brand'
                    : 'text-ink-secondary hover:text-ink hover:bg-subtle'
                } ${collapsed ? 'justify-center' : ''}`
              }
              title={collapsed ? item.label : undefined}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Footer Knowledge Summary (Admin only) */}
      {!collapsed && role === 'admin' && (
        <div className="p-3 border-t border-line">
          <div className="bg-subtle/70 border border-line rounded-lg p-3">
            <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider">
              Knowledge Base
            </span>
            <div className="grid grid-cols-2 gap-3 mt-2">
              <div>
                <span className="text-[11px] text-ink-muted block">Total PDFs</span>
                <span className="text-sm font-semibold text-ink">{stats.total}</span>
              </div>
              <div>
                <span className="text-[11px] text-ink-muted block">Indexed</span>
                <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  {stats.indexed}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
