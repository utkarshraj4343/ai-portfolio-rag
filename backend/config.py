"""Non-secret configuration for the portfolio RAG ingestion pipeline."""

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
NOTES_DIR = DATA_DIR / "notes"
RESUME_MD_PATH = DATA_DIR / "resume.md"
RESUME_PDF_PATH = DATA_DIR / "resume.pdf"

# Public GitHub repositories to index
GITHUB_REPOS: list[str] = [
    "https://github.com/utkarshraj4343/insurance-management-application",
    "https://github.com/utkarshraj4343/mean-ci-cd-1",
    "https://github.com/utkarshraj4343/retailflow-frontend",
    "https://github.com/utkarshraj4343/Banking-App",
]

# GitHub source file filters
INCLUDED_CODE_EXTENSIONS: tuple[str, ...] = (".py", ".js", ".jsx", ".ts", ".tsx")
IGNORED_DIRS: frozenset[str] = frozenset({
    "node_modules",
    ".git",
    ".venv",
    "venv",
    "env",
    "__pycache__",
    "dist",
    "build",
    ".next",
    "coverage",
    "target",
    "out",
    ".angular",
})
IGNORED_FILES: frozenset[str] = frozenset({
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "poetry.lock",
    "uv.lock",
    "Pipfile.lock",
    "composer.lock",
    "Cargo.lock",
})
IGNORED_SUFFIXES: tuple[str, ...] = (".min.js", ".bundle.js", ".d.ts", ".map")
MAX_CODE_FILE_BYTES: int = 50_000
MAX_CODE_FILES_PER_REPO: int = 12

# Chunking settings (500–800 characters with 100-character overlap)
CHUNK_SIZE: int = 700
CHUNK_OVERLAP: int = 100
MIN_CHUNK_CHARS: int = 40

# Gemini embeddings via official google-genai SDK
EMBEDDING_MODEL: str = "gemini-embedding-001"
EMBEDDING_DIMENSION: int = 1024  # Matches Pinecone index: portfolio-rag (dim=1024, cosine, dense)
EMBEDDING_BATCH_SIZE: int = 25
EMBEDDING_MAX_ITEMS_PER_MINUTE: int = 85  # Headroom under Free Tier 100 embed inputs/min limit
EMBEDDING_RETRY_DEFAULT_SECONDS: float = 65.0
EMBEDDING_MAX_RETRIES: int = 5
EMBEDDING_TASK_TYPE_DOCUMENT: str = "RETRIEVAL_DOCUMENT"

# Pinecone settings
DEFAULT_PINECONE_INDEX_NAME: str = "portfolio-rag"
PINECONE_NAMESPACE: str = ""
PINECONE_BATCH_SIZE: int = 100
PINECONE_CLOUD: str = "aws"
PINECONE_REGION: str = "us-east-1"

# Phase 3 RAG query engine settings
EMBEDDING_TASK_TYPE_QUERY: str = "RETRIEVAL_QUERY"
ROUTER_MODEL: str = "gemini-3.5-flash-lite"
GENERATION_MODEL: str = "gemini-4-hydrogen"
GROQ_API_URL: str = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODEL: str = "openai/gpt-oss-120b"
RAG_TOP_K: int = 5
RAG_MIN_SCORE: float = 0.25
MAX_HISTORY_MESSAGES: int = 6
MAX_MESSAGE_CHARS: int = 1500
MAX_HISTORY_CONTENT_CHARS: int = 2000
CHAT_RATE_LIMIT: str = "15/hour"

ROUTE_SOURCE_FILTERS: dict[str, list[str]] = {
    "career": ["resume", "note"],
    "technical": ["github_readme", "github_code", "resume", "note"],
}

OFF_TOPIC_REDIRECT_MESSAGE: str = (
    "I'm Utkarsh's portfolio assistant, so I can only answer questions about "
    "his experience, skills, education, projects, and code. "
    "Try asking about his work at Ascendion, his CodePilot project, or his GitHub repositories!"
)

NO_CONTEXT_MESSAGE: str = (
    "I couldn't find enough relevant information in the portfolio knowledge base "
    "to answer that accurately. Try asking a more specific question about "
    "Utkarsh's resume, skills, or indexed GitHub projects."
)
