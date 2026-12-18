import React from 'react';
import { FileText, ArrowLeft, BookOpen } from 'lucide-react';
import { SourceCard } from './SourceCard';

export const SourcesPanel = ({
  sources,
  activeSource,
  onClearActive,
  onSelectSource,
}) => {
  return (
    <aside className="h-full bg-surface border-l border-line flex flex-col overflow-hidden w-80">
      <div className="px-4 py-3.5 border-b border-line flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-brand" />
          <h3 className="font-semibold text-xs text-ink">Retrieved Sources</h3>
        </div>
        {activeSource && (
          <button
            type="button"
            onClick={onClearActive}
            className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-ink px-2 py-1 rounded hover:bg-subtle transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>All</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeSource ? (
          <div className="flex flex-col gap-4">
            <div className="bg-app p-3.5 rounded-lg border border-line space-y-2">
              <div className="flex items-center gap-2 text-ink font-medium text-xs">
                <FileText className="h-4 w-4 text-brand shrink-0" />
                <span className="truncate">{activeSource.filename || 'Document'}</span>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {activeSource.page !== null && activeSource.page !== undefined && (
                  <span className="px-2 py-0.5 bg-surface rounded border border-line text-ink-secondary">
                    Page {activeSource.page}
                  </span>
                )}
                {typeof activeSource.relevanceScore === 'number' && (
                  <span className="px-2 py-0.5 bg-emerald-500/10 rounded border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-medium">
                    Relevance {Math.round(activeSource.relevanceScore * 100)}%
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider">
                Retrieved Excerpt
              </span>
              <div className="bg-app border border-line rounded-lg p-3.5 text-xs text-ink-secondary leading-relaxed whitespace-pre-wrap">
                {activeSource.preview || 'No excerpt text available for this citation.'}
              </div>
            </div>
          </div>
        ) : sources.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <span className="text-[11px] font-medium text-ink-muted">
              {sources.length} {sources.length === 1 ? 'citation' : 'citations'} returned
            </span>
            {sources.map((source, index) => (
              <SourceCard
                key={index}
                source={source}
                onClick={() => onSelectSource(source)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center py-20 text-ink-muted gap-2.5">
            <BookOpen className="h-7 w-7 opacity-40" />
            <div>
              <p className="text-xs font-medium text-ink">No sources selected</p>
              <p className="text-[11px] text-ink-secondary max-w-[200px] mt-1">
                Ask a question to inspect cited document excerpts and page numbers.
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
