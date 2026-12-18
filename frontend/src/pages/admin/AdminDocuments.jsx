import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  UploadCloud,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  Eye,
} from 'lucide-react';
import { documentApi, extractErrorMessage } from '../../api/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyState } from '../../components/common/EmptyState';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const MAX_PDF_BYTES = 25 * 1024 * 1024;

export const AdminDocuments = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [retryingId, setRetryingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fileInputRef = useRef(null);

  const fetchDocs = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await documentApi.getDocuments();
      setDocuments(data);
    } catch (err) {
      if (!silent) {
        toast.error(extractErrorMessage(err, 'Failed to load documents.'));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  // Poll while any document is in 'processing' state
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'processing');
    if (!hasProcessing) return undefined;
    const timer = setInterval(() => fetchDocs(true), 4000);
    return () => clearInterval(timer);
  }, [documents]);

  const validateAndSelectFile = (selected) => {
    if (!selected) return;
    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setFile(null);
      setUploadError('Only PDF files (.pdf) are supported.');
      return;
    }
    if (selected.size > MAX_PDF_BYTES) {
      setFile(null);
      setUploadError('File exceeds the 25MB maximum upload size.');
      return;
    }
    setFile(selected);
    setUploadError('');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) validateAndSelectFile(dropped);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file || uploading) return;

    setUploading(true);
    setUploadProgress(0);
    setUploadError('');

    try {
      const res = await documentApi.uploadDocument(file, (progressEvent) => {
        if (progressEvent.total) {
          setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      });

      const docStatus = res?.document?.status;
      if (docStatus === 'completed') {
        toast.success(`"${file.name}" uploaded and indexed into Pinecone.`);
      } else {
        toast.error(
          res?.document?.errorMessage ||
            res?.message ||
            'File uploaded, but vector indexing failed.'
        );
      }

      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await fetchDocs(true);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to upload document.');
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleRetry = async (doc) => {
    setRetryingId(doc._id);
    try {
      const res = await documentApi.retryDocument(doc._id);
      if (res?.document?.status === 'completed') {
        toast.success(`"${doc.filename}" re-indexed successfully.`);
      } else {
        toast.error(res?.message || 'Re-indexing failed.');
      }
      await fetchDocs(true);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to retry indexing.'));
    } finally {
      setRetryingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentApi.deleteDocument(deleteTarget._id);
      toast.success(`Deleted "${deleteTarget.filename}" and its vectors.`);
      await fetchDocs(true);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete document.'));
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const formatSize = (bytes) => {
    if (!bytes) return '—';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const filteredDocs = documents.filter((doc) => {
    if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
    return doc.filename.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="h-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-ink">Document Management</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Upload corporate PDFs to Cloudinary, parse text, generate embeddings, and index in Pinecone.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Upload Panel */}
          <div className="rounded-xl border border-line bg-surface p-5 space-y-4 shadow-xs">
            <h3 className="text-sm font-semibold text-ink">Upload PDF Document</h3>

            {uploadError && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-500 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-brand bg-brand-soft'
                    : 'border-line hover:border-brand/50 bg-app'
                }`}
              >
                <UploadCloud className="mx-auto h-8 w-8 text-brand mb-2" />
                <p className="text-xs font-medium text-ink">
                  Drag & drop PDF or click to browse
                </p>
                <p className="text-[11px] text-ink-muted mt-1">PDF only, up to 25MB</p>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".pdf,application/pdf"
                  onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
                  className="hidden"
                />
                {file && (
                  <p className="mt-3 text-xs font-medium text-brand truncate px-2">
                    {file.name} ({formatSize(file.size)})
                  </p>
                )}
              </div>

              {uploading && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-ink-secondary">
                    <span>
                      {uploadProgress < 100
                        ? 'Uploading to server...'
                        : 'Parsing, chunking & indexing vectors...'}
                    </span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <Button type="submit" disabled={!file} loading={uploading} className="w-full">
                {uploading ? 'Indexing Document...' : 'Upload & Index'}
              </Button>
            </form>
          </div>

          {/* Documents List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-ink-muted absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search documents by filename..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 bg-surface border border-line focus:border-brand text-xs text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-surface border border-line text-xs text-ink px-3 py-2 rounded-lg focus:outline-none focus:border-brand cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <Skeleton key={n} className="h-36 rounded-xl" />
                ))}
              </div>
            ) : filteredDocs.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No documents found"
                description="Upload a PDF on the left or adjust your search/status filters."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredDocs.map((doc) => (
                  <div
                    key={doc._id}
                    className="rounded-xl border border-line bg-surface p-4 flex flex-col justify-between gap-3 shadow-xs hover:border-line-strong transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 text-brand shrink-0" />
                          <h4 className="font-semibold text-ink text-xs truncate">
                            {doc.filename}
                          </h4>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => navigate(`/documents/${doc._id}`)}
                            className="p-1 rounded text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
                            title="View document details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(doc)}
                            className="p-1 rounded text-ink-muted hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                            title="Delete document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-[11px] text-ink-secondary space-y-0.5">
                        <p>
                          Uploaded by{' '}
                          <span className="font-medium text-ink">
                            {doc.uploadedBy?.name || 'Admin'}
                          </span>
                          {doc.fileSize ? ` • ${formatSize(doc.fileSize)}` : ''}
                        </p>
                        {doc.createdAt && (
                          <p className="text-ink-muted">
                            {new Date(doc.createdAt).toLocaleString()}
                          </p>
                        )}
                      </div>

                      {doc.status === 'failed' && doc.errorMessage && (
                        <p className="text-[11px] text-red-500 line-clamp-2 bg-red-500/10 border border-red-500/20 rounded px-2 py-1">
                          {doc.errorMessage}
                        </p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-line flex items-center justify-between gap-2">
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
                        {doc.status === 'completed' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : doc.status === 'failed' ? (
                          <AlertCircle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3 animate-spin" />
                        )}
                        {doc.status}
                      </Badge>

                      {doc.status === 'failed' ? (
                        <button
                          type="button"
                          onClick={() => handleRetry(doc)}
                          disabled={retryingId === doc._id}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-brand hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${retryingId === doc._id ? 'animate-spin' : ''}`}
                          />
                          Retry
                        </button>
                      ) : (
                        <span className="text-[11px] text-ink-muted">
                          {doc.chunkCount ? `${doc.chunkCount} chunks` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete document"
        message={`Delete "${deleteTarget?.filename}"? This will remove all associated vectors from Pinecone, the file from Cloudinary, and the record from MongoDB.`}
        confirmLabel="Delete"
      />
    </div>
  );
};
