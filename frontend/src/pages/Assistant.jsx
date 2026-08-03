import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Sparkles, ArrowLeft } from "lucide-react";
import { useApp } from "../context/AppContext";
import { API } from "../lib/api";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid,
} from "recharts";

const STARTERS = [
  "Who's the best rusher right now?",
  "Compare the Patriots and Bills offenses",
  "Which team has the biggest point differential?",
  "Rank the top 5 QBs by touchdowns",
];

function parseChart(text) {
  const m = text.match(/\[CHART\](.+?)\[\/CHART\]/s);
  if (!m) return { clean: text, chart: null };
  try {
    const chart = JSON.parse(m[1]);
    return { clean: text.replace(m[0], "").trim(), chart };
  } catch {
    return { clean: text.replace(m[0], "").trim(), chart: null };
  }
}

export default function Assistant() {
  const { favoriteTeam, anthropicKey } = useApp();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const sessionIdRef = useRef(`s_${Math.random().toString(36).slice(2, 10)}`);
  const bottomRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!anthropicKey) navigate("/settings", { replace: true });
  }, [anthropicKey, navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || busy || !anthropicKey) return;
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", text: msg }, { role: "ai", text: "", pending: true }]);

    try {
      const resp = await fetch(`${API}/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Anthropic-Key": anthropicKey,
        },
        credentials: "include",
        body: JSON.stringify({ message: msg, session_id: sessionIdRef.current, favorite_team: favoriteTeam }),
      });
      if (!resp.ok || !resp.body) throw new Error("Failed");
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop();
        for (const part of parts) {
          if (!part.startsWith("data:")) continue;
          const payload = part.slice(5).trim();
          try {
            const j = JSON.parse(payload);
            if (j.delta) {
              acc += j.delta;
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "ai", text: acc, pending: true };
                return copy;
              });
            }
            if (j.done) {
              const { clean, chart } = parseChart(acc);
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "ai", text: clean, chart, pending: false };
                return copy;
              });
            }
            if (j.error) {
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "ai", text: `Error: ${j.error}`, pending: false };
                return copy;
              });
            }
          } catch (_e) { /* ignore parse */ }
        }
      }
    } catch (_e) {
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = { role: "ai", text: "Couldn't reach the stat brain. Check your Anthropic key in Settings.", pending: false };
        return copy;
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col" style={{ minHeight: "100dvh" }}>
      <div className="flex items-center gap-2 px-5 pt-6 pb-3">
        <Link to="/" className="tap w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "var(--grid-surface)" }}>
          <ArrowLeft size={18} />
        </Link>
        <h1 className="team-hero-title font-display text-2xl font-bold">Gridline AI</h1>
      </div>

      <div className="flex-1 px-5 space-y-3">
        {messages.length === 0 && (
          <div className="ios-card p-5" data-testid="ai-empty-state" style={{ background: "linear-gradient(160deg, #FF2D5518, var(--grid-surface))" }}>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={18} color="#FF2D55" />
              <div className="font-display font-bold text-lg">Ask me anything about the league</div>
            </div>
            <div className="text-sm mb-4" style={{ color: "var(--grid-text-2)" }}>
              Powered by your own Anthropic key. I&apos;ll drop a chart when it helps.
            </div>
            <div className="flex flex-col gap-2">
              {STARTERS.map((s, i) => (
                <button
                  key={i}
                  onClick={() => send(s)}
                  className="tap text-left text-sm bg-white/60 hover:bg-white rounded-2xl px-4 py-2.5 font-medium border"
                  style={{ borderColor: "var(--grid-border)" }}
                  data-testid={`starter-${i}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((m, i) => <Bubble key={i} m={m} />)}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      <div className="sticky bottom-0 px-5 pt-3 pb-24 z-30" style={{ background: "linear-gradient(to top, var(--grid-bg) 65%, transparent)" }}>
        <div className="ios-card flex items-center gap-2 p-1.5 pl-4">
          <input
            data-testid="ai-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") send(); }}
            placeholder="Ask about scores, players, matchups…"
            className="flex-1 bg-transparent outline-none text-sm py-2"
          />
          <button
            data-testid="ai-send"
            onClick={() => send()}
            disabled={busy || !input.trim()}
            className="tap w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40"
            style={{ background: "#FF2D55", color: "#fff" }}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

function Bubble({ m }) {
  const isUser = m.role === "user";
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${isUser ? "justify-end" : "justify-start"}`} data-testid={`msg-${m.role}`}>
      <div
        className={`max-w-[85%] px-4 py-2.5 text-[15px] leading-snug whitespace-pre-wrap ${isUser ? "bubble-user text-white" : "bubble-ai"}`}
        style={{ background: isUser ? "#007AFF" : "#E9E9EB", color: isUser ? "#fff" : "#111" }}
      >
        {m.pending && !m.text ? (
          <span className="inline-flex gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-500 animate-bounce" />
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-500 animate-bounce [animation-delay:120ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-500 animate-bounce [animation-delay:240ms]" />
          </span>
        ) : (
          <>{m.text}{m.chart && <ChatChart chart={m.chart} />}</>
        )}
      </div>
    </motion.div>
  );
}

function ChatChart({ chart }) {
  if (!chart?.data?.length) return null;
  const color = "#FF2D55";
  return (
    <div className="mt-3 bg-white rounded-2xl p-3 shadow-sm">
      {chart.title && <div className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: "#8E8E93" }}>{chart.title}</div>}
      <ResponsiveContainer width="100%" height={180}>
        {chart.type === "line" ? (
          <LineChart data={chart.data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} />
            <YAxis tickLine={false} axisLine={false} fontSize={10} />
            <Tooltip contentStyle={{ borderRadius: 12, border: "none" }} />
            <Line type="monotone" dataKey="value" stroke={color} strokeWidth={3} dot={{ r: 4, fill: color }} />
          </LineChart>
        ) : (
          <BarChart data={chart.data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} />
            <YAxis tickLine={false} axisLine={false} fontSize={10} />
            <Tooltip contentStyle={{ borderRadius: 12, border: "none" }} />
            <Bar dataKey="value" fill={color} radius={[8, 8, 0, 0]} />
          </BarChart>
        )}
      </ResponsiveContainer>
      {chart.unit && <div className="text-[10px] text-right mt-1" style={{ color: "#8E8E93" }}>{chart.unit}</div>}
    </div>
  );
}
