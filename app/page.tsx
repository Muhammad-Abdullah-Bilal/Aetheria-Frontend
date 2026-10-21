"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { 
  Sun, 
  Cloud, 
  CloudRain, 
  CloudSnow, 
  Send, 
  Plus, 
  Trash2, 
  Terminal, 
  ChevronRight, 
  Menu, 
  X, 
  Bot, 
  User, 
  HelpCircle,
  Moon
} from "lucide-react";

// Helper to get the correct API Base URL
// When running locally on localhost, connects to local FastAPI on port 8000
// When deployed on Vercel, connects to FastAPI Cloud
const getApiBase = (): string => {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    return "http://localhost:8000";
  }
  return "https://weather-agent.fastapicloud.dev";
};

interface Message {
  role: string;
  content: string;
  name?: string | null;
}

interface Session {
  thread_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export default function Home() {
  const API_BASE = getApiBase();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [skyTheme, setSkyTheme] = useState<"sunny" | "rainy" | "cloudy" | "snowy" | "default">("default");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Helper to detect sky theme based on text keywords
  const detectSkyTheme = (text: string): "sunny" | "rainy" | "cloudy" | "snowy" | "default" => {
    const content = text.toLowerCase();
    if (content.includes("sunny") || content.includes("clear") || content.includes("heat") || content.includes("hot") || content.includes("sunshine")) {
      return "sunny";
    }
    if (content.includes("rain") || content.includes("shower") || content.includes("storm") || content.includes("drizzle") || content.includes("thunder") || content.includes("wet")) {
      return "rainy";
    }
    if (content.includes("cloud") || content.includes("overcast") || content.includes("fog") || content.includes("mist") || content.includes("haze")) {
      return "cloudy";
    }
    if (content.includes("snow") || content.includes("freeze") || content.includes("ice") || content.includes("cold") || content.includes("hail") || content.includes("blizzard") || content.includes("winter")) {
      return "snowy";
    }
    return "default";
  };

  // Fetch active sessions list on mount
  useEffect(() => {
    fetchSessions();
  }, []);

  // Fetch conversation history whenever the active thread changes
  useEffect(() => {
    if (activeThreadId) {
      fetchHistory(activeThreadId);
    } else {
      setMessages([]);
      setSkyTheme("default");
    }
  }, [activeThreadId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const fetchSessions = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/sessions`);
      if (res.ok) {
        const data = await res.json();
        setSessions(data);
      }
    } catch (err) {
      console.error("Error loading sessions:", err);
    }
  };

  const fetchHistory = async (threadId: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/sessions/${threadId}/history`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
        
        // Scan backward for last non-tool message to set matching sky theme
        if (data.length > 0) {
          const userOrAIMessages = data.filter((m: Message) => m.role === "user" || m.role === "assistant");
          if (userOrAIMessages.length > 0) {
            const lastMsg = userOrAIMessages[userOrAIMessages.length - 1];
            setSkyTheme(detectSkyTheme(lastMsg.content));
            return;
          }
        }
        setSkyTheme("default");
      }
    } catch (err) {
      console.error("Error loading history:", err);
    }
  };

