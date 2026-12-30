# Phase 1 Walkthrough — AI-Powered Personal Portfolio with RAG

This guide explains **everything built and configured so far** in plain, practical terms before we start Phase 2 (data ingestion, embeddings, Pinecone vector search, and RAG chat).

---

## 1. Big Picture Architecture

Right now, Phase 1 gives you a working **full-stack monorepo** with two separate apps that talk to each other over HTTP:

```mermaid
flowchart LR
    User["You / Browser"] --> FE["Frontend (Vite + React)\nhttp://localhost:5173"]
    FE -->|"GET /api/health (CORS)"| BE["Backend (FastAPI + Uvicorn)\nhttp://localhost:8000"]
    BE --> ENV["backend/.env\n(Secrets & Config)"]
    DATA["backend/data/\nresume.md + github_repos.md"] -.->|"Used in Phase 2"| BE
    BE -.->|"Phase 2: Embeddings & LLM"| GEM["Google Gemini / Groq"]
    BE -.->|"Phase 2: Vector Search"| PC["Pinecone Index\n(portfolio-rag)"]
    BE -.->|"Phase 2: Fetch READMEs"| GH["GitHub API"]
```

- **Solid lines** = working today (Phase 1).
- **Dotted lines** = wired into dependencies/env config, ready to build in Phase 2.

---

## 2. Project Folder Structure

```text
genai-prj-001/
├── .gitignore                 # Tells Git which files/folders NOT to commit
├── PHASE_1_GUIDE.md           # This guide
├── backend/
│   ├── .env                   # Your REAL API keys (ignored by Git — never share!)
│   ├── .env.example           # Safe template listing required env vars
│   ├── .venv/                 # Isolated Python virtual environment (auto-created)
│   ├── __pycache__/           # Python compiled bytecode cache (auto-created)
│   ├── data/                  # Your portfolio knowledge base (for Phase 2 RAG)
│   │   ├── github_repos.md    # 4 GitHub repo URLs to fetch metadata/READMEs from
│   │   └── resume.md          # Your resume in Markdown format
│   ├── main.py                # FastAPI server entry point
│   └── requirements.txt       # Python dependency list
└── frontend/
    ├── dist/                  # Production build output from `npm run build`
    ├── node_modules/          # Installed npm packages (auto-created)
    ├── index.html             # Single HTML page React mounts into
    ├── package.json           # Frontend scripts & dependencies
    ├── package-lock.json      # Exact locked versions of npm packages
    ├── vite.config.js         # Vite + React + Tailwind v4 configuration
    └── src/
        ├── index.css          # Loads Tailwind CSS v4
        ├── main.jsx           # React bootstrap file
        └── App.jsx            # Main UI component (Phase 1 health check dashboard)
```

> **Why a monorepo?** Keeping `frontend/` and `backend/` in one root folder lets you manage, version, and run the entire portfolio project from one workspace while keeping Python and JavaScript dependencies cleanly separated.

---

## 3. Root `.gitignore` — Protecting Secrets & Keeping Git Clean

