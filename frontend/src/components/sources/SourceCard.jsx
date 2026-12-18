import React from 'react';
import { FileText } from 'lucide-react';

export const SourceCard = ({ source, onClick }) => {
  const hasScore = typeof source.relevanceScore === 'number';

  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-app hover:bg-subtle border border-line hover:border-brand/40 rounded-lg p-3 flex flex-col gap-2 text-left transition-colors w-full cursor-pointer"
    >
      <div className="flex items-start gap-2.5">
        <FileText className="h-4 w-4 text-brand shrink-0 mt-0.5" />
        <div className="flex flex-col min-w-0">
          <span className="text-xs font-medium text-ink truncate">
            {source.filename || 'Document'}
          </span>
          <span className="text-[11px] text-ink-muted mt-0.5">
            {source.page !== null && source.page !== undefined
              ? `Page ${source.page}`
              : 'Page unavailable'}
          </span>
        </div>
      </div>

      {source.preview && (
        <p className="text-[11px] text-ink-secondary line-clamp-2 leading-relaxed">
          {source.preview}
        </p>
      )}

      <div className="flex items-center justify-between pt-1.5 border-t border-line text-[11px]">
        <span className={hasScore ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-ink-muted'}>
          {hasScore ? `Relevance ${Math.round(source.relevanceScore * 100)}%` : 'Cited chunk'}
        </span>
        <span className="text-brand font-medium">Inspect</span>
      </div>
    </button>
  );
};
