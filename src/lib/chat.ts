import type { DiagramEdge, DiagramNode } from "@/lib/diagram-data";
import { buildDebugReport, buildReviewReport } from "@/lib/diagram-data";

export type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

export type ChatResponse = {
  answer: string;
  bullets: string[];
  followUps: string[];
};

export type ChatRequest = {
  brief: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  selectedNodeId?: string | null;
  messages: ChatTurn[];
};

export function buildGraphContextDigest({
  brief,
  nodes,
  edges,
  selectedNodeId,
}: {
  brief: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  selectedNodeId?: string | null;
}) {
  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? null;
  const kinds = new Set(nodes.map((node) => node.data.kind));
  const roots = nodes
    .filter((node) => node.data.kind === "client" || node.data.kind === "gateway")
    .map((node) => node.data.label)
    .slice(0, 3);

  return {
    brief,
    counts: {
      nodes: nodes.length,
      edges: edges.length,
    },
    roots,
    hasAsync: kinds.has("queue") || kinds.has("worker"),
    hasStorage: kinds.has("database"),
    hasCache: kinds.has("cache"),
    hasObservability: kinds.has("monitoring"),
    hasAuth: kinds.has("auth"),
    selectedNode: selectedNode
      ? {
          label: selectedNode.data.label,
          kind: selectedNode.data.kind,
          notes: selectedNode.data.notes,
          status: selectedNode.data.status,
        }
      : null,
  };
}

export function buildConversationMemory(messages: ChatTurn[]) {
  const recentTurns = messages.slice(-6);
  const userTurns = recentTurns.filter((message) => message.role === "user");

  return {
    lastUserMessage: userTurns.at(-1)?.content ?? "",
    previousUserMessage: userTurns.at(-2)?.content ?? "",
    transcript: recentTurns.map((message) => `${message.role}: ${message.content}`).join("\n"),
  };
}

export function buildDynamicSuggestions({
  brief,
  nodes,
  selectedNodeId,
}: {
  brief: string;
  nodes: DiagramNode[];
  selectedNodeId?: string | null;
}) {
  const selectedNode = nodes.find((node) => node.id === selectedNodeId);
  const nodeKinds = new Set(nodes.map((node) => node.data.kind));
  const suggestions = [
    "What should I say first in the interview?",
    "What are the biggest scaling risks in this design?",
    "How should I partition the database here?",
    "What caching strategy fits this graph?",
  ];

  if (selectedNode) {
    suggestions.unshift(`How do I explain ${selectedNode.data.label}?`);
    suggestions.unshift(`What metrics should ${selectedNode.data.label} expose?`);
  }

  if (/chat|message|notification|feed|stream/i.test(brief)) {
    suggestions.unshift("How do I handle fan-out and eventual consistency here?");
  }

  if (/payment|bank|ledger|money|wallet/i.test(brief)) {
    suggestions.unshift("What correctness and idempotency guarantees do I need?");
  }

  if (!nodeKinds.has("monitoring")) {
    suggestions.unshift("What observability layer is still missing?");
  }

  if (!nodeKinds.has("queue")) {
    suggestions.unshift("Where should I introduce async processing?");
  }

  return suggestions.slice(0, 6);
}

