
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import { animate, stagger } from "animejs";

import {
  BrainCircuit,
  Plus,
  MessageSquare,
  FileText,
  Search,
  Settings,
  PanelLeftOpen,
  Paperclip,
  ArrowUp,
  LoaderCircle,
  Sparkles,
  X,
  BookOpen,
  CheckCircle2,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  askQuestion,
  uploadDocument,
  type DocumentRecord,
  type Source,
} from "./services/api";

import "./App.css";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};

const STORAGE_KEY = "knowledgebox.documents";

function loadDocuments(): DocumentRecord[] {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );
  } catch {
    return [];
  }
}

/* --------------------------------------------------
   ANIMATED WELCOME SCREEN
-------------------------------------------------- */

function WelcomeScreen({
  documents,
  onSuggestion,
}: {
  documents: DocumentRecord[];
  onSuggestion: (prompt: string) => void;
}) {
  const emblemRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const emblem = emblemRef.current;
    const glow = glowRef.current;

    if (
      !emblem ||
      !glow ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const floatAnimation = animate(emblem, {
      translateY: -12,
      scale: 1.05,
      duration: 1800,
      ease: "inOut(2)",
      alternate: true,
      loop: true,
    });

    const glowAnimation = animate(glow, {
      opacity: 0.85,
      scale: 1.25,
      duration: 2200,
      ease: "inOut(2)",
      alternate: true,
      loop: true,
    });

    return () => {
      floatAnimation.revert();
      glowAnimation.revert();
    };
  }, []);

  const suggestions = [
    {
      icon: BookOpen,
      label: "Summarize my documents",
      prompt:
        "Summarize the main ideas in my uploaded documents.",
    },
    {
      icon: Search,
      label: "Find important concepts",
      prompt:
        "What are the most important concepts in my documents?",
    },
    {
      icon: Sparkles,
      label: "Explain something",
      prompt:
        "Explain the most difficult concept in my documents.",
    },
  ];

  return (
    <div className="welcome-screen">

      <div className="welcome-symbol" ref={emblemRef}>
        <div className="symbol-glow" ref={glowRef} />
        <BrainCircuit size={36} strokeWidth={1.4} />
      </div>

      <div className="welcome-eyebrow">
        YOUR PERSONAL KNOWLEDGE ENGINE
      </div>

      <h1>
        Your knowledge,
        <br />
        <span>one conversation away.</span>
      </h1>

      <p className="welcome-description">
        Explore your documents, discover connections,
        and get answers backed by your own knowledge.
      </p>

      <div className="suggestion-grid">
        {suggestions.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.label}
              className="suggestion-card"
              onClick={() => onSuggestion(item.prompt)}
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {documents.length === 0 && (
        <p className="welcome-hint">
          Start by uploading a PDF from the sidebar.
        </p>
      )}

    </div>
  );
}

/* --------------------------------------------------
   CHAT MESSAGE
-------------------------------------------------- */

