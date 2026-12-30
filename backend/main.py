import os
from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from google import genai
from pinecone import Pinecone
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

import config
from rag import ChatMessage, _clean_env_secret, stream_rag_sse

load_dotenv(config.BASE_DIR / ".env")

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(
    title="AI Portfolio RAG API",
    description="Backend API for an AI-powered personal portfolio with Retrieval-Augmented Generation.",
    version="0.2.0",
)

app.state.limiter = limiter


async def custom_rate_limit_handler(
    request: Request, exc: RateLimitExceeded
) -> JSONResponse:
    """Return a clean JSON 429 response when rate limits are exceeded."""
    return JSONResponse(
        status_code=429,
        content={
            "error": "rate_limit_exceeded",
            "message": f"Too many requests ({exc.detail}). Please try again later.",
        },
    )


app.add_exception_handler(RateLimitExceeded, custom_rate_limit_handler)

def _get_allowed_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
    origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:5173"]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HealthResponse(BaseModel):
    status: str
    service: str
    llm_provider: str
    router_model: str
    generation_model: str
    pinecone_index: str
    timestamp: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=config.MAX_MESSAGE_CHARS)
    history: list[ChatMessage] = Field(default_factory=list)


@lru_cache(maxsize=1)
def get_gemini_client() -> genai.Client:
    api_key = _clean_env_secret(os.getenv("GEMINI_API_KEY"))
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in backend/.env.",
        )
    return genai.Client(api_key=api_key)


@lru_cache(maxsize=1)
def get_pinecone_index() -> Any:
    api_key = _clean_env_secret(os.getenv("PINECONE_API_KEY"))
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="PINECONE_API_KEY is not configured in backend/.env.",
        )
    index_name = os.getenv("PINECONE_INDEX_NAME", config.DEFAULT_PINECONE_INDEX_NAME)
    pc = Pinecone(api_key=api_key)
    return pc.Index(name=index_name)


@app.get("/api/health", response_model=HealthResponse, tags=["Health"])
@limiter.limit("60/minute")
async def health_check(request: Request) -> HealthResponse:
    """Return service health and active non-sensitive configuration."""
    return HealthResponse(
        status="ok",
        service="portfolio-rag-api",
        llm_provider=os.getenv("LLM_PROVIDER", "gemini"),
        router_model=config.ROUTER_MODEL,
        generation_model=config.GENERATION_MODEL,
        pinecone_index=os.getenv("PINECONE_INDEX_NAME", config.DEFAULT_PINECONE_INDEX_NAME),
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@app.post("/api/chat", tags=["Chat"])
@limiter.limit(config.CHAT_RATE_LIMIT)
def chat_endpoint(request: Request, payload: ChatRequest) -> StreamingResponse:
    """Stream a grounded RAG answer via Server-Sent Events (SSE)."""
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be blank.")

    gemini_client = get_gemini_client()
    pinecone_index = get_pinecone_index()

    event_stream = stream_rag_sse(
        gemini_client=gemini_client,
        pinecone_index=pinecone_index,
        message=message,
        history=payload.history,
    )
    return StreamingResponse(
        event_stream,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
