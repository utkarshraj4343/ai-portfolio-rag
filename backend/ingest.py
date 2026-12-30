"""Idempotent data ingestion pipeline for the AI Portfolio RAG knowledge base.

Usage:
    python ingest.py
    python ingest.py --dry-run
    python ingest.py --source resume|notes|github|all
    python ingest.py --create-index
    python ingest.py --skip-existing
"""

from __future__ import annotations

import argparse
import base64
import math
import os
import re
import sys
import time
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any
from urllib.parse import quote, urlparse

import httpx
from dotenv import load_dotenv
from google import genai
from google.genai import types
from pinecone import Pinecone, ServerlessSpec
from pinecone.exceptions import NotFoundException
from pypdf import PdfReader

import config

GITHUB_API_BASE = "https://api.github.com"
PRIORITY_FILENAMES = frozenset({
    "main.py",
    "app.py",
    "server.py",
    "index.js",
    "index.ts",
    "index.jsx",
    "index.tsx",
    "app.js",
    "app.jsx",
    "app.ts",
    "app.tsx",
    "routes.py",
    "config.py",
    "api.py",
})


@dataclass(frozen=True)
class Document:
    source_id: str
    source_type: str  # "resume" | "github_readme" | "github_code" | "note"
    title: str
    url: str
    content: str
    repo: str | None = None


@dataclass(frozen=True)
class Chunk:
    id: str
    text: str
    metadata: dict[str, Any]


def sanitize_id(raw: str) -> str:
    """Normalize a string into an ASCII-safe Pinecone vector ID component."""
    cleaned = re.sub(r"[^A-Za-z0-9._:/-]+", "-", raw).strip("-")
    return cleaned or "item"


def normalize_l2(values: list[float]) -> list[float]:
    """L2-normalize an embedding vector (required for gemini-embedding-001 < 3072 dims)."""
    norm = math.sqrt(sum(v * v for v in values))
    if norm == 0.0:
        return values
    return [v / norm for v in values]


def _find_split_point(text: str, start: int, target_end: int) -> int:
    """Pick the cleanest natural split point near target_end."""
    window = text[start:target_end]
    min_cut = max(1, int(len(window) * 0.45))

    for sep in ("\n## ", "\n# ", "\n\n", "\n", ". ", " "):
        idx = window.rfind(sep, min_cut)
        if idx != -1:
            return start + idx + len(sep)
    return target_end


def chunk_text(
    text: str,
    chunk_size: int = config.CHUNK_SIZE,
    chunk_overlap: int = config.CHUNK_OVERLAP,
    min_chars: int = config.MIN_CHUNK_CHARS,
) -> list[str]:
    """Split text into overlapping chunks along natural boundaries."""
    if chunk_overlap >= chunk_size:
        raise ValueError("chunk_overlap must be smaller than chunk_size")

    normalized = text.replace("\r\n", "\n").strip()
    if not normalized:
        return []

    if len(normalized) <= chunk_size:
        return [normalized]

    chunks: list[str] = []
    start = 0
    length = len(normalized)

    while start < length:
        target_end = min(start + chunk_size, length)
        if target_end < length:
            end = _find_split_point(normalized, start, target_end)
        else:
            end = length

        piece = normalized[start:end].strip()
        if piece and (len(piece) >= min_chars or not chunks):
            chunks.append(piece)

        if end >= length:
            break

        next_start = max(end - chunk_overlap, start + 1)
        # Snap overlap start forward to a whitespace boundary when possible
        if next_start > 0 and next_start < length and not normalized[next_start - 1].isspace():
            space_idx = normalized.find(" ", next_start, min(end, next_start + 40))
            if space_idx != -1:
                next_start = space_idx + 1

        start = next_start if next_start > start else end

    return chunks


