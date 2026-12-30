import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  BookOpen,
  Code2,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react'
import { STARTER_QUESTIONS } from '../data/portfolio'
import { streamChatMessage } from '../lib/chatApi'
import MarkdownMessage from './MarkdownMessage'

const COLD_START_DELAY_MS = 3000

function sourceIcon(sourceType) {
  switch (sourceType) {
    case 'resume':
      return FileText
    case 'github_readme':
      return BookOpen
    case 'github_code':
      return Code2
    default:
      return StickyNote
  }
}

function CitationChip({ source, onJumpToResume }) {
  const Icon = sourceIcon(source.source_type)
  const isResume = source.url === '#resume'
  const isExternal = /^https?:\/\//i.test(source.url)

  const content = (
    <>
      <Icon className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
      <span className="max-w-[180px] truncate">{source.title}</span>
      {isExternal && <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-60" />}
    </>
  )

  if (isResume) {
    return (
      <button
        type="button"
        onClick={() => onJumpToResume?.()}
        className="theme-chip theme-chip-interactive inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium"
        style={{ fontFamily: 'var(--font-mono)' }}
        title="Jump to Resume / Experience"
      >
        {content}
      </button>
    )
  }

  return (
    <a
      href={source.url}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      className="theme-chip theme-chip-interactive inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium"
      style={{ fontFamily: 'var(--font-mono)' }}
      title={source.url}
    >
      {content}
    </a>
  )
}

function RouteBadge({ category }) {
  if (!category || category === 'unknown') return null
  const label =
    category === 'career'
      ? 'career'
      : category === 'technical'
        ? 'technical'
        : 'off-topic'
  return (
    <span
      className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider"
      style={{
        backgroundColor: 'var(--accent-2-soft)',
        color: 'var(--accent-2)',
        fontFamily: 'var(--font-mono)',
      }}
    >
      {label}
    </span>
  )
}

export default function ChatPanel({
  backendStatus,
  onJumpToResume,
  pendingPrompt,
  onPendingPromptHandled,
  onCloseMobile,
  isMobileDrawer = false,
}) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [isWaking, setIsWaking] = useState(false)
  const abortRef = useRef(null)
  const wakingTimerRef = useRef(null)
  const scrollContainerRef = useRef(null)
  const shouldAutoScrollRef = useRef(true)
  const nextIdRef = useRef(1)

  const clearWakingTimer = () => {
    if (wakingTimerRef.current) {
      clearTimeout(wakingTimerRef.current)
      wakingTimerRef.current = null
    }
    setIsWaking(false)
  }

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      clearWakingTimer()
    }
  }, [])

  // Smart auto-scroll when new tokens arrive (only if user hasn't scrolled far up)
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el || !shouldAutoScrollRef.current) return
    el.scrollTop = el.scrollHeight
  }, [messages, isWaking])

  const handleScroll = () => {
    const el = scrollContainerRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    shouldAutoScrollRef.current = distanceFromBottom < 80
  }

  const sendMessage = async (rawText) => {
    const text = (rawText ?? input).trim()
    if (!text || isStreaming) return

    const history = messages
      .filter((m) => !m.error && m.content.trim().length > 0)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }))

    const userId = nextIdRef.current++
    const botId = nextIdRef.current++

    setInput('')
    shouldAutoScrollRef.current = true
    setMessages((prev) => [
      ...prev,
      { id: userId, role: 'user', content: text },
      { id: botId, role: 'assistant', content: '', sources: [], category: null, error: null },
    ])

    setIsStreaming(true)
    clearWakingTimer()
    let gotFirstToken = false
    wakingTimerRef.current = setTimeout(() => {
      if (!gotFirstToken) setIsWaking(true)
    }, COLD_START_DELAY_MS)

    const controller = new AbortController()
    abortRef.current = controller

    await streamChatMessage(text, history, {
      signal: controller.signal,
      onToken(token) {
        if (!gotFirstToken) {
          gotFirstToken = true
          clearWakingTimer()
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === botId ? { ...m, content: m.content + token } : m)),
        )
      },
      onSources({ category, sources }) {
        setMessages((prev) =>
          prev.map((m) => (m.id === botId ? { ...m, category, sources } : m)),
        )
      },
      onError(errMsg) {
        gotFirstToken = true
        clearWakingTimer()
        setMessages((prev) =>
          prev.map((m) => (m.id === botId ? { ...m, error: errMsg } : m)),
        )
      },
      onDone() {
        clearWakingTimer()
        setIsStreaming(false)
        abortRef.current = null
      },
    })
  }

  // Triggered when user clicks "Ask AI about this" on a project card
  useEffect(() => {
    if (!pendingPrompt?.text || isStreaming) return
    onPendingPromptHandled?.()
    sendMessage(pendingPrompt.text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt?.id])

  const handleStop = () => {
    abortRef.current?.abort()
    abortRef.current = null
    clearWakingTimer()
    setIsStreaming(false)
  }

  const handleClear = () => {
    handleStop()
    setMessages([])
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const statusColor =
    backendStatus.state === 'connected'
      ? '#22c55e'
      : backendStatus.state === 'error'
        ? '#ef4444'
        : 'var(--accent)'

  const statusLabel =
    backendStatus.state === 'connected'
      ? 'RAG online'
      : backendStatus.state === 'error'
        ? 'API offline'
        : 'Checking...'

  return (
    <div
      className={`theme-panel flex flex-col overflow-hidden ${
        isMobileDrawer ? 'h-full rounded-none border-y-0 border-r-0' : 'h-[620px] lg:h-[calc(100vh-5.5rem)]'
      }`}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between border-b px-4 py-3.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center border"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
              borderColor: 'var(--border)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold leading-tight">Ask My AI</h2>
            <div
              className="mt-0.5 flex items-center gap-1.5 text-[11px]"
              style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: statusColor }}
              />
              <span>{statusLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="theme-btn-ghost inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs"
              title="Clear conversation"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="theme-btn-ghost inline-flex cursor-pointer items-center justify-center p-1.5"
              aria-label="Close AI chat"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="chat-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-between gap-6 py-2">
            <div>
              <p
                className="font-mono-label text-[11px] uppercase tracking-widest"
                style={{ color: 'var(--accent)' }}
              >
                RAG-powered portfolio assistant
              </p>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                Ask anything about Utkarsh&apos;s experience, skills, education, or GitHub
                repositories. Answers stream live with clickable source citations.
              </p>
            </div>

            <div className="space-y-2">
              <p
                className="font-mono-label text-[11px] uppercase tracking-wider"
                style={{ color: 'var(--muted)' }}
              >
                Try asking
              </p>
              <div className="flex flex-col gap-2">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="theme-chip theme-chip-interactive cursor-pointer px-3.5 py-2.5 text-left text-xs font-medium leading-snug"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isLast = idx === messages.length - 1
            const activeStream = isStreaming && isLast && msg.role === 'assistant'

            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div
                    className="max-w-[85%] rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed"
                    style={{
                      backgroundColor: 'var(--user-bubble-bg)',
                      color: 'var(--user-bubble-ink)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    {msg.content}
                  </div>
                </div>
              )
            }

            return (
              <div key={msg.id} className="flex flex-col items-start gap-2">
                <div
                  className="w-full max-w-[96%] rounded-2xl border px-3.5 py-3"
                  style={{
                    backgroundColor: 'var(--bot-bubble-bg)',
                    color: 'var(--bot-bubble-ink)',
                    borderColor: 'var(--border)',
                  }}
                >
                  {msg.error ? (
                    <div className="flex items-start gap-2 text-xs leading-relaxed text-rose-500">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{msg.error}</span>
                    </div>
                  ) : msg.content ? (
                    <MarkdownMessage
                      content={msg.content}
                      isStreaming={activeStream}
                      onJumpToResume={onJumpToResume}
                    />
                  ) : activeStream ? (
                    <div
                      className="flex items-center gap-2 text-xs"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--accent)' }} />
                      <span>{isWaking ? 'Waking up the server...' : 'Searching portfolio...'}</span>
                    </div>
                  ) : null}
                </div>

                {/* Citation chips & route badge */}
                {!activeStream && !msg.error && (msg.category || msg.sources?.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 px-0.5">
                    <RouteBadge category={msg.category} />
                    {msg.sources?.map((src) => (
                      <CitationChip
                        key={`${src.source_type}-${src.url}-${src.title}`}
                        source={src}
                        onJumpToResume={onJumpToResume}
                      />
                    ))}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Cold-start notice if waiting > 3s */}
      {isStreaming && isWaking && (
        <div
          className="border-t px-4 py-1.5 text-[11px]"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--ink)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          Waking up the server — first reply may take a few seconds...
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          sendMessage()
        }}
        className="border-t p-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about projects, RAG, experience..."
            maxLength={1500}
            className="max-h-28 min-h-[44px] flex-1 resize-none border px-4 py-2.5 text-sm leading-[22px] outline-none transition"
            style={{
              backgroundColor: 'var(--surface-alt)',
              color: 'var(--ink)',
              borderColor: 'var(--border)',
              borderRadius: '20px',
              caretColor: 'var(--accent)',
            }}
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={handleStop}
              className="theme-btn-ghost inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center"
              aria-label="Stop generating"
              title="Stop generating"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="theme-btn-primary inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center"
              aria-label="Send message"
              title="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
        <p
          className="mt-2 px-1 text-[10px]"
          style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
        >
          Enter to send · Grounded answers via Gemini / Groq fallback
        </p>
      </form>
    </div>
  )
}
