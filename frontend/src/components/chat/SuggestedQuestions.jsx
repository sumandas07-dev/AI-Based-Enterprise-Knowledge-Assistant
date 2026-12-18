import React from 'react';
import { ArrowUpRight } from 'lucide-react';

export const SuggestedQuestions = ({ onSelectQuestion }) => {
  const suggestions = [
    'Summarize the key policies in our uploaded documents',
    'What are the core guidelines employees must follow?',
    'Explain the approval process or compliance rules',
    'What initiatives or programs are described in the knowledge base?',
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
      {suggestions.map((question, idx) => (
        <button
          key={idx}
          type="button"
          onClick={() => onSelectQuestion(question)}
          className="group bg-surface hover:bg-subtle border border-line hover:border-brand/40 p-3.5 rounded-xl text-left text-xs text-ink-secondary hover:text-ink transition-colors flex items-start justify-between gap-2.5 cursor-pointer"
        >
          <span className="font-medium leading-relaxed">{question}</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-ink-muted group-hover:text-brand shrink-0 mt-0.5 transition-colors" />
        </button>
      ))}
    </div>
  );
};
