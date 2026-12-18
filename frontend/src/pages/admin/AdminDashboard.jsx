import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FileText,
  MessageSquare,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Server,
  RefreshCw,
} from 'lucide-react';
import { statisticsApi, extractErrorMessage } from '../../api/api';
import { Badge } from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';
import { Button } from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';

export const AdminDashboard = () => {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const data = await statisticsApi.getStatistics();
      setStats(data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load dashboard statistics.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const totalDocs = stats?.totalDocuments || 0;
  const indexedPct = totalDocs ? Math.round(((stats?.indexedDocuments || 0) / totalDocs) * 100) : 0;
  const processingPct = totalDocs ? Math.round(((stats?.processingDocuments || 0) / totalDocs) * 100) : 0;
  const failedPct = totalDocs ? Math.round(((stats?.failedDocuments || 0) / totalDocs) * 100) : 0;

  return (
    <div className="h-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-ink">Admin Overview</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Real-time metrics across employees, knowledge base documents, and AI service health.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchStats(true)}
            loading={refreshing}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : (
          <>
            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-secondary">Total Employees</span>
                  <Users className="h-4 w-4 text-brand" />
                </div>
                <p className="mt-2 text-2xl font-semibold text-ink">{stats?.totalEmployees || 0}</p>
                <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                  {stats?.activeEmployees || 0} active • {stats?.inactiveEmployees || 0} inactive
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-secondary">Knowledge Documents</span>
                  <FileText className="h-4 w-4 text-brand" />
                </div>
                <p className="mt-2 text-2xl font-semibold text-ink">{totalDocs}</p>
                <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                  {stats?.indexedDocuments || 0} indexed & searchable
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-secondary">Ingestion Issues</span>
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-2 text-2xl font-semibold text-ink">{stats?.failedDocuments || 0}</p>
                <p className="mt-2 text-xs text-ink-muted">
                  {stats?.processingDocuments || 0} currently processing
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-secondary">Conversations</span>
                  <MessageSquare className="h-4 w-4 text-brand" />
                </div>
                <p className="mt-2 text-2xl font-semibold text-ink">{stats?.totalChats || 0}</p>
                <p className="mt-2 text-xs text-ink-muted">
                  {stats?.totalMessages || 0} total messages exchanged
                </p>
              </div>
            </div>

            {/* Middle Grid: Processing Overview + System Health */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 rounded-xl border border-line bg-surface p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">Document Indexing Health</h3>
                  <Link
                    to="/admin/documents"
                    className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1"
                  >
                    Manage documents <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>

                <div className="h-2.5 w-full rounded-full bg-subtle overflow-hidden flex">
                  {indexedPct > 0 && (
                    <div
                      className="bg-emerald-500 h-full transition-all"
                      style={{ width: `${indexedPct}%` }}
                    />
                  )}
                  {processingPct > 0 && (
                    <div
                      className="bg-amber-500 h-full transition-all"
                      style={{ width: `${processingPct}%` }}
                    />
                  )}
                  {failedPct > 0 && (
                    <div
                      className="bg-red-500 h-full transition-all"
                      style={{ width: `${failedPct}%` }}
                    />
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-app border border-line">
                    <span className="text-ink-muted block">Completed</span>
                    <span className="text-base font-semibold text-emerald-600 dark:text-emerald-400">
                      {stats?.indexedDocuments || 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-app border border-line">
                    <span className="text-ink-muted block">Processing</span>
                    <span className="text-base font-semibold text-amber-600 dark:text-amber-400">
                      {stats?.processingDocuments || 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-app border border-line">
                    <span className="text-ink-muted block">Failed</span>
                    <span className="text-base font-semibold text-red-600 dark:text-red-400">
                      {stats?.failedDocuments || 0}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5 space-y-3 shadow-xs">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-brand" />
                  <h3 className="text-sm font-semibold text-ink">Service Connections</h3>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-1.5 border-b border-line">
                    <span className="text-ink-secondary">Node Express API</span>
                    <Badge tone="success">Connected</Badge>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-line">
                    <span className="text-ink-secondary">MongoDB Database</span>
                    <Badge tone="success">Connected</Badge>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-line">
                    <span className="text-ink-secondary">Redis Store</span>
                    <Badge
                      tone={stats?.services?.redis === 'connected' ? 'success' : 'warning'}
                    >
                      {stats?.services?.redis === 'connected'
                        ? 'Connected'
                        : 'Memory Fallback'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-ink-secondary">FastAPI RAG Service</span>
                    <Badge
                      tone={stats?.services?.aiService === 'connected' ? 'success' : 'danger'}
                    >
                      {stats?.services?.aiService === 'connected'
                        ? 'Connected'
                        : 'Offline'}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Documents & Quick Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 rounded-xl border border-line bg-surface p-5 space-y-4 shadow-xs">
                <h3 className="text-sm font-semibold text-ink">Recent Document Activity</h3>
                {!stats?.recentDocuments || stats.recentDocuments.length === 0 ? (
                  <p className="text-xs text-ink-muted py-4">
                    No documents uploaded yet. Upload a PDF to initialize the knowledge base.
                  </p>
                ) : (
                  <div className="divide-y divide-line">
                    {stats.recentDocuments.map((doc) => (
                      <div
                        key={doc._id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 text-brand shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-ink truncate">{doc.filename}</p>
                            <p className="text-[11px] text-ink-muted">
                              {new Date(doc.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <Badge
                          tone={
                            doc.status === 'completed'
                              ? 'success'
                              : doc.status === 'failed'
                              ? 'danger'
                              : 'warning'
                          }
                          className="capitalize shrink-0"
                        >
                          {doc.status === 'completed' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : doc.status === 'processing' ? (
                            <Clock className="h-3 w-3" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {doc.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-line bg-surface p-5 space-y-3 shadow-xs">
                <h3 className="text-sm font-semibold text-ink">Quick Actions</h3>
                <div className="flex flex-col gap-2.5">
                  <Link
                    to="/admin/documents"
                    className="flex items-center justify-between p-3 rounded-lg border border-line bg-app hover:bg-subtle text-xs font-medium text-ink transition-colors"
                  >
                    <span>Upload & Index PDF</span>
                    <ArrowRight className="h-3.5 w-3.5 text-brand" />
                  </Link>
                  <Link
                    to="/admin/employees"
                    className="flex items-center justify-between p-3 rounded-lg border border-line bg-app hover:bg-subtle text-xs font-medium text-ink transition-colors"
                  >
                    <span>Add or Import Employees</span>
                    <ArrowRight className="h-3.5 w-3.5 text-brand" />
                  </Link>
                  <Link
                    to="/admin/knowledge-base"
                    className="flex items-center justify-between p-3 rounded-lg border border-line bg-app hover:bg-subtle text-xs font-medium text-ink transition-colors"
                  >
                    <span>Inspect Knowledge Base</span>
                    <ArrowRight className="h-3.5 w-3.5 text-brand" />
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