def build_chunks(doc: Document) -> list[Chunk]:
    """Chunk a Document and attach Pinecone-ready metadata."""
    pieces = chunk_text(doc.content)
    safe_source_id = sanitize_id(doc.source_id)
    chunks: list[Chunk] = []

    for idx, piece in enumerate(pieces):
        metadata: dict[str, Any] = {
            "source_type": doc.source_type,
            "title": doc.title,
            "url": doc.url,
            "text": piece,
            "source_id": doc.source_id,
            "chunk_index": idx,
        }
        if doc.repo:
            metadata["repo"] = doc.repo

        chunks.append(
            Chunk(
                id=f"{safe_source_id}::chunk_{idx:04d}",
                text=piece,
                metadata=metadata,
            )
        )
    return chunks


def _read_pdf_text(path: Path) -> str:
    reader = PdfReader(str(path))
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n\n".join(p.strip() for p in pages if p.strip())


def load_resume() -> list[Document]:
    """Load local resume, preferring resume.md and falling back to resume.pdf."""
    if config.RESUME_MD_PATH.is_file():
        content = config.RESUME_MD_PATH.read_text(encoding="utf-8").strip()
        if not content:
            print(f"[WARN] {config.RESUME_MD_PATH} is empty; skipping.")
            return []
        return [
            Document(
                source_id="resume",
                source_type="resume",
                title=config.RESUME_MD_PATH.name,
                url="#resume",
                content=content,
            )
        ]

    if config.RESUME_PDF_PATH.is_file():
        content = _read_pdf_text(config.RESUME_PDF_PATH).strip()
        if not content:
            print(f"[WARN] {config.RESUME_PDF_PATH} yielded no text; skipping.")
            return []
        return [
            Document(
                source_id="resume",
                source_type="resume",
                title=config.RESUME_PDF_PATH.name,
                url="#resume",
                content=content,
            )
        ]

    print(
        f"[WARN] No resume found at {config.RESUME_MD_PATH} or {config.RESUME_PDF_PATH}; skipping."
    )
    return []


def load_notes() -> list[Document]:
    """Recursively load all Markdown files under backend/data/notes/."""
    if not config.NOTES_DIR.is_dir():
        print(f"[INFO] Notes directory not found ({config.NOTES_DIR}); skipping.")
        return []

    docs: list[Document] = []
    for path in sorted(config.NOTES_DIR.rglob("*.md")):
        content = path.read_text(encoding="utf-8").strip()
        if not content:
            continue
        rel = path.relative_to(config.NOTES_DIR).as_posix()
        slug = re.sub(r"[^a-z0-9]+", "-", rel.lower()).strip("-")
        docs.append(
            Document(
                source_id=f"note:{rel}",
                source_type="note",
                title=path.stem,
                url=f"#note-{slug}",
                content=content,
            )
        )
    return docs


def parse_github_url(url: str) -> tuple[str, str]:
    """Extract (owner, repo) from a GitHub repository URL."""
    parsed = urlparse(url.strip())
    if parsed.netloc.lower() not in {"github.com", "www.github.com"}:
        raise ValueError(f"Not a GitHub URL: {url}")

    parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(parts) < 2:
        raise ValueError(f"Invalid GitHub repository URL: {url}")

    owner = parts[0]
    repo = parts[1].removesuffix(".git")
    return owner, repo


def should_include_code_file(path: str, size: int | None) -> bool:
    """Return True if a repository file path should be fetched and indexed."""
    posix = PurePosixPath(path)
    parts_lower = {part.lower() for part in posix.parts[:-1]}
    if parts_lower & config.IGNORED_DIRS:
        return False

    name = posix.name
    name_lower = name.lower()
    if name in config.IGNORED_FILES or name_lower in {f.lower() for f in config.IGNORED_FILES}:
        return False
    if any(name_lower.endswith(suffix) for suffix in config.IGNORED_SUFFIXES):
        return False
    if posix.suffix.lower() not in config.INCLUDED_CODE_EXTENSIONS:
        return False
    if size is not None and size > config.MAX_CODE_FILE_BYTES:
        return False
    return True


