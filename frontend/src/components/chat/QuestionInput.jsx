import React, { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';

export const QuestionInput = ({ onSend, disabled }) => {
  const [text, setText] = useState('');
  const textareaRef = useRef(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [text]);

  const handleSend = () => {
    if (text.trim() && !disabled) {
      onSend(text.trim());
      setText('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full">
      <div className="bg-surface border border-line focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15 rounded-xl px-3.5 py-2.5 flex items-end gap-3 shadow-xs transition-all">
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question about company policies or documents... (Shift + Enter for new line)"
          disabled={disabled}
          className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none resize-none min-h-[24px] max-h-[160px] py-1"
        />

        <button
          type="button"
          onClick={handleSend}
          disabled={disabled || !text.trim()}
          className={`flex items-center justify-center h-8 w-8 rounded-lg transition-colors shrink-0 ${
            text.trim() && !disabled
              ? 'bg-brand text-white hover:bg-brand-hover cursor-pointer shadow-xs'
              : 'bg-subtle text-ink-muted pointer-events-none'
          }`}
          title="Send message"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
