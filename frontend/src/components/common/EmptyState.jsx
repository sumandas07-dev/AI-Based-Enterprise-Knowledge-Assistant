import React from 'react';

export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-12 border border-dashed border-line rounded-xl bg-surface/50">
      {Icon && (
        <div className="p-3 rounded-xl bg-subtle text-brand mb-4 border border-line">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-ink mb-1">{title}</h3>
      <p className="text-xs text-ink-secondary max-w-sm mb-5 leading-relaxed">{description}</p>
      {action}
    </div>
  );
};
