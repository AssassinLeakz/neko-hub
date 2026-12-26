"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowUp, ExternalLink, RotateCcw, Square } from "lucide-react";

type Source = { url: string; title: string };
type Message = { id: number; role: "user" | "assistant"; content: string; sources: Source[]; error?: string };
type AskEvent = { type: "text" | "status" | "error"; text: string } | { type: "source"; url: string; title: string } | { type: "key-rejected" };
export type Locker = { owned: string[]; favorites: string[]; watchlist: string[] };

const SUGGESTIONS = [
  "What's worth buying in today's item shop?",
  "What changed in the latest Fortnite update?",
  "What does my collection say about my style?",
  "Give me a good drop plan for ranked solos",
];

const KEY_NAME = "neko-claude-key";
/** The visitor's own key. It stays in this browser: until the tab closes, or longer if they ask for that. */
const savedKey = {
  read: () => { try { return sessionStorage.getItem(KEY_NAME) ?? localStorage.getItem(KEY_NAME) ?? ""; } catch { return ""; } },
  write: (key: string, remember: boolean) => { try { (remember ? localStorage : sessionStorage).setItem(KEY_NAME, key); } catch { /* It still works until the page is reloaded. */ } },
  clear: () => { try { sessionStorage.removeItem(KEY_NAME); localStorage.removeItem(KEY_NAME); } catch { /* Nothing was stored. */ } },
};

/** Chat state lives in the page, so an answer keeps streaming while you look at another tab. */
export function useAsk(locker: () => Locker) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState<{ ready: boolean; signedIn: boolean } | null>(null);
  const [ownKey, setOwnKey] = useState("");
  const abort = useRef<AbortController | null>(null);
  const nextId = useRef(1);

  useEffect(() => {
    fetch("/api/v1/ask").then((response) => response.json() as Promise<{ data: { ready: boolean; signedIn: boolean } }>).then((result) => result.data).catch(() => ({ ready: true, signedIn: true })).then((data) => { setOwnKey(savedKey.read()); setAccess(data); });
    return () => abort.current?.abort();
  }, []);

  const removeKey = () => { savedKey.clear(); setOwnKey(""); };
  /** Returns what went wrong, or nothing when the key works. */
  const addKey = async (key: string, remember: boolean): Promise<string | undefined> => {
    // Anything outside plain characters can't be sent as a header, and no real key has them.
    if (!/^sk-ant-[\w-]+$/.test(key)) return "That doesn't look like a Claude API key. It should start with sk-ant-.";
    try {
      const response = await fetch("/api/v1/ask", { method: "PUT", headers: { "x-claude-key": key } });
      if (!response.ok) return (await response.json() as { error?: { message?: string } }).error?.message ?? "Couldn't check the key. Try again.";
    } catch {
      return "Couldn't check the key. Check your connection and try again.";
    }
    savedKey.clear();
    savedKey.write(key, remember);
    setOwnKey(key);
  };

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    const answerId = nextId.current + 1;
    const user: Message = { id: nextId.current, role: "user", content: text, sources: [] };
    nextId.current += 2;
    const history = [...messages.filter((message) => message.content), user].map(({ role, content }) => ({ role, content }));
    setMessages([...messages, user, { id: answerId, role: "assistant", content: "", sources: [] }]);
    setBusy(true);
    setStatus("Thinking");
    const update = (change: (message: Message) => Message) => setMessages((current) => current.map((message) => message.id === answerId ? change(message) : message));
    const controller = new AbortController();
    abort.current = controller;
    try {
      const response = await fetch("/api/v1/ask", { method: "POST", headers: { "Content-Type": "application/json", ...(ownKey ? { "x-claude-key": ownKey } : {}) }, body: JSON.stringify({ messages: history.slice(-20), locker: locker() }), signal: controller.signal });
      if (!response.ok || !response.body) {
        const failure = await response.json().catch(() => null) as { error?: { message?: string } } | null;
        throw new Error(failure?.error?.message ?? "Neko couldn't answer right now. Try again.");
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let pending = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (pending + value).split("\n");
        pending = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const event = JSON.parse(line) as AskEvent;
          if (event.type === "status") setStatus(event.text);
          else if (event.type === "source") update((message) => ({ ...message, sources: [...message.sources, { url: event.url, title: event.title }] }));
          else if (event.type === "key-rejected") removeKey();
          else if (event.type === "error") update((message) => ({ ...message, error: event.text }));
          else { setStatus(""); update((message) => ({ ...message, content: message.content + event.text })); }
        }
      }
    } catch (error) {
      update((message) => ({ ...message, error: controller.signal.aborted ? "Stopped." : error instanceof TypeError ? "The connection dropped. Try again." : error instanceof Error ? error.message : "Something went wrong. Try again." }));
    } finally {
      setBusy(false);
      setStatus("");
    }
  };

  return { messages, status, busy, access, hasOwnKey: Boolean(ownKey), addKey, removeKey, ask, stop: () => abort.current?.abort(), clear: () => { abort.current?.abort(); setMessages([]); } };
}

