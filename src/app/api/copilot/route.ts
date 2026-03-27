import { NextResponse } from "next/server";

import {
  buildHeuristicCopilotPayload,
  type CopilotPayload,
  type CopilotRequest,
} from "@/lib/copilot";
import { generateGeminiJson } from "@/lib/gemini";

const jsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "headline",
    "summary",
    "refinedBrief",
    "architecture",
    "apiDesign",
    "scalingPlan",
    "nodeAdvice",
    "talkTrack",
    "interviewerQuestions",
    "failureScenarios",
    "tradeoffs",
    "verificationChecks",
    "buildOrder",
    "runSummary",
  ],
  properties: {
    headline: { type: "string" },
    summary: { type: "string" },
    refinedBrief: { type: "string" },
    architecture: {
      type: "array",
      items: { type: "string" },
    },
    apiDesign: {
      type: "array",
      items: { type: "string" },
    },
    scalingPlan: {
      type: "array",
      items: { type: "string" },
    },
    nodeAdvice: {
      type: "array",
      items: { type: "string" },
    },
    talkTrack: {
      type: "array",
      items: { type: "string" },
    },
    interviewerQuestions: {
      type: "array",
      items: { type: "string" },
    },
    failureScenarios: {
      type: "array",
      items: { type: "string" },
    },
    tradeoffs: {
      type: "array",
      items: { type: "string" },
    },
    verificationChecks: {
      type: "array",
      items: { type: "string" },
    },
    buildOrder: {
      type: "array",
      items: { type: "string" },
    },
    runSummary: {
      type: "object",
      additionalProperties: false,
      required: ["verdict", "headline", "highlights", "risks", "nextActions"],
      properties: {
        verdict: { type: "string" },
        headline: { type: "string" },
        highlights: {
          type: "array",
          items: { type: "string" },
        },
        risks: {
          type: "array",
          items: { type: "string" },
        },
        nextActions: {
          type: "array",
          items: { type: "string" },
        },
      },
    },
  },
} as const;

export async function POST(request: Request) {
  const body = (await request.json()) as CopilotRequest;
  const fallback = buildHeuristicCopilotPayload(body);

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({
      source: "heuristic",
      payload: fallback,
    });
  }

  try {
    const selectedNode = body.nodes.find((node) => node.id === body.selectedNodeId);
    const graphDigest = body.nodes
      .map((node) => `${node.data.label} [${node.data.kind}] -> ${node.data.notes}`)
      .join("\n");
    const edgeDigest = body.edges.map((edge) => `${edge.source} -> ${edge.target}`).join("\n");

    const payload = await generateGeminiJson<CopilotPayload>({
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      systemInstruction:
        "You are an expert staff engineer helping with a live system design interview. Be concrete, technical, concise, and practical. Use only the provided graph and prompt. When mode is run, produce a crisp execution summary with highlights, risks, and next actions. Return strict JSON matching the provided schema.",
      prompt: [
        `Mode: ${body.mode ?? "system"}`,
        `Prompt: ${body.prompt ?? "No custom ask"}`,
        `Interview brief: ${body.brief}`,
        `Selected node: ${selectedNode ? `${selectedNode.data.label} (${selectedNode.data.kind})` : "none"}`,
        "Nodes:",
        graphDigest,
        "Edges:",
        edgeDigest,
      ].join("\n\n"),
      schema: jsonSchema as unknown as Record<string, unknown>,
    });

    return NextResponse.json({
      source: "gemini",
      payload,
    });
  } catch {
    return NextResponse.json({
      source: "heuristic",
      payload: fallback,
    });
  }
}