def _file_priority(path: str) -> tuple[int, int, str]:
    posix = PurePosixPath(path)
    depth = len(posix.parts)
    is_priority = 0 if posix.name.lower() in PRIORITY_FILENAMES else 1
    return (is_priority, depth, path.lower())


def _clean_github_token(raw: str | None) -> str | None:
    if not raw:
        return None
    token = raw.strip()
    if not token or token.lower().startswith("your_"):
        return None
    return token


def _github_headers(token: str | None) -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "portfolio-rag-ingester/1.0",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _decode_github_content(payload: dict[str, Any]) -> str | None:
    raw = payload.get("content")
    if not raw or payload.get("encoding") != "base64":
        return None
    try:
        return base64.b64decode(raw).decode("utf-8")
    except (ValueError, UnicodeDecodeError):
        return None


def load_github_repo(client: httpx.Client, repo_url: str) -> tuple[str, list[Document], bool]:
    """Fetch README and key source files for a single GitHub repository.

    Returns (repo_full_name, documents, fetched_ok). When fetched_ok is False,
    existing Pinecone vectors for this repo are preserved rather than deleted.
    """
    owner, repo = parse_github_url(repo_url)
    repo_full = f"{owner}/{repo}"
    docs: list[Document] = []

    try:
        repo_resp = client.get(f"{GITHUB_API_BASE}/repos/{owner}/{repo}")
    except httpx.HTTPError as exc:
        print(f"[WARN] Network error fetching repo {repo_full}: {exc}")
        return repo_full, [], False

    if repo_resp.status_code == 401 and "Authorization" in client.headers:
        print(
            f"[WARN] GITHUB_TOKEN rejected (HTTP 401) for {repo_full}; "
            "retrying unauthenticated for public repository access."
        )
        del client.headers["Authorization"]
        try:
            repo_resp = client.get(f"{GITHUB_API_BASE}/repos/{owner}/{repo}")
        except httpx.HTTPError as exc:
            print(f"[WARN] Network error fetching repo {repo_full}: {exc}")
            return repo_full, [], False

    if repo_resp.status_code == 404:
        print(f"[WARN] Repository not found or private: {repo_full}")
        return repo_full, [], False
    if repo_resp.status_code in (403, 429):
        print(
            f"[WARN] GitHub API rate limit/access denied for {repo_full} "
            f"(HTTP {repo_resp.status_code}). Set GITHUB_TOKEN in backend/.env for higher limits."
        )
        return repo_full, [], False
    if repo_resp.status_code >= 400:
        print(f"[WARN] Failed fetching repo {repo_full} (HTTP {repo_resp.status_code}).")
        return repo_full, [], False

    repo_info = repo_resp.json()
    default_branch = repo_info.get("default_branch", "main")

    # 1. Fetch README
    try:
        readme_resp = client.get(f"{GITHUB_API_BASE}/repos/{owner}/{repo}/readme")
        if readme_resp.status_code == 200:
            readme_data = readme_resp.json()
            readme_text = _decode_github_content(readme_data)
            if readme_text and readme_text.strip():
                readme_url = readme_data.get(
                    "html_url", f"https://github.com/{repo_full}/blob/{default_branch}/README.md"
                )
                docs.append(
                    Document(
                        source_id=f"github_readme:{repo_full}",
                        source_type="github_readme",
                        title=f"{repo} README",
                        url=readme_url,
                        content=readme_text.strip(),
                        repo=repo_full,
                    )
                )
        elif readme_resp.status_code != 404:
            print(f"[WARN] Could not fetch README for {repo_full} (HTTP {readme_resp.status_code}).")
    except httpx.HTTPError as exc:
        print(f"[WARN] Error fetching README for {repo_full}: {exc}")

    # 2. Fetch repository tree and select key source files
    try:
        tree_resp = client.get(
            f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/trees/{quote(default_branch, safe='')}",
            params={"recursive": "1"},
        )
    except httpx.HTTPError as exc:
        print(f"[WARN] Error fetching file tree for {repo_full}: {exc}")
        return repo_full, docs, bool(docs)

    if tree_resp.status_code >= 400:
        print(f"[WARN] Could not fetch file tree for {repo_full} (HTTP {tree_resp.status_code}).")
        return repo_full, docs, bool(docs)

    tree_entries = tree_resp.json().get("tree", [])
    candidates = [
        entry["path"]
        for entry in tree_entries
        if entry.get("type") == "blob"
        and should_include_code_file(entry.get("path", ""), entry.get("size"))
    ]
    candidates.sort(key=_file_priority)
    selected_paths = candidates[: config.MAX_CODE_FILES_PER_REPO]

    if len(candidates) > len(selected_paths):
        print(
            f"[INFO] {repo_full}: capping code files at {len(selected_paths)} "
            f"of {len(candidates)} matching files."
        )

    use_raw_download = "Authorization" not in client.headers
    for rel_path in selected_paths:
        encoded_path = quote(rel_path, safe="/")
        try:
            file_text: str | None = None
            if use_raw_download:
                # Avoid consuming the 60 req/hr unauthenticated GitHub REST API quota per file.
                raw_url = (
                    f"https://raw.githubusercontent.com/{repo_full}/"
                    f"{quote(default_branch, safe='')}/{encoded_path}"
                )
                raw_resp = client.get(raw_url)
                if raw_resp.status_code == 200:
                    try:
                        file_text = raw_resp.content.decode("utf-8")
                    except UnicodeDecodeError:
                        file_text = None
                elif raw_resp.status_code == 404:
                    continue
                else:
                    file_resp = client.get(
                        f"{GITHUB_API_BASE}/repos/{owner}/{repo}/contents/{encoded_path}",
                        params={"ref": default_branch},
                    )
                    if file_resp.status_code in (403, 429):
                        print(
                            f"[WARN] GitHub rate limit hit while reading {repo_full}/{rel_path}; "
                            "stopping further code fetches for this repo."
                        )
                        break
                    if file_resp.status_code != 200:
                        continue
                    file_text = _decode_github_content(file_resp.json())
            else:
                file_resp = client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}/contents/{encoded_path}",
                    params={"ref": default_branch},
                )
                if file_resp.status_code in (403, 429):
                    print(
                        f"[WARN] GitHub rate limit hit while reading {repo_full}/{rel_path}; "
                        "stopping further code fetches for this repo."
                    )
                    break
                if file_resp.status_code != 200:
                    continue
                file_text = _decode_github_content(file_resp.json())

            if not file_text or not file_text.strip():
                continue

            blob_url = f"https://github.com/{repo_full}/blob/{default_branch}/{encoded_path}"
            header = f"# File: {repo}/{rel_path}\n\n"
            docs.append(
                Document(
                    source_id=f"github_code:{repo_full}:{rel_path}",
                    source_type="github_code",
                    title=f"{repo}/{rel_path}",
                    url=blob_url,
                    content=header + file_text.strip(),
                    repo=repo_full,
                )
            )
        except httpx.HTTPError as exc:
            print(f"[WARN] Error fetching {repo_full}/{rel_path}: {exc}")

    return repo_full, docs, True


