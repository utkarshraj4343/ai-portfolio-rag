import { useState } from 'react'
import {
  ArrowDownRight,
  Award,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Github,
  GraduationCap,
  Linkedin,
  Mail,
  MapPin,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { EXPERIENCE, PROFILE, PROJECTS, SKILL_GROUPS } from '../data/portfolio'

function SocialIcon({ name }) {
  switch (name) {
    case 'github':
      return <Github className="h-4 w-4" />
    case 'linkedin':
      return <Linkedin className="h-4 w-4" />
    case 'code':
      return <Code2 className="h-4 w-4" />
    case 'terminal':
      return <Terminal className="h-4 w-4" />
    default:
      return <Mail className="h-4 w-4" />
  }
}

function AvatarBadge() {
  const [imgFailed, setImgFailed] = useState(false)
  const showImage = Boolean(PROFILE.avatarUrl) && !imgFailed

  return (
    <div
      className="relative h-24 w-24 shrink-0 overflow-hidden border sm:h-28 sm:w-28"
      style={{
        borderColor: 'var(--border)',
        borderRadius: 'var(--radius-card)',
        boxShadow: 'var(--shadow-sm)',
        backgroundColor: 'var(--accent)',
        color: 'var(--accent-ink)',
      }}
    >
      {showImage ? (
        <img
          src={PROFILE.avatarUrl}
          alt={PROFILE.name}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center">
          <span className="font-display text-3xl font-bold tracking-tight">
            {PROFILE.initials}
          </span>
          <span
            className="mt-0.5 text-[9px] font-medium uppercase tracking-widest opacity-80"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            DEV / AI
          </span>
        </div>
      )}
    </div>
  )
}

function SectionHeading({ index, title, subtitle }) {
  return (
    <div className="mb-6">
      <div
        className="font-mono-label text-xs font-medium uppercase tracking-widest"
        style={{ color: 'var(--accent)' }}
      >
        {index} / {title}
      </div>
      {subtitle && (
        <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
          {subtitle}
        </h2>
      )}
    </div>
  )
}

export default function PortfolioSections({ onAskAi, resumeHighlighted }) {
  const [copiedEmail, setCopiedEmail] = useState(false)

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email)
      setCopiedEmail(true)
      setTimeout(() => setCopiedEmail(false), 1800)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="space-y-16 pb-16">
      {/* ── HERO ───────────────────────────────────────────────── */}
      <section id="hero" className="pt-2">
        <div className="theme-card p-6 sm:p-9">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-xl">
              <div
                className="inline-flex items-center gap-2 border px-3 py-1 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border)',
                  borderRadius: 'var(--radius-pill)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                {PROFILE.availability}
              </div>

              <h1 className="font-display mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
                {PROFILE.name}
              </h1>
              <p
                className="mt-2 text-base font-medium sm:text-lg"
                style={{ color: 'var(--accent)' }}
              >
                {PROFILE.role}
              </p>
              <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--muted)' }}>
                {PROFILE.tagline}
              </p>

              <div
                className="mt-4 flex items-center gap-1.5 text-xs"
                style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>{PROFILE.location}</span>
              </div>
            </div>

            <AvatarBadge />
          </div>

          {/* CTAs */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onAskAi('Summarize Utkarsh Raj’s experience and top GenAI projects.')}
              className="theme-btn-primary inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 text-sm"
            >
              <Sparkles className="h-4 w-4" />
              Ask My AI
            </button>
            <a
              href="#projects"
              className="theme-btn-ghost inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium"
            >
              View Projects
              <ArrowDownRight className="h-4 w-4" />
            </a>
            <div className="flex items-center gap-2 sm:ml-auto">
              {PROFILE.socials.map((item) => (
                <a
                  key={item.label}
                  href={item.url}
                  target={item.icon === 'mail' ? undefined : '_blank'}
                  rel={item.icon === 'mail' ? undefined : 'noopener noreferrer'}
                  aria-label={item.label}
                  title={item.label}
                  className="theme-chip theme-chip-interactive inline-flex h-9 w-9 items-center justify-center"
                >
                  <SocialIcon name={item.icon} />
                </a>
              ))}
            </div>
          </div>

          {/* Highlight stats */}
          <div
            className="mt-8 grid grid-cols-2 gap-3 border-t pt-6 sm:grid-cols-4"
            style={{ borderColor: 'var(--border)' }}
          >
            {PROFILE.stats.map((stat) => (
              <div key={stat.label}>
                <div className="font-display text-2xl font-bold tracking-tight">
                  {stat.value}
                </div>
                <div
                  className="mt-0.5 text-[11px] uppercase tracking-wider"
                  style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
                >
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── EXPERIENCE / RESUME (#resume anchor for citations) ──── */}
      <section
        id="resume"
        className={`scroll-mt-24 rounded-[var(--radius-card)] transition ${
          resumeHighlighted ? 'highlight-pulse' : ''
        }`}
      >
        <SectionHeading
          index="01"
          title="Experience & Education"
          subtitle="Where I’ve built production AI systems"
        />

        <div className="space-y-4">
          {EXPERIENCE.map((exp) => (
            <article key={exp.company} className="theme-card p-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold">{exp.company}</h3>
                  <p className="text-sm font-medium" style={{ color: 'var(--accent)' }}>
                    {exp.role}
                  </p>
                </div>
                <div
                  className="text-xs"
                  style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
                >
                  {exp.duration} · {exp.location}
                </div>
              </div>

              {exp.project && (
                <p className="mt-3 text-sm font-semibold">{exp.project}</p>
              )}

              <ul
                className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed"
                style={{ color: 'var(--muted)' }}
              >
                {exp.highlights.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap gap-2">
                {exp.stack.map((tech) => (
                  <span
                    key={tech}
                    className="theme-chip px-2.5 py-0.5 text-[11px] font-medium"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </article>
          ))}

          {/* Education & Certifications */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="theme-card p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                <GraduationCap className="h-4 w-4" />
                Education
              </div>
              <h3 className="font-display mt-2 text-base font-bold">
                {PROFILE.education.school}
              </h3>
              <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
                {PROFILE.education.degree}
              </p>
              <p
                className="mt-2 text-xs font-medium"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {PROFILE.education.score} · {PROFILE.education.duration}
              </p>
            </div>

            <div className="theme-card p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                <Award className="h-4 w-4" />
                Certifications
              </div>
              <ul className="mt-2.5 space-y-2 text-sm" style={{ color: 'var(--muted)' }}>
                {PROFILE.certifications.map((cert) => (
                  <li key={cert} className="flex items-start gap-2">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <span>{cert}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── SKILLS ─────────────────────────────────────────────── */}
      <section id="skills" className="scroll-mt-24">
        <SectionHeading
          index="02"
          title="Skills"
          subtitle="Core stack & engineering toolkit"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {SKILL_GROUPS.map((group) => (
            <div key={group.category} className="theme-card p-5">
              <h3
                className="font-mono-label text-xs font-semibold uppercase tracking-widest"
                style={{ color: 'var(--accent)' }}
              >
                {group.category}
              </h3>
              <div className="mt-3.5 flex flex-wrap gap-2">
                {group.items.map((skill) => (
                  <span
                    key={skill}
                    className="theme-chip px-3 py-1 text-xs font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── PROJECTS ───────────────────────────────────────────── */}
      <section id="projects" className="scroll-mt-24">
        <SectionHeading
          index="03"
          title="Projects"
          subtitle="Selected builds & indexed repositories"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {PROJECTS.map((project) => (
            <article
              key={project.title}
              className={`theme-card theme-card-interactive flex flex-col justify-between p-6 ${
                project.featured ? 'sm:col-span-2' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-bold">
                        {project.title}
                      </h3>
                      {project.featured && (
                        <span
                          className="border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-ink)',
                            borderColor: 'var(--border)',
                            borderRadius: 'var(--radius-pill)',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          Featured
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-medium" style={{ color: 'var(--accent)' }}>
                      {project.subtitle}
                    </p>
                  </div>
                  <span
                    className="shrink-0 text-[11px]"
                    style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
                  >
                    {project.year}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {project.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {project.stack.map((tech) => (
                    <span
                      key={tech}
                      className="theme-chip px-2.5 py-0.5 text-[11px]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onAskAi(project.aiPrompt)}
                  className="theme-btn-ghost inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  Ask AI about this
                </button>
                {project.repoUrl && (
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium underline-offset-4 hover:underline"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Github className="h-3.5 w-3.5" />
                    Source
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ── CONTACT ────────────────────────────────────────────── */}
      <section id="contact" className="scroll-mt-24">
        <div className="theme-card p-6 sm:p-8">
          <SectionHeading
            index="04"
            title="Contact"
            subtitle="Let’s build something sharp together"
          />
          <p className="max-w-xl text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            Always happy to chat about AI engineering, developer tools, RAG systems, and
            full-stack product roles. Reach out directly or ask the AI assistant anything
            about my background.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={`mailto:${PROFILE.email}`}
              className="theme-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
            >
              <Mail className="h-4 w-4" />
              {PROFILE.email}
            </a>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="theme-btn-ghost inline-flex cursor-pointer items-center gap-1.5 px-4 py-2.5 text-sm font-medium"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-4 w-4" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy email
                </>
              )}
            </button>
          </div>

          <div
            className="mt-8 flex flex-col gap-2 border-t pt-5 text-xs sm:flex-row sm:items-center sm:justify-between"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--muted)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span>© {new Date().getFullYear()} {PROFILE.name}</span>
            <span>Built with React · FastAPI · Pinecone · Gemini / Groq</span>
          </div>
        </div>
      </section>
    </div>
  )
}
