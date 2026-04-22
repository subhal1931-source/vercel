import { useEffect, useMemo, useRef, useState } from "react";

type Message = {
  id: string;
  author: string;
  text: string;
  createdAt: number;
};

type Chat = {
  id: string;
  title: string;
  members: string[];
  messages: Message[];
};

type Store = {
  users: string[];
  chats: Chat[];
};

const STORAGE_KEY = "vercel-chat-app/store/v1";
const SESSION_KEY = "vercel-chat-app/session/v1";

function loadStore(): Store {
  if (typeof window === "undefined") return { users: [], chats: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { users: [], chats: [] };
}

function saveStore(s: Store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function Home() {
  const [user, setUser] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const session = localStorage.getItem(SESSION_KEY);
    if (session) setUser(session);
    setReady(true);
  }, []);

  if (!ready) return null;

  if (!user) {
    return (
      <AuthPage
        onAuth={(u) => {
          localStorage.setItem(SESSION_KEY, u);
          setUser(u);
        }}
      />
    );
  }

  return (
    <ChatsPage
      user={user}
      onLogout={() => {
        localStorage.removeItem(SESSION_KEY);
        setUser(null);
      }}
    />
  );
}

function AuthPage({ onAuth }: { onAuth: (u: string) => void }) {
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (mode: "login" | "signup") => (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const name = username.trim();
    if (!name) {
      setError("Enter a username.");
      return;
    }
    const store = loadStore();
    const exists = store.users.includes(name);
    if (mode === "login" && !exists) {
      setError("No such user. Sign up first.");
      return;
    }
    if (mode === "signup" && exists) {
      setError("Username already taken.");
      return;
    }
    if (mode === "signup") {
      store.users.push(name);
      saveStore(store);
    }
    onAuth(name);
  };

  return (
    <div className="auth">
      <div className="card">
        <div className="brand">Chatty</div>
        <div className="subtitle">A no-config chat that lives in your browser.</div>

        <form onSubmit={submit("login")}>
          <div className="title">Log in</div>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="off"
          />
          <button type="submit">LOG IN</button>
        </form>

        <form onSubmit={submit("signup")}>
          <div className="title">or Sign up</div>
          <input
            type="text"
            placeholder="Pick a username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="off"
          />
          <button type="submit">SIGN UP</button>
        </form>

        {error && <div className="error">{error}</div>}

        <div className="hint">
          Tip: open this page in two browsers (or two profiles) to chat between users.
        </div>
      </div>

      <style jsx>{`
        .auth {
          width: 100vw;
          min-height: 100vh;
          padding: 6vh 0;
          background: linear-gradient(
            180deg,
            rgba(117, 84, 160, 1) 7%,
            rgba(99, 103, 174, 1) 44%,
            rgba(70, 135, 198, 1) 83%,
            rgba(22, 188, 237, 1) 100%
          );
        }
        .card {
          width: 280px;
          margin: 0 auto;
          text-align: center;
        }
        .brand {
          font-size: 36px;
          color: white;
          font-weight: 800;
          letter-spacing: -0.5px;
        }
        .subtitle {
          color: rgba(255, 255, 255, 0.85);
          font-size: 13px;
          margin-top: 4px;
        }
        .title {
          padding-top: 28px;
          font-size: 20px;
          color: white;
          font-weight: 700;
        }
        input {
          width: 100%;
          margin-top: 12px;
          padding: 10px;
          background-color: #e6f7ff;
          outline: none;
          border: 1px solid #e6f7ff;
          border-radius: 4px;
        }
        button {
          margin-top: 12px;
          width: 100%;
          padding: 10px;
          cursor: pointer;
          border: 0;
          border-radius: 4px;
          background: white;
          font-weight: 600;
        }
        .error {
          margin-top: 16px;
          padding: 8px;
          background: rgba(255, 255, 255, 0.92);
          color: #b00020;
          border-radius: 4px;
          font-size: 13px;
        }
        .hint {
          margin-top: 24px;
          padding: 10px;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.85);
          line-height: 1.4;
        }
      `}</style>
    </div>
  );
}

