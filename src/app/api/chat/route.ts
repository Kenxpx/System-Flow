import { NextResponse } from "next/server";

import {
  buildConversationMemory,
  buildGraphContextDigest,
  buildHeuristicChatResponse,
  type ChatRequest,
  type ChatResponse,
} from "@/lib/chat";
import { generateGeminiJson } from "@/lib/gemini";

const chatSchema = {
  type: "object",
  additionalProperties: false,
  required: ["answer", "bullets", "followUps"],
  properties: {
    answer: { type: "string" },
    bullets: {
      type: "array",
      items: { type: "string" },
    },
    followUps: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

export async function POST(request: Request) {
  const body = (await request.json()) as ChatRequest;
  const fallback = buildHeuristicChatResponse(body);

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({
      source: "heuristic",
      payload: fallback,
    });
  }

  try {
    const selectedNode = body.nodes.find((node) => node.id === body.selectedNodeId);
    const contextDigest = buildGraphContextDigest(body);
    const memory = buildConversationMemory(body.messages);
    const graphDigest = body.nodes
      .map((node) => `${node.data.label} [${node.data.kind}] -> ${node.data.notes}`)
      .join("\n");
    const edgeDigest = body.edges.map((edge) => `${edge.source} -> ${edge.target}`).join("\n");
    const conversation = body.messages
      .slice(-10)
      .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
      .join("\n");

    const payload = await generateGeminiJson<ChatResponse>({
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      systemInstruction:
        "You are a senior system design interview copilot. Respond like a normal helpful LLM chat assistant: natural, direct, technically strong, and grounded in the given graph. Keep answers concise but useful. Return strict JSON matching the provided schema.",
      prompt: [
        `Interview brief: ${body.brief}`,
        `Selected node: ${selectedNode ? `${selectedNode.data.label} (${selectedNode.data.kind})` : "none"}`,
        `Graph context: ${JSON.stringify(contextDigest)}`,
        `Conversation memory: ${JSON.stringify(memory)}`,
        "Graph:",
        graphDigest,
        "Edges:",
        edgeDigest,
        "Conversation:",
        conversation,
      ].join("\n\n"),
      schema: chatSchema as unknown as Record<string, unknown>,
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
