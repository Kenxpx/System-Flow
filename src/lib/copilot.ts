import type { DiagramEdge, DiagramNode, RunSummary } from "@/lib/diagram-data";
import { buildDebugReport, buildReviewReport, buildRunSummary } from "@/lib/diagram-data";

export type CopilotMode = "system" | "prompt" | "node" | "interview" | "run";

export type CopilotPayload = {
  headline: string;
  summary: string;
  refinedBrief: string;
  architecture: string[];
  apiDesign: string[];
  scalingPlan: string[];
  nodeAdvice: string[];
  talkTrack: string[];
  interviewerQuestions: string[];
  failureScenarios: string[];
  tradeoffs: string[];
  verificationChecks: string[];
  buildOrder: string[];
  runSummary: RunSummary;
};

export type CopilotRequest = {
  brief: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  selectedNodeId?: string | null;
  mode?: CopilotMode;
  prompt?: string;
};

export function buildHeuristicCopilotPayload({
  brief,
  nodes,
  edges,
  selectedNodeId,
  prompt,
}: CopilotRequest): CopilotPayload {
  const review = buildReviewReport(nodes, edges, brief);
  const debug = buildDebugReport(nodes, edges, brief);
  const runSummary = buildRunSummary(nodes, edges, brief);
  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? null;
  const nodeKinds = new Set(nodes.map((node) => node.data.kind));
  const lowerBrief = brief.toLowerCase();
  const serviceCount = nodes.filter((node) => node.data.kind === "service").length;

  const architecture = [
    ...review.strengths.slice(0, 2),
    ...review.gaps.slice(0, 3),
    ...review.nextSteps.slice(0, 3),
  ].slice(0, 6);

  const apiDesign = [
    "Define the primary write API first, including idempotency strategy and validation boundaries.",
    nodeKinds.has("gateway")
      ? "The gateway should own auth, throttling, and request shaping before traffic reaches business services."
      : "Add an ingress layer so you can explain auth, rate limits, and request fan-out cleanly.",
    /feed|chat|message|stream|event/.test(lowerBrief)
      ? "Separate synchronous user writes from asynchronous delivery or fan-out APIs to protect latency."
      : "Expose at least one async workflow entrypoint so expensive work does not sit on the request path.",
    nodeKinds.has("auth")
      ? "Document token validation, authorization scope, and which downstream services trust propagated identity."
      : "If the system handles users or money, name the identity check and where authorization is enforced.",
  ];

  const scalingPlan = [
    nodeKinds.has("cache")
      ? "Hot reads already have a cache layer. Be ready to explain eviction policy, hot-key mitigation, and cache warming."
      : "Introduce a cache for the hottest read path and explain miss handling, TTLs, and invalidation.",
    nodeKinds.has("queue")
      ? "Use the queue depth and consumer lag as scaling signals, not just CPU on the workers."
      : "Insert a queue where retries, notifications, or heavy fan-out can be decoupled from the user request path.",
    serviceCount >= 2
      ? "You already have service decomposition. Next, describe horizontal scaling limits and shard ownership."
      : "If one service owns too much, split the write-heavy path from the read-heavy path to isolate scaling concerns.",
    /global|multi-region|worldwide|cross-region/.test(lowerBrief)
      ? "Add a multi-region story: traffic steering, data locality, failover triggers, and consistency compromises."
      : "Call out the first partition key you would choose and what hotspot pattern could still break it.",
  ];

  const nodeAdvice = selectedNode
    ? [
        `${selectedNode.data.label} owns ${selectedNode.data.notes || "an important part of the flow"}. Make the ownership boundary explicit in one sentence.`,
        `Explain what happens when ${selectedNode.data.label} is slow or unavailable. Interviewers usually want retries, fallback, or graceful degradation.`,
        selectedNode.data.kind === "database"
          ? "Name the partition key, read/write pattern, and consistency tradeoff for this storage node."
          : selectedNode.data.kind === "cache"
            ? "State the cache invalidation strategy and what happens on a full cache miss."
            : selectedNode.data.kind === "queue"
              ? "Clarify delivery semantics, retry count, dead-letter behavior, and idempotency."
              : selectedNode.data.kind === "gateway"
                ? "Call out rate limits, auth checks, and how this layer shields downstream services."
                : "Describe scaling strategy, state ownership, and the most likely bottleneck for this component.",
        "Attach at least one metric to this node so the design has an operational story, not just a box on the graph.",
      ]
    : [
        "Select a node to get targeted design advice for that component.",
        "Focus on ownership boundaries, failure handling, scale strategy, and metrics for each important node.",
      ];

  const talkTrack = [
    `Start with the goal: ${brief}`,
    `Then walk the happy path using the graph trace: ${debug.trace.slice(0, 4).join(" -> ")}.`,
    "After the happy path, switch to scale: traffic pattern, hot reads, async work, and storage partitioning.",
    "Close with resilience: retries, backpressure, observability, and operational alarms.",
  ];

  const interviewerQuestions = [
    "What is your partition key and how does it behave under hotspot traffic?",
    "Which part of this system is eventually consistent, and why is that acceptable?",
    "What breaks first at 10x traffic and what is your mitigation plan?",
    "How would you debug a sudden latency spike or queue backlog in production?",
  ];

  const failureScenarios = [
    ...debug.warnings.slice(0, 3),
    ...debug.bottlenecks.slice(0, 3),
  ].slice(0, 5);

  if (failureScenarios.length === 0) {
    failureScenarios.push("Inject a downstream timeout and explain retry policy, circuit breaking, and user-visible fallback.");
  }

  const tradeoffs = [
    "State clearly where you choose availability over strict consistency, and justify the business impact.",
    nodeKinds.has("queue")
      ? "Using async queues improves resilience, but it introduces reordering and duplicate-delivery concerns that need idempotency."
      : "Keeping everything synchronous simplifies reasoning early, but it hurts resilience and tail latency under spikes.",
    nodeKinds.has("cache")
      ? "Caching lowers latency, but stale reads and invalidation complexity must be explained out loud."
      : "Skipping cache keeps correctness simple, but the database becomes the first latency and cost bottleneck.",
    nodeKinds.has("database")
      ? "One durable source of truth is easy to explain, but cross-region writes and secondary indexing will define its scale ceiling."
      : "Without a clear durable store, recovery and replay are underspecified.",
  ];

  const verificationChecks = [
    "Load test the hottest read and write APIs separately so you can tell which layer saturates first.",
    "Inject a dependency timeout and confirm retries are bounded, idempotent, and observable.",
    "Verify dashboards for latency, error rate, throughput, saturation, and queue lag before calling the design production-ready.",
    selectedNode
      ? `For ${selectedNode.data.label}, write down one golden metric and one red alert threshold.`
      : "Pick one critical component and name its golden signal plus an alert threshold.",
  ];

  const buildOrder = [
    "Lock the API surface and the user-facing request flow first.",
    nodeKinds.has("database")
      ? "Define the primary data model, indexing strategy, and durability story."
      : "Add the durable data layer next so the system has a clear source of truth.",
    nodeKinds.has("queue")
      ? "Use the queue to separate non-critical fan-out and recovery paths."
      : "Insert an async queue before notifications, analytics, or expensive fan-out work.",
    nodeKinds.has("cache")
      ? "Specify cache invalidation and hot-key handling before claiming low latency."
      : "Choose which hot reads deserve a cache and how misses fall back safely.",
    "Finish with observability, rate limits, and failure drills so the design feels production ready.",
  ];

  const cleanedBrief = brief.trim().replace(/\.+$/, "");
  const normalizedBrief = /^design\s/i.test(cleanedBrief) ? cleanedBrief : `Design ${cleanedBrief}`;
  const refinedBrief = [
    normalizedBrief,
    "Discuss APIs, data model, scaling bottlenecks, caching, async workflows, failure recovery, and observability.",
  ].join(" ");

  const headline = prompt
    ? `AI focus: ${prompt}`
    : selectedNode
      ? `AI focus: ${selectedNode.data.label}`
      : `AI focus: ${review.readiness}`;

  const summary = `${nodes.length} nodes and ${edges.length} links are mapped. ${review.readiness} with ${review.score}/100 readiness.`;

  return {
    headline,
    summary,
    refinedBrief,
    architecture,
    apiDesign,
    scalingPlan,
    nodeAdvice,
    talkTrack,
    interviewerQuestions,
    failureScenarios,
    tradeoffs,
    verificationChecks,
    buildOrder,
    runSummary,
  };
}
