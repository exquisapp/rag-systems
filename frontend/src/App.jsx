import { useState, useRef, useEffect } from "react";

// ─── Config ──────────────────────────────────────────────────────────────────
const API_BASE = "http://localhost:8000";

// ─── Small UI helpers ─────────────────────────────────────────────────────────
function Spinner() {
  return (
    <svg className="animate-spin h-5 w-5 text-indigo-500" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
    </svg>
  );
}

function Badge({ children, color = "indigo" }) {
  const cls = {
    indigo: "bg-indigo-100 text-indigo-700",
    green:  "bg-green-100  text-green-700",
    red:    "bg-red-100    text-red-700",
    yellow: "bg-yellow-100 text-yellow-700",
  }[color] || "bg-gray-100 text-gray-700";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${cls}`}>
      {children}
    </span>
  );
}

function Toast({ message, type, onDismiss }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);
  const bg = type === "error" ? "bg-red-600" : "bg-green-600";
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg text-white ${bg}`}>
      <span className="text-sm">{message}</span>
      <button onClick={onDismiss} className="ml-2 text-white/70 hover:text-white">✕</button>
    </div>
  );
}

// ─── Source card ─────────────────────────────────────────────────────────────
function SourceCard({ source, index }) {
  const [open, setOpen] = useState(false);
  const pct = Math.round(source.relevance_score * 100);
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden text-sm">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 hover:bg-gray-100 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-indigo-600 shrink-0">[{index}]</span>
          <span className="truncate text-gray-700 font-medium">{source.source}</span>
          <Badge color={pct >= 80 ? "green" : pct >= 60 ? "yellow" : "red"}>
            {pct}% match
          </Badge>
        </div>
        <span className="ml-2 text-gray-400 shrink-0">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="px-3 py-2 bg-white border-t border-gray-200">
          <p className="text-gray-500 text-xs mb-1">Chunk #{source.chunk}</p>
          <p className="text-gray-700 leading-relaxed">{source.excerpt}</p>
        </div>
      )}
    </div>
  );
}