def _extract_retry_seconds(exc: Exception) -> float | None:
    """Extract retry delay in seconds from a Gemini 429 error message, if present."""
    message = str(exc)
    for pattern in (
        r"retry in\s+([0-9]+(?:\.[0-9]+)?)s",
        r"retryDelay['\"]?\s*[:=]\s*['\"]?([0-9]+(?:\.[0-9]+)?)s?",
    ):
        match = re.search(pattern, message, re.IGNORECASE)
        if match:
            try:
                return float(match.group(1))
            except ValueError:
                return None
    return None


def _is_rate_limit_error(exc: Exception) -> bool:
    """Return True if an exception represents a 429 / RESOURCE_EXHAUSTED error."""
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    if code == 429:
        return True
    msg = str(exc).upper()
    return "429" in msg or "RESOURCE_EXHAUSTED" in msg


class EmbeddingPacer:
    """Tracks Free Tier embedding pacing across batches and work units."""

    def __init__(self, max_items_per_minute: int = config.EMBEDDING_MAX_ITEMS_PER_MINUTE) -> None:
        self.max_items_per_minute = max(1, max_items_per_minute)
        self._last_sent_at: float | None = None
        self._last_batch_size: int = 0

    def wait_before_next(self) -> None:
        if self._last_sent_at is None or self._last_batch_size <= 0:
            return
        required_gap = (self._last_batch_size / self.max_items_per_minute) * 60.0
        elapsed = time.monotonic() - self._last_sent_at
        remaining = required_gap - elapsed
        if remaining > 0:
            print(f"[INFO] Rate-limit pacing: waiting {remaining:.1f}s (Free Tier limit)...")
            time.sleep(remaining)

    def mark_sent(self, batch_size: int) -> None:
        self._last_sent_at = time.monotonic()
        self._last_batch_size = batch_size


