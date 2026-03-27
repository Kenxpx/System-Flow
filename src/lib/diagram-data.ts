import type { Edge, Node } from "@xyflow/react";
import { MarkerType } from "@xyflow/react";
import { nanoid } from "nanoid";

export type NodeKind =
  | "client"
  | "gateway"
  | "service"
  | "database"
  | "cache"
  | "queue"
  | "worker"
  | "monitoring"
  | "auth"
  | "note";

export type NodeStatus = "design" | "watch" | "live";

export type DiagramNodeData = {
  label: string;
  kind: NodeKind;
  notes: string;
  status: NodeStatus;
};

export type DiagramNode = Node<DiagramNodeData, "systemNode">;
export type DiagramEdge = Edge;

export type TemplateDefinition = {
  id: string;
  kicker: string;
  name: string;
  summary: string;
  brief: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
};

export type ReviewReport = {
  score: number;
  readiness: string;
  strengths: string[];
  gaps: string[];
  nextSteps: string[];
};

export type DebugReport = {
  summary: string;
  trace: string[];
  warnings: string[];
  bottlenecks: string[];
};

export type RunSummary = {
  verdict: string;
  headline: string;
  highlights: string[];
  risks: string[];
  nextActions: string[];
};

export type ActivityTone = "sync" | "edit" | "ai" | "run";

export type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  tone: ActivityTone;
  time: string;
};

export type StudioSnapshot = {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  brief: string;
  activity: ActivityItem[];
  selectedTemplateId: string;
};

const edgeBase = {
  animated: true,
  style: {
    stroke: "#8fb2ff",
    strokeWidth: 1.5,
  },
  markerEnd: {
    type: MarkerType.ArrowClosed,
    color: "#8fb2ff",
  },
};

export function createNode(
  kind: NodeKind,
  label: string,
  position: { x: number; y: number },
  notes: string,
  status: NodeStatus = "design",
): DiagramNode {
  return {
    id: nanoid(8),
    type: "systemNode",
    position,
    data: {
      kind,
      label,
      notes,
      status,
    },
  };
}

export function createEdge(source: string, target: string, label?: string): DiagramEdge {
  return {
    id: nanoid(8),
    source,
    target,
    label,
    ...edgeBase,
  };
}

export function buildActivity(
  title: string,
  detail: string,
  tone: ActivityTone,
): ActivityItem {
  const time = new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

  return {
    id: nanoid(8),
    title,
    detail,
    tone,
    time,
  };
}

function rideSharingTemplate(): TemplateDefinition {
  const client = createNode(
    "client",
    "Rider App",
    { x: 20, y: 50 },
    "Searches nearby drivers and tracks ETAs.",
    "live",
  );
  const gateway = createNode(
    "gateway",
    "API Gateway",
    { x: 280, y: 50 },
    "Authentication, routing, and throttling for mobile traffic.",
    "live",
  );
  const service = createNode(
    "service",
    "Matching Service",
    { x: 560, y: 40 },
    "Matches riders with the nearest available drivers.",
    "watch",
  );
  const pricing = createNode(
    "service",
    "Pricing Engine",
    { x: 560, y: 220 },
    "Computes surge and estimated fare bands.",
    "watch",
  );
  const queue = createNode(
    "queue",
    "Event Stream",
    { x: 860, y: 40 },
    "Carries location updates and trip state changes.",
    "live",
  );
  const worker = createNode(
    "worker",
    "Dispatch Workers",
    { x: 1140, y: 40 },
    "Fan-out notifications and trip confirmation workflows.",
    "watch",
  );
  const cache = createNode(
    "cache",
    "Geo Cache",
    { x: 860, y: 220 },
    "Hot set for drivers by city tile and rider session.",
    "live",
  );
  const database = createNode(
    "database",
    "Trips DB",
    { x: 1140, y: 220 },
    "Durable trip ledger and settlement state.",
    "live",
  );
  const monitoring = createNode(
    "monitoring",
    "Observability",
    { x: 860, y: 390 },
    "Latency budgets, route health, and delivery failure alerts.",
    "design",
  );

  const nodes = [
    client,
    gateway,
    service,
    pricing,
    queue,
    worker,
    cache,
    database,
    monitoring,
  ];

  const edges = [
    createEdge(client.id, gateway.id, "HTTPS"),
    createEdge(gateway.id, service.id, "ride request"),
    createEdge(gateway.id, pricing.id, "fare quote"),
    createEdge(service.id, queue.id, "trip events"),
    createEdge(service.id, cache.id, "driver lookups"),
    createEdge(queue.id, worker.id, "async fan-out"),
    createEdge(worker.id, database.id, "write trip state"),
    createEdge(pricing.id, cache.id, "cached rate cards"),
    createEdge(database.id, monitoring.id, "audit + metrics"),
  ];

  return {
    id: "ride-round",
    kicker: "01 / Mobility",
    name: "Realtime Ride Matching",
    summary: "A high-traffic system design interview setup for matching, pricing, and async dispatch.",
    brief:
      "Design a ride-sharing platform that can handle peak city traffic, fast rider matching, live ETAs, and durable trip state.",
    nodes,
    edges,
  };
}

