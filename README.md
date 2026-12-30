# AI-Powered Personal Portfolio with RAG

A full-stack developer portfolio featuring an interactive **"Ask My AI"** assistant powered by **Retrieval-Augmented Generation (RAG)**, agentic query routing, metadata-filtered Pinecone vector search, real-time Server-Sent Events (SSE) streaming, clickable source citations, and an automated Gemini LLM-as-a-Judge evaluation suite.

Built with **React 19 + Vite + Tailwind CSS v4** on the frontend and **FastAPI + `google-genai` + Pinecone** on the backend, with a dual switchable UI theme (**Lab** dark tactile glass & **Zine** light neo-brutalist).

---

## Architecture

```mermaid
flowchart LR
    subgraph Ingest["1. Offline Ingestion (backend/ingest.py)"]
        Docs["resume.md / notes/*.md"] --> Chunk["Boundary Chunker\n(700 chars, 100 overlap)"]
        GH["GitHub REST API\n(README + source files)"] --> Chunk
        Chunk --> EmbDoc["google-genai\ngemini-embedding-001\n(dim=1024, L2 norm)"]
        EmbDoc --> PC[("Pinecone Index\nportfolio-rag\n(cosine, dense)")]
    end

    subgraph Runtime["2. Live RAG Chat (POST /api/chat)"]
        User["Recruiter / Visitor\n(React Frontend)"] -->|"POST /api/chat\n{message, history}"| RL["FastAPI + slowapi\n(15 req/hr/IP)"]
        RL --> Router["Query Router\ngemini-3.5-flash-lite\n(structured JSON)"]
        Router -->|"off_topic / injection"| Guard["Polite Redirect\n(skips retrieval)"]
        Router -->|"career / technical"| EmbQ["Embed Query\ngemini-embedding-001\n(RETRIEVAL_QUERY)"]
        EmbQ -->|"top_k=5 +\nsource_type filter"| PC
        PC --> Gen["Generator\ngemini-4-hydrogen\n(stream=True, store=False)"]
        Gen -->|"Optional fallback\nif configured"| Groq["Groq SSE Fallback\n(openai/gpt-oss-120b)"]
        Guard --> SSE["SSE Stream\ntoken -> sources -> done"]
        Gen --> SSE
        Groq --> SSE
        SSE --> User
    end
```

---

## Key Features

- **Agentic Query Router (`gemini-3.5-flash-lite`):** Classifies every question into `career`, `technical`, or `off_topic` (including prompt-injection attempts) using structured JSON output before querying the vector store.
- **Metadata-Filtered Retrieval (`pinecone`):**
  - `career` → filters `source_type $in ["resume", "note"]`
  - `technical` → filters `source_type $in ["github_readme", "github_code", "note"]`
  - `off_topic` → politely redirects without spending retrieval or generation tokens.
- **Grounded Streaming & Inline Citations:** Streams tokens in real time over SSE (`event: token` → `event: sources` → `event: done`), rendering safe Markdown (`react-markdown` + `remark-gfm`) with clickable **Citation Chips** linking to GitHub files/repos or `#resume`.
- **Idempotent Ingestion Pipeline (`backend/ingest.py`):** Indexes local Markdown/PDF resumes, notes, and GitHub repositories (`.py`, `.js`, `.jsx`, `.ts`, `.tsx`, skipping `node_modules`/lockfiles), deleting prior vectors per source before re-upserting.
- **Rate Limiting & Cold-Start UX:** Caps `/api/chat` at `15 requests/hour/IP` via `slowapi` (returning clean HTTP `429` JSON) and shows a friendly *"Waking up the server..."* indicator in the UI when the first reply takes `> 3s`.
- **Automated RAG Evaluation (`backend/evaluate.py`):** Runs 20 golden questions through the Gemini-only pipeline and scores router accuracy, retrieval hit rate, latency (Avg/P50/P95), and faithfulness (1–5) via Gemini LLM-as-a-Judge.
- **Dual Signature Themes:** Live navbar toggle between **Lab** (warm graphite + copper glass) and **Zine** (off-white dot-grid + neo-brutalist ink/lime), persisted in `localStorage`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, Lucide Icons, `react-markdown`, `remark-gfm` |
| **Backend** | Python 3.12, FastAPI, Uvicorn, Pydantic v2, `slowapi`, `httpx`, `python-dotenv`, `pypdf` |
| **AI / LLM** | Official **`google-genai`** SDK (`gemini-3.5-flash-lite` router & judge, `gemini-4-hydrogen` generator, `gemini-embedding-001` embeddings at `dim=1024`), optional Groq streaming fallback |
| **Vector Store** | Pinecone (`portfolio-rag`, serverless, cosine metric, 1024 dense dimensions) |
| **Deployment** | Render (Docker, Free Tier) + Vercel (SPA) |

---

## Local Setup

### 1. Clone & configure environment

```powershell
git clone <your-repo-url>
cd genai-prj-001
Copy-Item backend\.env.example backend\.env
```

Fill in `backend/.env` (never commit `.env`):
- `GEMINI_API_KEY` — Google AI Studio API key
- `PINECONE_API_KEY` — Pinecone API key
- `PINECONE_INDEX_NAME=portfolio-rag` (`dim=1024`, `metric=cosine`, `vector_type=dense`)
- `ALLOWED_ORIGINS=http://localhost:5173`
- `GITHUB_TOKEN` *(optional)* — raises GitHub API rate limits during ingestion
- `LLM_PROVIDER=gemini` *(optional: set `GROQ_API_KEY` for automatic fallback when Gemini fails pre-stream)*

