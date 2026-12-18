import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  MessageSquare,
  Trash2,
  Edit3,
  Calendar,
  ChevronRight,
  Check,
  X,
} from 'lucide-react';
import { historyApi, extractErrorMessage } from '../api/api';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { Skeleton } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';

export const History = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeId = searchParams.get('c');
  const toast = useToast();

  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [renamingId, setRenamingId] = useState(null);
  const [renamingTitle, setRenamingTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const data = await historyApi.getHistory();
      setHistory(data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load chat history.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await historyApi.deleteConversation(deleteTarget.id);
      setHistory((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast.success('Conversation deleted.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete conversation.'));
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const startRename = (e, id, currentTitle) => {
    e.stopPropagation();
    setRenamingId(id);
    setRenamingTitle(currentTitle);
  };

  const saveRename = async (e, id) => {
    e.stopPropagation();
    if (!renamingTitle.trim()) return;
    try {
      await historyApi.renameConversation(id, renamingTitle.trim());
      setHistory((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: renamingTitle.trim() } : c))
      );
      setRenamingId(null);
      toast.success('Conversation renamed.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to rename conversation.'));
    }
  };

  const filteredHistory = history.filter((convo) =>
    convo.title.toLowerCase().includes(search.toLowerCase())
  );

  const groupedConvos = {
    Today: filteredHistory.filter((c) => c.group === 'Today'),
    Yesterday: filteredHistory.filter((c) => c.group === 'Yesterday'),
    'Previous 7 days': filteredHistory.filter((c) => c.group === 'Previous 7 days'),
    Earlier: filteredHistory.filter((c) => c.group === 'Earlier' || !c.group),
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <h2 className="text-lg font-semibold text-ink">Chat History</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Resume, rename, or manage your previous AI assistant conversations.
            </p>
          </div>

          <div className="w-full sm:w-72 relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-surface border border-line focus:border-brand text-xs text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : filteredHistory.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title={search ? 'No matching conversations' : 'No conversations yet'}
            description={
              search
                ? 'Try searching with a different keyword.'
                : 'Start a conversation in Chat Assistance to see your history here.'
            }
            action={
              !search && (
                <Button size="sm" onClick={() => navigate('/dashboard')}>
                  Start Conversation
                </Button>
              )
            }
          />
        ) : (
          <div className="flex flex-col gap-6">
            {Object.entries(groupedConvos).map(([groupTitle, list]) => {
              if (list.length === 0) return null;

              return (
                <div key={groupTitle} className="flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                    <Calendar className="h-3.5 w-3.5 text-brand" />
                    <span>{groupTitle}</span>
                  </div>

                  <div className="bg-surface border border-line rounded-xl overflow-hidden divide-y divide-line">
                    {list.map((convo) => {
                      const isActive = activeId === convo.id;
                      return (
                        <div
                          key={convo.id}
                          onClick={() => navigate(`/dashboard?c=${convo.id}`)}
                          className={`group flex items-center justify-between p-4 hover:bg-subtle/70 cursor-pointer transition-colors ${
                            isActive ? 'bg-brand-soft' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3.5 flex-1 min-w-0 pr-4">
                            <div className="p-2 bg-subtle text-brand rounded-lg shrink-0 border border-line">
                              <MessageSquare className="h-4 w-4" />
                            </div>

                            {renamingId === convo.id ? (
                              <div
                                className="flex items-center gap-2 flex-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  value={renamingTitle}
                                  onChange={(e) => setRenamingTitle(e.target.value)}
                                  className="px-2.5 py-1 bg-app border border-brand text-xs text-ink rounded-md focus:outline-none flex-1 max-w-xs"
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveRename(e, convo.id);
                                    if (e.key === 'Escape') setRenamingId(null);
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={(e) => saveRename(e, convo.id)}
                                  className="p-1 text-emerald-500 hover:bg-subtle rounded cursor-pointer"
                                  aria-label="Save title"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingId(null)}
                                  className="p-1 text-ink-muted hover:text-ink hover:bg-subtle rounded cursor-pointer"
                                  aria-label="Cancel rename"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-col min-w-0">
                                <span className="text-sm font-medium text-ink group-hover:text-brand truncate transition-colors">
                                  {convo.title}
                                </span>
                                <span className="text-[11px] text-ink-muted mt-0.5">
                                  {new Date(convo.date).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => startRename(e, convo.id, convo.title)}
                              className="p-1.5 text-ink-muted hover:text-ink rounded-lg hover:bg-subtle transition-colors cursor-pointer"
                              title="Rename conversation"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(convo);
                              }}
                              className="p-1.5 text-ink-muted hover:text-red-500 rounded-lg hover:bg-red-500/10 transition-colors cursor-pointer"
                              title="Delete conversation"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                            <ChevronRight className="h-4 w-4 text-ink-muted ml-1" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete conversation"
        message={`Are you sure you want to delete "${deleteTarget?.title || 'this conversation'}"? All messages in this thread will be removed.`}
        confirmLabel="Delete"
      />
    </div>
  );
};
