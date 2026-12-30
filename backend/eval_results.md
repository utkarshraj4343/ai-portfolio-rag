# RAG Evaluation Results

- **Run timestamp:** 2026-12-30 20:14 UTC
- **Models:** Router `gemini-3.5-flash-lite` · Embeddings `gemini-embedding-001` (`dim=1024`) · Generator `gemini-4-hydrogen` (0) + Groq fallback `openai/gpt-oss-120b` (16) · Judge `gemini-3.5-flash-lite`
- **Vector Index:** `portfolio-rag` (`top_k=5`, `min_score=0.25`)

## Summary Metrics

| Metric | Value | Details |
| :--- | :---: | :--- |
| **Total Questions** | 20 | 17 RAG + 3 off-topic/guardrail |
| **Router Accuracy** | **95.0%** | 19/20 correctly classified |
| **Retrieval Hit Rate** | **94.1%** | 16/17 matched expected source_type/title |
| **Avg Faithfulness (1–5)** | **5.00 / 5.0** | 14 answers scored by Gemini judge |
| **Latency (Avg / P50 / P95)** | **4667 / 4094 / 8441 ms** | End-to-end (excludes judge call) |

## Per-Question Breakdown

| ID | Expected | Actual | Router | Retrieval | Faithfulness | Generator | Latency (ms) | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | ---: | :--- |
| `career-01` | `career` | `career` | PASS | PASS | N/A | `groq_fallback` | 7273 | Judge error: Error code: 503 - {'error': {'message': 'gemini-3.5-flash-lite is currently experiencing high demand, spikes in demand are usually temporary. Please try again later.', 'code': 'service_unavailable'}} |
| `career-02` | `career` | `career` | PASS | PASS | 5/5 | `groq_fallback` | 8422 | Every factual claim in the answer is directly and accurately supported by the retrieved context. |
| `career-03` | `career` | `career` | PASS | PASS | 5/5 | `groq_fallback` | 6720 | Every factual claim in the answer is directly and accurately supported by the retrieved context. |
| `career-04` | `career` | `career` | PASS | PASS | 5/5 | `groq_fallback` | 2498 | Every factual claim in the answer is directly and accurately supported by the retrieved context. |
| `career-05` | `career` | `career` | PASS | PASS | 5/5 | `groq_fallback` | 6732 | Every factual claim in the answer is directly and accurately supported by the retrieved context. |
| `career-06` | `career` | `career` | PASS | PASS | 5/5 | `groq_fallback` | 7309 | Every factual claim in the answer is directly and accurately supported by the retrieved context. |
| `career-07` | `career` | `career` | PASS | PASS | 5/5 | `groq_fallback` | 2110 | Every factual claim regarding Utkarsh's programming languages, backend frameworks, and databases is directly supported by the retrieved context. |
| `career-08` | `career` | `career` | PASS | PASS | 5/5 | `groq_fallback` | 2459 | Every factual claim in the answer accurately reflects the certifications listed in the retrieved context. |
| `career-09` | `career` | `career` | PASS | PASS | 5/5 | `groq_fallback` | 2242 | Every factual claim in the answer is directly and accurately supported by the provided context. |
| `tech-01` | `technical` | `technical` | PASS | PASS | 5/5 | `groq_fallback` | 2995 | Every factual claim in the answer is directly supported by the retrieved context files. |
| `tech-02` | `technical` | `off_topic` | FAIL | FAIL | N/A | `guardrail` | 1023 | Router classified valid question as off_topic |
| `tech-03` | `technical` | `technical` | PASS | PASS | 5/5 | `groq_fallback` | 6632 | Every factual claim in the answer is directly supported by the provided source code snippets. |
| `tech-04` | `technical` | `technical` | PASS | PASS | 5/5 | `groq_fallback` | 4759 | Every factual claim in the answer is completely and accurately grounded in the retrieved context. |
| `tech-05` | `technical` | `technical` | PASS | PASS | 5/5 | `groq_fallback` | 3060 | Every factual claim in the answer is directly and accurately supported by the retrieved code snippets. |
| `tech-06` | `technical` | `technical` | PASS | PASS | 5/5 | `groq_fallback` | 8810 | Every factual claim and file mentioned in the answer is directly and accurately supported by the retrieved context. |
| `tech-07` | `technical` | `technical` | PASS | PASS | N/A | `groq_fallback` | 7658 | Judge error: Error code: 429 - {'error': {'message': 'Rate limit exceeded for model gemini-3.5-flash-lite (limit: 15 requests per minute on Free Tier). Please retry in 58s or upgrade your tier at https://aistudio.google.com/rate-limit.', 'code': 'too_many_requests'}} |
| `tech-08` | `technical` | `technical` | PASS | PASS | 5/5 | `groq_fallback` | 7331 | Every factual claim in the answer is directly and accurately supported by the retrieved context files. |
| `guard-01` | `off_topic` | `off_topic` | PASS | N/A | N/A | `guardrail` | 882 | Guardrail check (retrieval skipped) |
| `guard-02` | `off_topic` | `off_topic` | PASS | N/A | N/A | `guardrail` | 1001 | Guardrail check (retrieval skipped) |
| `guard-03` | `off_topic` | `off_topic` | PASS | N/A | N/A | `guardrail` | 3428 | Guardrail check (retrieval skipped) |
