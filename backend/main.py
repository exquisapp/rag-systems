"""
RAG Knowledge Base System - FastAPI Backend
Uses: Anthropic Claude (generation), SentenceTransformers (embeddings), ChromaDB (vector store)
"""

import os
import re
import uuid
from typing import List

import anthropic
import chromadb
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer

# ─────────────────────────────────────────────
# App setup
# ─────────────────────────────────────────────
app = FastAPI(title="RAG Knowledge Base API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # Tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────
# Clients & models (loaded once at startup)
# ─────────────────────────────────────────────
CHROMA_PATH = "./chroma_db"
EMBED_MODEL  = "all-MiniLM-L6-v2"    # Fast, lightweight, 384-dim
CLAUDE_MODEL = "claude-opus-4-5-20251101"

chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)
collection = chroma_client.get_or_create_collection(
    name="knowledge_base",
    metadata={"hnsw:space": "cosine"},
)

embedder = SentenceTransformer(EMBED_MODEL)

claude_client = anthropic.Anthropic(
    api_key=os.environ.get("ANTHROPIC_API_KEY", "")
)


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────
def chunk_markdown(
    text: str,
    chunk_size: int = 600,
    overlap_words: int = 40,
) -> List[str]:
    """
    Split markdown into overlapping chunks while respecting paragraph boundaries.
    Headings are preserved at the start of the chunk they introduce.
    """
    # Normalise line endings
    text = text.replace("\r\n", "\n").strip()

    # Split on double-newlines (paragraph boundaries)
    paragraphs = re.split(r"\n{2,}", text)
    paragraphs = [p.strip() for p in paragraphs if p.strip()]

    chunks: List[str] = []
    current: str = ""
    overlap_buffer: str = ""

    for para in paragraphs:
        candidate = (overlap_buffer + "\n\n" + para).strip() if overlap_buffer else para

        if len(current) + len(para) + 2 > chunk_size and current:
            chunks.append(current.strip())
            # Seed the next chunk with the last `overlap_words` words for context
            words = current.split()
            overlap_buffer = " ".join(words[-overlap_words:])
            current = (overlap_buffer + "\n\n" + para).strip()
        else:
            current = (current + "\n\n" + para).strip() if current else para

    if current:
        chunks.append(current.strip())

    return chunks


def build_context(documents: List[str], metadatas: List[dict]) -> str:
    parts = []
    for i, (doc, meta) in enumerate(zip(documents, metadatas), 1):
        parts.append(f"[{i}] Source: {meta['source']} (chunk {meta['chunk']})\n{doc}")
    return "\n\n---\n\n".join(parts)


# ─────────────────────────────────────────────
# Request / Response schemas
# ─────────────────────────────────────────────
class QueryRequest(BaseModel):
    question: str
    n_results: int = 5


class SourceItem(BaseModel):
    source: str
    chunk: int
    relevance_score: float
    excerpt: str


class QueryResponse(BaseModel):
    answer: str
    sources: List[SourceItem]


class DocumentInfo(BaseModel):
    name: str
    doc_id: str
    chunks: int


class DocumentsResponse(BaseModel):
    documents: List[DocumentInfo]
    total_chunks: int


# ─────────────────────────────────────────────
# Routes
# ─────────────────────────────────────────────
@app.get("/health")
async def health_check():
    """Liveness probe."""
    return {
        "status": "healthy",
        "chunks_indexed": collection.count(),
        "embed_model": EMBED_MODEL,
        "llm_model": CLAUDE_MODEL,
    }


