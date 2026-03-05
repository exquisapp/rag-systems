# RAG Knowledge Base System

A simple, fully local Retrieval-Augmented Generation (RAG) system that lets you chat with your Markdown documents using **Anthropic Claude** as the LLM, **sentence-transformers** for embeddings, and **ChromaDB** as the vector store.

## Architecture

```
┌──────────────┐     REST API      ┌─────────────────────────────┐
│  React (Vite)│ ◄───────────────► │  FastAPI Backend             │
│  Port 5173   │                   │  Port 8000                   │
└──────────────┘                   │                              │
                                   │  ┌──────────────────────┐   │
                                   │  │ SentenceTransformer   │   │
                                   │  │ (all-MiniLM-L6-v2)   │   │
                                   │  └──────────┬───────────┘   │
                                   │             │ embeddings     │
                                   │  ┌──────────▼───────────┐   │
                                   │  │ ChromaDB (local)      │   │
                                   │  │ ./chroma_db/          │   │
                                   │  └──────────┬───────────┘   │
                                   │             │ top-k chunks   │
                                   │  ┌──────────▼───────────┐   │
                                   │  │ Anthropic Claude API  │   │
                                   │  │ (generation)          │   │
                                   │  └──────────────────────┘   │
                                   └─────────────────────────────┘
```

## Prerequisites

- Python 3.10+
- Node.js 18+
- An [Anthropic API key](https://console.anthropic.com/)

## Quick Start

### 1. Clone / download this project

```bash
cd rag-system
```

### 2. Set up the backend

```bash
cd backend
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Set your Anthropic API key:
```bash
export ANTHROPIC_API_KEY="sk-ant-..."    # Mac / Linux
set ANTHROPIC_API_KEY=sk-ant-...         # Windows CMD
```

Start the server:
```bash
uvicorn main:app --reload --port 8000
```

The API will be live at `http://localhost:8000`. Visit `http://localhost:8000/docs` for the interactive Swagger UI.

### 3. Set up the frontend

```bash
cd ../frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Usage

1. **Upload documents** — drag & drop any `.md` file onto the upload zone in the sidebar, or click to browse. The backend will chunk and embed it automatically.
2. **Ask questions** — type in the chat box and press Enter (or click Send). Claude will answer using only the knowledge in your indexed documents.
3. **View sources** — each AI response shows the retrieved chunks with relevance scores. Click a source card to expand the excerpt.
4. **Adjust Top-K** — use the slider at the bottom of the sidebar to control how many chunks are retrieved per query (1–10).
5. **Delete documents** — click the × button next to any document to remove it from the knowledge base.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check + index stats |
| POST | `/upload` | Upload & index a `.md` file |
| POST | `/query` | Ask a question, get an answer + sources |
| GET | `/documents` | List all indexed documents |
| DELETE | `/documents/{doc_id}` | Delete a document by ID |

## Configuration

All key settings live at the top of `backend/main.py`:

```python
CHROMA_PATH  = "./chroma_db"          # where ChromaDB persists data
EMBED_MODEL  = "all-MiniLM-L6-v2"    # embedding model (384-dim, fast)
CLAUDE_MODEL = "claude-opus-4-5-20251101"  # change to claude-sonnet-4-5-20250929 to save cost
```

Chunking parameters are in the `chunk_markdown()` function:
- `chunk_size=600` characters per chunk
- `overlap_words=40` words of overlap between consecutive chunks

## Project Structure

```
rag-system/
├── backend/
│   ├── main.py           # FastAPI app — upload, query, delete endpoints
│   ├── requirements.txt
│   └── chroma_db/        # auto-created on first run
└── frontend/
    ├── src/
    │   ├── App.jsx        # Full React UI — chat, upload, document list
    │   ├── main.jsx
    │   └── index.css
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── postcss.config.js
```

## Tips

- The first startup will download the `all-MiniLM-L6-v2` model (~90 MB) from HuggingFace — this is a one-time operation.
- ChromaDB data persists in `backend/chroma_db/` between restarts; delete that folder to wipe the index.
- For very large documents (>50k chars) consider reducing `chunk_size` to 400 for more precise retrieval.
- Switch to `claude-sonnet-4-5-20250929` in `CLAUDE_MODEL` for faster, cheaper responses.