function chatTemplate(): TemplateDefinition {
  const client = createNode(
    "client",
    "Web + Mobile Chat",
    { x: 20, y: 70 },
    "Sends messages, attachments, and read receipts.",
    "live",
  );
  const auth = createNode(
    "auth",
    "Identity Layer",
    { x: 280, y: 70 },
    "Session validation and role-aware access.",
    "live",
  );
  const gateway = createNode(
    "gateway",
    "Realtime Edge",
    { x: 540, y: 70 },
    "WebSocket termination and presence routing.",
    "live",
  );
  const service = createNode(
    "service",
    "Chat Service",
    { x: 810, y: 30 },
    "Message fan-out, thread metadata, and delivery state.",
    "watch",
  );
  const queue = createNode(
    "queue",
    "Delivery Queue",
    { x: 1080, y: 30 },
    "Retries notifications and attachment scans.",
    "live",
  );
  const database = createNode(
    "database",
    "Message Store",
    { x: 810, y: 240 },
    "Stores messages and cursor checkpoints.",
    "live",
  );
  const cache = createNode(
    "cache",
    "Presence Cache",
    { x: 1080, y: 240 },
    "Online status and hot room membership.",
    "watch",
  );
  const monitoring = createNode(
    "monitoring",
    "Tracing + Alerts",
    { x: 1080, y: 410 },
    "Tracks delivery lag, reconnect storms, and queue backlog.",
    "design",
  );

  const nodes = [client, auth, gateway, service, queue, database, cache, monitoring];
  const edges = [
    createEdge(client.id, auth.id, "token"),
    createEdge(auth.id, gateway.id, "allow"),
    createEdge(gateway.id, service.id, "publish"),
    createEdge(service.id, queue.id, "notify"),
    createEdge(service.id, database.id, "persist"),
    createEdge(service.id, cache.id, "presence"),
    createEdge(queue.id, monitoring.id, "lag metrics"),
    createEdge(database.id, monitoring.id, "replication alarms"),
  ];

  return {
    id: "chat-round",
    kicker: "02 / Realtime",
    name: "Chat At Massive Scale",
    summary: "A low-latency chat architecture with identity, fan-out, retry pipelines, and hot caches.",
    brief:
      "Design a global chat application that supports presence, media attachments, push notifications, and reliable delivery under sudden spikes.",
    nodes,
    edges,
  };
}

function paymentsTemplate(): TemplateDefinition {
  const client = createNode(
    "client",
    "Merchant Checkout",
    { x: 20, y: 90 },
    "Collects payment choice, amount, and customer intent.",
    "live",
  );
  const gateway = createNode(
    "gateway",
    "Payments Gateway",
    { x: 280, y: 90 },
    "Entry point for auth, routing, and risk policy.",
    "live",
  );
  const auth = createNode(
    "auth",
    "Risk + KYC",
    { x: 550, y: 20 },
    "Validates merchant state and fraud heuristics.",
    "watch",
  );
  const service = createNode(
    "service",
    "Orchestrator",
    { x: 550, y: 200 },
    "Coordinates PSPs, bank rails, and retries.",
    "live",
  );
  const queue = createNode(
    "queue",
    "Settlement Queue",
    { x: 850, y: 20 },
    "Async settlements, webhooks, and ledger updates.",
    "watch",
  );
  const database = createNode(
    "database",
    "Ledger",
    { x: 850, y: 200 },
    "Append-only money movement and reconciliation events.",
    "live",
  );
  const cache = createNode(
    "cache",
    "Token Vault Cache",
    { x: 1110, y: 20 },
    "Fast token, card alias, and merchant config lookups.",
    "watch",
  );
  const worker = createNode(
    "worker",
    "Webhook Worker",
    { x: 1110, y: 200 },
    "Publishes merchant events and retry workflows.",
    "watch",
  );
  const monitoring = createNode(
    "monitoring",
    "Ops Console",
    { x: 850, y: 390 },
    "Observes success rate, retries, and suspicious drifts.",
    "design",
  );

  const nodes = [client, gateway, auth, service, queue, database, cache, worker, monitoring];
  const edges = [
    createEdge(client.id, gateway.id, "payment intent"),
    createEdge(gateway.id, auth.id, "policy check"),
    createEdge(gateway.id, service.id, "authorize"),
    createEdge(service.id, queue.id, "async settlement"),
    createEdge(service.id, database.id, "ledger write"),
    createEdge(service.id, cache.id, "token read"),
    createEdge(queue.id, worker.id, "webhooks"),
    createEdge(database.id, monitoring.id, "money health"),
    createEdge(worker.id, monitoring.id, "delivery alarms"),
  ];

  return {
    id: "payments-round",
    kicker: "03 / Fintech",
    name: "Payments Control Plane",
    summary: "A fault-aware payments system with routing, ledgers, async settlement, and operator visibility.",
    brief:
      "Design a payments orchestration platform that can route across partners, survive retries, track money accurately, and surface operational risk quickly.",
    nodes,
    edges,
  };
}