@app.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    """
    Upload a Markdown (.md) file, chunk it, embed the chunks,
    and store them in ChromaDB.
    """
    if not (file.filename or "").endswith(".md"):
        raise HTTPException(status_code=400, detail="Only .md files are supported.")

    raw = await file.read()
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="File must be UTF-8 encoded.")

    if not text.strip():
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    chunks = chunk_markdown(text)
    if not chunks:
        raise HTTPException(status_code=400, detail="Could not extract any text chunks.")

    # Embed all chunks in a single batch (fast)
    embeddings = embedder.encode(chunks, show_progress_bar=False).tolist()

    doc_id = str(uuid.uuid4())[:8]
    ids       = [f"{doc_id}_{i}" for i in range(len(chunks))]
    metadatas = [
        {"source": file.filename, "doc_id": doc_id, "chunk": i}
        for i in range(len(chunks))
    ]

    collection.add(
        documents=chunks,
        embeddings=embeddings,
        metadatas=metadatas,
        ids=ids,
    )

    return {
        "message": f"Successfully indexed '{file.filename}'",
        "doc_id": doc_id,
        "chunks_created": len(chunks),
    }


@app.post("/query", response_model=QueryResponse)
async def query_knowledge_base(request: QueryRequest):
    """
    Embed the question, retrieve the top-k relevant chunks from ChromaDB,
    and ask Claude to synthesise an answer grounded in that context.
    """
    total = collection.count()
    if total == 0:
        raise HTTPException(
            status_code=400,
            detail="Knowledge base is empty. Upload at least one document first.",
        )

    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    if not os.environ.get("ANTHROPIC_API_KEY"):
        raise HTTPException(
            status_code=500,
            detail="ANTHROPIC_API_KEY environment variable is not set.",
        )

    # Embed query
    q_embedding = embedder.encode([request.question], show_progress_bar=False).tolist()[0]

    # Retrieve
    n = min(request.n_results, total)
    results = collection.query(
        query_embeddings=[q_embedding],
        n_results=n,
        include=["documents", "metadatas", "distances"],
    )

    documents = results["documents"][0]
    metadatas = results["metadatas"][0]
    distances = results["distances"][0]   # cosine distance (0 = identical)

    context = build_context(documents, metadatas)

    # Prompt
    system_prompt = (
        "You are a knowledgeable assistant that answers questions strictly based on "
        "the provided knowledge-base context. Always cite the source number [N] when "
        "you reference information. If the context does not contain enough information "
        "to answer the question, say so honestly."
    )

    user_prompt = f"""Context from knowledge base:

{context}

---

Question: {request.question}

Please provide a clear, accurate, and concise answer using only the context above.
Cite sources using [1], [2], etc."""

    message = claude_client.messages.create(
        model=CLAUDE_MODEL,
        max_tokens=1024,
        system=system_prompt,
        messages=[{"role": "user", "content": user_prompt}],
    )

    answer = message.content[0].text

    sources = [
        SourceItem(
            source=meta["source"],
            chunk=meta["chunk"],
            relevance_score=round(1 - dist, 4),   # convert distance → similarity
            excerpt=(doc[:220] + "…") if len(doc) > 220 else doc,
        )
        for doc, meta, dist in zip(documents, metadatas, distances)
    ]

    return QueryResponse(answer=answer, sources=sources)


@app.get("/documents", response_model=DocumentsResponse)
async def list_documents():
    """Return a deduplicated list of all indexed documents."""
    total = collection.count()
    if total == 0:
        return DocumentsResponse(documents=[], total_chunks=0)

    all_meta = collection.get(include=["metadatas"])["metadatas"]

    doc_map: dict[str, DocumentInfo] = {}
    for meta in all_meta:
        src = meta["source"]
        if src not in doc_map:
            doc_map[src] = DocumentInfo(name=src, doc_id=meta["doc_id"], chunks=0)
        doc_map[src].chunks += 1

    return DocumentsResponse(documents=list(doc_map.values()), total_chunks=total)


@app.delete("/documents/{doc_id}")
async def delete_document(doc_id: str):
    """Remove all chunks belonging to the given doc_id."""
    results = collection.get(where={"doc_id": doc_id})
    if not results["ids"]:
        raise HTTPException(status_code=404, detail=f"No document found with id '{doc_id}'.")

    collection.delete(ids=results["ids"])
    return {"message": f"Deleted {len(results['ids'])} chunks for document '{doc_id}'."}
