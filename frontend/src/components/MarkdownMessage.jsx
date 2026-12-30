import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, Copy } from 'lucide-react'

function CodeBlock({ className, children }) {
  const [copied, setCopied] = useState(false)
  const raw = String(children ?? '').replace(/\n$/, '')
  const match = /language-(\w+)/.exec(className || '')
  const lang = match ? match[1] : 'code'

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(raw)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div
      className="my-2.5 overflow-hidden rounded-xl border"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--code-bg)',
        color: 'var(--code-ink)',
      }}
    >
      <div
        className="flex items-center justify-between border-b px-3 py-1.5 text-[11px]"
        style={{
          borderColor: 'rgba(255,255,255,0.1)',
          fontFamily: 'var(--font-mono)',
          color: 'rgba(242,239,233,0.72)',
        }}
      >
        <span>{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 transition hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed">
        <code style={{ fontFamily: 'var(--font-mono)' }}>{raw}</code>
      </pre>
    </div>
  )
}

export default function MarkdownMessage({ content, isStreaming, onJumpToResume }) {
  return (
    <div className="md-body break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href = '', children }) {
            if (href === '#resume') {
              return (
                <a
                  href="#resume"
                  onClick={(e) => {
                    e.preventDefault()
                    onJumpToResume?.()
                  }}
                >
                  {children}
                </a>
              )
            }
            const isExternal = /^https?:\/\//i.test(href)
            return (
              <a
                href={href}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                {children}
              </a>
            )
          },
          pre({ children }) {
            return <>{children}</>
          },
          code({ className, children, ...props }) {
            const isBlock = Boolean(className) || String(children).includes('\n')
            if (isBlock) {
              return <CodeBlock className={className}>{children}</CodeBlock>
            }
            return (
              <code
                {...props}
                className="rounded px-1.5 py-0.5 text-[0.82em]"
                style={{
                  backgroundColor: 'var(--code-bg)',
                  color: 'var(--code-ink)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {children}
              </code>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
      {isStreaming && <span className="streaming-cursor" aria-hidden="true" />}
    </div>
  )
}
