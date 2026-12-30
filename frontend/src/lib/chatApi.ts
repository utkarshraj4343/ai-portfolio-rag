export interface ChatHistoryMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface CitationSource {
  title: string
  url: string
  source_type: string
}

export interface SourcesPayload {
  category: 'career' | 'technical' | 'off_topic' | string
  sources: CitationSource[]
}

export interface StreamCallbacks {
  onToken: (text: string) => void
  onSources: (payload: SourcesPayload) => void
  onError: (message: string) => void
  onDone: () => void
  signal?: AbortSignal
}

export const API_BASE_URL: string = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

/**
 * Parse a single SSE event block ("event: ...\ndata: ...") into its name and payload.
 */
export function parseSseBlock(block: string): { event: string; data: string } | null {
  let event = 'message'
  const dataLines: string[] = []

  for (const rawLine of block.split(/\r?\n/)) {
    const line = rawLine.trimEnd()
    if (!line || line.startsWith(':')) continue
    if (line.startsWith('event:')) {
      event = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trim())
    }
  }

  if (dataLines.length === 0) return null
  return { event, data: dataLines.join('\n') }
}

export async function checkBackendHealth(): Promise<{
  status: string
  llm_provider?: string
  router_model?: string
  generation_model?: string
  pinecone_index?: string
}> {
  const response = await fetch(`${API_BASE_URL}/api/health`)
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return response.json()
}

export async function streamChatMessage(
  message: string,
  history: ChatHistoryMessage[],
  callbacks: StreamCallbacks,
): Promise<void> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history }),
      signal: callbacks.signal,
    })
  } catch {
    if (callbacks.signal?.aborted) return
    callbacks.onError(
      `Could not reach the AI server. Make sure FastAPI is running on ${API_BASE_URL}.`,
    )
    callbacks.onDone()
    return
  }

  if (response.status === 429) {
    let rateMessage =
      "You've reached the rate limit (15 questions per hour). Please wait a bit and try again."
    try {
      const payload = await response.json()
      if (payload?.message) rateMessage = payload.message
    } catch {
      // keep default friendly message
    }
    callbacks.onError(rateMessage)
    callbacks.onDone()
    return
  }

  if (!response.ok || !response.body) {
    let detail = `Server returned HTTP ${response.status}.`
    try {
      const payload = await response.json()
      if (payload?.detail) detail = payload.detail
    } catch {
      // ignore non-JSON body
    }
    callbacks.onError(detail)
    callbacks.onDone()
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let sawDone = false

  const handleBlock = (block: string) => {
    const parsed = parseSseBlock(block)
    if (!parsed) return

    if (parsed.event === 'token') {
      try {
        const payload = JSON.parse(parsed.data)
        if (typeof payload?.text === 'string' && payload.text) {
          callbacks.onToken(payload.text)
        }
      } catch {
        // ignore malformed frame
      }
    } else if (parsed.event === 'sources') {
      try {
        const payload = JSON.parse(parsed.data)
        callbacks.onSources({
          category: payload?.category ?? 'unknown',
          sources: Array.isArray(payload?.sources) ? payload.sources : [],
        })
      } catch {
        // ignore malformed frame
      }
    } else if (parsed.event === 'error') {
      try {
        const payload = JSON.parse(parsed.data)
        callbacks.onError(payload?.error || 'Something went wrong while generating a reply.')
      } catch {
        callbacks.onError('Something went wrong while generating a reply.')
      }
    } else if (parsed.event === 'done') {
      sawDone = true
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''

      for (const block of blocks) {
        handleBlock(block)
      }
    }

    if (buffer.trim()) {
      handleBlock(buffer)
    }
  } catch {
    if (!callbacks.signal?.aborted) {
      callbacks.onError('The response stream was interrupted. Please try again.')
    }
  } finally {
    if (!callbacks.signal?.aborted || sawDone) {
      callbacks.onDone()
    }
  }
}
