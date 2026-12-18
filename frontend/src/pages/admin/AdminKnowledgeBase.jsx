import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Database,
  Search,
  FileText,
  Trash2,
  RefreshCw,
  Eye,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { documentApi, extractErrorMessage } from '../../api/api';
import { Badge } from '../../components/common/Badge';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyState } from '../../components/common/EmptyState';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

export const AdminKnowledgeBase = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const data = await documentApi.getDocuments();
      setDocuments(data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load knowledge base.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  const handleRetry = async (doc) => {
    setRetryingId(doc._id);
    try {
      const res = await documentApi.retryDocument(doc._id);
      if (res?.document?.status === 'completed') {
        toast.success(`"${doc.filename}" indexed successfully.`);
      } else {
        toast.error(res?.message || 'Re-indexing failed.');
      }
      await fetchDocs();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Retry failed.'));
    } finally {
      setRetryingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentApi.deleteDocument(deleteTarget._id);
      setDocuments((prev) => prev.filter((d) => d._id !== deleteTarget._id));
      toast.success('Document removed from knowledge base.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete document.'));
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const filtered = documents.filter((d) =>
    d.filename.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="h-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <h2 className="text-xl font-semibold text-ink">Knowledge Base</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Inspect indexed documents, chunk counts, indexing failures, and employee availability.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search knowledge base..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-surface border border-line focus:border-brand text-xs text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Database}
            title="Knowledge base is empty"
            description="Upload PDFs in Document Management to populate the vector knowledge base."
          />
        ) : (
          <div className="rounded-xl border border-line bg-surface overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-subtle/70 text-ink-muted border-b border-line">
                  <tr>
                    <th className="px-4 py-3 font-medium">Document</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Employee Access</th>
                    <th className="px-4 py-3 font-medium">Chunks</th>
                    <th className="px-4 py-3 font-medium">Uploaded</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((doc) => (
                    <tr key={doc._id} className="hover:bg-subtle/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-brand shrink-0" />
                          <span className="font-medium text-ink truncate max-w-[220px]">
                            {doc.filename}
                          </span>
                        </div>
                        {doc.status === 'failed' && doc.errorMessage && (
                          <p className="text-[11px] text-red-500 mt-0.5 truncate max-w-[280px]">
                            {doc.errorMessage}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            doc.status === 'completed'
                              ? 'success'
                              : doc.status === 'failed'
                              ? 'danger'
                              : 'warning'
                          }
                          className="capitalize"
                        >
                          {doc.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {doc.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Visible
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-ink-muted">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Hidden
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-secondary">
                        {doc.chunkCount || 0}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {doc.status === 'failed' && (
                            <button
                              type="button"
                              onClick={() => handleRetry(doc)}
                              disabled={retryingId === doc._id}
                              className="p-1.5 rounded text-brand hover:bg-brand-soft cursor-pointer"
                              title="Retry ingestion"
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${
                                  retryingId === doc._id ? 'animate-spin' : ''
                                }`}
                              />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(`/documents/${doc._id}`)}
                            className="p-1.5 rounded text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
                            title="Inspect document"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(doc)}
                            className="p-1.5 rounded text-ink-muted hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                            title="Delete document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete from Knowledge Base"
        message={`Remove "${deleteTarget?.filename}" from Pinecone, Cloudinary, and MongoDB?`}
        confirmLabel="Delete"
      />
    </div>
  );
};
