import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Trash2,
  Calendar,
  HardDrive,
  Layers,
  User,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { documentApi, extractErrorMessage } from '../api/api';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { Skeleton } from '../components/common/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const DocumentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { role } = useAuth();
  const toast = useToast();

  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const fetchDoc = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await documentApi.getDocument(id);
      setDocument(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Document not found or inaccessible.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoc();
  }, [id]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await documentApi.deleteDocument(id);
      toast.success('Document and associated vectors deleted.');
      navigate(role === 'admin' ? '/admin/documents' : '/dashboard');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete document.'));
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      const res = await documentApi.retryDocument(id);
      setDocument(res.document);
      if (res.document?.status === 'completed') {
        toast.success('Document indexed successfully.');
      } else {
        toast.error(res.message || 'Retry failed.');
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to retry indexing.'));
    } finally {
      setRetrying(false);
    }
  };

  const formatSize = (bytes) => {
    if (!bytes) return 'Unavailable';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  const backTarget = role === 'admin' ? '/admin/documents' : '/dashboard';

  if (loading) {
    return (
      <div className="h-full overflow-y-auto bg-app p-6">
        <div className="max-w-3xl mx-auto space-y-4">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !document) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-app p-6 text-center">
        <FileText className="h-10 w-10 text-ink-muted mb-3" />
        <h2 className="text-base font-semibold text-ink mb-1">Document not found</h2>
        <p className="text-xs text-ink-secondary max-w-sm mb-5">{error}</p>
        <Button onClick={() => navigate(backTarget)} size="sm">
          Go Back
        </Button>
      </div>
    );
  }

  const statusTone =
    document.status === 'completed'
      ? 'success'
      : document.status === 'failed'
      ? 'danger'
      : 'warning';

  return (
    <div className="h-full w-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-3xl mx-auto flex flex-col gap-6">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <button
            type="button"
            onClick={() => navigate(backTarget)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          {role === 'admin' && (
            <div className="flex items-center gap-2">
              {document.status === 'failed' && (
                <Button size="sm" variant="secondary" onClick={handleRetry} loading={retrying}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Indexing
                </Button>
              )}
              <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Delete Document
              </Button>
            </div>
          )}
        </div>

        <div className="bg-surface border border-line rounded-xl p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between shadow-xs">
          <div className="flex items-center gap-4 min-w-0">
            <div className="p-3 bg-brand-soft border border-brand/20 text-brand rounded-xl shrink-0">
              <FileText className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-ink truncate">{document.filename}</h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-ink-muted" />
                  {new Date(document.createdAt).toLocaleDateString()}
                </span>
                <span className="inline-flex items-center gap-1">
                  <HardDrive className="h-3.5 w-3.5 text-ink-muted" />
                  {formatSize(document.fileSize)}
                </span>
                {document.uploadedBy?.name && (
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-ink-muted" />
                    {document.uploadedBy.name}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Badge tone={statusTone} className="capitalize shrink-0">
            {document.status}
          </Badge>
        </div>

        {document.status === 'failed' && document.errorMessage && (
          <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 flex items-start gap-3 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Ingestion Error</p>
              <p className="mt-1">{document.errorMessage}</p>
            </div>
          </div>
        )}

        <div className="bg-surface border border-line rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 border-b border-line pb-3">
            <Layers className="h-4 w-4 text-brand" />
            <h3 className="text-xs font-semibold text-ink uppercase tracking-wider">
              Indexing Metadata
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-app border border-line rounded-lg p-3.5">
              <span className="text-[11px] text-ink-muted block">Vector Chunks Stored</span>
              <span className="text-lg font-semibold text-ink mt-1 block">
                {document.chunkCount || 0}
              </span>
            </div>
            <div className="bg-app border border-line rounded-lg p-3.5">
              <span className="text-[11px] text-ink-muted block">Embedding Model</span>
              <span className="text-xs font-semibold text-ink mt-2 block">
                all-MiniLM-L6-v2
              </span>
            </div>
            <div className="bg-app border border-line rounded-lg p-3.5">
              <span className="text-[11px] text-ink-muted block">Employee Visibility</span>
              <span className="text-xs font-semibold text-ink mt-2 block">
                {document.status === 'completed' ? 'Authorized & Searchable' : 'Hidden'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete document"
        message={`Delete "${document.filename}"? This removes the document from MongoDB, Cloudinary, and Pinecone vector storage.`}
        confirmLabel="Delete"
      />
    </div>
  );
};