  const handleSend = async (textToSubmit?: string) => {
    const text = textToSubmit !== undefined ? textToSubmit : inputValue;
    if (!text.trim() || isLoading) return;

    // Add user message locally
    const userMsg: Message = { role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    if (textToSubmit === undefined) setInputValue("");
    setIsLoading(true);

    // Apply preliminary theme based on user prompt
    setSkyTheme(detectSkyTheme(text));

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          thread_id: activeThreadId || undefined
        })
      });

      if (res.ok) {
        const data = await res.json();
        
        // Set active thread if starting a new session
        if (!activeThreadId) {
          setActiveThreadId(data.thread_id);
        }

        // Add assistant message
        const assistantMsg: Message = { role: "assistant", content: data.response };
        setMessages(prev => [...prev, assistantMsg]);

        // Adapt theme to final assistant description
        setSkyTheme(detectSkyTheme(data.response));
        
        // Reload sidebar sessions list
        await fetchSessions();
      } else {
        const errJson = await res.json().catch(() => ({}));
        const errMsg = errJson.detail || "Failed to retrieve response from agent.";
        setMessages(prev => [...prev, { role: "assistant", content: `⚠️ Error: ${errMsg}` }]);
      }
    } catch (err) {
      console.error("Error during chat send:", err);
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: `⚠️ Connection Error: Could not connect to the backend agent server. Please make sure the FastAPI server is running at ${API_BASE}.` 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    setActiveThreadId(null);
    setMessages([]);
    setSkyTheme("default");
    setInputValue("");
  };

  const handleDeleteSession = async (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this chat session?")) return;

    try {
      const res = await fetch(`${API_BASE}/api/sessions/${threadId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        if (activeThreadId === threadId) {
          handleNewChat();
        }
        await fetchSessions();
      }
    } catch (err) {
      console.error("Error deleting session:", err);
    }
  };

  // Helper function to format bot responses nicely (bold, lists, spacing)
  const renderMessageContent = (content: string) => {
    const lines = content.split("\n");
    return lines.map((line, idx) => {
      let trimmed = line.trim();
      
      // Bold text formatter (**text**)
      const formatBold = (text: string) => {
        const parts = text.split(/\*\*([^*]+)\*\*/g);
        return parts.map((part, i) => {
          if (i % 2 === 1) {
            return <strong key={i} className="font-bold text-white">{part}</strong>;
          }
          return part;
        });
      };

      // Formatted list item
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        return (
          <li key={idx} className="ml-4 list-disc my-1">
            {formatBold(line.substring(2))}
          </li>
        );
      }
      
      // Regular paragraph
      return (
        <p key={idx} className="my-1.5 leading-relaxed">
          {formatBold(line)}
        </p>
      );
    });
  };

  // Group consecutive tool messages into a single block for collapsible UI
  const getGroupedItems = () => {
    const items: { type: "message" | "tools"; message?: Message; tools?: { name: string; content: string }[] }[] = [];
    let currentTools: { name: string; content: string }[] = [];

    messages.forEach((msg) => {
      if (msg.role === "tool") {
        currentTools.push({
          name: msg.name || "weather_tool",
          content: msg.content
        });
      } else {
        if (currentTools.length > 0) {
          items.push({ type: "tools", tools: currentTools });
          currentTools = [];
        }
        items.push({ type: "message", message: msg });
      }
    });

    if (currentTools.length > 0) {
      items.push({ type: "tools", tools: currentTools });
    }

    return items;
  };

  // Theme Specific Gradient Classes
  const getThemeGradient = () => {
    switch (skyTheme) {
      case "sunny":
        return "from-amber-400 via-sky-400 to-blue-500 text-slate-900";
      case "rainy":
        return "from-slate-700 via-blue-950 to-slate-900 text-slate-100";
      case "cloudy":
        return "from-slate-400 via-zinc-500 to-slate-700 text-slate-100";
      case "snowy":
        return "from-sky-100 via-sky-300 to-blue-400 text-slate-800";
      case "default":
      default:
        return "from-indigo-950 via-purple-950 to-slate-950 text-slate-100";
    }
  };

  // Theme Title Helper
  const getThemeDetails = () => {
    switch (skyTheme) {
      case "sunny":
        return { name: "Sunny Day", icon: <Sun className="text-amber-300" size={18} /> };
      case "rainy":
        return { name: "Stormy Sky", icon: <CloudRain className="text-blue-300" size={18} /> };
      case "cloudy":
        return { name: "Cloudy Overcast", icon: <Cloud className="text-slate-300" size={18} /> };
      case "snowy":
        return { name: "Icy Blizzard", icon: <CloudSnow className="text-sky-100" size={18} /> };
      case "default":
      default:
        return { name: "Clear Atmosphere", icon: <Moon className="text-indigo-300" size={18} /> };
    }
  };

  const themeDetails = getThemeDetails();
  const themeIsLight = skyTheme === "snowy" || skyTheme === "sunny";

  // Predefined prompts for quick startup
  const quickPrompts = [
    { text: "What is the weather in London?", desc: "Current status" },
    { text: "Is it raining in Paris?", desc: "Precipitation check" },
    { text: "Give me the 5-day forecast for New York.", desc: "Multi-day outlook" },
    { text: "What should I wear in Tokyo today?", desc: "Weather suggestion" }
  ];

  return (
    <div className={`flex h-screen w-screen overflow-hidden bg-gradient-to-br sky-transition ${getThemeGradient()}`}>
      
      {/* Sidebar - Chat Sessions list */}
      <aside className={`flex flex-col h-full border-r transition-all duration-300 z-30 shrink-0
        ${sidebarOpen ? "w-80" : "w-0 overflow-hidden"} 
        ${themeIsLight ? "bg-white/25 border-white/20 text-slate-900" : "bg-black/35 border-white/5 text-slate-100"}
        backdrop-blur-xl`}
      >
        {/* Sidebar Header with Logo */}
        <div className="p-4 border-b border-white/10 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-white/25 shadow-lg bg-black/10 shrink-0">
              <Image 
                src="/logo.jpg" 
                alt="Aetheria Logo" 
                fill 
                className="object-cover"
                priority
              />
            </div>
            <div className="flex flex-col">
              <span className="font-bold tracking-tight text-lg leading-none">Aetheria</span>
              <span className="text-xs opacity-75 font-medium">Conversational Weather</span>
            </div>
          </div>

          <button 
            onClick={handleNewChat}
            className={`w-full py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 font-medium text-sm transition-all duration-200 shadow-md hover:scale-[1.02]
              ${themeIsLight 
                ? "bg-slate-900 text-white hover:bg-slate-800" 
                : "bg-white text-slate-950 hover:bg-white/90"}`}
          >
            <Plus size={16} />
            <span>New Session</span>
          </button>
        </div>

        {/* Sessions list */}
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
          {sessions.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-60 px-4 py-8">
              <HelpCircle className="mb-2 opacity-50" size={32} />
              <span className="text-sm">No previous conversations</span>
            </div>
          ) : (
            sessions.map((s) => (
              <div 
                key={s.thread_id}
                onClick={() => setActiveThreadId(s.thread_id)}
                className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all duration-200 text-sm hover:translate-x-0.5
                  ${activeThreadId === s.thread_id 
                    ? (themeIsLight ? "bg-white/45 font-medium shadow-sm" : "bg-white/10 font-medium")
                    : (themeIsLight ? "hover:bg-white/15" : "hover:bg-white/5")}`}
              >
                <div className="flex flex-col overflow-hidden mr-2">
                  <span className="truncate font-medium">{s.title}</span>
                  <span className="text-[10px] opacity-60 mt-0.5">
                    {new Date(s.updated_at).toLocaleDateString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <button
                  onClick={(e) => handleDeleteSession(s.thread_id, e)}
                  className={`opacity-0 group-hover:opacity-100 p-1.5 rounded-lg transition-all hover:bg-red-500/20 hover:text-red-400 shrink-0
                    ${themeIsLight ? "text-slate-700" : "text-slate-400"}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-white/10 text-xs opacity-60 text-center font-medium">
          Powered by LangGraph & GPT-5
        </div>
      </aside>

      {/* Main Conversation Screen */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden">
        
        {/* Header */}
        <header className={`h-16 flex items-center justify-between px-6 border-b z-20 backdrop-blur-md
          ${themeIsLight ? "bg-white/15 border-white/20 text-slate-900" : "bg-black/15 border-white/5 text-slate-100"}`}
        >
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSidebarOpen(prev => !prev)}
              className={`p-2 rounded-xl transition-colors hover:bg-white/10`}
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="flex flex-col">
              <h1 className="font-semibold text-base leading-none">
                {activeThreadId 
                  ? sessions.find(s => s.thread_id === activeThreadId)?.title || "Active Chat" 
                  : "New Conversation"}
              </h1>
              <span className="text-[10px] opacity-75 font-medium mt-0.5">
                Conversational Weather Expert
              </span>
            </div>
          </div>

          {/* Dynamic Sky Theme Badge */}
          <div className={`px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold shadow-sm backdrop-blur-md
            ${themeIsLight 
              ? "bg-slate-900/10 border border-slate-900/10 text-slate-900" 
              : "bg-white/10 border border-white/10 text-white"}`}
          >
            {themeDetails.icon}
            <span>{themeDetails.name}</span>
          </div>
        </header>

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 z-10">
          {messages.length === 0 && !isLoading ? (
            // Welcome Startup screen
            <div className="flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto text-center px-4 py-8">
              <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-white/30 shadow-2xl mb-6 bg-black/10 hover:scale-105 transition-transform duration-300">
                <Image 
                  src="/logo.jpg" 
                  alt="Aetheria logo large" 
                  fill 
                  className="object-cover"
                />
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight mb-2">
                Meet Aetheria
              </h2>
              <p className="opacity-80 max-w-md text-sm leading-relaxed mb-8">
                Your conversational weather assistant. Ask me anything about current weather or multi-day forecasts in natural human language!
              </p>

              {/* Startup Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
                {quickPrompts.map((qp, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(qp.text)}
                    className={`p-4 rounded-2xl text-left transition-all duration-200 border hover:translate-y-[-2px] hover:shadow-lg flex flex-col justify-between h-24
                      ${themeIsLight 
                        ? "bg-white/35 border-white/50 text-slate-900 hover:bg-white/50" 
                        : "bg-black/20 border-white/5 text-slate-100 hover:bg-black/35"}`}
                  >
                    <span className="text-sm font-semibold leading-snug line-clamp-2">{qp.text}</span>
                    <span className="text-[10px] opacity-75 font-medium flex items-center gap-1 mt-2">
                      {qp.desc} <ChevronRight size={10} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            // Active message dialogue list
            <div className="max-w-3xl w-full mx-auto flex flex-col gap-4">
              {getGroupedItems().map((item, idx) => {
                // 1. Tool execution formatting
                if (item.type === "tools" && item.tools) {
                  const tools = item.tools;
                  return (
                    <div key={idx} className="flex justify-center my-1.5 animate-fadeIn w-full">
                      <details className={`group/details my-1 max-w-md w-full border rounded-xl text-xs backdrop-blur-md shadow-sm outline-none select-none
                        ${themeIsLight 
                          ? "bg-slate-900/5 border-slate-900/10 text-slate-700" 
                          : "bg-white/5 border-white/10 text-slate-300"}`}
                      >
                        <summary className="flex items-center justify-between p-2.5 cursor-pointer font-semibold list-none outline-none select-none">
                          <div className="flex items-center gap-1.5">
                            <Terminal size={14} className="opacity-75" />
                            <span>Thinking Process ({tools.length} background task{tools.length > 1 ? 's' : ''})</span>
                          </div>
                          <ChevronRight size={14} className="opacity-60 group-open/details:rotate-90 transition-transform duration-200" />
                        </summary>
                        <div className={`border-t p-3 flex flex-col gap-2 font-mono text-[10px] max-h-48 overflow-y-auto rounded-b-xl
                          ${themeIsLight
                            ? "border-slate-900/10 bg-slate-900/5 text-slate-800"
                            : "border-white/5 bg-black/20 text-slate-400"}`}
                        >
                          {tools.map((t, i) => (
                            <div key={i} className={`flex flex-col gap-1 border-b pb-2 last:border-0 last:pb-0
                              ${themeIsLight ? "border-slate-950/5" : "border-white/5"}`}
                            >
                              <span className={`font-semibold flex items-center gap-1.5
                                ${themeIsLight ? "text-slate-950" : "text-white"}`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Executed Tool: {t.name}
                              </span>
                              <pre className="whitespace-pre-wrap pl-3 leading-normal">{t.content}</pre>
                            </div>
                          ))}
                        </div>
                      </details>
                    </div>
                  );
                }

                // 2. Chat bubbles (User & Assistant)
                if (item.type === "message" && item.message) {
                  const msg = item.message;
                  const isUser = msg.role === "user";
                  return (
                    <div 
                      key={idx} 
                      className={`flex gap-3 max-w-[85%] w-fit animate-fadeIn
                        ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"}`}
                    >
                      {/* Avatar Icon */}
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-md shrink-0
                        ${isUser 
                          ? (themeIsLight ? "bg-slate-900 text-white" : "bg-white text-slate-950") 
                          : (themeIsLight ? "bg-white/50 border border-slate-900/10 text-slate-950" : "bg-black/40 border border-white/10 text-white")}`}
                      >
                        {isUser ? <User size={16} /> : <Bot size={16} />}
                      </div>

                      {/* Chat Bubble Glass */}
                      <div className={`p-4 rounded-2xl text-sm shadow-md leading-relaxed
                        ${isUser 
                          ? (themeIsLight 
                              ? "bg-slate-900 text-white rounded-tr-none" 
                              : "bg-white text-slate-950 rounded-tr-none")
                          : (themeIsLight 
                              ? "bg-white/45 border border-white/50 text-slate-950 rounded-tl-none" 
                              : "bg-black/30 border border-white/5 text-slate-100 rounded-tl-none backdrop-blur-md")}`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        ) : (
                          <div className="space-y-0.5">
                            {renderMessageContent(msg.content)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }
                return null;
              })}

              {/* Typing indicator spinner */}
              {isLoading && (
                <div className="flex gap-3 max-w-[85%] mr-auto items-center animate-fadeIn">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center border shadow-md shrink-0
                    ${themeIsLight ? "bg-white/50 border-slate-900/10 text-slate-950" : "bg-black/40 border border-white/10 text-white"}`}
                  >
                    <Bot size={16} />
                  </div>
                  <div className={`px-5 py-4 rounded-2xl rounded-tl-none border shadow-md flex items-center justify-center h-10 w-16
                    ${themeIsLight ? "bg-white/45 border-white/50" : "bg-black/30 border border-white/5"}`}
                  >
                    <div className="dot-flashing"></div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Bar */}
        <footer className={`p-4 z-20 backdrop-blur-md border-t
          ${themeIsLight ? "bg-white/10 border-white/20" : "bg-black/20 border-white/5"}`}
        >
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSend(); }}
            className="max-w-3xl w-full mx-auto relative flex items-center"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about weather anywhere..."
              disabled={isLoading}
              className={`w-full py-3.5 pl-5 pr-14 rounded-2xl text-sm font-medium transition-all shadow-inner
                ${themeIsLight 
                  ? "bg-slate-900/5 border border-slate-900/15 text-slate-950 placeholder-slate-700/60 focus:bg-white/60 focus:border-slate-900/30 focus:outline-none" 
                  : "bg-black/30 border border-white/10 text-white placeholder-white/40 focus:bg-black/45 focus:border-white/20 focus:outline-none"}`}
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className={`absolute right-2 p-2.5 rounded-xl transition-all duration-200 hover:scale-105 active:scale-95 disabled:scale-100 disabled:opacity-40 disabled:pointer-events-none shadow-md
                ${themeIsLight 
                  ? "bg-slate-950 text-white hover:bg-slate-800" 
                  : "bg-white text-slate-950 hover:bg-white/90"}`}
            >
              <Send size={16} />
            </button>
          </form>
          <div className="max-w-3xl w-full mx-auto text-center text-[10px] opacity-50 mt-2 font-medium">
            Aetheria verifies weather patterns using live Open-Meteo API queries. All history logs are saved dynamically.
          </div>
        </footer>

      </div>
    </div>
  );
}