def _embed_batch(client: genai.Client, batch: list[str]) -> list[list[float]]:
    last_exc: Exception | None = None
    for attempt in range(1, config.EMBEDDING_MAX_RETRIES + 1):
        try:
            response = client.models.embed_content(
                model=config.EMBEDDING_MODEL,
                contents=batch,
                config=types.EmbedContentConfig(
                    task_type=config.EMBEDDING_TASK_TYPE_DOCUMENT,
                    output_dimensionality=config.EMBEDDING_DIMENSION,
                ),
            )
            embeddings = [list(e.values) for e in (response.embeddings or [])]
            if len(embeddings) != len(batch):
                raise RuntimeError(
                    f"Expected {len(batch)} embeddings from {config.EMBEDDING_MODEL}, got {len(embeddings)}"
                )
            if config.EMBEDDING_DIMENSION != 3072:
                embeddings = [normalize_l2(vec) for vec in embeddings]
            return embeddings
        except Exception as exc:  # noqa: BLE001
            last_exc = exc
            if attempt >= config.EMBEDDING_MAX_RETRIES:
                break
            if _is_rate_limit_error(exc):
                hinted = _extract_retry_seconds(exc)
                delay = (
                    max(hinted + 5.0, 20.0)
                    if hinted is not None
                    else config.EMBEDDING_RETRY_DEFAULT_SECONDS
                )
                print(
                    f"[WARN] Gemini 429 rate limit hit (attempt {attempt}/{config.EMBEDDING_MAX_RETRIES}); "
                    f"sleeping {delay:.1f}s before retrying..."
                )
            else:
                delay = min(float(2**attempt) * 2.0, 30.0)
                print(
                    f"[WARN] Embedding error (attempt {attempt}/{config.EMBEDDING_MAX_RETRIES}): {exc}; "
                    f"retrying in {delay:.1f}s..."
                )
            time.sleep(delay)

    assert last_exc is not None
    raise last_exc


def embed_texts(
    client: genai.Client, texts: list[str], pacer: EmbeddingPacer | None = None
) -> list[list[float]]:
    """Generate embeddings in rate-limited batches using the official google-genai SDK."""
    all_vectors: list[list[float]] = []
    batch_size = config.EMBEDDING_BATCH_SIZE
    active_pacer = pacer or EmbeddingPacer()
    for i in range(0, len(texts), batch_size):
        batch = texts[i : i + batch_size]
        active_pacer.wait_before_next()
        all_vectors.extend(_embed_batch(client, batch))
        active_pacer.mark_sent(len(batch))
    return all_vectors


