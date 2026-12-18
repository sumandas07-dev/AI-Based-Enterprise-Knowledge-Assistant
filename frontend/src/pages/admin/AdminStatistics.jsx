import React, { useEffect, useState } from 'react';
import {
  Users,
  FileText,
  MessageSquare,
  RefreshCw,
  Server,
} from 'lucide-react';
import { statisticsApi, extractErrorMessage } from '../../api/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

export const AdminStatistics = () => {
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
      toast.error(extractErrorMessage(err, 'Failed to load analytics.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="h-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-ink">Analytics & System Health</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Live database counts and service connectivity status.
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-44 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-line bg-surface p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-ink">Employees</h3>
                  <Users className="h-4 w-4 text-brand" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-app p-3 rounded-lg border border-line">
                    <span className="text-[11px] text-ink-muted block">Active</span>
                    <span className="text-xl font-semibold text-emerald-600 dark:text-emerald-400">
                      {stats?.activeEmployees || 0}
                    </span>
                  </div>
                  <div className="bg-app p-3 rounded-lg border border-line">
                    <span className="text-[11px] text-ink-muted block">Inactive</span>
                    <span className="text-xl font-semibold text-ink-secondary">
                      {stats?.inactiveEmployees || 0}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-ink-muted">
                  Total employee accounts: {stats?.totalEmployees || 0}
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-ink">Document Pipeline</h3>
                  <FileText className="h-4 w-4 text-brand" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-app p-3 rounded-lg border border-line text-center">
                    <span className="text-[11px] text-ink-muted block">Completed</span>
                    <span className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                      {stats?.indexedDocuments || 0}
                    </span>
                  </div>
                  <div className="bg-app p-3 rounded-lg border border-line text-center">
                    <span className="text-[11px] text-ink-muted block">Processing</span>
                    <span className="text-lg font-semibold text-amber-600 dark:text-amber-400">
                      {stats?.processingDocuments || 0}
                    </span>
                  </div>
                  <div className="bg-app p-3 rounded-lg border border-line text-center">
                    <span className="text-[11px] text-ink-muted block">Failed</span>
                    <span className="text-lg font-semibold text-red-600 dark:text-red-400">
                      {stats?.failedDocuments || 0}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-ink-muted">
                  Total documents uploaded: {stats?.totalDocuments || 0}
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-ink">Assistant Usage</h3>
                  <MessageSquare className="h-4 w-4 text-brand" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-app p-3 rounded-lg border border-line">
                    <span className="text-[11px] text-ink-muted block">Chats</span>
                    <span className="text-xl font-semibold text-ink">
                      {stats?.totalChats || 0}
                    </span>
                  </div>
                  <div className="bg-app p-3 rounded-lg border border-line">
                    <span className="text-[11px] text-ink-muted block">Messages</span>
                    <span className="text-xl font-semibold text-ink">
                      {stats?.totalMessages || 0}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-ink-muted">
                  Persisted conversation sessions in MongoDB
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-brand" />
                <h3 className="text-sm font-semibold text-ink">Live Infrastructure Status</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-lg bg-app border border-line flex items-center justify-between">
                  <span className="font-medium text-ink">Express API</span>
                  <Badge tone="success">Connected</Badge>
                </div>
                <div className="p-3.5 rounded-lg bg-app border border-line flex items-center justify-between">
                  <span className="font-medium text-ink">MongoDB</span>
                  <Badge tone="success">Connected</Badge>
                </div>
                <div className="p-3.5 rounded-lg bg-app border border-line flex items-center justify-between">
                  <span className="font-medium text-ink">Redis</span>
                  <Badge tone={stats?.services?.redis === 'connected' ? 'success' : 'warning'}>
                    {stats?.services?.redis === 'connected' ? 'Connected' : 'Fallback'}
                  </Badge>
                </div>
                <div className="p-3.5 rounded-lg bg-app border border-line flex items-center justify-between">
                  <span className="font-medium text-ink">FastAPI RAG</span>
                  <Badge tone={stats?.services?.aiService === 'connected' ? 'success' : 'danger'}>
                    {stats?.services?.aiService === 'connected' ? 'Connected' : 'Offline'}
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