export const templates = [rideSharingTemplate(), chatTemplate(), paymentsTemplate()];

export const defaultTemplate = templates[0];

export const defaultActivity = [
  buildActivity(
    "Room online",
    "Live collaboration is ready. Share the room link to start diagramming together.",
    "sync",
  ),
  buildActivity(
    "Copilot armed",
    "Architecture heuristics are watching for scale, resilience, and observability gaps.",
    "ai",
  ),
];

export function buildReviewReport(
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  brief: string,
): ReviewReport {
  const text = `${brief} ${nodes.map((node) => `${node.data.label} ${node.data.notes}`).join(" ")}`.toLowerCase();
  const kinds = new Set(nodes.map((node) => node.data.kind));

  const strengths: string[] = [];
  const gaps: string[] = [];
  const nextSteps: string[] = [];

  let score = 54;

  if (kinds.has("gateway") || kinds.has("client")) {
    strengths.push("A clear ingress path is defined, which makes the request journey easier to reason about.");
    score += 8;
  } else {
    gaps.push("The diagram has no obvious entry point. Add a client, gateway, or load-balancing edge component.");
  }

  if (kinds.has("database")) {
    strengths.push("Durable storage is represented, so writes and recovery are grounded in a system of record.");
    score += 8;
  } else {
    gaps.push("No durable data layer is shown. Interviewers usually expect a source-of-truth store.");
  }

  if (kinds.has("queue")) {
    strengths.push("Async work is separated with a queue, which reduces coupling during bursts and retries.");
    score += 8;
  } else if (nodes.length >= 5) {
    gaps.push("This design is getting broad enough to benefit from an async queue for retries, notifications, or fan-out.");
  }

  if (kinds.has("cache")) {
    strengths.push("A cache is in the mix, which gives you a concrete latency and hot-read story.");
    score += 6;
  } else if (/scale|latency|global|millions|spike|peak/.test(text)) {
    gaps.push("The brief implies scale or latency pressure, but no cache layer is shown yet.");
  }

  if (kinds.has("monitoring")) {
    strengths.push("Observability is explicit, so you can talk about tracing, alerts, and SLOs instead of only happy paths.");
    score += 6;
  } else {
    gaps.push("Add observability. Metrics, tracing, and alerting are often the difference between design and operations.");
  }

  if ((/auth|payment|finance|customer|private|secure|admin/.test(text) || kinds.has("auth")) && !kinds.has("auth")) {
    gaps.push("Sensitive traffic is implied, but there is no auth or risk boundary in the current draft.");
  } else if (kinds.has("auth")) {
    strengths.push("Security and identity boundaries are represented instead of being left as an afterthought.");
    score += 5;
  }

  const serviceCount = nodes.filter((node) => node.data.kind === "service").length;
  const edgeDensity = edges.length / Math.max(nodes.length, 1);
  if (serviceCount >= 2 && edgeDensity > 0.8) {
    strengths.push("The services are decomposed enough to explain isolation and team ownership during the round.");
    score += 6;
  }

  if (/global|multi-region|worldwide|cross-region/.test(text)) {
    nextSteps.push("Call out a multi-region strategy, especially write ownership and cross-region failover.");
  }

  if (/analytics|feed|chat|event|stream|notification/.test(text) && !kinds.has("queue")) {
    nextSteps.push("Add an event pipeline so you can separate user-facing latency from downstream fan-out.");
  }

  if (!kinds.has("cache")) {
    nextSteps.push("Decide which reads are hot enough for caching and how you would invalidate them safely.");
  }

  if (!kinds.has("monitoring")) {
    nextSteps.push("Name at least three SLIs you would watch in production before the interview ends.");
  }

  if (gaps.length === 0) {
    nextSteps.unshift("Push one layer deeper: failure handling, cost controls, or data partitioning will sharpen the round.");
    score += 7;
  }

  score = Math.max(0, Math.min(score, 98));

  let readiness = "Early draft";
  if (score >= 84) {
    readiness = "Round-ready";
  } else if (score >= 70) {
    readiness = "Strong foundation";
  } else if (score >= 60) {
    readiness = "Promising draft";
  }

  return {
    score,
    readiness,
    strengths,
    gaps,
    nextSteps,
  };
}