def get_pinecone_index(pc: Pinecone, index_name: str, create_if_missing: bool) -> Any:
    """Resolve and validate the target Pinecone index."""
    if not pc.has_index(index_name):
        if not create_if_missing:
            raise SystemExit(
                f"[ERROR] Pinecone index '{index_name}' does not exist. "
                "Create it first or re-run with --create-index."
            )
        print(
            f"[INFO] Creating Pinecone serverless index '{index_name}' "
            f"(dim={config.EMBEDDING_DIMENSION}, metric=cosine, "
            f"cloud={config.PINECONE_CLOUD}, region={config.PINECONE_REGION})..."
        )
        pc.create_index(
            name=index_name,
            dimension=config.EMBEDDING_DIMENSION,
            metric="cosine",
            spec=ServerlessSpec(cloud=config.PINECONE_CLOUD, region=config.PINECONE_REGION),
        )

    desc = pc.describe_index(index_name)
    actual_dim = getattr(desc, "dimension", None)
    if actual_dim is not None and actual_dim != config.EMBEDDING_DIMENSION:
        raise SystemExit(
            f"[ERROR] Dimension mismatch: Pinecone index '{index_name}' has dimension "
            f"{actual_dim}, but config.EMBEDDING_DIMENSION is {config.EMBEDDING_DIMENSION}."
        )
    return pc.Index(name=index_name)


def source_exists_in_pinecone(
    index: Any, filter_expr: dict[str, Any], namespace: str = config.PINECONE_NAMESPACE
) -> bool:
    """Return True if at least one vector matching filter_expr already exists."""
    probe_vector = [1.0] + [0.0] * (config.EMBEDDING_DIMENSION - 1)
    try:
        resp = index.query(
            vector=probe_vector,
            top_k=1,
            filter=filter_expr,
            namespace=namespace,
            include_metadata=False,
        )
    except NotFoundException:
        return False
    matches = getattr(resp, "matches", None)
    if matches is None and isinstance(resp, dict):
        matches = resp.get("matches", [])
    return bool(matches)


def delete_existing_vectors(
    index: Any, filter_expr: dict[str, Any], namespace: str = config.PINECONE_NAMESPACE
) -> None:
    """Delete prior vectors matching filter_expr; ignore empty-namespace 404s."""
    try:
        index.delete(filter=filter_expr, namespace=namespace)
    except NotFoundException:
        pass


def upsert_chunks(
    index: Any,
    chunks: list[Chunk],
    vectors: list[list[float]],
    namespace: str = config.PINECONE_NAMESPACE,
) -> None:
    """Batch-upsert chunks and their embeddings into Pinecone."""
    payload = [
        {"id": chunk.id, "values": vec, "metadata": chunk.metadata}
        for chunk, vec in zip(chunks, vectors, strict=True)
    ]
    for i in range(0, len(payload), config.PINECONE_BATCH_SIZE):
        batch = payload[i : i + config.PINECONE_BATCH_SIZE]
        index.upsert(vectors=batch, namespace=namespace, show_progress=False)


