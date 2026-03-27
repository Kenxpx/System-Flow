"use client";

import {
  type Connection,
  type NodeMouseHandler,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import clsx from "clsx";
import {
  Bot,
  CircleDotDashed,
  Copy,
  Database,
  FilePenLine,
  Globe,
  Grid2X2Plus,
  KeyRound,
  Layers3,
  type LucideIcon,
  Maximize2,
  Minimize2,
  MonitorUp,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Play,
  ScanSearch,
  Search,
  SendHorizontal,
  ServerCog,
  ShieldCheck,
  Trash2,
  Users,
  Waypoints,
} from "lucide-react";
import { nanoid } from "nanoid";
import { startTransition, useDeferredValue, useEffect, useEffectEvent, useRef, useState } from "react";
import { WebrtcProvider } from "y-webrtc";
import * as Y from "yjs";

import { FlowNode } from "@/components/flow-node";
import { buildDynamicSuggestions, type ChatResponse, type ChatTurn } from "@/lib/chat";
import { buildHeuristicCopilotPayload, type CopilotMode, type CopilotPayload } from "@/lib/copilot";
import {
  buildActivity,
  buildDebugReport,
  buildReviewReport,
  createNode,
  defaultActivity,
  defaultTemplate,
  templates,
  type ActivityItem,
  type ActivityTone,
  type DiagramNode,
  type NodeKind,
  type ReviewReport,
  type StudioSnapshot,
} from "@/lib/diagram-data";

const nodeTypes = { systemNode: FlowNode };

const addNodeOptions: Array<{
  kind: NodeKind;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  { kind: "client", label: "Client", description: "Users, dashboards, mobile apps, or partner entry points.", icon: Globe },
  { kind: "gateway", label: "Gateway", description: "Routing, auth checks, and traffic shaping at ingress.", icon: Waypoints },
  { kind: "service", label: "Service", description: "Core business logic and synchronous request handling.", icon: ServerCog },
  { kind: "database", label: "Database", description: "Durable source of truth and reconciliation state.", icon: Database },
  { kind: "cache", label: "Cache", description: "Hot-path reads, throttled lookups, and latency defense.", icon: Layers3 },
  { kind: "queue", label: "Queue", description: "Async retries, fan-out, and smoothing burst traffic.", icon: Grid2X2Plus },
  { kind: "worker", label: "Worker", description: "Background jobs, consumers, and recovery processors.", icon: ShieldCheck },
  { kind: "monitoring", label: "Observe", description: "Metrics, traces, SLOs, and incident signals.", icon: MonitorUp },
  { kind: "auth", label: "Auth", description: "Identity, permissions, fraud checks, and policy gates.", icon: KeyRound },
  { kind: "note", label: "Note", description: "Assumptions, tradeoffs, and interview callouts.", icon: FilePenLine },
];

export function KenxStudio() {
  const [nodes, setNodes, onNodesChange] = useNodesState(defaultTemplate.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(defaultTemplate.edges);
  const [brief, setBrief] = useState(defaultTemplate.brief);
  const [selectedTemplateId, setSelectedTemplateId] = useState(defaultTemplate.id);
  const [activity, setActivity] = useState<ActivityItem[]>(defaultActivity);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(defaultTemplate.nodes[0]?.id ?? null);
  const [roomId, setRoomId] = useState("");
  const [syncState, setSyncState] = useState<"booting" | "live">("booting");
  const [presenceCount, setPresenceCount] = useState(1);
  const [copied, setCopied] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiError, setAiError] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [runLoading, setRunLoading] = useState(false);
  const [nodeSearch, setNodeSearch] = useState("");
  const [isCanvasFocus, setIsCanvasFocus] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isPaletteOpen, setIsPaletteOpen] = useState(true);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content:
        "Ask me to critique the graph, explain a node, rehearse your interview answer, or summarize the current design.",
    },
  ]);
  const [chatSuggestions, setChatSuggestions] = useState(() =>
    buildDynamicSuggestions({
      brief: defaultTemplate.brief,
      nodes: defaultTemplate.nodes,
      selectedNodeId: defaultTemplate.nodes[0]?.id,
    }),
  );
  const [debugSummary, setDebugSummary] = useState(() =>
    buildDebugReport(defaultTemplate.nodes, defaultTemplate.edges, defaultTemplate.brief),
  );
  const [review, setReview] = useState<ReviewReport>(() =>
    buildReviewReport(defaultTemplate.nodes, defaultTemplate.edges, defaultTemplate.brief),
  );
  const [copilot, setCopilot] = useState<CopilotPayload>(() =>
    buildHeuristicCopilotPayload({
      brief: defaultTemplate.brief,
      nodes: defaultTemplate.nodes,
      edges: defaultTemplate.edges,
      selectedNodeId: defaultTemplate.nodes[0]?.id,
    }),
  );

  const roomMapRef = useRef<Y.Map<string> | null>(null);
  const syncedSnapshotRef = useRef("");
  const snapshotTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const analysisTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactFlowRef = useRef<{ fitView: (opts?: { padding?: number; duration?: number }) => void } | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const deferredBrief = useDeferredValue(brief);

  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? null;
  const currentTemplate = templates.find((template) => template.id === selectedTemplateId) ?? templates[0];
  const isGraphExpanded = isCanvasFocus || isBrowserFullscreen;
  const filteredNodeOptions = addNodeOptions.filter((option) => {
    const query = nodeSearch.trim().toLowerCase();
    if (!query) return true;
    return `${option.label} ${option.description}`.toLowerCase().includes(query);
  });

  const appendActivity = (title: string, detail: string, tone: ActivityTone) =>
    setActivity((current) => [buildActivity(title, detail, tone), ...current].slice(0, 7));

  const fitCanvas = () => reactFlowRef.current?.fitView({ padding: 0.15, duration: 320 });

  const applySnapshot = useEffectEvent((serialized: string | null | undefined) => {
    if (!serialized) return;
    try {
      const parsed = JSON.parse(serialized) as StudioSnapshot;
      syncedSnapshotRef.current = serialized;
      startTransition(() => {
        setNodes(parsed.nodes?.length ? parsed.nodes : defaultTemplate.nodes);
        setEdges(parsed.edges ?? defaultTemplate.edges);
        setBrief(parsed.brief ?? defaultTemplate.brief);
        setActivity(parsed.activity?.length ? parsed.activity.slice(0, 7) : defaultActivity);
        setSelectedTemplateId(parsed.selectedTemplateId ?? defaultTemplate.id);
        setSelectedNodeId(parsed.nodes?.[0]?.id ?? defaultTemplate.nodes[0]?.id ?? null);
      });
    } catch {}
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const resolvedRoomId = params.get("room") || `nervide-${nanoid(8)}`;
    params.set("room", resolvedRoomId);
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
    setRoomId(resolvedRoomId);
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const doc = new Y.Doc();
    const roomMap = doc.getMap<string>("nervide-studio");
    const provider = new WebrtcProvider(roomId, doc);
    roomMapRef.current = roomMap;
    provider.awareness.setLocalStateField("user", {
      name: `Architect ${Math.floor(Math.random() * 90) + 10}`,
      color: "#5d7cff",
    });
    const updatePresence = () => setPresenceCount(Math.max(provider.awareness.getStates().size, 1));
    const storageKey = `nervide-room:${roomId}`;
    const pullSnapshot = () => {
      const remote = roomMap.get("snapshot");
      const local = window.localStorage.getItem(storageKey);
      if (typeof remote === "string" && remote) {
        applySnapshot(remote);
      } else if (local) {
        roomMap.set("snapshot", local);
        applySnapshot(local);
      } else {
        const seeded = JSON.stringify({
          nodes: defaultTemplate.nodes,
          edges: defaultTemplate.edges,
          brief: defaultTemplate.brief,
          activity: defaultActivity,
          selectedTemplateId: defaultTemplate.id,
        } satisfies StudioSnapshot);
        syncedSnapshotRef.current = seeded;
        roomMap.set("snapshot", seeded);
      }
      setSyncState("live");
      updatePresence();
    };
    const handleRoomChange = () => {
      const remote = roomMap.get("snapshot");
      if (typeof remote === "string" && remote !== syncedSnapshotRef.current) applySnapshot(remote);
    };
    roomMap.observe(handleRoomChange);
    provider.awareness.on("change", updatePresence);
    provider.on("synced", pullSnapshot);
    pullSnapshot();
    return () => {
      roomMap.unobserve(handleRoomChange);
      provider.awareness.off("change", updatePresence);
      provider.destroy();
      doc.destroy();
      roomMapRef.current = null;
    };
  }, [roomId, setEdges, setNodes]);

  useEffect(() => {
    if (!isCanvasFocus) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsCanvasFocus(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isCanvasFocus]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsBrowserFullscreen(active);
      window.setTimeout(() => fitCanvas(), 120);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (analysisTimeoutRef.current) clearTimeout(analysisTimeoutRef.current);
    analysisTimeoutRef.current = setTimeout(() => {
      setDebugSummary(buildDebugReport(nodes, edges, deferredBrief));
      setReview(buildReviewReport(nodes, edges, deferredBrief));
      setCopilot(
        buildHeuristicCopilotPayload({
          brief: deferredBrief,
          nodes,
          edges,
          selectedNodeId,
          prompt: aiPrompt.trim() || undefined,
        }),
      );
      setChatSuggestions(buildDynamicSuggestions({ brief: deferredBrief, nodes, selectedNodeId }));
    }, 220);
    return () => {
      if (analysisTimeoutRef.current) clearTimeout(analysisTimeoutRef.current);
    };
  }, [aiPrompt, deferredBrief, edges, nodes, selectedNodeId]);

  useEffect(() => {
    if (!roomId) return;
    if (snapshotTimeoutRef.current) clearTimeout(snapshotTimeoutRef.current);
    snapshotTimeoutRef.current = setTimeout(() => {
      const snapshot = JSON.stringify({
        nodes,
        edges,
        brief,
        activity,
        selectedTemplateId,
      } satisfies StudioSnapshot);
      window.localStorage.setItem(`nervide-room:${roomId}`, snapshot);
      if (!roomMapRef.current || syncedSnapshotRef.current === snapshot) return;
      syncedSnapshotRef.current = snapshot;
      roomMapRef.current.set("snapshot", snapshot);
    }, 260);
    return () => {
      if (snapshotTimeoutRef.current) clearTimeout(snapshotTimeoutRef.current);
    };
  }, [activity, brief, edges, nodes, roomId, selectedTemplateId]);

  useEffect(() => {
    const container = chatScrollRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [chatLoading, chatTurns]);

  async function runCopilot(mode: CopilotMode, prompt?: string) {
    setAiError("");
    try {
      if (mode === "run") {
        setRunLoading(true);
      }
      const response = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, nodes, edges, selectedNodeId, mode, prompt }),
      });
      if (!response.ok) throw new Error("Copilot request failed");
      const data = (await response.json()) as { source: "heuristic" | "gemini"; payload: CopilotPayload };
      setCopilot(data.payload);
      setAiError(
        data.source === "heuristic"
          ? "Gemini is not configured yet. Add GEMINI_API_KEY in Vercel to enable real LLM responses."
          : "",
      );
      if (mode === "run") {
        const runMessage = [
          data.payload.runSummary.verdict,
          ...data.payload.runSummary.highlights.slice(0, 3).map((item) => `- ${item}`),
        ].join("\n");
        setChatTurns((current) => [...current, { role: "assistant", content: runMessage }]);
      }
      appendActivity(
        mode === "run" ? "Run completed" : "AI refreshed",
        mode === "run" ? `Run summary generated using ${data.source}.` : `AI source: ${data.source}.`,
        mode === "run" ? "run" : "ai",
      );
    } catch {
      setAiError("AI refresh failed. Showing built-in suggestions instead.");
      setCopilot(buildHeuristicCopilotPayload({ brief, nodes, edges, selectedNodeId, prompt }));
    } finally {
      if (mode === "run") {
        setRunLoading(false);
      }
    }
  }

  async function sendChatMessage(message: string) {
    const trimmed = message.trim();
    if (!trimmed || chatLoading) return;
    const nextTurns = [...chatTurns, { role: "user", content: trimmed } satisfies ChatTurn];
    setChatTurns(nextTurns);
    setChatInput("");
    setChatLoading(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, nodes, edges, selectedNodeId, messages: nextTurns }),
      });
      if (!response.ok) throw new Error("Chat request failed");
      const data = (await response.json()) as { source: "heuristic" | "gemini"; payload: ChatResponse };
      const assistantText = [data.payload.answer, ...data.payload.bullets.map((item) => `- ${item}`)].join("\n");
      setChatTurns((current) => [...current, { role: "assistant", content: assistantText }]);
      setChatSuggestions(data.payload.followUps);
      setAiError(
        data.source === "heuristic"
          ? "Gemini is not configured yet. Add GEMINI_API_KEY in Vercel to enable real LLM chat."
          : "",
      );
      appendActivity("AI conversation", `Chat answered using ${data.source}.`, "ai");
    } catch {
      setChatTurns((current) => [
        ...current,
        {
          role: "assistant",
          content:
            "I could not reach the chat service just now. Try again, or use one of the suggestion chips to continue.",
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  async function toggleBrowserFullscreen() {
    const target = workspaceRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await target.requestFullscreen();
  }

  const handleNodeClick: NodeMouseHandler<DiagramNode> = (_, node) => setSelectedNodeId(node.id);

  const handleConnect = (connection: Connection) =>
    setEdges((current) =>
      addEdge(
        {
          ...connection,
          id: nanoid(8),
          type: "smoothstep",
          animated: true,
          style: { stroke: "#92a8ff", strokeWidth: 1.7, strokeDasharray: "6 8" },
        },
        current,
      ),
    );

  function addNodeToBoard(kind: NodeKind, label: string) {
    const index = nodes.length;
    const node = createNode(
      kind,
      `${label} ${nodes.filter((item) => item.data.kind === kind).length + 1}`,
      { x: 100 + (index % 4) * 310, y: 110 + Math.floor(index / 4) * 220 },
      "Define ownership, throughput target, failure mode, and one interview tradeoff.",
      "design",
    );
    setNodes((current) => [...current, node]);
    setSelectedNodeId(node.id);
    appendActivity("Node added", `${label} was added to the graph.`, "edit");
    window.setTimeout(() => fitCanvas(), 90);
  }

  function updateSelectedNode(field: "label" | "notes" | "status", value: string) {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id !== selectedNodeId ? node : { ...node, data: { ...node.data, [field]: value } },
      ),
    );
  }

  function deleteSelectedNode() {
    if (!selectedNodeId) return;
    const removedLabel = selectedNode?.data.label ?? "Node";
    setNodes((current) => current.filter((node) => node.id !== selectedNodeId));
    setEdges((current) => current.filter((edge) => edge.source !== selectedNodeId && edge.target !== selectedNodeId));
    setSelectedNodeId(null);
    appendActivity("Node deleted", `${removedLabel} was removed from the graph.`, "edit");
  }

  function loadTemplate(templateId: string) {
    const template = templates.find((candidate) => candidate.id === templateId);
    if (!template) return;
    startTransition(() => {
      setNodes(template.nodes);
      setEdges(template.edges);
      setBrief(template.brief);
      setSelectedTemplateId(template.id);
      setSelectedNodeId(template.nodes[0]?.id ?? null);
      setActivity([buildActivity("Template loaded", template.name, "sync"), ...defaultActivity]);
    });
    window.setTimeout(() => fitCanvas(), 90);
  }

  async function copyRoomLink() {
    if (!roomId) return;
    await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?room=${roomId}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function handleChatComposerKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendChatMessage(chatInput);
    }
  }

  return (
    <div className="min-h-screen bg-[#07090d] text-white">
      <header className={clsx("border-b border-white/8 bg-[#080a10]/95 backdrop-blur-md", isGraphExpanded && "hidden")}>
        <div className="mx-auto flex max-w-[1760px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-white/10 bg-[linear-gradient(180deg,#121723,#0c0f18)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
              <CircleDotDashed className="h-4.5 w-4.5 text-[#93a7ff]" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em]">Nervide</p>
              <p className="text-[10px] uppercase tracking-[0.24em] text-white/36">Graph-first system design</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em]">
            <Pill label={currentTemplate.name} tone="primary" />
            <Pill label={syncState} />
            <Pill label={`${presenceCount} live`} />
          </div>
        </div>
      </header>

      <main
        className={clsx(
          "mx-auto grid gap-4 px-4 py-4 sm:px-6",
          isGraphExpanded
            ? "max-w-none grid-cols-1 px-0 py-0"
            : isPaletteOpen && isSidebarOpen
              ? "max-w-[1760px] xl:grid-cols-[240px_minmax(0,1fr)_320px]"
              : isPaletteOpen
                ? "max-w-[1680px] xl:grid-cols-[240px_minmax(0,1fr)]"
                : isSidebarOpen
                  ? "max-w-[1680px] xl:grid-cols-[minmax(0,1fr)_320px]"
                  : "max-w-[1560px] grid-cols-1",
        )}
      >
        {isPaletteOpen && !isGraphExpanded ? (
          <aside className="min-h-[calc(100vh-6rem)] overflow-hidden rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(14,17,25,0.98),rgba(10,12,18,0.98))] shadow-[0_24px_70px_rgba(0,0,0,0.3)]">
            <div className="border-b border-white/8 px-4 py-4">
              <p className="text-[10px] uppercase tracking-[0.24em] text-white/36">Workspace</p>
              <h2 className="mt-2 text-base font-semibold tracking-[-0.02em]">{currentTemplate.name}</h2>
            </div>

            <div className="h-[calc(100vh-10rem)] space-y-3 overflow-y-auto px-4 py-4">
              <SidebarBlock title="Design brief" kicker="System prompt">
                <textarea
                  value={brief}
                  onChange={(event) => setBrief(event.target.value)}
                  className="min-h-28 w-full rounded-[20px] border border-white/8 bg-[#111623] px-3 py-3 text-[13px] leading-6 text-white outline-none"
                  placeholder="Describe the scale target, latency sensitivity, consistency model, and failure expectations."
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {templates.map((template) => (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => loadTemplate(template.id)}
                      className={clsx(
                        "rounded-full border px-2.5 py-1.5 text-[10px] uppercase tracking-[0.16em]",
                        selectedTemplateId === template.id
                          ? "border-[#93a7ff]/50 bg-[#192443] text-white"
                          : "border-white/8 bg-white/[0.03] text-white/60",
                      )}
                    >
                      {template.name}
                    </button>
                  ))}
                </div>
              </SidebarBlock>

              <SidebarBlock title="Quick access" kicker="Nodes">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
                  <input
                    value={nodeSearch}
                    onChange={(event) => setNodeSearch(event.target.value)}
                    className="h-10 w-full rounded-[18px] border border-white/8 bg-[#111623] pl-10 pr-3 text-[13px] text-white outline-none"
                    placeholder="Search node types"
                  />
                </div>
                <div className="mt-4 space-y-3">
                  {filteredNodeOptions.map((option) => (
                    <button
                      key={option.kind}
                      type="button"
                      onClick={() => addNodeToBoard(option.kind, option.label)}
                      className="w-full rounded-[20px] border border-white/8 bg-white/[0.03] p-3 text-left transition hover:border-white/14 hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-[16px] border border-white/8 bg-[#0e1420]">
                            <option.icon className="h-4 w-4 text-[#93a7ff]" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold">{option.label}</p>
                            <p className="mt-1 text-[12px] leading-5 text-white/46">{option.description}</p>
                          </div>
                        </div>
                        <span className="rounded-full border border-white/8 px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-white/42">
                          {option.kind}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </SidebarBlock>
            </div>
          </aside>
        ) : null}

        <section
          ref={workspaceRef}
          className={clsx(
            "flex min-h-[calc(100vh-6rem)] flex-col overflow-hidden rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(14,17,25,0.98),rgba(10,12,18,0.98))] shadow-[0_24px_70px_rgba(0,0,0,0.3)]",
            isGraphExpanded && "fixed inset-0 z-50 min-h-screen rounded-none border-0",
          )}
        >
          <div className="border-b border-white/8 px-4 py-3 sm:px-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-white/32">Graph</p>
                <h1 className="mt-1 text-lg font-semibold tracking-[-0.02em]">{currentTemplate.name}</h1>
              </div>

              <div className="flex flex-wrap gap-2">
                <Action
                  label={runLoading ? "Running" : "Run"}
                  onClick={() => runCopilot("run", "Generate a run summary for the current graph")}
                  icon={Play}
                />
                <Action
                  label={isPaletteOpen ? "Hide palette" : "Show palette"}
                  onClick={() => setIsPaletteOpen((current) => !current)}
                  icon={isPaletteOpen ? PanelLeftClose : PanelLeftOpen}
                  hidden={isGraphExpanded}
                />
                <Action
                  label={isSidebarOpen ? "Hide AI" : "Show AI"}
                  onClick={() => setIsSidebarOpen((current) => !current)}
                  icon={isSidebarOpen ? PanelRightClose : PanelRightOpen}
                  hidden={isGraphExpanded}
                />
                <Action label="Fit graph" onClick={fitCanvas} icon={ScanSearch} />
                <Action
                  label={isCanvasFocus ? "Exit focus" : "Focus graph"}
                  onClick={() => {
                    setIsCanvasFocus((current) => !current);
                    window.setTimeout(() => fitCanvas(), 90);
                  }}
                  icon={isCanvasFocus ? Minimize2 : Maximize2}
                />
                <Action
                  label={isBrowserFullscreen ? "Exit screen" : "Full screen"}
                  onClick={toggleBrowserFullscreen}
                  icon={isBrowserFullscreen ? Minimize2 : Maximize2}
                />
                <Action label={copied ? "Copied" : "Share room"} onClick={copyRoomLink} icon={Users} />
              </div>
            </div>
          </div>

          <div className="relative flex-1 overflow-hidden bg-[radial-gradient(circle_at_top,rgba(112,132,255,0.09),transparent_32%),linear-gradient(180deg,#111623,#0a0d14)]">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.03),transparent_58%)]" />
            <div className="absolute left-4 top-4 z-10 flex max-w-[calc(100%-2rem)] flex-wrap gap-2">
              <FloatingChip label={`${nodes.length} nodes - ${edges.length} links`} />
              <FloatingChip label={review.readiness} tone="primary" />
              <FloatingChip label={`${debugSummary.warnings.length} risks`} />
            </div>

            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={handleConnect}
              onNodeClick={handleNodeClick}
              onInit={(instance) => {
                reactFlowRef.current = instance;
              }}
              fitView
              fitViewOptions={{ padding: 0.15 }}
              defaultEdgeOptions={{
                type: "smoothstep",
                animated: true,
                style: { stroke: "#92a8ff", strokeWidth: 1.7, strokeDasharray: "6 8" },
              }}
              proOptions={{ hideAttribution: true }}
              className="bg-transparent"
            >
              <Background color="rgba(255,255,255,0.08)" gap={24} size={1.15} variant={BackgroundVariant.Dots} />
              <MiniMap
                pannable
                zoomable
                className="!rounded-[24px] !border !border-white/8 !bg-[#0c1119]/92"
                nodeStrokeColor="#9db0ff"
                nodeColor="#111827"
              />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>
        </section>
        {isSidebarOpen && !isGraphExpanded ? (
          <aside className="min-h-[calc(100vh-6rem)] overflow-hidden rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(14,17,25,0.98),rgba(10,12,18,0.98))] shadow-[0_24px_70px_rgba(0,0,0,0.3)]">
            <div className="border-b border-white/8 px-4 py-4">
              <p className="text-[10px] uppercase tracking-[0.24em] text-[#93a7ff]">AI</p>
              <h2 className="mt-2 text-base font-semibold tracking-[-0.02em]">{copilot.headline}</h2>
              <p className="mt-2 text-[13px] leading-6 text-white/52">{copilot.summary}</p>
              <textarea
                value={aiPrompt}
                onChange={(event) => setAiPrompt(event.target.value)}
                className="mt-3 min-h-20 w-full rounded-[20px] border border-white/8 bg-[#111623] px-3 py-3 text-[13px] leading-6 text-white outline-none"
                placeholder="Ask AI to deepen the architecture, improve the graph, or prepare your interview explanation."
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <Action label="Ask AI" onClick={() => runCopilot("system", aiPrompt.trim() || undefined)} icon={SendHorizontal} />
                <Action label="Node" onClick={() => runCopilot("node", selectedNode?.data.label)} icon={Bot} />
                <Action label="Use brief" onClick={() => setBrief(copilot.refinedBrief)} icon={Copy} />
              </div>
              {aiError ? (
                <div className="mt-3 rounded-[18px] border border-amber-400/20 bg-amber-300/8 px-3 py-2.5 text-xs leading-5 text-amber-200">
                  {aiError}
                </div>
              ) : null}
            </div>

            <div className="h-[calc(100vh-11rem)] space-y-3 overflow-y-auto px-4 py-4">
              <SidebarBlock title="Run summary" kicker="Current run">
                <p className="text-[13px] leading-6 text-white/72">{copilot.runSummary.verdict}</p>
                <p className="mt-1 text-[12px] leading-5 text-white/42">{copilot.runSummary.headline}</p>
                <div className="mt-3 space-y-3">
                  <InsightList title="Highlights" items={copilot.runSummary.highlights.slice(0, 3)} />
                  <InsightList title="Risks" items={copilot.runSummary.risks.slice(0, 3)} />
                  <InsightList title="Next actions" items={copilot.runSummary.nextActions.slice(0, 3)} />
                </div>
              </SidebarBlock>

              <SidebarBlock title="Selected node" kicker="Inspector">
                {selectedNode ? (
                  <div className="space-y-3">
                    <input
                      value={selectedNode.data.label}
                      onChange={(event) => updateSelectedNode("label", event.target.value)}
                      className="h-10 w-full rounded-[18px] border border-white/8 bg-[#111623] px-3 text-[13px] text-white outline-none"
                    />
                    <select
                      value={selectedNode.data.status}
                      onChange={(event) => updateSelectedNode("status", event.target.value)}
                      className="h-10 w-full rounded-[18px] border border-white/8 bg-[#111623] px-3 text-[13px] text-white outline-none"
                    >
                      <option value="design">Design</option>
                      <option value="watch">Watch</option>
                      <option value="live">Live</option>
                    </select>
                    <textarea
                      value={selectedNode.data.notes}
                      onChange={(event) => updateSelectedNode("notes", event.target.value)}
                      className="min-h-24 w-full rounded-[18px] border border-white/8 bg-[#111623] px-3 py-3 text-[13px] leading-6 text-white outline-none"
                    />
                    <Action label="Delete node" onClick={deleteSelectedNode} icon={Trash2} />
                  </div>
                ) : (
                  <p className="text-[13px] leading-6 text-white/50">Select a graph node to edit it.</p>
                )}
              </SidebarBlock>

              <SidebarBlock title="AI conversation" kicker="Dynamic suggestions">
                <div
                  ref={chatScrollRef}
                  className="max-h-64 space-y-3 overflow-y-auto rounded-[20px] border border-white/8 bg-[#0c1018] p-3"
                >
                  {chatTurns.map((turn, index) => (
                    <div
                      key={`${turn.role}-${index}`}
                      className={clsx(
                        "rounded-[18px] px-3 py-2.5 text-[13px] leading-6 whitespace-pre-wrap",
                        turn.role === "assistant"
                          ? "border border-white/8 bg-white/[0.03] text-white/78"
                          : "ml-6 bg-[linear-gradient(180deg,#22325e,#1a2747)] text-white",
                      )}
                    >
                      {turn.content}
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {chatSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendChatMessage(suggestion)}
                      className="rounded-full border border-white/8 bg-white/[0.03] px-2.5 py-1.5 text-[10px] uppercase tracking-[0.14em] text-white/68 transition hover:border-white/14 hover:text-white"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
                <textarea
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  onKeyDown={handleChatComposerKeyDown}
                  className="mt-3 min-h-20 w-full rounded-[20px] border border-white/8 bg-[#111623] px-3 py-3 text-[13px] leading-6 text-white outline-none"
                  placeholder="Ask naturally: what should I say first, what is weak here, how do I scale this, explain the selected node, suggest better boundaries..."
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-white/38">Enter sends. Shift+Enter adds a new line.</p>
                  <Action
                    label={chatLoading ? "Thinking" : "Send chat"}
                    onClick={() => sendChatMessage(chatInput)}
                    icon={SendHorizontal}
                    disabled={chatLoading}
                  />
                </div>
              </SidebarBlock>

              <SidebarBlock title="What matters next" kicker="Guide">
                <InsightList title="Top moves" items={copilot.architecture.slice(0, 2)} />
                <InsightList title="Verification" items={copilot.verificationChecks.slice(0, 2)} />
              </SidebarBlock>
            </div>
          </aside>
        ) : null}
      </main>
    </div>
  );
}

function Pill({ label, tone = "default" }: { label: string; tone?: "default" | "primary" }) {
  return (
    <span
      className={clsx(
        "rounded-full border px-3 py-2",
        tone === "primary"
          ? "border-[#93a7ff]/30 bg-[#17213f] text-white"
          : "border-white/8 bg-white/[0.03] text-white/65",
      )}
    >
      {label}
    </span>
  );
}

function Action({
  label,
  onClick,
  icon: Icon,
  hidden = false,
  disabled = false,
}: {
  label: string;
  onClick: () => void | Promise<void>;
  icon: LucideIcon;
  hidden?: boolean;
  disabled?: boolean;
}) {
  if (hidden) return null;
  return (
    <button
      type="button"
      onClick={() => void onClick()}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-full border border-white/8 bg-white/[0.04] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-white/80 transition hover:border-white/14 hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

function SidebarBlock({
  title,
  kicker,
  children,
}: {
  title: string;
  kicker: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[24px] border border-white/8 bg-white/[0.03] p-3.5">
      <p className="text-[10px] uppercase tracking-[0.24em] text-white/34">{kicker}</p>
      <h3 className="mt-1.5 text-sm font-semibold tracking-[-0.01em]">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function FloatingChip({ label, tone = "default" }: { label: string; tone?: "default" | "primary" }) {
  return (
    <span
      className={clsx(
        "rounded-full border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] shadow-[0_12px_30px_rgba(0,0,0,0.18)]",
        tone === "primary"
          ? "border-[#93a7ff]/35 bg-[#17213f]/92 text-white"
          : "border-white/8 bg-[#101522]/92 text-white/66",
      )}
    >
      {label}
    </span>
  );
}

function InsightList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="rounded-[18px] border border-white/8 bg-[#111623] p-3">
      <p className="text-[10px] uppercase tracking-[0.22em] text-white/34">{title}</p>
      <div className="mt-2.5 space-y-2.5">
        {items.map((item) => (
          <p key={item} className="text-[13px] leading-6 text-white/62">
            {item}
          </p>
        ))}
      </div>
    </div>
  );
}