[.gitignore](file:///c:/Users/Asus/Desktop/genai-prj-001/.gitignore) prevents sensitive or bulky generated folders from ever being uploaded to GitHub:

| Pattern | Why It Is Ignored |
| --- | --- |
| `.env`, `.env.*` | Protects your API keys (`backend/.env`). |
| `!.env.example`, `!backend/.env.example` | Exceptions that **allow** committing the safe template file with placeholder values. |
| `node_modules/` | Huge folder; anyone can recreate it with `npm install`. |
| `dist/`, `dist-ssr/` | Build artifacts recreated by `npm run build`. |
| `.venv/`, `venv/`, `env/` | Local Python virtual environments; recreated via `requirements.txt`. |
| `__pycache__/`, `*.py[cod]` | Temporary Python bytecode files. |
| `.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db` | Personal editor and OS clutter. |

---

## 4. Backend Explained (`/backend`)

### 4.1 `backend/requirements.txt` — What Each Package Does

Every line in [requirements.txt](file:///c:/Users/Asus/Desktop/genai-prj-001/backend/requirements.txt) was installed inside `backend/.venv` so it does not pollute your global Python installation:

| Package | Installed Version | Role in This Project |
| --- | --- | --- |
| `fastapi` | `0.168.3` | Web framework for defining API routes (`/api/health`, later `/api/chat`, `/api/ingest`) and auto-generating OpenAPI docs at `/docs`. |
| `uvicorn[standard]` | `0.58.0` | ASGI web server that actually runs the FastAPI app and supports `--reload` for live development. |
| `pydantic` | `2.14.4` | Data validation & response schemas (e.g., `HealthResponse`). Guarantees your API sends/receives well-typed JSON. |
| `google-genai` | `3.12.0` | **Official modern Google Gen AI SDK** (replaces deprecated `google-generativeai`). Used in Phase 2 for embeddings and Gemini text generation. |
| `pinecone` | `11.1.0` | Official Pinecone vector database SDK. Stores and searches vector embeddings of your resume and GitHub repos. |
| `slowapi` | `0.1.10` | Rate limiting middleware to protect your API (and LLM quota) from spam or excessive requests. |
| `python-dotenv` | `1.2.4` | Reads key-value pairs from `backend/.env` into environment variables (`os.getenv(...)`). |
| `httpx` | `0.29.0` | Modern async-capable HTTP client. Used in Phase 2 to call external APIs like GitHub (and Groq if selected). |

> **Why `.venv`?** A virtual environment keeps this project's exact package versions isolated from every other Python project on your PC. Notice we run `.\.venv\Scripts\uvicorn.exe` instead of global `uvicorn`.

---

### 4.2 `backend/.env.example` vs. `backend/.env`

- **[.env.example](file:///c:/Users/Asus/Desktop/genai-prj-001/backend/.env.example)** is safe to share and commit — it documents what variables the app expects.
- **`backend/.env`** is your private local file containing the real keys (loaded at startup, ignored by Git).

What each variable controls:

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Authenticates with Google Gemini API (used for embeddings and/or chat generation). |
| `LLM_PROVIDER` | Selects which LLM generates answers: `gemini` (default) or `groq`. |
| `GROQ_API_KEY` | Optional API key when `LLM_PROVIDER=groq`. |
| `PINECONE_API_KEY` | Authenticates with your Pinecone project. |
| `PINECONE_INDEX_NAME` | Target vector index name (`portfolio-rag`). |
| `GITHUB_TOKEN` | Optional GitHub token for higher rate limits and private repo access when reading repos from `github_repos.md`. |

---

### 4.3 `backend/main.py` — Line-by-Line Concepts

Let's walk through [main.py](file:///c:/Users/Asus/Desktop/genai-prj-001/backend/main.py):

1. **Loading environment variables**
   ```python
   load_dotenv()
   ```
   Reads `backend/.env` immediately on startup so `os.getenv("LLM_PROVIDER")` and other keys are available everywhere.

2. **Rate limiter setup (`slowapi`)**
   ```python
   limiter = Limiter(key_func=get_remote_address)
   app.state.limiter = limiter
   app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
   ```
   Tracks requests by the caller's IP address (`get_remote_address`). If someone exceeds the allowed rate, FastAPI automatically returns HTTP `429 Too Many Requests`.

3. **FastAPI app creation**
   ```python
   app = FastAPI(title="AI Portfolio RAG API", version="0.1.0", ...)
   ```
   Creates the application instance and configures metadata shown in the interactive Swagger UI at `http://localhost:8000/docs`.

4. **CORS middleware**
   ```python
   app.add_middleware(
       CORSMiddleware,
       allow_origins=["http://localhost:5173"],
       allow_credentials=True,
       allow_methods=["*"],
       allow_headers=["*"],
   )
   ```
   Browsers enforce the **Same-Origin Policy**: JavaScript running on `http://localhost:5173` (frontend) is blocked from reading responses from `http://localhost:8000` (backend) *unless* the backend explicitly sends permission headers (`Access-Control-Allow-Origin: http://localhost:5173`). That is what `CORSMiddleware` handles.

5. **Typed response model (`Pydantic`)**
   ```python
   class HealthResponse(BaseModel):
       status: str
       service: str
       llm_provider: str
       pinecone_index: str
       timestamp: str
   ```
   Guarantees `/api/health` always returns those exact fields and types—and **never** leaks any API key values.

6. **The health endpoint**
   ```python
   @app.get("/api/health", response_model=HealthResponse, tags=["Health"])
   @limiter.limit("60/minute")
   async def health_check(request: Request) -> HealthResponse:
   ```
   - `GET /api/health` is a quick sanity check that the backend is alive.
   - `@limiter.limit("60/minute")` caps callers at 60 requests per minute (`slowapi` requires `request: Request` in the function signature to inspect the client IP).
   - Returns `"ok"`, `"portfolio-rag-api"`, your configured `LLM_PROVIDER`, `PINECONE_INDEX_NAME`, and a UTC ISO timestamp.

---

## 5. Frontend Explained (`/frontend`)

### 5.1 `frontend/package.json`

[package.json](file:///c:/Users/Asus/Desktop/genai-prj-001/frontend/package.json) defines scripts and dependencies:

- **Scripts:**
  - `npm run dev` — starts Vite's fast dev server on `http://localhost:5173` with Hot Module Replacement (HMR).
  - `npm run build` — bundles optimized static files into `frontend/dist/`.
  - `npm run preview` — previews the production `dist/` build locally.
- **Dependencies:**
  - `react` & `react-dom` (`^19.0.0`) — UI framework.
  - `lucide-react` (`^0.475.0`) — clean vector icons (`Server`, `Database`, `CheckCircle2`, `RefreshCw`, etc.).
- **Dev Dependencies:**
  - `vite` (`^6.1.0`) — dev server & bundler.
  - `@vitejs/plugin-react` — enables JSX compilation & Fast Refresh.
  - `tailwindcss` & `@tailwindcss/vite` (`^4.0.0`) — Tailwind CSS v4 integration (zero config file required; just `@import "tailwindcss";` in CSS).

### 5.2 Configuration & Entry Files

- **[vite.config.js](file:///c:/Users/Asus/Desktop/genai-prj-001/frontend/vite.config.js):** Registers the React and Tailwind plugins and locks the dev server to port `5173` (`strictPort: true`) so it always matches the backend's CORS allowlist.
- **[index.html](file:///c:/Users/Asus/Desktop/genai-prj-001/frontend/index.html):** Contains `<div id="root"></div>` where React renders your app, plus dark theme background classes (`bg-slate-950 text-slate-100`).
- **[src/index.css](file:///c:/Users/Asus/Desktop/genai-prj-001/frontend/src/index.css):** Single line `@import "tailwindcss";` which unlocks all Tailwind utility classes (`rounded-2xl`, `bg-slate-900/60`, `sm:grid-cols-2`, etc.).
- **[src/main.jsx](file:///c:/Users/Asus/Desktop/genai-prj-001/frontend/src/main.jsx):** Mounts `<App />` inside `#root`, wrapped in `<StrictMode>` to catch subtle React issues during development.

### 5.3 `frontend/src/App.jsx` — How the UI Works

[App.jsx](file:///c:/Users/Asus/Desktop/genai-prj-001/frontend/src/App.jsx) is our Phase 1 starter dashboard:

1. **Configurable API URL:**
   ```js
   const API_BASE_URL =
     import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
   ```
   Defaults to your local backend, and can be overridden later in production (e.g., on Vercel/Render) without changing code.

2. **Component state (`useState`):**
   - `health` — JSON returned by `/api/health`.
   - `status` — `'loading'`, `'connected'`, or `'error'`.
   - `error` — friendly error message if the backend is offline.

3. **Automatic health check (`useEffect`):**
   Runs `checkHealth()` once when the page loads (`[]` dependency array), calling `fetch(`${API_BASE_URL}/api/health`)`.

4. **Manual Retry button:**
   Clicking **Retry** re-runs `checkHealth()` so you can verify the connection live right after starting/restarting FastAPI.

5. **Active Configuration card:**
   Displays `health?.llm_provider` and `health?.pinecone_index` — proving the frontend can read live JSON from FastAPI over CORS.

---

## 6. How a Request Flows End-to-End

```mermaid
sequenceDiagram
    participant Browser as Browser (localhost:5173)
    participant React as App.jsx
    participant FastAPI as main.py (localhost:8000)
    participant Dotenv as backend/.env

    Browser->>React: Load page
    React->>FastAPI: GET /api/health (Origin: http://localhost:5173)
    FastAPI->>Dotenv: Already loaded via load_dotenv()
    FastAPI->>FastAPI: Check slowapi rate limit (60/min)
    FastAPI-->>React: 200 OK + JSON + Access-Control-Allow-Origin header
    React-->>Browser: Render "Connected · ok", llm_provider, pinecone_index
```

---

## 7. Your `backend/data/` Folder (Knowledge Base for Phase 2)

You placed two Markdown files inside `backend/data/`:

| File | Size | Contents |
| --- | --- | --- |
| [resume.md](file:///c:/Users/Asus/Desktop/genai-prj-001/backend/data/resume.md) | ~4.0 KB | Your profile, education (VIT Bhopal), experience (Ascendion, Ethunus), CodePilot project, technical skills, certifications, and LeetCode/GFG stats. |
| [github_repos.md](file:///c:/Users/Asus/Desktop/genai-prj-001/backend/data/github_repos.md) | 216 B | 4 GitHub repo URLs (`insurance-management-application`, `mean-ci-cd-1`, `retailflow-frontend`, `Banking-App`). |

### Quick Cleanup Checklist Before Phase 2 Ingestion

1. **Placeholder link in `resume.md`:** Line 35 has `[Certificate Link](YOUR_CERTIFICATE_URL)`. Replace it with the real URL or remove the link so the RAG chatbot never repeats `YOUR_CERTIFICATE_URL` to a visitor.
2. **Privacy check:** `resume.md` includes your **phone number** and **email address**. Remember that anything chunked and embedded into Pinecone can be retrieved and quoted by any public visitor chatting with your portfolio—remove or redact your phone number if you don't want it exposed publicly.
3. **Where `backend/data/` lives:** It is currently inside `backend/data/`, which is actually convenient because the backend ingestion script can read it directly via a relative path (`Path(__file__).parent / "data"`).

---

## 8. Commands to Run & Verify Locally (PowerShell)

**Terminal 1 — Backend:**
```powershell
cd c:\Users\Asus\Desktop\genai-prj-001\backend
.\.venv\Scripts\uvicorn.exe main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```powershell
cd c:\Users\Asus\Desktop\genai-prj-001\frontend
npm run dev
```

**Terminal 3 — Verify API health directly:**
```powershell
Invoke-RestMethod http://localhost:8000/api/health
```

**Useful URLs:**
- Frontend UI: `http://localhost:5173`
- Backend Health JSON: `http://localhost:8000/api/health`
- Interactive Swagger API Docs: `http://localhost:8000/docs`

> **Verify `.env` is ignored by Git (optional):** Once you initialize Git (`git init`), run `git status` and confirm `backend/.env` does **not** appear in untracked files.

---

## 9. How Phase 1 Already Passed Verification

Before creating this guide, we verified:
- **Frontend:** `npm install` (150 packages, `0 vulnerabilities`) and `npm run build` compiled cleanly into `frontend/dist/`.
- **Backend:** Tested `GET /api/health` with `Origin: http://localhost:5173` using FastAPI `TestClient`:
  - HTTP `200 OK`
  - `Access-Control-Allow-Origin: http://localhost:5173`
  - JSON body returned `status: "ok"`, `service: "portfolio-rag-api"`, `llm_provider: "gemini"`, `pinecone_index: "portfolio-rag"`, and a UTC timestamp.

---

## 10. What Comes Next (Phase 2 Preview)

Everything in Phase 1 was set up specifically to plug into Phase 2:

1. **Ingestion pipeline (`backend/ingest.py`):**
   - Read `backend/data/resume.md`.
   - Use `httpx` + `GITHUB_TOKEN` to fetch READMEs/metadata for the 4 repos in `backend/data/github_repos.md`.
   - Chunk the text into clean semantic pieces with metadata (source, section, repo name).
2. **Embeddings & Vector Store:**
   - Generate vector embeddings using `google-genai` (`gemini-embedding-001` / `gemini-embedding-2`).
   - Upsert chunks into your Pinecone index (`portfolio-rag`).
3. **RAG Query Endpoint (`POST /api/chat`):**
   - Embed the visitor's question → query Pinecone for top matching chunks → pass chunks + question to Gemini (or Groq, controlled by `LLM_PROVIDER`) → return grounded answer with citations.
4. **Portfolio & Chat UI (`/frontend`):**
   - Build the portfolio sections + interactive AI chat widget in React + Tailwind + Lucide.
