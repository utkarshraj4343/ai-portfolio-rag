import { useEffect, useState } from 'react'
import { MessageSquare, Moon, Sparkles, Sun } from 'lucide-react'
import ChatPanel from './components/ChatPanel'
import PortfolioSections from './components/PortfolioSections'
import { PROFILE } from './data/portfolio'
import { checkBackendHealth } from './lib/chatApi'

const THEME_STORAGE_KEY = 'portfolio-theme'

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY)
      return saved === 'zine' || saved === 'lab' ? saved : 'lab'
    } catch {
      return 'lab'
    }
  })

  const [backendStatus, setBackendStatus] = useState({
    state: 'loading',
    info: null,
  })
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [pendingPrompt, setPendingPrompt] = useState(null)
  const [resumeHighlighted, setResumeHighlighted] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore storage restrictions
    }
  }, [theme])

  useEffect(() => {
    let active = true
    checkBackendHealth()
      .then((info) => {
        if (active) setBackendStatus({ state: 'connected', info })
      })
      .catch(() => {
        if (active) setBackendStatus({ state: 'error', info: null })
      })
    return () => {
      active = false
    }
  }, [])

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'lab' ? 'zine' : 'lab'))
  }

  const handleAskAi = (promptText) => {
    setPendingPrompt({ id: Date.now(), text: promptText })
    if (window.innerWidth < 1024) {
      setMobileChatOpen(true)
    } else {
      document.getElementById('desktop-chat-anchor')?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      })
    }
  }

  const handleJumpToResume = () => {
    setMobileChatOpen(false)
    const el = document.getElementById('resume')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setResumeHighlighted(false)
      requestAnimationFrame(() => {
        setResumeHighlighted(true)
        setTimeout(() => setResumeHighlighted(false), 1400)
      })
    }
  }

  return (
    <div className="min-h-screen">
      {/* Sticky Top Navbar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          borderColor: 'var(--border)',
          backgroundColor:
            theme === 'lab' ? 'rgba(17, 19, 18, 0.82)' : 'rgba(250, 249, 245, 0.92)',
        }}
      >
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between px-4 sm:px-6">
          <a href="#hero" className="flex items-center gap-2.5">
            <span
              className="flex h-7 w-7 items-center justify-center border text-xs font-bold"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
                borderColor: 'var(--border)',
                borderRadius: 'var(--radius-pill)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {PROFILE.initials}
            </span>
            <span className="font-display text-sm font-bold tracking-tight sm:text-base">
              {PROFILE.name}
            </span>
          </a>

          <nav className="hidden items-center gap-5 text-xs font-medium md:flex" style={{ fontFamily: 'var(--font-mono)' }}>
            <a href="#resume" className="transition hover:opacity-70">
              Resume
            </a>
            <a href="#skills" className="transition hover:opacity-70">
              Skills
            </a>
            <a href="#projects" className="transition hover:opacity-70">
              Projects
            </a>
            <a href="#contact" className="transition hover:opacity-70">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="theme-btn-ghost inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
              style={{ fontFamily: 'var(--font-mono)' }}
              title={
                theme === 'lab'
                  ? 'Switch to Neo-Brutalist Zine (Light)'
                  : 'Switch to Tactile Glass Lab (Dark)'
              }
            >
              {theme === 'lab' ? (
                <>
                  <Sun className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  <span>Zine</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>Lab</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileChatOpen(true)}
              className="theme-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs lg:hidden"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask AI
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Layout: Portfolio Left + Docked AI Copilot Right */}
      <main className="mx-auto max-w-[1380px] px-4 pt-6 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_430px]">
          <div>
            <PortfolioSections
              onAskAi={handleAskAi}
              resumeHighlighted={resumeHighlighted}
            />
          </div>

          <aside id="desktop-chat-anchor" className="hidden lg:block">
            <div className="sticky top-[4.5rem]">
              <ChatPanel
                backendStatus={backendStatus}
                onJumpToResume={handleJumpToResume}
                pendingPrompt={pendingPrompt}
                onPendingPromptHandled={() => setPendingPrompt(null)}
              />
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Floating Chat Trigger */}
      {!mobileChatOpen && (
        <button
          type="button"
          onClick={() => setMobileChatOpen(true)}
          className="theme-btn-primary fixed bottom-5 right-5 z-40 inline-flex cursor-pointer items-center gap-2 px-4 py-3 text-sm lg:hidden"
          aria-label="Open Ask My AI chat"
        >
          <MessageSquare className="h-4 w-4" />
          Ask My AI
        </button>
      )}

      {/* Mobile Slide-Over Chat Drawer */}
      {mobileChatOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileChatOpen(false)}
          />
          <div className="relative h-full w-full max-w-md">
            <ChatPanel
              isMobileDrawer
              backendStatus={backendStatus}
              onJumpToResume={handleJumpToResume}
              onCloseMobile={() => setMobileChatOpen(false)}
              pendingPrompt={pendingPrompt}
              onPendingPromptHandled={() => setPendingPrompt(null)}
            />
          </div>
        </div>
      )}
    </div>
  )
}
