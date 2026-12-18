import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Trash2,
  PanelRightOpen,
  PanelRightClose,
  AlertCircle,
  Sparkles,
  MessageSquare,
  FileText,
  Clock,
  Eraser,
} from 'lucide-react';
import { ChatWindow } from '../components/chat/ChatWindow';
import { QuestionInput } from '../components/chat/QuestionInput';
import { SuggestedQuestions } from '../components/chat/SuggestedQuestions';
import { SourcesPanel } from '../components/sources/SourcesPanel';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { Modal } from '../components/common/Modal';
import {
  chatApi,
  historyApi,
  documentApi,
  savedAnswersApi,
  extractErrorMessage,
} from '../api/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeConvoId = searchParams.get('c');

  const [messages, setMessages] = useState([]);
  const [sources, setSources] = useState([]);
  const [activeSource, setActiveSource] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingConvo, setLoadingConvo] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showSources, setShowSources] = useState(true);
  const [mobileSourceModalOpen, setMobileSourceModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingConvo, setDeletingConvo] = useState(false);

  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [recentChats, setRecentChats] = useState([]);
  const [savedMessageIds, setSavedMessageIds] = useState(new Set());
  const chatEndRef = useRef(null);

  // Fetch authorized documents and recent chats on mount
  useEffect(() => {
    const loadContext = async () => {
      try {
        const [docList, chatList] = await Promise.all([
          documentApi.getDocuments(),
          historyApi.getHistory(),
        ]);
        setDocuments((docList || []).filter((d) => d.status === 'completed'));
        setRecentChats((chatList || []).slice(0, 4));
      } catch (err) {
        console.error('Failed to load workspace context:', err);
      }
    };
    loadContext();
  }, [activeConvoId]);

  // Load conversation when activeConvoId changes
  useEffect(() => {
    const loadConversation = async () => {
      if (!activeConvoId) {
        setMessages([]);
        setSources([]);
        setActiveSource(null);
        setErrorMsg('');
        return;
      }

      setLoadingConvo(true);
      setErrorMsg('');
      try {
        const convo = await historyApi.getConversation(activeConvoId);
        setMessages(convo.messages || []);
        if (convo.documentId) {
          setSelectedDocId(convo.documentId);
        }

        const assistantMsgs = (convo.messages || []).filter(
          (m) => m.sender === 'assistant' || m.role === 'assistant'
        );
        if (assistantMsgs.length > 0) {
          const lastMsg = assistantMsgs[assistantMsgs.length - 1];
          setSources(lastMsg.sources || []);
        } else {
          setSources([]);
        }
        setActiveSource(null);
      } catch (err) {
        setErrorMsg(extractErrorMessage(err, 'Failed to load conversation.'));
        setSearchParams({});
      } finally {
        setLoadingConvo(false);
      }
    };

    loadConversation();
  }, [activeConvoId, setSearchParams]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = async (text) => {
    if (!text.trim() || loading) return;

    setLoading(true);
    setErrorMsg('');

    const tempUserId = `user-${Date.now()}`;
    const userMessage = {
      id: tempUserId,
      sender: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const res = await chatApi.sendMessage(
        text,
        activeConvoId || undefined,
        selectedDocId || null
      );

      const assistantMessage = {
        id: res.assistantMessage?._id || `ai-${Date.now()}`,
        sender: 'assistant',
        content: res.answer,
        sources: res.sources || [],
        createdAt: res.assistantMessage?.createdAt || new Date().toISOString(),
      };

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === tempUserId && res.userMessage?._id
            ? { ...m, id: res.userMessage._id }
            : m
        ),
        assistantMessage,
      ]);
      setSources(res.sources || []);
      setActiveSource(null);

      if (!activeConvoId && res.conversationId) {
        setSearchParams({ c: res.conversationId });
      }
    } catch (err) {
      // Remove optimistic user message since backend rolls back failed turns
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
      setErrorMsg(
        extractErrorMessage(
          err,
          'Unable to reach the AI knowledge service. Please verify backend services are running.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!activeConvoId || loading) return;

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await chatApi.regenerateMessage(
        activeConvoId,
        selectedDocId || null
      );

      setMessages((prev) => {
        const next = [...prev];
        if (
          next.length > 0 &&
          (next[next.length - 1].sender === 'assistant' ||
            next[next.length - 1].role === 'assistant')
        ) {
          next.pop();
        }
        return [
          ...next,
          {
            id: res.assistantMessage?._id || `ai-${Date.now()}`,
            sender: 'assistant',
            content: res.answer,
            sources: res.sources || [],
            createdAt: res.assistantMessage?.createdAt || new Date().toISOString(),
          },
        ];
      });
      setSources(res.sources || []);
      setActiveSource(null);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to regenerate response.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAnswer = async (message, questionText, msgKey) => {
    try {
      await savedAnswersApi.saveAnswer({
        chatId: activeConvoId || undefined,
        question: questionText,
        answer: message.content,
        sources: message.sources || [],
      });
      setSavedMessageIds((prev) => new Set([...prev, msgKey]));
      toast.success('Answer saved to Saved Answers.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save answer.'));
    }
  };

  const handleDeleteConversation = async () => {
    if (!activeConvoId) {
      setMessages([]);
      setSources([]);
      setConfirmDeleteOpen(false);
      return;
    }

    setDeletingConvo(true);
    try {
      await historyApi.deleteConversation(activeConvoId);
      setSearchParams({});
      setMessages([]);
      setSources([]);
      toast.success('Conversation deleted.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete conversation.'));
    } finally {
      setDeletingConvo(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleNewChat = () => {
    setSearchParams({});
    setMessages([]);
    setSources([]);
    setActiveSource(null);
    setErrorMsg('');
  };

  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Main Chat Pane */}
      <div className="flex-1 flex flex-col h-full min-w-0 bg-app">
        {/* Toolbar */}
        <div className="h-12 border-b border-line bg-surface flex items-center justify-between px-4 sm:px-6 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <label htmlFor="doc-scope" className="text-xs font-medium text-ink-muted shrink-0">
              Scope:
            </label>
            <select
              id="doc-scope"
              value={selectedDocId || ''}
              onChange={(e) => setSelectedDocId(e.target.value || null)}
              className="bg-app border border-line text-xs text-ink px-2.5 py-1.5 rounded-lg focus:outline-none focus:border-brand cursor-pointer font-medium max-w-[200px] sm:max-w-[260px] truncate"
            >
              <option value="">All Authorized Documents ({documents.length})</option>
              {documents.map((d) => (
                <option key={d._id || d.id} value={d._id || d.id}>
                  {d.filename}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasMessages && (
              <>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink px-2.5 py-1.5 rounded-lg hover:bg-subtle border border-line transition-colors cursor-pointer"
                  title="Clear current view / New chat"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
                {activeConvoId && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-red-500 px-2.5 py-1.5 rounded-lg hover:bg-red-500/10 border border-line transition-colors cursor-pointer"
                    title="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileSourceModalOpen(true);
                } else {
                  setShowSources(!showSources);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink px-2.5 py-1.5 rounded-lg hover:bg-subtle border border-line transition-colors cursor-pointer"
              title={showSources ? 'Hide Sources' : 'Show Sources'}
            >
              {showSources ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                Sources{sources.length > 0 ? ` (${sources.length})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="mx-4 sm:mx-6 mt-4 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs px-4 py-3 rounded-lg flex items-center gap-2.5 shrink-0">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="flex-1 font-medium">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg('')}
              className="font-semibold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Chat Area or Employee Home Welcome */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {loadingConvo ? (
            <div className="max-w-4xl mx-auto p-6 space-y-4">
              <div className="h-14 bg-subtle rounded-xl animate-pulse w-2/3 ml-auto" />
              <div className="h-28 bg-subtle rounded-xl animate-pulse w-3/4" />
            </div>
          ) : hasMessages ? (
            <ChatWindow
              messages={messages}
              loading={loading}
              onRegenerate={activeConvoId ? handleRegenerate : null}
              onSaveAnswer={handleSaveAnswer}
              savedMessageIds={savedMessageIds}
              onSourceClick={(s) => {
                setActiveSource(s);
                if (window.innerWidth < 768) {
                  setMobileSourceModalOpen(true);
                } else {
                  setShowSources(true);
                }
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center min-h-full px-4 sm:px-6 py-10 max-w-2xl mx-auto">
              <div className="p-3 rounded-xl bg-brand-soft border border-brand/20 text-brand mb-4">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-semibold text-ink text-center">
                Welcome{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary text-center leading-relaxed mt-1.5 mb-6 max-w-lg">
                Ask questions across your organization&apos;s indexed policies and handbooks. Every response is grounded in retrieved document chunks with source citations.
              </p>

              {/* Knowledge Base Pill Summary */}
              <div className="flex flex-wrap items-center justify-center gap-2 mb-6 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-line">
                  <FileText className="h-3.5 w-3.5 text-brand" />
                  <span>{documents.length} indexed {documents.length === 1 ? 'document' : 'documents'} available</span>
                </span>
              </div>

              <SuggestedQuestions onSelectQuestion={handleSendMessage} />

              {recentChats.length > 0 && (
                <div className="w-full mt-8 pt-6 border-t border-line">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium text-ink-muted flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      Recent Conversations
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('/history')}
                      className="text-xs font-medium text-brand hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {recentChats.map((chat) => (
                      <button
                        key={chat.id}
                        type="button"
                        onClick={() => setSearchParams({ c: chat.id })}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-surface hover:bg-subtle border border-line text-left transition-colors cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-brand shrink-0" />
                        <span className="text-xs font-medium text-ink truncate">
                          {chat.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Message Composer */}
        <div className="p-3 sm:p-4 border-t border-line bg-surface/60 shrink-0">
          <QuestionInput onSend={handleSendMessage} disabled={loading} />
        </div>
      </div>

      {/* Desktop Right Sources Sidebar */}
      {showSources && (
        <div className="hidden md:block shrink-0 h-full">
          <SourcesPanel
            sources={sources}
            activeSource={activeSource}
            onClearActive={() => setActiveSource(null)}
            onSelectSource={(s) => setActiveSource(s)}
          />
        </div>
      )}

      {/* Mobile Sources Modal */}
      <Modal
        isOpen={mobileSourceModalOpen}
        onClose={() => setMobileSourceModalOpen(false)}
        title="Retrieved Sources"
      >
        {activeSource ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink text-xs">{activeSource.filename}</span>
              {activeSource.page && (
                <span className="text-xs text-ink-muted">Page {activeSource.page}</span>
              )}
            </div>
            <p className="text-xs text-ink-secondary whitespace-pre-wrap leading-relaxed bg-subtle p-3 rounded-lg border border-line">
              {activeSource.preview || 'No excerpt preview available.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveSource(null)}
              className="text-xs font-medium text-brand hover:underline"
            >
              View all citations ({sources.length})
            </button>
          </div>
        ) : sources.length > 0 ? (
          <div className="space-y-2.5">
            {sources.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveSource(s)}
                className="w-full text-left p-3 rounded-lg border border-line bg-app hover:bg-subtle"
              >
                <div className="text-xs font-medium text-ink">{s.filename}</div>
                <div className="text-[11px] text-ink-muted mt-0.5">
                  {s.page ? `Page ${s.page}` : 'Page N/A'}
                  {typeof s.relevanceScore === 'number'
                    ? ` • ${Math.round(s.relevanceScore * 100)}% relevance`
                    : ''}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-secondary">No sources cited yet.</p>
        )}
      </Modal>

      <ConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteConversation}
        loading={deletingConvo}
        title="Delete conversation"
        message="This will permanently delete this conversation and all its messages. This cannot be undone."
        confirmLabel="Delete"
      />
    </div>
  );
};