def print_summary(
    source_type_counts: dict[str, int],
    source_counts: dict[str, int],
    elapsed_seconds: float,
    dry_run: bool,
) -> None:
    """Print a concise ingestion summary grouped by source type and source."""
    mode = "DRY RUN (no embeddings or upserts sent)" if dry_run else "INGESTION COMPLETE"
    total = sum(source_type_counts.values())

    print("\n" + "=" * 60)
    print(f"{mode}  ({elapsed_seconds:.1f}s)")
    print("=" * 60)

    print("\nChunks by source_type:")
    if not source_type_counts:
        print("  (none)")
    else:
        for stype, count in sorted(source_type_counts.items()):
            print(f"  - {stype:<16} {count:>5}")

    print("\nChunks by source:")
    if not source_counts:
        print("  (none)")
    else:
        for name, count in sorted(source_counts.items()):
            print(f"  - {name:<42} {count:>5}")

    print("-" * 60)
    print(f"  TOTAL CHUNKS: {total}")
    print("=" * 60)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Index portfolio knowledge base (resume, notes, GitHub repos) into Pinecone."
    )
    parser.add_argument(
        "--source",
        choices=("all", "resume", "notes", "github"),
        default="all",
        help="Select which sources to index (default: all).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Load and chunk documents without calling Gemini or Pinecone.",
    )
    parser.add_argument(
        "--create-index",
        action="store_true",
        help="Auto-create the serverless Pinecone index if it does not exist.",
    )
    parser.add_argument(
        "--skip-existing",
        action="store_true",
        help="Skip sources/repos that already have vectors indexed in Pinecone.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    start_time = time.perf_counter()
    load_dotenv(config.BASE_DIR / ".env")
    args = parse_args(argv)

    # Group work units so each unit can be deleted & re-upserted atomically for idempotency.
    # Each entry: (label, delete_filter, list[Document])
    work_units: list[tuple[str, dict[str, Any], list[Document]]] = []

    if args.source in ("all", "resume"):
        resume_docs = load_resume()
        for doc in resume_docs:
            work_units.append((doc.title, {"source_id": {"$eq": doc.source_id}}, [doc]))

    if args.source in ("all", "notes"):
        note_docs = load_notes()
        for doc in note_docs:
            work_units.append((doc.source_id, {"source_id": {"$eq": doc.source_id}}, [doc]))

    if args.source in ("all", "github"):
        github_token = _clean_github_token(os.getenv("GITHUB_TOKEN"))
        with httpx.Client(headers=_github_headers(github_token), timeout=20.0, follow_redirects=True) as gh:
            for repo_url in config.GITHUB_REPOS:
                repo_full, repo_docs, ok = load_github_repo(gh, repo_url)
                if ok and repo_docs:
                    work_units.append((repo_full, {"repo": {"$eq": repo_full}}, repo_docs))
                elif not ok:
                    print(f"[INFO] Skipping Pinecone update for {repo_full} to preserve existing vectors.")

    gemini_client: genai.Client | None = None
    pinecone_index: Any | None = None

    if not args.dry_run:
        gemini_api_key = os.getenv("GEMINI_API_KEY")
        pinecone_api_key = os.getenv("PINECONE_API_KEY")
        index_name = os.getenv("PINECONE_INDEX_NAME", config.DEFAULT_PINECONE_INDEX_NAME)

        missing = [
            name
            for name, val in (
                ("GEMINI_API_KEY", gemini_api_key),
                ("PINECONE_API_KEY", pinecone_api_key),
            )
            if not val
        ]
        if missing:
            raise SystemExit(
                f"[ERROR] Missing required environment variable(s) in backend/.env: {', '.join(missing)}"
            )

        gemini_client = genai.Client(api_key=gemini_api_key)
        pc = Pinecone(api_key=pinecone_api_key)
        pinecone_index = get_pinecone_index(pc, index_name, create_if_missing=args.create_index)

    source_type_counts: dict[str, int] = defaultdict(int)
    source_counts: dict[str, int] = defaultdict(int)
    skipped_sources: list[str] = []
    pacer = EmbeddingPacer()

    for label, delete_filter, docs in work_units:
        chunks: list[Chunk] = []
        for doc in docs:
            chunks.extend(build_chunks(doc))

        if not chunks:
            continue

        if not args.dry_run:
            assert gemini_client is not None and pinecone_index is not None
            if args.skip_existing and source_exists_in_pinecone(pinecone_index, delete_filter):
                print(f"[SKIP] Already indexed in Pinecone: {label}")
                skipped_sources.append(label)
                continue
            print(f"[INFO] Embedding {len(chunks)} chunks for {label}...")
            vectors = embed_texts(gemini_client, [c.text for c in chunks], pacer=pacer)
            delete_existing_vectors(pinecone_index, delete_filter)
            upsert_chunks(pinecone_index, chunks, vectors)
            print(f"[OK] Indexed {len(chunks)} chunks for {label}")

        for chunk in chunks:
            source_type_counts[chunk.metadata["source_type"]] += 1
        source_counts[label] += len(chunks)

    if skipped_sources:
        print(f"\nSkipped already-indexed ({len(skipped_sources)}): {', '.join(skipped_sources)}")

    elapsed = time.perf_counter() - start_time
    print_summary(source_type_counts, source_counts, elapsed, dry_run=args.dry_run)
    return 0


if __name__ == "__main__":
    sys.exit(main())
