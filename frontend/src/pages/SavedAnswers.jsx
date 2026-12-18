import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Search,
  Trash2,
  Copy,
  Check,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { savedAnswersApi, extractErrorMessage } from '../api/api';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { Skeleton } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';

export const SavedAnswers = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [savedAnswers, setSavedAnswers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const fetchSaved = async () => {
      setLoading(true);
      try {
        const data = await savedAnswersApi.getSavedAnswers();
        setSavedAnswers(data);
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Failed to load saved answers.'));
      } finally {
        setLoading(false);
      }
    };
    fetchSaved();
  }, []);

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await savedAnswersApi.deleteSavedAnswer(deleteTarget._id);
      setSavedAnswers((prev) => prev.filter((item) => item._id !== deleteTarget._id));
      toast.success('Saved answer removed.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to remove saved answer.'));
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const filtered = savedAnswers.filter((item) => {
    const q = search.toLowerCase();
    return (
      item.question?.toLowerCase().includes(q) ||
      item.answer?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-full w-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <h2 className="text-lg font-semibold text-ink">Saved Answers</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Bookmarked AI responses and source references persisted to your account.
            </p>
          </div>

          <div className="w-full sm:w-72 relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search saved answers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-surface border border-line focus:border-brand text-xs text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-36 w-full rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title={search ? 'No matching saved answers' : 'No saved answers yet'}
            description={
              search
                ? 'Try adjusting your search query.'
                : 'Click "Save" on any assistant response in Chat Assistance to bookmark it here.'
            }
            action={
              !search && (
                <Button size="sm" onClick={() => navigate('/dashboard')}>
                  Go to Chat Assistance
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => (
              <div
                key={item._id}
                className="bg-surface border border-line rounded-xl p-5 space-y-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <span className="text-[11px] font-medium text-brand uppercase tracking-wider">
                      Question
                    </span>
                    <h3 className="text-sm font-semibold text-ink">
                      {item.question}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(item._id, item.answer)}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
                      title="Copy answer"
                    >
                      {copiedId === item._id ? (
                        <Check className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    {item.chatId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard?c=${item.chatId}`)}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-brand hover:bg-subtle transition-colors cursor-pointer"
                        title="Open source conversation"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                      title="Remove saved answer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="text-sm text-ink-secondary leading-relaxed whitespace-pre-wrap bg-app border border-line rounded-lg p-3.5">
                  {item.answer}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {Array.isArray(item.sources) && item.sources.length > 0 ? (
                      item.sources.map((src, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-subtle border border-line text-[11px] text-ink-secondary"
                        >
                          <FileText className="h-3 w-3 text-brand" />
                          <span>{src.filename || 'Document'}</span>
                          {src.page && <span className="text-ink-muted">p.{src.page}</span>}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-ink-muted">No sources cited</span>
                    )}
                  </div>
                  <span className="text-[11px] text-ink-muted">
                    Saved {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Remove saved answer"
        message="Are you sure you want to remove this saved answer from your bookmarks?"
        confirmLabel="Remove"
      />
    </div>
  );
};