// ─── Message bubble ───────────────────────────────────────────────────────────
function MessageBubble({ msg }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      <div
        className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold
          ${isUser ? "bg-indigo-600 text-white" : "bg-white border-2 border-indigo-200 text-indigo-600"}`}
      >
        {isUser ? "T" : "AI"}
      </div>

      <div className={`max-w-[75%] space-y-2 ${isUser ? "items-end" : "items-start"} flex flex-col`}>
        {/* Text */}
        <div
          className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap
            ${isUser
              ? "bg-indigo-600 text-white rounded-tr-sm"
              : "bg-white border border-gray-200 text-gray-800 rounded-tl-sm shadow-sm"
            }`}
        >
          {msg.content}
        </div>

        {/* Sources */}
        {msg.sources && msg.sources.length > 0 && (
          <div className="w-full space-y-1">
            <p className="text-xs text-gray-400 font-medium px-1">Retrieved sources</p>
            {msg.sources.map((s, i) => (
              <SourceCard key={i} source={s} index={i + 1} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Document list ────────────────────────────────────────────────────────────
function DocumentPanel({ documents, onDelete, onRefresh, loading }) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <h2 className="font-semibold text-gray-700 text-sm">Knowledge Base</h2>
        <button
          onClick={onRefresh}
          className="text-xs text-indigo-500 hover:text-indigo-700 font-medium"
        >
          ↻ Refresh
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading ? (
          <div className="flex justify-center pt-6"><Spinner /></div>
        ) : documents.length === 0 ? (
          <div className="text-center text-gray-400 text-sm pt-8 px-4">
            <div className="text-3xl mb-2">📄</div>
            <p>No documents yet.</p>
            <p className="text-xs mt-1">Upload a Markdown file to get started.</p>
          </div>
        ) : (
          documents.map((doc) => (
            <div
              key={doc.doc_id}
              className="flex items-start justify-between gap-2 p-3 rounded-lg bg-gray-50 border border-gray-200 hover:bg-white transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{doc.name}</p>
                <p className="text-xs text-gray-400 mt-0.5">{doc.chunks} chunks · ID: {doc.doc_id}</p>
              </div>
              <button
                onClick={() => onDelete(doc.doc_id, doc.name)}
                className="shrink-0 text-red-400 hover:text-red-600 transition-colors text-lg leading-none mt-0.5"
                title="Delete"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Upload zone ──────────────────────────────────────────────────────────────
function UploadZone({ onUpload, uploading }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const mdFiles = [...files].filter((f) => f.name.endsWith(".md"));
    if (mdFiles.length === 0) return;
    mdFiles.forEach(onUpload);
  };

  return (
    <div
      className={`m-3 border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors
        ${dragging ? "border-indigo-400 bg-indigo-50" : "border-gray-300 hover:border-indigo-400 hover:bg-indigo-50/40"}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".md"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {uploading ? (
        <div className="flex flex-col items-center gap-2 text-indigo-500">
          <Spinner />
          <span className="text-xs">Indexing…</span>
        </div>
      ) : (
        <>
          <div className="text-2xl mb-1">⬆️</div>
          <p className="text-sm font-medium text-gray-600">Drop .md files here</p>
          <p className="text-xs text-gray-400 mt-0.5">or click to browse</p>
        </>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [messages, setMessages]     = useState([]);
  const [input, setInput]           = useState("");
  const [querying, setQuerying]     = useState(false);
  const [uploading, setUploading]   = useState(false);
  const [documents, setDocuments]   = useState([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [nResults, setNResults]     = useState(5);
  const [toast, setToast]           = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [apiStatus, setApiStatus]   = useState("checking"); // "ok" | "error" | "checking"

  const bottomRef = useRef(null);

  // ── Helpers ──────────────────────────────────────────────────────────────
  const showToast = (message, type = "success") => setToast({ message, type });

  const fetchDocuments = async () => {
    setDocsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/documents`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setDocuments(data.documents);
    } catch {
      showToast("Failed to fetch documents", "error");
    } finally {
      setDocsLoading(false);
    }
  };

  const checkHealth = async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      setApiStatus(res.ok ? "ok" : "error");
    } catch {
      setApiStatus("error");
    }
  };

  // ── On mount ─────────────────────────────────────────────────────────────
  useEffect(() => {
    checkHealth();
    fetchDocuments();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, querying]);

  // ── Upload ────────────────────────────────────────────────────────────────
  const handleUpload = async (file) => {
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(`${API_BASE}/upload`, { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      showToast(`✓ Indexed "${file.name}" (${data.chunks_created} chunks)`);
      await fetchDocuments();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUploading(false);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async (docId, name) => {
    if (!window.confirm(`Delete "${name}" from the knowledge base?`)) return;
    try {
      const res = await fetch(`${API_BASE}/documents/${docId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      showToast(`Deleted "${name}"`);
      await fetchDocuments();
    } catch {
      showToast("Failed to delete document", "error");
    }
  };

  // ── Query ─────────────────────────────────────────────────────────────────
  const handleQuery = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || querying) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setQuerying(true);

    try {
      const res = await fetch(`${API_BASE}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, n_results: nResults }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Query failed");

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer, sources: data.sources },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `⚠️ Error: ${err.message}`, sources: [] },
      ]);
    } finally {
      setQuerying(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-screen bg-gray-100 font-sans overflow-hidden">

      {/* ── Sidebar ── */}
      <aside
        className={`flex flex-col bg-white border-r border-gray-200 transition-all duration-300 shrink-0
          ${sidebarOpen ? "w-72" : "w-0 overflow-hidden"}`}
      >
        {/* Header */}
        <div className="px-4 py-4 border-b border-gray-200 bg-gradient-to-r from-indigo-600 to-violet-600">
          <h1 className="text-white font-bold text-base tracking-wide">⚡ RAG Knowledge Base</h1>
          <p className="text-indigo-200 text-xs mt-0.5">Claude · ChromaDB · Markdown</p>
        </div>

        {/* API status */}
        <div className="px-4 py-2 border-b border-gray-100 flex items-center gap-2 text-xs">
          <span
            className={`w-2 h-2 rounded-full ${
              apiStatus === "ok" ? "bg-green-400" : apiStatus === "error" ? "bg-red-400" : "bg-yellow-400"
            }`}
          />
          <span className="text-gray-500">
            {apiStatus === "ok" ? "API connected" : apiStatus === "error" ? "API offline" : "Connecting…"}
          </span>
          <button onClick={checkHealth} className="ml-auto text-indigo-400 hover:text-indigo-600">↻</button>
        </div>

        {/* Upload zone */}
        <UploadZone onUpload={handleUpload} uploading={uploading} />

        {/* Document list */}
        <div className="flex-1 overflow-hidden">
          <DocumentPanel
            documents={documents}
            onDelete={handleDelete}
            onRefresh={fetchDocuments}
            loading={docsLoading}
          />
        </div>

        {/* n_results control */}
        <div className="px-4 py-3 border-t border-gray-200 bg-gray-50">
          <label className="text-xs text-gray-500 font-medium">
            Top-K results: <span className="text-indigo-600 font-bold">{nResults}</span>
          </label>
          <input
            type="range" min={1} max={10} value={nResults}
            onChange={(e) => setNResults(Number(e.target.value))}
            className="w-full mt-1 accent-indigo-600"
          />
        </div>
      </aside>

      {/* ── Main chat panel ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Topbar */}
        <header className="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
          <button
            onClick={() => setSidebarOpen((o) => !o)}
            className="text-gray-500 hover:text-indigo-600 transition-colors"
            title="Toggle sidebar"
          >
            ☰
          </button>
          <h2 className="font-semibold text-gray-700 text-sm">Chat with your docs</h2>
          <div className="ml-auto flex items-center gap-2">
            <Badge color="indigo">{documents.length} doc{documents.length !== 1 ? "s" : ""}</Badge>
            {messages.length > 0 && (
              <button
                onClick={() => setMessages([])}
                className="text-xs text-gray-400 hover:text-red-500 transition-colors"
              >
                Clear chat
              </button>
            )}
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center text-gray-400 space-y-3">
              <div className="text-5xl">🧠</div>
              <p className="text-lg font-medium text-gray-600">Ask anything about your documents</p>
              <p className="text-sm max-w-sm">
                Upload Markdown files in the sidebar, then type a question below. Claude will answer
                using only your indexed knowledge base.
              </p>
              {documents.length === 0 && (
                <div className="mt-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-700 text-xs">
                  ⚠️ No documents indexed yet — upload a .md file to begin
                </div>
              )}
            </div>
          ) : (
            messages.map((msg, i) => <MessageBubble key={i} msg={msg} />)
          )}

          {/* Typing indicator */}
          {querying && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-white border-2 border-indigo-200 flex items-center justify-center text-indigo-600 text-sm font-bold shrink-0">
                AI
              </div>
              <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input bar */}
        <form
          onSubmit={handleQuery}
          className="px-4 py-3 bg-white border-t border-gray-200 flex gap-3 items-end"
        >
          <textarea
            className="flex-1 resize-none rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition min-h-[44px] max-h-40"
            placeholder={documents.length === 0 ? "Upload a document first…" : "Ask a question about your documents…"}
            value={input}
            disabled={querying || documents.length === 0}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleQuery(e);
              }
            }}
            rows={1}
          />
          <button
            type="submit"
            disabled={!input.trim() || querying || documents.length === 0}
            className="shrink-0 flex items-center justify-center w-11 h-11 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {querying ? <Spinner /> : (
              <svg className="w-5 h-5 rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            )}
          </button>
        </form>
      </div>

      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