function ChatsPage({
  user,
  onLogout,
}: {
  user: string;
  onLogout: () => void;
}) {
  const [store, setStore] = useState<Store>({ users: [], chats: [] });
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newMembers, setNewMembers] = useState("");
  const messagesRef = useRef<HTMLDivElement>(null);

  // Initial load + cross-tab sync
  useEffect(() => {
    setStore(loadStore());
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setStore(loadStore());
    };
    window.addEventListener("storage", onStorage);
    // Light polling for same-tab updates from other components
    const t = setInterval(() => setStore(loadStore()), 1000);
    return () => {
      window.removeEventListener("storage", onStorage);
      clearInterval(t);
    };
  }, []);

  const myChats = useMemo(
    () => store.chats.filter((c) => c.members.includes(user)),
    [store, user]
  );

  const activeChat = useMemo(
    () => myChats.find((c) => c.id === activeChatId) || null,
    [myChats, activeChatId]
  );

  useEffect(() => {
    if (!activeChat && myChats.length) setActiveChatId(myChats[0].id);
  }, [myChats, activeChat]);

  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [activeChat?.messages.length, activeChatId]);

  const persist = (next: Store) => {
    saveStore(next);
    setStore(next);
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat || !draft.trim()) return;
    const next = loadStore();
    const chat = next.chats.find((c) => c.id === activeChat.id);
    if (!chat) return;
    chat.messages.push({
      id: uid(),
      author: user,
      text: draft.trim(),
      createdAt: Date.now(),
    });
    persist(next);
    setDraft("");
  };

  const createChat = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const others = newMembers
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const next = loadStore();
    // Auto-register any unknown members so you can chat with imagined friends too.
    for (const m of others) {
      if (!next.users.includes(m)) next.users.push(m);
    }
    const members = Array.from(new Set([user, ...others]));
    const chat: Chat = {
      id: uid(),
      title,
      members,
      messages: [],
    };
    next.chats.push(chat);
    persist(next);
    setActiveChatId(chat.id);
    setShowNew(false);
    setNewTitle("");
    setNewMembers("");
  };

  const deleteChat = (id: string) => {
    if (!confirm("Delete this chat?")) return;
    const next = loadStore();
    next.chats = next.chats.filter((c) => c.id !== id);
    persist(next);
    if (activeChatId === id) setActiveChatId(null);
  };

  return (
    <div className="page">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="me">
            <div className="avatar">{user[0]?.toUpperCase()}</div>
            <div>
              <div className="me-name">{user}</div>
              <button className="logout" onClick={onLogout}>
                log out
              </button>
            </div>
          </div>
          <button className="new-btn" onClick={() => setShowNew(true)}>
            + New chat
          </button>
        </div>

        <div className="chat-list">
          {myChats.length === 0 && (
            <div className="empty">No chats yet. Create one!</div>
          )}
          {myChats.map((c) => {
            const last = c.messages[c.messages.length - 1];
            return (
              <div
                key={c.id}
                className={`chat-item ${
                  c.id === activeChatId ? "active" : ""
                }`}
                onClick={() => setActiveChatId(c.id)}
              >
                <div className="chat-title">{c.title}</div>
                <div className="chat-preview">
                  {last ? `${last.author}: ${last.text}` : "No messages yet"}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      <main className="main">
        {!activeChat ? (
          <div className="placeholder">
            <div>Select a chat or create a new one to start messaging.</div>
          </div>
        ) : (
          <>
            <header className="chat-header">
              <div>
                <div className="chat-header-title">{activeChat.title}</div>
                <div className="chat-header-members">
                  {activeChat.members.join(", ")}
                </div>
              </div>
              <button
                className="delete"
                onClick={() => deleteChat(activeChat.id)}
              >
                Delete
              </button>
            </header>

            <div className="messages" ref={messagesRef}>
              {activeChat.messages.length === 0 && (
                <div className="empty-msgs">Say hi.</div>
              )}
              {activeChat.messages.map((m) => {
                const mine = m.author === user;
                return (
                  <div
                    key={m.id}
                    className={`msg ${mine ? "mine" : "theirs"}`}
                  >
                    {!mine && <div className="msg-author">{m.author}</div>}
                    <div className="bubble">{m.text}</div>
                    <div className="time">
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <form className="composer" onSubmit={sendMessage}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type a message…"
                autoComplete="off"
              />
              <button type="submit">Send</button>
            </form>
          </>
        )}
      </main>

      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">New chat</div>
            <form onSubmit={createChat}>
              <label>Chat name</label>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Weekend Plans"
                autoFocus
              />
              <label>Other members (comma-separated usernames)</label>
              <input
                value={newMembers}
                onChange={(e) => setNewMembers(e.target.value)}
                placeholder="alice, bob"
              />
              <div className="modal-actions">
                <button type="button" onClick={() => setShowNew(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary">
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{`
        .page {
          display: flex;
          height: 100vh;
          width: 100vw;
          background: #f5f6fa;
        }
        .sidebar {
          width: 300px;
          background: #2c3e50;
          color: white;
          display: flex;
          flex-direction: column;
        }
        .sidebar-header {
          padding: 16px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        .me {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 12px;
        }
        .avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #6a5fa8, #46c5db);
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
        }
        .me-name {
          font-weight: 700;
        }
        .logout {
          background: none;
          border: 0;
          color: rgba(255, 255, 255, 0.6);
          padding: 0;
          font-size: 12px;
          cursor: pointer;
        }
        .new-btn {
          width: 100%;
          padding: 10px;
          background: #46c5db;
          border: 0;
          border-radius: 4px;
          color: white;
          font-weight: 700;
          cursor: pointer;
        }
        .chat-list {
          flex: 1;
          overflow-y: auto;
        }
        .empty {
          padding: 16px;
          color: rgba(255, 255, 255, 0.6);
          font-size: 13px;
        }
        .chat-item {
          padding: 14px 16px;
          cursor: pointer;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .chat-item:hover {
          background: rgba(255, 255, 255, 0.04);
        }
        .chat-item.active {
          background: rgba(70, 197, 219, 0.18);
        }
        .chat-title {
          font-weight: 600;
        }
        .chat-preview {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.6);
          margin-top: 4px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .main {
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .placeholder {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #888;
        }
        .chat-header {
          padding: 16px 20px;
          background: white;
          border-bottom: 1px solid #e2e4ea;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .chat-header-title {
          font-weight: 700;
        }
        .chat-header-members {
          font-size: 12px;
          color: #888;
        }
        .delete {
          background: none;
          border: 1px solid #e2e4ea;
          padding: 6px 10px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
          color: #888;
        }
        .messages {
          flex: 1;
          overflow-y: auto;
          padding: 20px;
        }
        .empty-msgs {
          color: #888;
          text-align: center;
          margin-top: 40px;
        }
        .msg {
          margin-bottom: 14px;
          display: flex;
          flex-direction: column;
          max-width: 65%;
        }
        .msg.mine {
          margin-left: auto;
          align-items: flex-end;
        }
        .msg.theirs {
          margin-right: auto;
          align-items: flex-start;
        }
        .msg-author {
          font-size: 11px;
          color: #888;
          margin-bottom: 4px;
        }
        .bubble {
          padding: 10px 14px;
          border-radius: 14px;
          line-height: 1.4;
          word-break: break-word;
        }
        .mine .bubble {
          background: #46c5db;
          color: white;
          border-bottom-right-radius: 4px;
        }
        .theirs .bubble {
          background: white;
          color: #222;
          border-bottom-left-radius: 4px;
          border: 1px solid #e2e4ea;
        }
        .time {
          font-size: 10px;
          color: #aaa;
          margin-top: 4px;
        }

        .composer {
          display: flex;
          padding: 14px;
          background: white;
          border-top: 1px solid #e2e4ea;
          gap: 10px;
        }
        .composer input {
          flex: 1;
          padding: 10px 14px;
          border: 1px solid #e2e4ea;
          border-radius: 20px;
          outline: none;
        }
        .composer button {
          padding: 10px 18px;
          background: #46c5db;
          color: white;
          border: 0;
          border-radius: 20px;
          font-weight: 700;
          cursor: pointer;
        }

        .modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10;
        }
        .modal {
          background: white;
          border-radius: 8px;
          padding: 24px;
          width: 360px;
        }
        .modal-title {
          font-weight: 700;
          font-size: 18px;
          margin-bottom: 16px;
        }
        .modal label {
          display: block;
          font-size: 12px;
          color: #666;
          margin-top: 12px;
          margin-bottom: 4px;
        }
        .modal input {
          width: 100%;
          padding: 8px 10px;
          border: 1px solid #e2e4ea;
          border-radius: 4px;
          outline: none;
        }
        .modal-actions {
          margin-top: 20px;
          display: flex;
          justify-content: flex-end;
          gap: 8px;
        }
        .modal-actions button {
          padding: 8px 14px;
          border: 1px solid #e2e4ea;
          background: white;
          border-radius: 4px;
          cursor: pointer;
        }
        .modal-actions .primary {
          background: #46c5db;
          color: white;
          border-color: #46c5db;
          font-weight: 700;
        }

        @media (max-width: 640px) {
          .sidebar {
            width: 100%;
            display: ${activeChat ? "none" : "flex"};
          }
          .main {
            display: ${activeChat ? "flex" : "none"};
          }
        }
      `}</style>
    </div>
  );
}