export function buildDebugReport(
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  brief: string,
): DebugReport {
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, string[]>();

  nodes.forEach((node) => {
    incoming.set(node.id, 0);
    outgoing.set(node.id, []);
  });

  edges.forEach((edge) => {
    incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
    const targets = outgoing.get(edge.source) ?? [];
    targets.push(edge.target);
    outgoing.set(edge.source, targets);
  });

  const roots = nodes.filter((node) => {
    const isEdgeRoot = (incoming.get(node.id) ?? 0) === 0;
    const isFrontDoor = node.data.kind === "client" || node.data.kind === "gateway";
    return isEdgeRoot || isFrontDoor;
  });

  const trace: string[] = [];
  const warnings: string[] = [];
  const bottlenecks: string[] = [];
  const visited = new Set<string>();

  function walk(nodeId: string, depth = 0) {
    if (visited.has(nodeId) || depth > 7) {
      return;
    }

    visited.add(nodeId);
    const node = nodes.find((candidate) => candidate.id === nodeId);
    if (!node) {
      return;
    }

    trace.push(`${depth + 1}. ${node.data.label} (${node.data.kind})`);
    (outgoing.get(nodeId) ?? []).forEach((targetId) => walk(targetId, depth + 1));
  }

  if (roots[0]) {
    walk(roots[0].id);
  }

  const isolated = nodes.filter((node) => {
    const inbound = incoming.get(node.id) ?? 0;
    const outbound = outgoing.get(node.id)?.length ?? 0;
    return inbound === 0 && outbound === 0;
  });

  if (isolated.length > 0) {
    warnings.push(
      `Isolated components found: ${isolated.map((node) => node.data.label).join(", ")}. Either connect or justify them.`,
    );
  }

  if (!nodes.some((node) => node.data.kind === "monitoring")) {
    warnings.push("No explicit observability node is attached, so failures may be hard to detect under load.");
  }

  if (nodes.some((node) => node.data.kind === "database") && !nodes.some((node) => node.data.kind === "cache")) {
    warnings.push("Database reads have no cache buffer. Expect higher tail latency during read bursts.");
  }

  nodes.forEach((node) => {
    const fanout = outgoing.get(node.id)?.length ?? 0;
    if (fanout >= 3) {
      bottlenecks.push(
        `${node.data.label} fans out to ${fanout} downstream paths. Add retries, backpressure, or async boundaries.`,
      );
    }
  });

  if (/global|latency|spike|millions|peak/.test(brief.toLowerCase()) && !nodes.some((node) => node.data.kind === "cache")) {
    bottlenecks.push("The brief mentions scale pressure, but the design still relies on uncached reads.");
  }

  const summary = `${nodes.length} nodes mapped, ${edges.length} connections drawn, ${isolated.length} isolated component(s) detected.`;

  if (trace.length === 0) {
    trace.push("1. Start with a client or gateway node to generate an execution path.");
  }

  if (bottlenecks.length === 0) {
    bottlenecks.push("No obvious bottleneck spikes were detected from the current fan-out and storage layout.");
  }

  return {
    summary,
    trace,
    warnings,
    bottlenecks,
  };
}

export function buildRunSummary(
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  brief: string,
): RunSummary {
  const review = buildReviewReport(nodes, edges, brief);
  const debug = buildDebugReport(nodes, edges, brief);
  const nodeKinds = new Set(nodes.map((node) => node.data.kind));

  const highlights = [
    `${nodes.length} nodes and ${edges.length} links are currently mapped.`,
    debug.trace[0]
      ? `Primary execution path begins at ${debug.trace[0].replace(/^\d+\.\s*/, "")}.`
      : "Primary execution path is not established yet.",
    nodeKinds.has("queue")
      ? "Async work is represented, so retries and burst handling can be explained clearly."
      : "Async boundaries are still thin, so fan-out and retries need more explanation.",
    nodeKinds.has("monitoring")
      ? "Observability is present, which makes the production story stronger."
      : "Observability is still missing from the core graph.",
  ];

  const risks = [
    ...review.gaps.slice(0, 2),
    ...debug.warnings.slice(0, 2),
    ...debug.bottlenecks.slice(0, 2),
  ].slice(0, 4);

  const nextActions = [
    ...review.nextSteps.slice(0, 2),
    "Rehearse the happy path, then name one failure scenario and one scaling bottleneck out loud.",
    "Make sure every critical node has a clear owner, a failure mode, and one metric.",
  ].slice(0, 4);

  return {
    verdict: `${review.readiness} at ${review.score}/100 readiness.`,
    headline: `Run summary for ${nodes.length} nodes`,
    highlights,
    risks,
    nextActions,
  };
}