### 2. Backend setup & ingestion

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# Preview chunks without spending API calls
.\.venv\Scripts\python.exe ingest.py --dry-run

# Index resume, notes, and configured GitHub repos into Pinecone
.\.venv\Scripts\python.exe ingest.py

# Start the FastAPI server
.\.venv\Scripts\uvicorn.exe main:app --reload --port 8000
```

Verify health at `http://localhost:8000/api/health` and interactive OpenAPI docs at `http://localhost:8000/docs`.

### 3. Frontend setup

```powershell
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`**. Edit your portfolio content anytime in `frontend/src/data/portfolio.ts`, and replace `frontend/public/profile picture.jpg` with your own headshot.

### 4. Run the RAG evaluation suite

```powershell
cd backend
.\.venv\Scripts\python.exe evaluate.py
```

The script prints a Markdown summary to the terminal and writes the full report (with per-question breakdown) to `backend/eval_results.md`.

---

## Evaluation Metrics

Full 20-question evaluation from `backend/eval_results.md` (Router `gemini-3.5-flash-lite` · Embeddings `gemini-embedding-001` · Generator `gemini-4-hydrogen` with automatic Groq `openai/gpt-oss-120b` fallback when Gemini hit its 20 req/day Free Tier cap · Judge `gemini-3.5-flash-lite`):

| Metric | Value | Details |
| :--- | :---: | :--- |
| **Total Questions** | `20` | `9 career` + `8 technical` + `3 off_topic` guardrails |
| **Router Accuracy** | **`95.0%`** | `19/20` correctly classified *(only miss: transient Gemini `503` on `tech-02`)* |
| **Retrieval Hit Rate** | **`94.1%`** | `16/17` matched expected `source_type` / `title` (`100%` of queries reaching Pinecone) |
| **Avg Faithfulness (1–5)** | **`5.00 / 5.0`** | `14/14` judged answers scored `5/5` *(2 skipped on transient `503`/`429`)* |
| **Latency (Avg / P50 / P95)** | **`4,667 / 4,094 / 8,441 ms`** | End-to-end router → Pinecone → generation (excludes judge call) |

> **Iteration story (before → after):** On the initial `career` baseline (9/20), work-experience project questions (*AAVA CODE*, *Tool Registry*, prompt composer) misrouted away from `resume.md`, giving **66.7%** router accuracy and **66.7%** retrieval hit rate. Tightening `ROUTER_SYSTEM_INSTRUCTION` and adding `"resume"` to `ROUTE_SOURCE_FILTERS["technical"]` pushed the full 20-question run to **95.0%** router accuracy, **94.1%** retrieval hit rate, and **5.00 / 5.0** faithfulness across all judged answers. During the run, `gemini-4-hydrogen`'s 20/day Free Tier cap triggered the automatic Groq fallback (`openai/gpt-oss-120b`) seamlessly, bringing median latency to **4.1s**.

---

## Deployment (Render + Vercel Free Tier)

### Backend → Render (Docker)
1. Push this repo to GitHub (confirm `backend/.env` is NOT committed).
2. In **Render**, click **New + → Blueprint** and select this repository — Render reads the root `render.yaml`.
3. Fill in the prompted secrets in Render's dashboard:
   - `GEMINI_API_KEY`
   - `PINECONE_API_KEY`
   - `ALLOWED_ORIGINS` (set to your Vercel URL after Step 2, e.g., `https://your-portfolio.vercel.app`)
   - `GITHUB_TOKEN` *(optional)*
   - `GROQ_API_KEY` *(optional fallback)*
4. Deploy and verify `https://<your-render-service>.onrender.com/api/health`.

### Frontend → Vercel
1. In **Vercel**, click **Add New → Project** and import the same repository.
2. Set **Root Directory** to `frontend` (Vercel automatically uses `frontend/vercel.json` for SPA rewrites).
3. Add environment variable:
   - `VITE_API_URL=https://<your-render-service>.onrender.com`
4. Deploy, then copy your live Vercel URL back into Render's `ALLOWED_ORIGINS` environment variable (comma-separated if keeping `http://localhost:5173`) and redeploy the Render service.

> **Free-tier tip:** Render free services spin down after inactivity; the frontend automatically shows a friendly *"Waking up the server..."* indicator if the first response takes longer than 3 seconds.

---

## Project Structure

```text
genai-prj-001/
├── .gitignore
├── render.yaml                    # Render Docker Blueprint (free tier)
├── README.md
├── backend/
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile                 # Production container honoring $PORT
│   ├── config.py                  # Models, chunking, repo list, RAG constants
│   ├── ingest.py                  # Idempotent Pinecone ingestion CLI
│   ├── rag.py                     # Query router, retrieval, grounded SSE streaming
│   ├── evaluate.py                # 20-question Gemini LLM-as-a-Judge evaluator
│   ├── main.py                    # FastAPI app, env-driven CORS, slowapi limits
│   ├── requirements.txt
│   └── data/
│       ├── eval_questions.json    # Golden evaluation dataset (20 questions)
│       ├── github_repos.md
│       └── resume.md
└── frontend/
    ├── vercel.json                # SPA rewrite config
    ├── package.json
    ├── public/
    │   └── profile picture.jpg
    └── src/
        ├── App.jsx
        ├── index.css              # Dual Lab / Zine CSS theme tokens
        ├── data/portfolio.ts      # Easy-to-edit portfolio content
        ├── lib/chatApi.ts         # Resilient SSE streaming client (VITE_API_URL)
        └── components/
            ├── ChatPanel.jsx
            ├── MarkdownMessage.jsx
            └── PortfolioSections.jsx
```