function MessageItem({
  message,
  documents,
}: {
  message: Message;
  documents: DocumentRecord[];
}) {
  const messageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = messageRef.current;

    if (
      !element ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const animation = animate(element, {
      opacity: [0, 1],
      translateY: [20, 0],
      duration: 550,
      ease: "out(4)",
    });

    return () => {
      animation.revert();
    };
  }, []);

  function findDocument(id: string) {
    return documents.find(
      (doc) => doc.document_id === id
    );
  }

  return (
    <div
      ref={messageRef}
      className={`message-row ${
        message.role === "user"
          ? "user-row"
          : "assistant-row"
      }`}
    >
      {message.role === "assistant" && (
        <div className="assistant-avatar">
          <BrainCircuit size={18} />
        </div>
      )}

      <div className="message-content">

        {message.role === "user" ? (
          <div className="user-bubble">
            {message.content}
          </div>
        ) : (
          <>
            <div className="assistant-markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            </div>

            {!!message.sources?.length && (
              <div className="sources-container">

                <div className="sources-heading">
                  <BookOpen size={14} />
                  SOURCES
                </div>

                <div className="sources-list">
                  {message.sources.map((source) => {
                    const doc = findDocument(
                      source.document_id
                    );

                    return (
                      <div
                        className="source-chip"
                        key={`${source.document_id}-${source.id}`}
                      >
                        <FileText size={14} />

                        <span>
                          {doc?.filename || "Document"}
                        </span>

                        <span className="source-page">
                          Page {source.page}
                        </span>
                      </div>
                    );
                  })}
                </div>

              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
}

/* --------------------------------------------------
   MAIN APPLICATION
-------------------------------------------------- */

function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>(
    loadDocuments
  );

  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  /* Persist document metadata */

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(documents)
    );
  }, [documents]);

  /* Main entrance animation */

  useEffect(() => {
    const root = rootRef.current;

    if (
      !root ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const elements = root.querySelectorAll(".kb-enter");
    const cards = root.querySelectorAll(".suggestion-card");

    const entranceAnimation = animate(elements, {
      opacity: [0, 1],
      translateY: [24, 0],
      duration: 850,
      delay: stagger(130),
      ease: "out(4)",
    });

    const cardAnimation = animate(cards, {
      opacity: [0, 1],
      translateY: [20, 0],
      duration: 750,
      delay: stagger(120, { start: 450 }),
      ease: "out(4)",
    });

    return () => {
      entranceAnimation.revert();
      cardAnimation.revert();
    };
  }, []);

  /* Scroll to latest message */

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, loading]);

  /* Clean up toast timer */

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function notify(message: string) {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    setToast(message);

    toastTimerRef.current = setTimeout(() => {
      setToast("");
    }, 3000);
  }

  /* PDF upload */

  async function handleUpload(file?: File) {
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      notify("Please select a PDF file.");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      notify("Maximum file size is 20 MB.");
      return;
    }

    setUploading(true);

    try {
      const result = await uploadDocument(file);

      setDocuments((previous) => [
        result,
        ...previous.filter(
          (doc) => doc.document_id !== result.document_id
        ),
      ]);

      notify(`${file.name} indexed successfully.`);
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Upload failed."
      );
    } finally {
      setUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  /* Send message */

  async function handleSubmit() {
    const currentQuestion = question.trim();

    if (!currentQuestion || loading) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: currentQuestion,
    };

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    setQuestion("");
    setLoading(true);

    try {
      const result = await askQuestion(currentQuestion);

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.answer,
          sources: result.sources,
        },
      ]);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content:
            error instanceof Error
              ? error.message
              : "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>
  ) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  }

  function newChat() {
    setMessages([]);
    setQuestion("");
    setSidebarOpen(false);
  }

  return (
    <div className="kb-shell" ref={rootRef}>

      {/* Mobile sidebar backdrop */}

      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`kb-sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >

        <div className="sidebar-brand kb-enter">

          <div className="brand-icon">
            <BrainCircuit size={22} />
          </div>

          <span className="brand-name">
            KnowledgeBox
          </span>

          <button
            className="icon-button sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>

        </div>

        <button
          className="new-chat-button kb-enter"
          onClick={newChat}
        >
          <Plus size={18} />
          <span>New conversation</span>
        </button>

        <div className="sidebar-section kb-enter">

          <div className="section-label">
            WORKSPACE
          </div>

          <button className="sidebar-link active">
            <MessageSquare size={17} />
            <span>AI Assistant</span>
          </button>

        </div>

        <div className="sidebar-section documents-section kb-enter">

          <div className="section-heading">
            <span className="section-label">
              YOUR LIBRARY
            </span>

            <button
              className="icon-button"
              onClick={() => fileInputRef.current?.click()}
              title="Upload document"
              disabled={uploading}
            >
              <Plus size={18} />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={(event) =>
              handleUpload(event.target.files?.[0])
            }
          />

          {documents.length === 0 ? (
            <div className="empty-library">
              <FileText size={23} />
              <p>No documents yet</p>
              <span>Upload a PDF to get started.</span>
            </div>
          ) : (
            <div className="document-list">
              {documents.map((doc) => (
                <div
                  className="document-item"
                  key={doc.document_id}
                  title={doc.filename}
                >
                  <FileText size={16} />

                  <span>{doc.filename}</span>

                  <CheckCircle2
                    className="document-check"
                    size={14}
                  />
                </div>
              ))}
            </div>
          )}

        </div>

        <div className="sidebar-footer">

          <div className="profile-avatar">
            KB
          </div>

          <div className="profile-info">
            <span>Personal workspace</span>
            <small>
              {documents.length} documents indexed
            </small>
          </div>

          <Settings size={18} className="settings-icon" />

        </div>

      </aside>

      {/* MAIN */}

      <main className="kb-main">

        <header className="kb-topbar kb-enter">

          <div className="topbar-left">

            <button
              className="icon-button mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <PanelLeftOpen size={20} />
            </button>

            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="breadcrumb-divider">/</span>
              <strong>AI Assistant</strong>
            </div>

          </div>

          <div className="topbar-status">
            <span className="status-dot" />
            KnowledgeBox online
          </div>

        </header>

        {/* CHAT AREA */}

        <section className="chat-area">

          {messages.length === 0 ? (
            <div className="kb-enter">
              <WelcomeScreen
                documents={documents}
                onSuggestion={setQuestion}
              />
            </div>
          ) : (
            <div className="messages-container">

              {messages.map((message) => (
                <MessageItem
                  key={message.id}
                  message={message}
                  documents={documents}
                />
              ))}

              {loading && (
                <div className="message-row assistant-row">

                  <div className="assistant-avatar">
                    <BrainCircuit size={18} />
                  </div>

                  <div className="thinking-indicator">
                    <LoaderCircle
                      size={17}
                      className="spin-icon"
                    />
                    <span>
                      Searching your knowledge...
                    </span>
                  </div>

                </div>
              )}

              <div ref={chatEndRef} />

            </div>
          )}

        </section>

        {/* COMPOSER */}

        <footer className="composer-wrapper">

          {toast && (
            <div className="toast-message">
              {toast}
            </div>
          )}

          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmit();
            }}
          >

            <textarea
              value={question}
              onChange={(event) =>
                setQuestion(event.target.value)
              }
              onKeyDown={handleKeyDown}
              placeholder="Ask anything about your documents..."
              rows={1}
              disabled={loading}
            />

            <div className="composer-bottom">

              <div className="composer-tools">
                <button
                  type="button"
                  className="composer-tool"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach PDF"
                  disabled={uploading}
                >
                  <Paperclip size={18} />

                  <span>
                    {uploading
                      ? "Uploading..."
                      : "Add document"}
                  </span>
                </button>
              </div>

              <div className="composer-actions">

                <span className="enter-hint">
                  Shift + Enter for new line
                </span>

                <button
                  type="submit"
                  className="send-button"
                  disabled={!question.trim() || loading}
                  aria-label="Send message"
                >
                  <ArrowUp size={20} />
                </button>

              </div>

            </div>

          </form>

          <p className="composer-disclaimer">
            KnowledgeBox uses your uploaded documents to generate
            answers. Always verify important information.
          </p>

        </footer>

      </main>

    </div>
  );
}

export default App;