export function buildHeuristicChatResponse({
  brief,
  nodes,
  edges,
  selectedNodeId,
  messages,
}: ChatRequest): ChatResponse {
  const memory = buildConversationMemory(messages);
  const latestMessage = memory.lastUserMessage;
  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? null;
  const review = buildReviewReport(nodes, edges, brief);
  const debug = buildDebugReport(nodes, edges, brief);
  const context = buildGraphContextDigest({ brief, nodes, edges, selectedNodeId });
  const lower = latestMessage.toLowerCase();

  let answer = `Start from the graph and tie every explanation back to the system goal: ${brief}`;
  const bullets: string[] = [];

  if (/summar|recap|where are we|current state|so far/.test(lower)) {
    answer = `Right now the design is ${review.readiness.toLowerCase()} with ${review.score}/100 readiness, and the graph has ${context.counts.nodes} nodes with ${context.counts.edges} links.`;
    bullets.push(
      context.roots.length > 0
        ? `Ingress starts at ${context.roots.join(", ")}.`
        : "There is still no clear ingress path on the graph.",
    );
    bullets.push(
      context.selectedNode
        ? `The currently selected node is ${context.selectedNode.label}, so I can go deeper there next.`
        : "No node is selected right now, so the next step is to inspect a critical component.",
    );
    bullets.push(...review.nextSteps.slice(0, 2));
  } else if (/follow up|continue|go deeper|expand|more on that/.test(lower) && memory.previousUserMessage) {
    answer = `Going one layer deeper from your earlier question about "${memory.previousUserMessage}", the next step is to connect it back to the actual graph boundaries and tradeoffs.`;
    bullets.push(
      context.hasAsync
        ? "Use the async path to explain retries, fan-out, and backpressure more concretely."
        : "There is still no explicit async boundary, so that is the easiest upgrade to discuss next.",
    );
    bullets.push(
      context.hasStorage
        ? "Tie the follow-up back to the storage model, partition key, and consistency tradeoff."
        : "Add a durable store before going deeper into performance or reliability claims.",
    );
    bullets.push(...review.nextSteps.slice(0, 2));
  } else if (selectedNode && /node|component|service|database|cache|queue|explain|metric/.test(lower)) {
    answer = `${selectedNode.data.label} should be explained through ownership, scale limit, and failure behavior.`;
    bullets.push(`Ownership: ${selectedNode.data.notes || "state exactly what this component owns."}`);
    bullets.push("Scale: describe throughput, shard key, fan-out, or hot-path behavior.");
    bullets.push("Failure: explain retries, fallback, and which alerts tell you it is unhealthy.");
    if (context.hasObservability) {
      bullets.push("Use the observability layer on the graph to name one metric and one alert.");
    }
  } else if (/scale|scalab|traffic|millions|50m|peak|burst/.test(lower)) {
    answer = "The first scaling story should cover hot reads, async fan-out, and the first bottleneck that fails under peak load.";
    bullets.push(...review.nextSteps.slice(0, 2));
    bullets.push(...debug.bottlenecks.slice(0, 2));
  } else if (/database|partition|shard|sql|nosql|schema/.test(lower)) {
    answer = "Choose the partition strategy from the dominant access pattern, not from the entity names alone.";
    bullets.push("Name the write path first, then derive the partition key from write or lookup frequency.");
    bullets.push("Call out hotspot risk, secondary indexes, and one query that becomes expensive at scale.");
    bullets.push("Explain which reads can be eventually consistent and which must stay strongly consistent.");
  } else if (/cache|redis|latency|hot read/.test(lower)) {
    answer = "Use cache only for the hottest, repeatable reads and be explicit about invalidation and staleness.";
    bullets.push("State TTL, invalidation trigger, miss path, and what happens during cache stampede.");
    bullets.push("Keep the source-of-truth story separate from the latency story.");
    bullets.push("Mention one metric: hit rate, miss rate, or stale-read rate.");
  } else if (/interview|say first|present|talk/.test(lower)) {
    answer = "Open with scope, then walk the request path, then close with scale and failure handling.";
    bullets.push(...review.strengths.slice(0, 2));
    bullets.push(...review.nextSteps.slice(0, 2));
  } else if (/failure|retry|debug|bottleneck|outage/.test(lower)) {
    answer = "A strong answer names the failure, the blast radius, the fallback path, and the operator signal.";
    bullets.push(...debug.warnings.slice(0, 2));
    bullets.push(...debug.bottlenecks.slice(0, 2));
  } else if (/run|summary|health|readiness/.test(lower)) {
    answer = `Current run health: ${review.readiness.toLowerCase()} at ${review.score}/100 with ${debug.warnings.length} warnings and ${debug.bottlenecks.length} notable bottlenecks.`;
    bullets.push(debug.summary);
    bullets.push(...review.gaps.slice(0, 2));
    bullets.push(...review.nextSteps.slice(0, 1));
  } else {
    answer = `For this system, keep your answer concrete: ${review.readiness.toLowerCase()} with ${review.score}/100 readiness based on the current graph.`;
    bullets.push(...review.gaps.slice(0, 2));
    bullets.push(...review.nextSteps.slice(0, 2));
  }

  if (bullets.length === 0) {
    bullets.push("Add one clear ingress path, one source of truth, and one operational metric before going deeper.");
  }

  return {
    answer,
    bullets: bullets.slice(0, 4),
    followUps: buildDynamicSuggestions({ brief, nodes, selectedNodeId }),
  };
}
