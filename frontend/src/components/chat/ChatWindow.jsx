import React, { useState } from 'react';
import {
  Copy,
  Check,
  RotateCw,
  FileText,
  User,
  Loader2,
  Bookmark,
  Bot,
} from 'lucide-react';

const CodeBlock = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-2.5 rounded-lg border border-line bg-app overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-subtle border-b border-line text-[11px] text-ink-muted">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1 hover:text-ink transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono text-ink leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const MessageContent = ({ content }) => {
  const parts = String(content || '').split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const language = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={idx} language={language} code={code} />;
        }
        return (
          <p key={idx} className="whitespace-pre-wrap break-words">
            {part}
          </p>
        );
      })}
    </div>
  );
};

export const ChatWindow = ({
  messages,
  loading,
  onRegenerate,
  onSourceClick,
  onSaveAnswer,
  savedMessageIds = new Set(),
}) => {
  const [copiedId, setCopiedId] = useState(null);

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const getPrecedingQuestion = (index) => {
    for (let i = index - 1; i >= 0; i -= 1) {
      if (messages[i]?.sender === 'user' || messages[i]?.role === 'user') {
        return messages[i].content;
      }
    }
    return 'Enterprise Query';
  };

  return (
    <div className="flex flex-col gap-5 px-4 sm:px-6 py-6 max-w-4xl mx-auto w-full">
      {messages.map((message, index) => {
        const isUser = message.sender === 'user' || message.role === 'user';
        const isLast = index === messages.length - 1;
        const msgKey = message.id || index;
        const isSaved = savedMessageIds.has(msgKey);

        return (
          <div
            key={msgKey}
            className={`flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
          >
            {!isUser && (
              <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand border border-brand/20 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="h-4 w-4" />
              </div>
            )}

            <div className={`max-w-[85%] sm:max-w-[78%] flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                className={`rounded-xl px-4 py-3 ${
                  isUser
                    ? 'bg-brand text-white shadow-sm'
                    : 'bg-surface text-ink border border-line shadow-xs'
                }`}
              >
                <MessageContent content={message.content} />

                {!isUser && Array.isArray(message.sources) && message.sources.length > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-line flex flex-col gap-2">
                    <span className="text-[11px] font-medium text-ink-muted">
                      Sources ({message.sources.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {message.sources.map((source, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onSourceClick(source)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-subtle hover:bg-brand-soft border border-line hover:border-brand/30 text-ink-secondary hover:text-ink rounded-md text-xs transition-colors cursor-pointer"
                        >
                          <FileText className="h-3 w-3 text-brand shrink-0" />
                          <span className="truncate max-w-[160px] font-medium">
                            {source.filename || 'Document'}
                          </span>
                          {source.page !== null && source.page !== undefined && (
                            <span className="text-ink-muted">p.{source.page}</span>
                          )}
                          {typeof source.relevanceScore === 'number' && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              {Math.round(source.relevanceScore * 100)}%
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!isUser && (!message.sources || message.sources.length === 0) && (
                  <div className="mt-3 pt-2.5 border-t border-line">
                    <span className="text-[11px] text-ink-muted">
                      No document sources cited for this response.
                    </span>
                  </div>
                )}
              </div>

              {!isUser && (
                <div className="flex items-center gap-1 px-1 text-ink-muted">
                  <button
                    type="button"
                    onClick={() => handleCopy(msgKey, message.content)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-subtle hover:text-ink text-[11px] font-medium transition-colors cursor-pointer"
                    title="Copy answer"
                  >
                    {copiedId === msgKey ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  {onSaveAnswer && (
                    <button
                      type="button"
                      onClick={() =>
                        onSaveAnswer(message, getPrecedingQuestion(index), msgKey)
                      }
                      disabled={isSaved}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        isSaved
                          ? 'text-brand bg-brand-soft'
                          : 'hover:bg-subtle hover:text-ink'
                      }`}
                      title={isSaved ? 'Saved' : 'Save answer'}
                    >
                      <Bookmark className="h-3 w-3" />
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>
                  )}

                  {isLast && onRegenerate && (
                    <button
                      type="button"
                      onClick={onRegenerate}
                      disabled={loading}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-subtle hover:text-ink text-[11px] font-medium transition-colors disabled:opacity-50 cursor-pointer"
                      title="Regenerate response"
                    >
                      <RotateCw className="h-3 w-3" />
                      <span>Regenerate</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {isUser && (
              <div className="w-8 h-8 rounded-lg bg-subtle text-ink-secondary border border-line flex items-center justify-center shrink-0 mt-0.5">
                <User className="h-4 w-4" />
              </div>
            )}
          </div>
        );
      })}

      {loading && (
        <div className="flex gap-3.5 justify-start">
          <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand border border-brand/20 flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4" />
          </div>
          <div className="bg-surface border border-line rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-ink-secondary shadow-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
            <span>Searching documents and generating grounded response...</span>
          </div>
        </div>
      )}
    </div>
  );
};