const safeUrl = (url: string) => /^https?:\/\//i.test(url);

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={index}>{part.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link && safeUrl(link[2])) return <a key={index} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    return part;
  });
}

/** Small Markdown subset, built as React nodes so model output can never inject HTML. */
function Answer({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((item, index) => <li key={index}>{inline(item)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };
  for (const line of text.split("\n")) {
    const bullet = /^\s*(?:[-*]|(\d+)[.)])\s+(.*)$/.exec(line);
    if (bullet) {
      const ordered = Boolean(bullet[1]);
      if (list && list.ordered !== ordered) flush();
      list ??= { ordered, items: [] };
      list.items.push(bullet[2]);
      continue;
    }
    if (!line.trim()) continue;
    flush();
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    blocks.push(heading ? <h3 key={blocks.length}>{inline(heading[1])}</h3> : <p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <>{blocks}</>;
}

function KeyForm({ onAdd }: { onAdd: (key: string, remember: boolean) => Promise<string | undefined> }) {
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(false);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (checking || !key.trim()) return;
    setChecking(true);
    setProblem("");
    const failure = await onAdd(key.trim(), remember);
    // When the key works, this form is replaced by the chat.
    if (failure) { setProblem(failure); setChecking(false); }
  };
  return <form className="ask-notice key-form" onSubmit={(event) => void submit(event)}>
    <h2>Enter your Claude API key to start</h2>
    <p>Your questions are billed to your own Claude account. <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">Get a key <ExternalLink aria-hidden="true" /></a></p>
    <div className="key-row">
      <input type="password" value={key} onChange={(event) => { setKey(event.target.value); setProblem(""); }} placeholder="sk-ant-..." aria-label="Claude API key" aria-invalid={Boolean(problem)} aria-describedby="key-help" autoComplete="off" spellCheck={false} maxLength={300} />
      <button className="btn primary" disabled={checking || !key.trim()}>{checking ? "Checking..." : "Use this key"}</button>
    </div>
    {problem && <p className="ask-error" role="alert">{problem}</p>}
    <label className="key-remember"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> Remember it on this device</label>
    <p className="key-help" id="key-help">The key stays in your browser. Neko Hub passes it to Claude with each question and never saves it.</p>
  </form>;
}

export function AskView({ chat }: { chat: ReturnType<typeof useAsk> }) {
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const { messages, status, busy, access, hasOwnKey, addKey, removeKey, ask, stop, clear } = chat;
  const blocked = access !== null && !hasOwnKey && (!access.ready || !access.signedIn);
  const count = messages.length;

  useEffect(() => { if (count) end.current?.scrollIntoView({ block: "end" }); }, [count]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (busy || blocked || !draft.trim()) return;
    void ask(draft);
    setDraft("");
  };

  return <section className={count ? "ask has-chat" : "ask"} aria-label="Neko AI">
    {!count && <div className="ask-hero">
      <img className="fox" src="/neko-fox.png" alt="" />
      <h1>Ask me anything about Fortnite</h1>
      {!blocked && <p>Tap a question or type your own.</p>}
    </div>}

    {blocked && <KeyForm onAdd={addKey} />}

    {!count && <div className="ask-ideas">{SUGGESTIONS.map((suggestion) => <button key={suggestion} disabled={blocked} onClick={() => void ask(suggestion)}>{suggestion}</button>)}</div>}

    {count > 0 && <div className="thread">
      <div className="thread-head"><h1>Ask AI</h1><button className="btn" onClick={clear}><RotateCcw aria-hidden="true" /> New chat</button></div>
      {messages.map((message, index) => {
        const current = busy && index === count - 1;
        if (message.role === "user") return <p className="question" key={message.id}>{message.content}</p>;
        return <article className={current ? "answer is-live" : "answer"} key={message.id}>
          <img className="fox" src="/neko-fox.png" alt="" />
          <div>
            {message.content && <Answer text={message.content} />}
            {current && status && <p className="thinking">{status}<i /><i /><i /></p>}
            {message.error && <p className="ask-error">{message.error}</p>}
            {message.sources.length > 0 && <p className="sources">Sources: {message.sources.filter((source) => safeUrl(source.url)).slice(0, 6).map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title}</a>)}</p>}
          </div>
        </article>;
      })}
      <div ref={end} className="thread-end" />
    </div>}

    <form className="composer" onSubmit={submit}>
      <textarea rows={1} maxLength={2000} value={draft} disabled={blocked} aria-label="Ask Neko a Fortnite question" placeholder={blocked ? "Enter your key above to ask a question" : "Ask about skins, the shop, updates, strategy..."} onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); } }} />
      {busy ? <button type="button" className="round" aria-label="Stop answering" onClick={stop}><Square aria-hidden="true" /></button> : <button type="submit" className="round" aria-label="Send question" disabled={blocked || !draft.trim()}><ArrowUp aria-hidden="true" /></button>}
    </form>
    <p className="ask-foot">Neko can make mistakes. Check prices in the game.{hasOwnKey && <> Using your own Claude key. <button onClick={removeKey}>Remove key</button></>}</p>
  </section>;
}
